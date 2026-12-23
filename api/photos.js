// /api/photos  유치원 사진 (Cloudflare R2 저장 + AI 분류 대기열)
//
// GET  ?action=list&date=YYYY-MM-DD   그 날짜 사진 (선생님: 전부 / 보호자: 분류된 내 반려견 사진만)
// GET  ?action=dates&month=YYYY-MM    그 달에 사진이 있는 날짜
// GET  ?action=dogs                   선생님용: 우리 유치원 반려견 목록 (직접 분류할 때)
// GET  ?action=download&photoId=      사진 저장용 임시 주소 (5분)
// POST ?action=prepare                선생님: 업로드 준비 → R2 임시 업로드 주소 받기
// POST ?action=confirm                선생님: 업로드 끝난 사진을 DB에 "분류 대기"로 저장
// POST ?action=assign                 선생님: 사진의 반려견을 직접 지정 (AI 수정용)
// POST ?action=remove                 선생님: 사진 삭제 (DB + R2)
// POST ?action=classify               선생님: AI 분류 지금 실행 (Cloud Run)
import crypto from 'node:crypto';
import { waitUntil } from '@vercel/functions';
import { getPool, readBody } from './_lib/db.js';
import { getUserFromRequest } from './_lib/auth.js';
import { createUploadUrl, createViewUrl, createDownloadUrl, getObjectInfo, deleteObject } from './_lib/r2.js';
import { aiServerConfigured, requestClassification } from './_lib/ai.js';

const MAX_FILES = 30; // 한 번에 올릴 수 있는 사진 수
const MAX_SIZE = 15 * 1024 * 1024; // 사진 한 장 최대 15MB
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export default async function handler(req, res) {
  const me = getUserFromRequest(req);
  if (!me) return res.status(401).json({ message: '로그인이 필요합니다.' });

  const action = String(req.query.action || '');
  const routes = {
    GET: { list, dates, dogs, download },
    POST: { prepare, confirm, assign, remove, classify }
  };
  const fn = routes[req.method]?.[action];
  if (!fn) return res.status(404).json({ message: '알 수 없는 요청입니다.' });

  try {
    const db = getPool();
    const kindergartenId = await getMyKindergartenId(db, me);
    if (!kindergartenId) {
      return res.status(403).json({ message: '등록(승인)된 유치원이 있어야 이용할 수 있습니다.' });
    }
    return await fn(req, res, me, db, kindergartenId);
  } catch (error) {
    console.error(`Photos ${action} error:`, error);
    return res.status(500).json({ message: '사진 처리 중 서버 오류가 발생했습니다.' });
  }
}

// ---------- 공통 함수 ----------
async function getMyKindergartenId(db, me) {
  if (me.role === 'teacher') {
    const [rows] = await db.query('SELECT id FROM kindergartens WHERE teacher_id = ?', [me.id]);
    return rows[0]?.id || null;
  }
  const [rows] = await db.query(
    "SELECT kindergarten_id FROM kindergarten_members WHERE user_id = ? AND status = 'approved' LIMIT 1",
    [me.id]
  );
  return rows[0]?.kindergarten_id || null;
}

function onlyTeacher(me, res) {
  if (me.role !== 'teacher') {
    res.status(403).json({ message: '유치원 선생님만 사용할 수 있습니다.' });
    return false;
  }
  return true;
}

const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));

// 보호자: 이 유치원에 등록된 내 반려견 id 목록
async function getMyDogIds(db, me, kindergartenId) {
  const [rows] = await db.query(
    `SELECT d.id FROM kindergarten_dogs kd JOIN dogs d ON d.id = kd.dog_id
      WHERE kd.kindergarten_id = ? AND d.owner_id = ?`,
    [kindergartenId, me.id]
  );
  return rows.map((r) => r.id);
}

// DB 행 → 화면에 보낼 모양 (임시 보기 주소 포함)
async function toPhotoItems(rows) {
  return Promise.all(
    rows.map(async (r) => ({
      id: r.id,
      date: r.photo_date,
      url: await createViewUrl(r.image_url),
      status: r.classify_status,
      dogId: r.dog_id,
      dogName: r.dog_name,
      confidence: r.confidence === null ? null : Number(r.confidence),
      classifiedBy: r.classified_by
    }))
  );
}

const PHOTO_SELECT = `
  SELECT p.id, DATE_FORMAT(p.photo_date, '%Y-%m-%d') AS photo_date, p.image_url,
         p.classify_status, p.dog_id, p.confidence, p.classified_by, d.name AS dog_name
    FROM dog_photos p
    LEFT JOIN dogs d ON d.id = p.dog_id`;

// ---------- GET list ----------
async function list(req, res, me, db, kindergartenId) {
  const date = req.query.date;
  if (!isDate(date)) return res.status(400).json({ message: '날짜를 확인해 주세요.' });

  let rows;
  if (me.role === 'teacher') {
    [rows] = await db.query(
      `${PHOTO_SELECT} WHERE p.kindergarten_id = ? AND p.photo_date = ? ORDER BY p.id`,
      [kindergartenId, date]
    );
  } else {
    const dogIds = await getMyDogIds(db, me, kindergartenId);
    if (dogIds.length === 0) return res.status(200).json({ items: [] });
    [rows] = await db.query(
      `${PHOTO_SELECT}
        WHERE p.kindergarten_id = ? AND p.photo_date = ?
          AND p.classify_status = 'done' AND p.dog_id IN (?)
        ORDER BY p.id`,
      [kindergartenId, date, dogIds]
    );
  }
  return res.status(200).json({ items: await toPhotoItems(rows) });
}

// ---------- GET dates ----------
async function dates(req, res, me, db, kindergartenId) {
  const month = String(req.query.month || '');
  if (!/^\d{4}-\d{2}$/.test(month)) return res.status(400).json({ message: '월을 확인해 주세요.' });
  const from = `${month}-01`;

  let rows;
  if (me.role === 'teacher') {
    [rows] = await db.query(
      `SELECT DATE_FORMAT(photo_date, '%Y-%m-%d') AS d, COUNT(*) AS cnt,
              SUM(classify_status = 'pending') AS pending
         FROM dog_photos
        WHERE kindergarten_id = ? AND photo_date >= ? AND photo_date < DATE_ADD(?, INTERVAL 1 MONTH)
        GROUP BY photo_date ORDER BY photo_date`,
      [kindergartenId, from, from]
    );
  } else {
    const dogIds = await getMyDogIds(db, me, kindergartenId);
    if (dogIds.length === 0) return res.status(200).json({ items: [] });
    [rows] = await db.query(
      `SELECT DATE_FORMAT(photo_date, '%Y-%m-%d') AS d, COUNT(*) AS cnt, 0 AS pending
         FROM dog_photos
        WHERE kindergarten_id = ? AND classify_status = 'done' AND dog_id IN (?)
          AND photo_date >= ? AND photo_date < DATE_ADD(?, INTERVAL 1 MONTH)
        GROUP BY photo_date ORDER BY photo_date`,
      [kindergartenId, dogIds, from, from]
    );
  }
  return res.status(200).json({
    items: rows.map((r) => ({ date: r.d, count: Number(r.cnt), pending: Number(r.pending) }))
  });
}

// ---------- GET download: 사진 저장 ----------
async function download(req, res, me, db, kindergartenId) {
  const [rows] = await db.query(
    `${PHOTO_SELECT} WHERE p.id = ? AND p.kindergarten_id = ?`,
    [Number(req.query.photoId), kindergartenId]
  );
  const photo = rows[0];
  if (!photo) return res.status(404).json({ message: '사진을 찾을 수 없습니다.' });

  // 보호자는 분류가 끝난 내 반려견 사진만
  if (me.role !== 'teacher') {
    const dogIds = await getMyDogIds(db, me, kindergartenId);
    if (photo.classify_status !== 'done' || !dogIds.includes(photo.dog_id)) {
      return res.status(403).json({ message: '내 반려견 사진만 저장할 수 있습니다.' });
    }
  }

  const ext = photo.image_url.split('.').pop();
  const fileName = `멍세권_${photo.dog_name || '사진'}_${photo.photo_date}_${photo.id}.${ext}`;
  return res.status(200).json({ url: await createDownloadUrl(photo.image_url, fileName) });
}

// ---------- GET dogs ----------
async function dogs(req, res, me, db, kindergartenId) {
  if (!onlyTeacher(me, res)) return;
  const [rows] = await db.query(
    `SELECT d.id, d.name, d.breed, u.nickname AS owner_nickname
       FROM kindergarten_dogs kd
       JOIN dogs d ON d.id = kd.dog_id
       JOIN users u ON u.id = d.owner_id
       JOIN kindergarten_members km
         ON km.kindergarten_id = kd.kindergarten_id AND km.user_id = d.owner_id AND km.status = 'approved'
      WHERE kd.kindergarten_id = ?
      ORDER BY d.name`,
    [kindergartenId]
  );
  return res.status(200).json({ items: rows });
}

// ---------- POST prepare: 업로드 주소 발급 ----------
async function prepare(req, res, me, db, kindergartenId) {
  if (!onlyTeacher(me, res)) return;
  const body = readBody(req);
  const date = body.date;
  const files = Array.isArray(body.files) ? body.files : [];

  if (!isDate(date)) return res.status(400).json({ message: '날짜를 확인해 주세요.' });
  if (files.length === 0) return res.status(400).json({ message: '사진을 선택해 주세요.' });
  if (files.length > MAX_FILES) {
    return res.status(400).json({ message: `사진은 한 번에 ${MAX_FILES}장까지 올릴 수 있습니다.` });
  }

  for (const f of files) {
    if (!TYPES[f?.type]) {
      return res.status(400).json({ message: `JPG, PNG, WEBP 사진만 올릴 수 있습니다. (${f?.name || '알 수 없는 파일'})` });
    }
    if (!(Number(f.size) > 0) || Number(f.size) > MAX_SIZE) {
      return res.status(400).json({ message: `사진은 한 장에 15MB까지 올릴 수 있습니다. (${f.name})` });
    }
  }

  // 파일 이름은 추측할 수 없는 무작위 이름으로 저장합니다.
  const uploads = await Promise.all(
    files.map(async (f) => {
      const key = `photos/${kindergartenId}/${date}/${crypto.randomUUID()}.${TYPES[f.type]}`;
      return { key, contentType: f.type, uploadUrl: await createUploadUrl(key, f.type) };
    })
  );
  return res.status(200).json({ uploads });
}

// ---------- POST confirm: DB에 분류 대기로 저장 ----------
async function confirm(req, res, me, db, kindergartenId) {
  if (!onlyTeacher(me, res)) return;
  const body = readBody(req);
  const date = body.date;
  const keys = [...new Set(Array.isArray(body.keys) ? body.keys : [])];

  if (!isDate(date)) return res.status(400).json({ message: '날짜를 확인해 주세요.' });
  if (keys.length === 0 || keys.length > MAX_FILES) {
    return res.status(400).json({ message: '저장할 사진이 없습니다.' });
  }

  // 내 유치원 폴더에 있는, 이 서버가 만든 이름인지 확인
  const pattern = new RegExp(
    `^photos/${kindergartenId}/${date}/[0-9a-f-]{36}\\.(jpg|png|webp)$`
  );
  if (keys.some((k) => !pattern.test(k))) {
    return res.status(400).json({ message: '잘못된 사진 정보입니다.' });
  }

  // 이미 저장된 사진은 건너뛰기 (같은 요청을 두 번 보냈을 때)
  const [existing] = await db.query('SELECT image_url FROM dog_photos WHERE image_url IN (?)', [keys]);
  const already = new Set(existing.map((r) => r.image_url));

  const saved = [];
  const missing = [];
  for (const key of keys) {
    if (already.has(key)) continue;
    const info = await getObjectInfo(key); // R2에 실제로 올라왔는지 확인
    if (!info) {
      missing.push(key);
      continue;
    }
    if (info.size > MAX_SIZE) {
      await deleteObject(key);
      missing.push(key);
      continue;
    }
    await db.query(
      `INSERT INTO dog_photos (kindergarten_id, photo_date, image_url, uploaded_by, classify_status)
       VALUES (?, ?, ?, ?, 'pending')`,
      [kindergartenId, date, key, me.id]
    );
    saved.push(key);
  }

  // 응답은 바로 보내고, 뒤에서 AI 서버에 "분류 시작" 요청 (화면은 기다리지 않음)
  if (saved.length > 0 && aiServerConfigured()) {
    waitUntil(
      requestClassification(55000).catch((error) => console.error('AI classify request failed:', error))
    );
  }
  return res.status(201).json({
    message: `사진 ${saved.length}장을 올렸습니다.${missing.length ? ` (${missing.length}장 실패)` : ''} AI 분류를 기다리는 중이에요.`,
    saved: saved.length,
    failed: missing.length
  });
}

// ---------- POST assign: 선생님이 직접 분류 ----------
async function assign(req, res, me, db, kindergartenId) {
  if (!onlyTeacher(me, res)) return;
  const body = readBody(req);
  const photoId = Number(body.photoId);
  const dogId = body.dogId === null || body.dogId === '' ? null : Number(body.dogId);

  const [photos] = await db.query(
    'SELECT id FROM dog_photos WHERE id = ? AND kindergarten_id = ?',
    [photoId, kindergartenId]
  );
  if (photos.length === 0) return res.status(404).json({ message: '사진을 찾을 수 없습니다.' });

  if (dogId !== null) {
    // 우리 유치원에 다니는(승인된) 반려견인지 확인
    const [ok] = await db.query(
      `SELECT d.id FROM kindergarten_dogs kd
         JOIN dogs d ON d.id = kd.dog_id
         JOIN kindergarten_members km
           ON km.kindergarten_id = kd.kindergarten_id AND km.user_id = d.owner_id AND km.status = 'approved'
        WHERE kd.kindergarten_id = ? AND d.id = ?`,
      [kindergartenId, dogId]
    );
    if (ok.length === 0) return res.status(400).json({ message: '우리 유치원 반려견만 선택할 수 있습니다.' });
  }

  await db.query(
    `UPDATE dog_photos
        SET dog_id = ?, classify_status = ?, confidence = NULL,
            classified_by = 'teacher', classified_at = NOW()
      WHERE id = ?`,
    [dogId, dogId === null ? 'unknown' : 'done', photoId]
  );
  return res.status(200).json({ message: dogId === null ? '미분류로 바꿨습니다.' : '반려견을 지정했습니다.' });
}

// ---------- POST classify: AI 분류 지금 실행 ----------
async function classify(req, res, me) {
  if (!onlyTeacher(me, res)) return;
  if (!aiServerConfigured()) {
    return res.status(503).json({ message: 'AI 서버가 아직 연결되지 않았습니다. (AI_SERVER_URL 설정 필요)' });
  }

  let result;
  try {
    result = await requestClassification(25000);
  } catch (error) {
    console.error('AI classify failed:', error);
    return res.status(502).json({ message: 'AI 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.' });
  }

  let message;
  if (result.timeout) {
    message = '분류를 시작했어요. 사진이 많아 시간이 걸리니 잠시 후 새로고침해 주세요.';
  } else if (result.dryRun) {
    message = `AI 서버 연결 확인 완료 (시험 모드: 사진 ${result.checked}장 확인, 결과는 저장하지 않음)`;
  } else if (result.checked === 0) {
    message = '분류할 사진이 없습니다.';
  } else {
    message = `AI 분류 완료: 분류 ${result.done}장, 미분류 ${result.unknown}장${result.failed ? `, 오류 ${result.failed}장` : ''}`;
  }
  return res.status(200).json({ message, result });
}

// ---------- POST remove: 사진 삭제 ----------
async function remove(req, res, me, db, kindergartenId) {
  if (!onlyTeacher(me, res)) return;
  const body = readBody(req);
  const [rows] = await db.query(
    'SELECT id, image_url FROM dog_photos WHERE id = ? AND kindergarten_id = ?',
    [Number(body.photoId), kindergartenId]
  );
  if (rows.length === 0) return res.status(404).json({ message: '사진을 찾을 수 없습니다.' });

  await db.query('DELETE FROM dog_photos WHERE id = ?', [rows[0].id]);
  try {
    await deleteObject(rows[0].image_url);
  } catch (error) {
    console.error('R2 delete failed:', error); // DB에서는 지웠으니 화면에는 안 보입니다.
  }
  return res.status(200).json({ message: '사진을 삭제했습니다.' });
}
