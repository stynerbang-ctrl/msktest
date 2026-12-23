// /api/auth  회원가입 · 로그인 · 내 정보 · 회원정보 수정 · 비밀번호 변경 · 회원탈퇴 · 아이디/비밀번호 찾기
// Vercel 무료(Hobby) 요금제는 서버 함수(api 파일) 개수에 제한이 있어서
// 계정 관련 기능을 한 파일에 모으고 ?action= 으로 구분합니다.
//
// 로그인 없이 쓰는 요청
//   POST ?action=signup           회원가입
//   POST ?action=login            로그인 (아이디 = 휴대폰 번호)
//   POST ?action=findId           아이디(휴대폰 번호) 찾기      { name, nickname }
//   POST ?action=resetPassword    비밀번호 재설정  { phone, name, nickname, newPassword }
// 로그인이 필요한 요청
//   GET  ?action=me               저장된 토큰으로 내 정보 다시 불러오기 (새로고침해도 로그인 유지)
//   POST ?action=updateProfile    회원정보 수정  { name, nickname, address, dogs? }
//   POST ?action=changePassword   비밀번호 변경  { currentPassword, newPassword }
//   GET  ?action=withdrawPreview  탈퇴하면 지워지는 내용 미리 보기
//   POST ?action=withdraw         회원탈퇴       { password, confirmKindergarten }
import bcrypt from 'bcryptjs';
import { getPool, normalizePhone, isValidPhone, readBody } from './_lib/db.js';
import { createToken, getUserFromRequest, loadUserProfile, clientIp, isLocked, recordFailure } from './_lib/auth.js';
import { deleteObject } from './_lib/r2.js';

const MAX_TRIES_IP = 10;     // 같은 IP에서 15분 안에 틀릴 수 있는 횟수
const MAX_TRIES_TARGET = 5;  // 같은 휴대폰 번호/회원에 대해 15분 안에 틀릴 수 있는 횟수
const LOCKED_MESSAGE = '시도 횟수가 너무 많습니다. 15분 뒤에 다시 시도해 주세요.';

export default async function handler(req, res) {
  const action = String(req.query?.action || '');
  const routes = {
    GET: { me: [true, getMe], withdrawPreview: [true, withdrawPreview] },
    POST: {
      signup: [false, signup],
      login: [false, login],
      updateProfile: [true, updateProfile],
      changePassword: [true, changePassword],
      withdraw: [true, withdraw],
      findId: [false, findId],
      resetPassword: [false, resetPassword]
    }
  };
  const route = routes[req.method]?.[action];
  if (!route) {
    return res.status(404).json({ message: '알 수 없는 요청입니다.' });
  }

  const [needLogin, fn] = route;
  let me = null;
  if (needLogin) {
    me = getUserFromRequest(req);
    if (!me) {
      return res.status(401).json({ message: '로그인이 필요합니다.' });
    }
  }

  try {
    return await fn(req, res, me, getPool());
  } catch (error) {
    if (error.code === 'NO_ATTEMPTS_TABLE') {
      console.error(error.message);
      return res.status(500).json({ message: '서버 설정이 끝나지 않았습니다. (auth_attempts 테이블 필요)' });
    }
    console.error(`Auth ${action} error:`, error);
    return res.status(500).json({ message: '처리 중 서버 오류가 발생했습니다.' });
  }
}

// ---------- 공통 함수 ----------
function checkNewPassword(password) {
  if (password.length < 8) return '새 비밀번호는 8자 이상으로 입력해 주세요.';
  // bcrypt는 앞 72바이트만 사용하므로 너무 긴 비밀번호는 받지 않습니다.
  if (Buffer.byteLength(password, 'utf8') > 72) return '비밀번호가 너무 깁니다. (영문 기준 72자 이내)';
  return '';
}

function sameText(a, b) {
  return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
}

// 01012345678 → 010-****-5678
function maskPhone(phone) {
  const d = String(phone || '');
  if (d.length === 11) return `${d.slice(0, 3)}-****-${d.slice(7)}`;
  return `${d.slice(0, 3)}-***-${d.slice(6)}`;
}

// 로그인한 본인의 비밀번호를 확인합니다. 틀리면 횟수를 세고, 많이 틀리면 잠시 막습니다.
// 통과하면 null, 아니면 { status, message } 를 돌려줍니다.
async function verifyOwnPassword(db, userId, passwordHash, password) {
  if (await isLocked(db, 'pw_user', userId, MAX_TRIES_TARGET)) {
    return { status: 429, message: LOCKED_MESSAGE };
  }
  if (!password) {
    return { status: 400, message: '비밀번호를 입력해 주세요.' };
  }
  if (!(await bcrypt.compare(password, passwordHash))) {
    await recordFailure(db, 'pw_user', userId);
    return { status: 403, message: '비밀번호가 올바르지 않습니다.' };
  }
  return null;
}

async function getAccount(db, userId) {
  const [rows] = await db.query('SELECT id, role, password_hash FROM users WHERE id = ?', [userId]);
  return rows[0] || null;
}

// =====================================================================
// 회원가입
// 보호자(owner): users 1줄 + dogs 여러 줄을 한 번에(트랜잭션) 저장
// 선생님(teacher): users 1줄만 저장
// =====================================================================
async function signup(req, res, _me, db) {
  const body = readBody(req);
  const role = body.role;
  const phone = normalizePhone(body.phone);
  const password = String(body.password || '');
  const name = String(body.name || '').trim();
  const nickname = String(body.nickname || '').trim();
  const address = String(body.address || '').trim();
  const dogs = Array.isArray(body.dogs) ? body.dogs : [];

  // ---------- 1. 입력값 검사 ----------
  if (role !== 'owner' && role !== 'teacher') {
    return res.status(400).json({ message: '회원 유형을 선택해 주세요.' });
  }
  if (!isValidPhone(phone)) {
    return res.status(400).json({ message: '휴대폰 번호를 정확히 입력해 주세요. (예: 010-1234-5678)' });
  }
  if (password.length < 8) {
    return res.status(400).json({ message: '비밀번호는 8자 이상으로 입력해 주세요.' });
  }
  if (!name || name.length > 50) {
    return res.status(400).json({ message: '이름을 입력해 주세요.' });
  }
  if (!nickname || nickname.length > 50) {
    return res.status(400).json({ message: '닉네임을 입력해 주세요.' });
  }
  if (!address || address.length > 255) {
    return res.status(400).json({ message: '주소를 입력해 주세요.' });
  }

  // 보호자는 반려견을 1마리 이상 등록해야 합니다.
  const cleanDogs = dogs
    .map((d) => ({
      name: String(d?.name || '').trim(),
      breed: String(d?.breed || '').trim()
    }))
    .filter((d) => d.name);

  if (role === 'owner') {
    if (cleanDogs.length === 0) {
      return res.status(400).json({ message: '반려견을 한 마리 이상 등록해 주세요.' });
    }
    if (cleanDogs.length > 10) {
      return res.status(400).json({ message: '반려견은 한 번에 10마리까지 등록할 수 있습니다.' });
    }
    const bad = cleanDogs.find((d) => d.name.length > 50 || !d.breed || d.breed.length > 50);
    if (bad) {
      return res.status(400).json({ message: '반려견 이름과 견종을 확인해 주세요.' });
    }
  }

  // ---------- 2. DB 저장 ----------
  let conn;
  try {
    // 같은 전화번호로 가입한 사람이 있는지 먼저 확인
    const [exists] = await db.query('SELECT id FROM users WHERE phone = ?', [phone]);
    if (exists.length > 0) {
      return res.status(409).json({ message: '이미 가입된 휴대폰 번호입니다.' });
    }

    // 비밀번호는 그대로 저장하지 않고 암호화(해시)해서 저장합니다.
    const passwordHash = await bcrypt.hash(password, 10);

    conn = await db.getConnection();
    await conn.beginTransaction();

    const [result] = await conn.query(
      `INSERT INTO users (role, phone, password_hash, name, nickname, address)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [role, phone, passwordHash, name, nickname, address]
    );
    const userId = result.insertId;

    if (role === 'owner') {
      for (const dog of cleanDogs) {
        await conn.query(
          'INSERT INTO dogs (owner_id, name, breed) VALUES (?, ?, ?)',
          [userId, dog.name, dog.breed]
        );
      }
    }

    await conn.commit();

    const user = await loadUserProfile(db, userId);
    const token = createToken(user);
    return res.status(201).json({ message: '회원가입이 완료되었습니다.', token, user });
  } catch (error) {
    if (conn) {
      try { await conn.rollback(); } catch { /* 무시 */ }
    }
    // 거의 동시에 같은 번호로 가입한 경우 (UNIQUE 제약 위반)
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ message: '이미 가입된 휴대폰 번호입니다.' });
    }
    console.error('Signup error:', error);
    return res.status(500).json({ message: '회원가입 중 서버 오류가 발생했습니다.' });
  } finally {
    if (conn) conn.release();
  }
}

// =====================================================================
// 로그인 (아이디 = 휴대폰 번호)
// =====================================================================
async function login(req, res, _me, db) {
  const body = readBody(req);
  const phone = normalizePhone(body.phone);
  const password = String(body.password || '');

  if (!phone || !password) {
    return res.status(400).json({ message: '휴대폰 번호와 비밀번호를 입력해 주세요.' });
  }

  try {
    const [rows] = await db.query('SELECT id, password_hash FROM users WHERE phone = ?', [phone]);

    // 번호가 없을 때와 비밀번호가 틀렸을 때 같은 메시지를 보여줍니다.
    // (어떤 번호가 가입돼 있는지 남이 알아낼 수 없게)
    const ok = rows.length > 0 && (await bcrypt.compare(password, rows[0].password_hash));
    if (!ok) {
      return res.status(401).json({ message: '휴대폰 번호 또는 비밀번호가 올바르지 않습니다.' });
    }

    const user = await loadUserProfile(db, rows[0].id);
    const token = createToken(user);
    return res.status(200).json({ message: '로그인되었습니다.', token, user });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ message: '로그인 중 서버 오류가 발생했습니다.' });
  }
}

// =====================================================================
// 내 정보 (새로고침해도 로그인이 유지되게 할 때 사용)
// 나중에 유치원·커뮤니티 API에서도 getUserFromRequest(req)로 권한(선생님/보호자)을 확인하면 됩니다.
// =====================================================================
async function getMe(_req, res, me, db) {
  try {
    const user = await loadUserProfile(db, me.id);
    if (!user) {
      return res.status(401).json({ message: '회원 정보를 찾을 수 없습니다.' });
    }
    return res.status(200).json({ user });
  } catch (error) {
    console.error('Me error:', error);
    return res.status(500).json({ message: '회원 정보를 불러오는 중 오류가 발생했습니다.' });
  }
}

// =====================================================================
// 회원정보 수정
// =====================================================================
async function updateProfile(req, res, me, db) {
  const body = readBody(req);
  const name = String(body.name || '').trim();
  const nickname = String(body.nickname || '').trim();
  const address = String(body.address || '').trim();

  if (!name || name.length > 50) {
    return res.status(400).json({ message: '이름을 입력해 주세요. (50자 이내)' });
  }
  if (!nickname || nickname.length > 50) {
    return res.status(400).json({ message: '닉네임을 입력해 주세요. (50자 이내)' });
  }
  if (!address || address.length > 255) {
    return res.status(400).json({ message: '주소를 입력해 주세요. (255자 이내)' });
  }

  // 보호자만 반려견을 수정합니다. dogs 를 보내지 않으면 반려견은 그대로 둡니다.
  let dogs = null;
  if (Array.isArray(body.dogs)) {
    dogs = body.dogs.map((d) => ({
      id: d?.id ? Number(d.id) : null,
      name: String(d?.name || '').trim(),
      breed: String(d?.breed || '').trim()
    }));
    if (dogs.length < 1) {
      return res.status(400).json({ message: '반려견은 한 마리 이상 있어야 합니다.' });
    }
    if (dogs.length > 10) {
      return res.status(400).json({ message: '반려견은 10마리까지 등록할 수 있습니다.' });
    }
    if (dogs.some((d) => !d.name || d.name.length > 50 || !d.breed || d.breed.length > 50)) {
      return res.status(400).json({ message: '반려견 이름과 견종을 확인해 주세요.' });
    }
    const ids = dogs.filter((d) => d.id).map((d) => d.id);
    if (ids.some((id) => !Number.isInteger(id) || id < 1) || new Set(ids).size !== ids.length) {
      return res.status(400).json({ message: '반려견 정보가 올바르지 않습니다.' });
    }
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [locked] = await conn.query('SELECT id, role FROM users WHERE id = ? FOR UPDATE', [me.id]);
    if (locked.length === 0) {
      await conn.rollback();
      return res.status(401).json({ message: '회원 정보를 찾을 수 없습니다.' });
    }

    await conn.query('UPDATE users SET name = ?, nickname = ?, address = ? WHERE id = ?', [
      name, nickname, address, me.id
    ]);

    if (locked[0].role === 'owner' && dogs) {
      const [current] = await conn.query('SELECT id FROM dogs WHERE owner_id = ?', [me.id]);
      const currentIds = new Set(current.map((r) => r.id));

      // 남의 반려견 번호를 보내면 거절합니다.
      if (dogs.some((d) => d.id && !currentIds.has(d.id))) {
        await conn.rollback();
        return res.status(403).json({ message: '내 반려견만 수정할 수 있습니다.' });
      }

      const keepIds = new Set(dogs.filter((d) => d.id).map((d) => d.id));
      for (const dogId of currentIds) {
        // 빠진 반려견은 삭제 (특이사항·소통창·그림일기·유치원 등록 정보도 함께 삭제됨)
        if (!keepIds.has(dogId)) {
          await conn.query('DELETE FROM dogs WHERE id = ? AND owner_id = ?', [dogId, me.id]);
        }
      }
      for (const dog of dogs) {
        if (dog.id) {
          await conn.query('UPDATE dogs SET name = ?, breed = ? WHERE id = ? AND owner_id = ?', [
            dog.name, dog.breed, dog.id, me.id
          ]);
        } else {
          await conn.query('INSERT INTO dogs (owner_id, name, breed) VALUES (?, ?, ?)', [
            me.id, dog.name, dog.breed
          ]);
        }
      }
    }

    await conn.commit();
  } catch (error) {
    try { await conn.rollback(); } catch { /* 무시 */ }
    throw error;
  } finally {
    conn.release();
  }

  const user = await loadUserProfile(db, me.id);
  return res.status(200).json({ message: '회원정보가 수정되었습니다.', user });
}

// =====================================================================
// 비밀번호 변경 (로그인한 상태에서 현재 비밀번호 확인 후)
// =====================================================================
async function changePassword(req, res, me, db) {
  const body = readBody(req);
  const currentPassword = String(body.currentPassword || '');
  const newPassword = String(body.newPassword || '');

  const account = await getAccount(db, me.id);
  if (!account) {
    return res.status(401).json({ message: '회원 정보를 찾을 수 없습니다.' });
  }

  const bad = await verifyOwnPassword(db, account.id, account.password_hash, currentPassword);
  if (bad) return res.status(bad.status).json({ message: bad.message });

  const problem = checkNewPassword(newPassword);
  if (problem) return res.status(400).json({ message: problem });
  if (newPassword === currentPassword) {
    return res.status(400).json({ message: '현재 비밀번호와 다른 비밀번호를 입력해 주세요.' });
  }

  const hash = await bcrypt.hash(newPassword, 10);
  await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, account.id]);
  return res.status(200).json({ message: '비밀번호가 변경되었습니다.' });
}

// =====================================================================
// 아이디 찾기: 이름 + 닉네임이 맞으면 가려진 휴대폰 번호를 알려 줍니다.
// (아이디가 휴대폰 번호라서, 가운데 네 자리를 가려서 보여줍니다.)
// =====================================================================
async function findId(req, res, _me, db) {
  const body = readBody(req);
  const name = String(body.name || '').trim();
  const nickname = String(body.nickname || '').trim();
  if (!name || !nickname) {
    return res.status(400).json({ message: '이름과 닉네임을 입력해 주세요.' });
  }

  const ip = clientIp(req);
  if (await isLocked(db, 'find_ip', ip, MAX_TRIES_IP)) {
    return res.status(429).json({ message: LOCKED_MESSAGE });
  }

  const [rows] = await db.query('SELECT phone, name, nickname FROM users WHERE name = ? AND nickname = ? LIMIT 5', [
    name, nickname
  ]);
  const matched = rows.filter((r) => sameText(r.name, name) && sameText(r.nickname, nickname));

  if (matched.length === 0) {
    await recordFailure(db, 'find_ip', ip);
    return res.status(404).json({ message: '입력하신 정보와 일치하는 회원이 없습니다.' });
  }
  return res.status(200).json({ phones: matched.map((r) => maskPhone(r.phone)) });
}

// =====================================================================
// 비밀번호 재설정: 휴대폰 번호 + 이름 + 닉네임이 모두 맞으면 새 비밀번호로 바꿉니다.
// 문자 인증이 없는 대신, 틀린 시도를 세어서 15분간 막습니다.
// =====================================================================
async function resetPassword(req, res, _me, db) {
  const body = readBody(req);
  const phone = normalizePhone(body.phone);
  const name = String(body.name || '').trim();
  const nickname = String(body.nickname || '').trim();
  const newPassword = String(body.newPassword || '');

  if (!isValidPhone(phone)) {
    return res.status(400).json({ message: '휴대폰 번호를 정확히 입력해 주세요. (예: 010-1234-5678)' });
  }
  if (!name || !nickname) {
    return res.status(400).json({ message: '이름과 닉네임을 입력해 주세요.' });
  }
  const problem = checkNewPassword(newPassword);
  if (problem) return res.status(400).json({ message: problem });

  const ip = clientIp(req);
  if ((await isLocked(db, 'reset_ip', ip, MAX_TRIES_IP)) || (await isLocked(db, 'reset_phone', phone, MAX_TRIES_TARGET))) {
    return res.status(429).json({ message: LOCKED_MESSAGE });
  }

  const [rows] = await db.query('SELECT id, name, nickname FROM users WHERE phone = ?', [phone]);
  const user = rows[0];
  // 번호가 없을 때와 정보가 다를 때 같은 메시지를 보여줍니다. (가입 여부를 알아내지 못하게)
  if (!user || !sameText(user.name, name) || !sameText(user.nickname, nickname)) {
    await recordFailure(db, 'reset_ip', ip);
    await recordFailure(db, 'reset_phone', phone);
    return res.status(400).json({ message: '입력하신 정보와 일치하는 회원이 없습니다.' });
  }

  const hash = await bcrypt.hash(newPassword, 10);
  await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, user.id]);
  return res.status(200).json({ message: '비밀번호가 재설정되었습니다. 새 비밀번호로 로그인해 주세요.' });
}

// =====================================================================
// 회원탈퇴
// 규칙
// - 로그인한 본인만, 비밀번호를 다시 입력해야 탈퇴할 수 있습니다.
// - 선생님이 등록한 유치원이 있으면 유치원과 그 안의 모든 기록(회원 신청, 공지, 사진, 특이사항, 소통창)도
//   함께 지워지므로 confirmKindergarten: true 를 보내야 합니다. (화면에서 한 번 더 확인)
// - 모든 삭제는 트랜잭션 하나로 처리합니다. 중간에 실패하면 아무것도 지워지지 않습니다.
// - R2(사진 저장소) 파일은 DB 삭제가 끝난 뒤에 지웁니다. 일부 실패해도 탈퇴 자체는 완료됩니다.
// =====================================================================
async function count(db, sql, params) {
  const [rows] = await db.query(sql, params);
  return Number(rows[0].n);
}

// 탈퇴하면 사라지는 내용 요약 (화면 안내용)
async function buildSummary(db, userId, role) {
  const summary = {
    role,
    dogs: 0,
    dogPhotos: 0,
    communityPosts: await count(db, 'SELECT COUNT(*) AS n FROM community_posts WHERE author_id = ?', [userId]),
    communityComments: await count(db, 'SELECT COUNT(*) AS n FROM community_comments WHERE author_id = ?', [userId]),
    kindergarten: null
  };

  if (role === 'owner') {
    summary.dogs = await count(db, 'SELECT COUNT(*) AS n FROM dogs WHERE owner_id = ?', [userId]);
    summary.dogPhotos = await count(
      db,
      'SELECT COUNT(*) AS n FROM dog_photos WHERE dog_id IN (SELECT id FROM dogs WHERE owner_id = ?)',
      [userId]
    );
  }

  if (role === 'teacher') {
    const [kgs] = await db.query('SELECT id, name FROM kindergartens WHERE teacher_id = ?', [userId]);
    if (kgs.length > 0) {
      const kg = kgs[0];
      summary.kindergarten = {
        name: kg.name,
        approvedMembers: await count(
          db,
          "SELECT COUNT(*) AS n FROM kindergarten_members WHERE kindergarten_id = ? AND status = 'approved'",
          [kg.id]
        ),
        pendingMembers: await count(
          db,
          "SELECT COUNT(*) AS n FROM kindergarten_members WHERE kindergarten_id = ? AND status = 'pending'",
          [kg.id]
        ),
        photos: await count(db, 'SELECT COUNT(*) AS n FROM dog_photos WHERE kindergarten_id = ?', [kg.id]),
        posts: await count(db, 'SELECT COUNT(*) AS n FROM kindergarten_posts WHERE kindergarten_id = ?', [kg.id])
      };
    }
  }

  return summary;
}

// R2 파일 삭제 (실패해도 계속 진행)
async function deleteR2Files(keys) {
  let deleted = 0;
  const unique = [...new Set(keys.filter(Boolean))];
  for (let i = 0; i < unique.length; i += 10) {
    const results = await Promise.allSettled(unique.slice(i, i + 10).map((k) => Promise.resolve().then(() => deleteObject(k))));
    results.forEach((r, idx) => {
      if (r.status === 'fulfilled') deleted += 1;
      else console.error('R2 delete failed:', unique[i + idx], r.reason);
    });
  }
  return deleted;
}

async function withdrawPreview(_req, res, me, db) {
  const account = await getAccount(db, me.id);
  if (!account) {
    return res.status(401).json({ message: '회원 정보를 찾을 수 없습니다.' });
  }
  return res.status(200).json({ summary: await buildSummary(db, account.id, account.role) });
}

async function withdraw(req, res, me, db) {
  const body = readBody(req);

  // 토큰이 아니라 DB에 저장된 값을 기준으로 판단합니다.
  const user = await getAccount(db, me.id);
  if (!user) {
    return res.status(401).json({ message: '회원 정보를 찾을 수 없습니다.' });
  }

  const bad = await verifyOwnPassword(db, user.id, user.password_hash, String(body.password || ''));
  if (bad) return res.status(bad.status).json({ message: bad.message });

  if (user.role === 'teacher') {
    const [kgs] = await db.query('SELECT id FROM kindergartens WHERE teacher_id = ?', [user.id]);
    if (kgs.length > 0 && body.confirmKindergarten !== true) {
      return res.status(409).json({
        message: '등록한 유치원과 모든 기록이 함께 삭제됩니다. 안내를 확인하고 동의해 주세요.'
      });
    }
  }

  const r2Keys = [];
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // 같은 시점에 두 번 눌러도 한 번만 처리되도록 회원 행을 잠급니다.
    const [locked] = await conn.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [user.id]);
    if (locked.length === 0) {
      await conn.rollback();
      return res.status(401).json({ message: '이미 탈퇴 처리된 회원입니다.' });
    }

    // 1) 내가 보낸 소통창 메시지, 내가 만든 그림일기
    await conn.query('DELETE FROM diary_messages WHERE sender_id = ?', [user.id]);
    await conn.query('DELETE FROM picture_diaries WHERE created_by = ?', [user.id]);

    // 2) 커뮤니티: 내 댓글, 내 글(사진 포함). 내 글에 달린 다른 사람 댓글도 글과 함께 지워집니다.
    const [commImages] = await conn.query(
      `SELECT i.image_url FROM community_post_images i
         JOIN community_posts p ON p.id = i.post_id
        WHERE p.author_id = ?`,
      [user.id]
    );
    commImages.forEach((r) => r2Keys.push(r.image_url));
    await conn.query('DELETE FROM community_comments WHERE author_id = ?', [user.id]);
    await conn.query('DELETE FROM community_posts WHERE author_id = ?', [user.id]);

    // 3) 선생님: 유치원 삭제 (회원 신청, 공지·행사·댓글, 사진, 특이사항, 소통창이 함께 삭제됨)
    if (user.role === 'teacher') {
      const [photos] = await conn.query(
        `SELECT p.image_url FROM dog_photos p
           JOIN kindergartens k ON k.id = p.kindergarten_id
          WHERE k.teacher_id = ?`,
        [user.id]
      );
      photos.forEach((r) => r2Keys.push(r.image_url));
      await conn.query('DELETE FROM kindergartens WHERE teacher_id = ?', [user.id]);
    }

    // 4) 보호자: 내 반려견이 찍힌 사진 삭제 (안 지우면 주인 없는 사진으로 남습니다)
    if (user.role === 'owner') {
      const [dogPhotos] = await conn.query(
        'SELECT image_url FROM dog_photos WHERE dog_id IN (SELECT id FROM dogs WHERE owner_id = ?)',
        [user.id]
      );
      dogPhotos.forEach((r) => r2Keys.push(r.image_url));
      await conn.query('DELETE FROM dog_photos WHERE dog_id IN (SELECT id FROM dogs WHERE owner_id = ?)', [user.id]);
    }

    // 5) 회원 삭제 (반려견, 유치원 가입 신청, 행사 댓글 등은 DB 설정에 따라 함께 삭제됨)
    await conn.query('DELETE FROM users WHERE id = ?', [user.id]);

    await conn.commit();
  } catch (error) {
    try { await conn.rollback(); } catch { /* 무시 */ }
    if (error.code === 'ER_ROW_IS_REFERENCED_2' || error.code === 'ER_ROW_IS_REFERENCED') {
      console.error('Withdraw FK error:', error);
      return res.status(409).json({ message: '다른 기록과 연결되어 있어 탈퇴할 수 없습니다. 관리자에게 문의해 주세요.' });
    }
    throw error;
  } finally {
    conn.release();
  }

  // DB에서는 이미 지워졌으니, 저장소 파일 삭제 결과와 상관없이 탈퇴는 성공입니다.
  let removedFiles = 0;
  try {
    removedFiles = await deleteR2Files(r2Keys);
  } catch (error) {
    console.error('R2 cleanup error:', error);
  }

  return res.status(200).json({ message: '회원탈퇴가 완료되었습니다.', removedFiles });
}
