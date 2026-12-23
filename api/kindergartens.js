// /api/kindergartens  유치원 등록·신청·승인
// Vercel 무료 요금제는 서버 함수(api 파일) 개수에 제한이 있어서
// 유치원 관련 기능을 한 파일에 모으고 ?action= 으로 구분합니다.
//
// GET  ?action=mine       내 유치원 상태 (선생님: 내 유치원 / 보호자: 신청 상태)
// GET  ?action=search&q=  보호자용: 선생님이 등록한 유치원 검색
// GET  ?action=requests   선생님용: 신청 대기 + 승인된 회원 목록
// POST ?action=register   선생님용: 유치원 등록
// POST ?action=join       보호자용: 유치원 등록 신청 (보낼 반려견 선택)
// POST ?action=cancel     보호자용: 대기 중인 신청 취소
// POST ?action=review     선생님용: 승인 / 거부
import { getPool, readBody } from './_lib/db.js';
import { getUserFromRequest } from './_lib/auth.js';

export default async function handler(req, res) {
  const me = getUserFromRequest(req);
  if (!me) {
    return res.status(401).json({ message: '로그인이 필요합니다.' });
  }

  const action = String(req.query.action || '');
  const routes = {
    GET: { mine, search, requests },
    POST: { register, join, cancel, review }
  };
  const fn = routes[req.method]?.[action];
  if (!fn) {
    return res.status(404).json({ message: '알 수 없는 요청입니다.' });
  }

  try {
    return await fn(req, res, me, getPool());
  } catch (error) {
    console.error(`Kindergarten ${action} error:`, error);
    return res.status(500).json({ message: '유치원 처리 중 서버 오류가 발생했습니다.' });
  }
}

// ---------- 공통 함수 ----------
function onlyTeacher(me, res) {
  if (me.role !== 'teacher') {
    res.status(403).json({ message: '유치원 선생님만 사용할 수 있습니다.' });
    return false;
  }
  return true;
}

function onlyOwner(me, res) {
  if (me.role !== 'owner') {
    res.status(403).json({ message: '반려견 보호자만 사용할 수 있습니다.' });
    return false;
  }
  return true;
}

async function getTeacherKindergarten(db, teacherId) {
  const [rows] = await db.query(
    'SELECT id, name, address, lat, lng, dog_size_type FROM kindergartens WHERE teacher_id = ?',
    [teacherId]
  );
  return rows[0] || null;
}

// ---------- GET mine: 내 유치원 상태 ----------
async function mine(req, res, me, db) {
  if (me.role === 'teacher') {
    const kindergarten = await getTeacherKindergarten(db, me.id);
    let pendingCount = 0;
    if (kindergarten) {
      const [[row]] = await db.query(
        "SELECT COUNT(*) AS cnt FROM kindergarten_members WHERE kindergarten_id = ? AND status = 'pending'",
        [kindergarten.id]
      );
      pendingCount = row.cnt;
    }
    return res.status(200).json({ role: 'teacher', kindergarten, pendingCount });
  }

  // 보호자: 가장 최근 신청 1건
  const [rows] = await db.query(
    `SELECT km.id AS member_id, km.status, k.id, k.name, k.address
       FROM kindergarten_members km
       JOIN kindergartens k ON k.id = km.kindergarten_id
      WHERE km.user_id = ?
      ORDER BY km.created_at DESC, km.id DESC
      LIMIT 1`,
    [me.id]
  );

  if (rows.length === 0) {
    return res.status(200).json({ role: 'owner', status: 'none', kindergarten: null, dogs: [] });
  }

  const row = rows[0];
  const [dogs] = await db.query(
    `SELECT d.id, d.name, d.breed
       FROM kindergarten_dogs kd
       JOIN dogs d ON d.id = kd.dog_id
      WHERE kd.kindergarten_id = ? AND d.owner_id = ?
      ORDER BY d.id`,
    [row.id, me.id]
  );

  return res.status(200).json({
    role: 'owner',
    status: row.status, // pending | approved | rejected
    kindergarten: { id: row.id, name: row.name, address: row.address },
    dogs
  });
}

// ---------- GET search: 등록된 유치원 검색 ----------
async function search(req, res, me, db) {
  const q = String(req.query.q || '').trim().slice(0, 50);
  const like = `%${q}%`;
  const [rows] = await db.query(
    `SELECT k.id, k.name, k.address, u.nickname AS teacher_nickname
       FROM kindergartens k
       JOIN users u ON u.id = k.teacher_id
      WHERE k.name LIKE ? OR k.address LIKE ?
      ORDER BY k.name
      LIMIT 20`,
    [like, like]
  );
  return res.status(200).json({ items: rows });
}

// ---------- GET requests: 선생님용 회원 목록 ----------
async function requests(req, res, me, db) {
  if (!onlyTeacher(me, res)) return;
  const kindergarten = await getTeacherKindergarten(db, me.id);
  if (!kindergarten) {
    return res.status(404).json({ message: '먼저 유치원을 등록해 주세요.' });
  }

  const [members] = await db.query(
    `SELECT km.id AS member_id, km.status, km.created_at,
            u.id AS user_id, u.name, u.nickname, u.phone
       FROM kindergarten_members km
       JOIN users u ON u.id = km.user_id
      WHERE km.kindergarten_id = ? AND km.status IN ('pending', 'approved')
      ORDER BY (km.status = 'pending') DESC, km.created_at, km.id`,
    [kindergarten.id]
  );

  const [dogs] = await db.query(
    `SELECT d.id, d.name, d.breed, d.owner_id
       FROM kindergarten_dogs kd
       JOIN dogs d ON d.id = kd.dog_id
      WHERE kd.kindergarten_id = ?
      ORDER BY d.id`,
    [kindergarten.id]
  );

  const items = members.map((m) => ({
    memberId: m.member_id,
    status: m.status,
    createdAt: m.created_at,
    name: m.name,
    nickname: m.nickname,
    phone: m.phone,
    dogs: dogs
      .filter((d) => d.owner_id === m.user_id)
      .map((d) => ({ id: d.id, name: d.name, breed: d.breed }))
  }));

  return res.status(200).json({ items });
}

// ---------- POST register: 선생님 유치원 등록 ----------
async function register(req, res, me, db) {
  if (!onlyTeacher(me, res)) return;
  const body = readBody(req);
  const name = String(body.name || '').trim();
  const address = String(body.address || '').trim();
  const lat = Number.isFinite(Number(body.lat)) && body.lat !== null ? Number(body.lat) : null;
  const lng = Number.isFinite(Number(body.lng)) && body.lng !== null ? Number(body.lng) : null;

  if (!name || name.length > 100) {
    return res.status(400).json({ message: '유치원 이름을 확인해 주세요.' });
  }
  if (!address || address.length > 255) {
    return res.status(400).json({ message: '유치원 주소를 확인해 주세요.' });
  }

  if (await getTeacherKindergarten(db, me.id)) {
    return res.status(409).json({ message: '이미 등록한 유치원이 있습니다. 선생님 한 명당 유치원 하나만 등록할 수 있습니다.' });
  }

  const [same] = await db.query(
    'SELECT id FROM kindergartens WHERE name = ? AND address = ?',
    [name, address]
  );
  if (same.length > 0) {
    return res.status(409).json({ message: '다른 선생님이 이미 등록한 유치원입니다.' });
  }

  try {
    const [result] = await db.query(
      'INSERT INTO kindergartens (teacher_id, name, address, lat, lng) VALUES (?, ?, ?, ?, ?)',
      [me.id, name, address, lat, lng]
    );
    const kindergarten = await getTeacherKindergarten(db, me.id);
    return res.status(201).json({ message: '유치원이 등록되었습니다.', kindergarten, id: result.insertId });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: '이미 등록한 유치원이 있습니다.' });
    }
    throw error;
  }
}

// ---------- POST join: 보호자 등록 신청 ----------
async function join(req, res, me, db) {
  if (!onlyOwner(me, res)) return;
  const body = readBody(req);
  const kindergartenId = Number(body.kindergartenId);
  const dogIds = [...new Set((Array.isArray(body.dogIds) ? body.dogIds : []).map(Number))]
    .filter((n) => Number.isInteger(n) && n > 0);

  if (!Number.isInteger(kindergartenId) || kindergartenId <= 0) {
    return res.status(400).json({ message: '유치원을 선택해 주세요.' });
  }
  if (dogIds.length === 0) {
    return res.status(400).json({ message: '유치원에 보낼 반려견을 한 마리 이상 선택해 주세요.' });
  }

  const [kgs] = await db.query('SELECT id, name FROM kindergartens WHERE id = ?', [kindergartenId]);
  if (kgs.length === 0) {
    return res.status(404).json({ message: '등록되지 않은 유치원입니다.' });
  }

  // 선택한 반려견이 모두 내 반려견인지 확인
  const [myDogs] = await db.query(
    'SELECT id FROM dogs WHERE owner_id = ? AND id IN (?)',
    [me.id, dogIds]
  );
  if (myDogs.length !== dogIds.length) {
    return res.status(400).json({ message: '내 반려견만 선택할 수 있습니다.' });
  }

  // 이미 대기 중이거나 승인된 유치원이 있으면 막기
  const [active] = await db.query(
    "SELECT id FROM kindergarten_members WHERE user_id = ? AND status IN ('pending', 'approved')",
    [me.id]
  );
  if (active.length > 0) {
    return res.status(409).json({ message: '이미 신청했거나 등록된 유치원이 있습니다.' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // 거부됐던 유치원에 다시 신청하면 기존 줄을 pending으로 되돌립니다.
    await conn.query(
      `INSERT INTO kindergarten_members (kindergarten_id, user_id, status)
       VALUES (?, ?, 'pending')
       ON DUPLICATE KEY UPDATE status = 'pending', created_at = CURRENT_TIMESTAMP, reviewed_at = NULL`,
      [kindergartenId, me.id]
    );

    // 이 유치원에 등록된 내 반려견을 지우고, 새로 고른 반려견으로 다시 넣기
    await conn.query(
      `DELETE kd FROM kindergarten_dogs kd
         JOIN dogs d ON d.id = kd.dog_id
        WHERE kd.kindergarten_id = ? AND d.owner_id = ?`,
      [kindergartenId, me.id]
    );
    for (const dogId of dogIds) {
      await conn.query(
        'INSERT INTO kindergarten_dogs (kindergarten_id, dog_id) VALUES (?, ?)',
        [kindergartenId, dogId]
      );
    }

    await conn.commit();
    return res.status(201).json({ message: `'${kgs[0].name}'에 등록 신청을 보냈습니다.` });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

// ---------- POST cancel: 보호자 신청 취소 ----------
async function cancel(req, res, me, db) {
  if (!onlyOwner(me, res)) return;

  const [rows] = await db.query(
    "SELECT id, kindergarten_id FROM kindergarten_members WHERE user_id = ? AND status = 'pending'",
    [me.id]
  );
  if (rows.length === 0) {
    return res.status(404).json({ message: '대기 중인 신청이 없습니다.' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      `DELETE kd FROM kindergarten_dogs kd
         JOIN dogs d ON d.id = kd.dog_id
        WHERE kd.kindergarten_id = ? AND d.owner_id = ?`,
      [rows[0].kindergarten_id, me.id]
    );
    await conn.query('DELETE FROM kindergarten_members WHERE id = ?', [rows[0].id]);
    await conn.commit();
    return res.status(200).json({ message: '신청을 취소했습니다.' });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

// ---------- POST review: 선생님 승인 / 거부 ----------
async function review(req, res, me, db) {
  if (!onlyTeacher(me, res)) return;
  const body = readBody(req);
  const memberId = Number(body.memberId);
  const decision = body.decision; // approve | reject

  if (decision !== 'approve' && decision !== 'reject') {
    return res.status(400).json({ message: '승인 또는 거부를 선택해 주세요.' });
  }

  const kindergarten = await getTeacherKindergarten(db, me.id);
  if (!kindergarten) {
    return res.status(404).json({ message: '먼저 유치원을 등록해 주세요.' });
  }

  // 내 유치원에 온 대기 중인 신청인지 확인 (다른 유치원 신청은 처리 못 하게)
  const [rows] = await db.query(
    "SELECT id, user_id FROM kindergarten_members WHERE id = ? AND kindergarten_id = ? AND status = 'pending'",
    [memberId, kindergarten.id]
  );
  if (rows.length === 0) {
    return res.status(404).json({ message: '처리할 신청을 찾을 수 없습니다.' });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      'UPDATE kindergarten_members SET status = ?, reviewed_at = NOW() WHERE id = ?',
      [decision === 'approve' ? 'approved' : 'rejected', memberId]
    );
    if (decision === 'reject') {
      await conn.query(
        `DELETE kd FROM kindergarten_dogs kd
           JOIN dogs d ON d.id = kd.dog_id
          WHERE kd.kindergarten_id = ? AND d.owner_id = ?`,
        [kindergarten.id, rows[0].user_id]
      );
    }
    await conn.commit();
    return res.status(200).json({
      message: decision === 'approve' ? '승인했습니다.' : '거부했습니다.'
    });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}
