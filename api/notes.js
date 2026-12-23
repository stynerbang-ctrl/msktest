// /api/notes  반려견별 특이사항 + 선생님·보호자 소통창
//
// GET  ?action=note&dogId=&date=YYYY-MM-DD   그 날짜 특이사항
// POST ?action=saveNote                       선생님: { dogId, date, content } (내용을 비우면 삭제)
// GET  ?action=messages&dogId=&after=         소통창 메시지 (after=마지막 id 이후만)
// POST ?action=send                           { dogId, message }
import { getPool, readBody } from './_lib/db.js';
import { getUserFromRequest } from './_lib/auth.js';

export default async function handler(req, res) {
  const me = getUserFromRequest(req);
  if (!me) return res.status(401).json({ message: '로그인이 필요합니다.' });

  const action = String(req.query.action || '');
  const routes = {
    GET: { note, messages },
    POST: { saveNote, send }
  };
  const fn = routes[req.method]?.[action];
  if (!fn) return res.status(404).json({ message: '알 수 없는 요청입니다.' });

  try {
    const db = getPool();
    const params = req.method === 'GET' ? req.query : readBody(req);
    const dogId = Number(params.dogId);

    // 공통: 이 반려견을 볼 수 있는 사람인지 확인
    const kindergartenId = await checkDogAccess(db, me, dogId);
    if (!kindergartenId) {
      return res.status(403).json({ message: '이 반려견의 정보를 볼 수 없습니다.' });
    }
    return await fn(req, res, me, db, kindergartenId, dogId, params);
  } catch (error) {
    console.error(`Notes ${action} error:`, error);
    return res.status(500).json({ message: '처리 중 서버 오류가 발생했습니다.' });
  }
}

// 선생님: 내 유치원에 다니는(승인된) 반려견
// 보호자: 내 반려견이면서, 승인된 유치원에 등록된 반려견
// 맞으면 유치원 id, 아니면 null
async function checkDogAccess(db, me, dogId) {
  if (!Number.isInteger(dogId) || dogId <= 0) return null;
  const [rows] = await db.query(
    `SELECT kd.kindergarten_id
       FROM kindergarten_dogs kd
       JOIN dogs d ON d.id = kd.dog_id
       JOIN kindergartens k ON k.id = kd.kindergarten_id
       JOIN kindergarten_members km
         ON km.kindergarten_id = kd.kindergarten_id AND km.user_id = d.owner_id AND km.status = 'approved'
      WHERE kd.dog_id = ?
        AND ${me.role === 'teacher' ? 'k.teacher_id = ?' : 'd.owner_id = ?'}
      LIMIT 1`,
    [dogId, me.id]
  );
  return rows[0]?.kindergarten_id || null;
}

const isDate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));

// ---------- GET note ----------
async function note(req, res, me, db, kindergartenId, dogId, params) {
  if (!isDate(params.date)) return res.status(400).json({ message: '날짜를 확인해 주세요.' });
  const [rows] = await db.query(
    `SELECT content, updated_at FROM daily_notes
      WHERE kindergarten_id = ? AND dog_id = ? AND note_date = ?`,
    [kindergartenId, dogId, params.date]
  );
  return res.status(200).json({ note: rows[0] || null });
}

// ---------- POST saveNote ----------
async function saveNote(req, res, me, db, kindergartenId, dogId, params) {
  if (me.role !== 'teacher') {
    return res.status(403).json({ message: '특이사항은 선생님만 작성할 수 있습니다.' });
  }
  if (!isDate(params.date)) return res.status(400).json({ message: '날짜를 확인해 주세요.' });
  const content = String(params.content || '').trim();
  if (content.length > 2000) return res.status(400).json({ message: '특이사항은 2000자 이내로 입력해 주세요.' });

  if (!content) {
    await db.query(
      'DELETE FROM daily_notes WHERE kindergarten_id = ? AND dog_id = ? AND note_date = ?',
      [kindergartenId, dogId, params.date]
    );
    return res.status(200).json({ message: '특이사항을 지웠습니다.' });
  }

  // 같은 반려견·날짜에 이미 있으면 내용만 바꾸기
  await db.query(
    `INSERT INTO daily_notes (kindergarten_id, dog_id, note_date, content)
     VALUES (?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE content = VALUES(content)`,
    [kindergartenId, dogId, params.date, content]
  );
  return res.status(200).json({ message: '특이사항을 저장했습니다.' });
}

// ---------- GET messages ----------
async function messages(req, res, me, db, kindergartenId, dogId, params) {
  const after = Number(params.after) || 0;
  const [rows] = await db.query(
    `SELECT * FROM (
        SELECT m.id, m.message, m.created_at, m.sender_id,
               u.nickname AS sender_nickname, u.role AS sender_role
          FROM diary_messages m
          JOIN users u ON u.id = m.sender_id
         WHERE m.kindergarten_id = ? AND m.dog_id = ? AND m.id > ?
         ORDER BY m.id DESC
         LIMIT 100
     ) recent
     ORDER BY id`,
    [kindergartenId, dogId, after]
  );
  return res.status(200).json({
    items: rows.map((r) => ({ ...r, mine: r.sender_id === me.id }))
  });
}

// ---------- POST send ----------
async function send(req, res, me, db, kindergartenId, dogId, params) {
  const message = String(params.message || '').trim();
  if (!message) return res.status(400).json({ message: '메시지를 입력해 주세요.' });
  if (message.length > 1000) return res.status(400).json({ message: '메시지는 1000자 이내로 입력해 주세요.' });

  const [result] = await db.query(
    'INSERT INTO diary_messages (kindergarten_id, dog_id, sender_id, message) VALUES (?, ?, ?, ?)',
    [kindergartenId, dogId, me.id, message]
  );
  return res.status(201).json({ id: result.insertId });
}
