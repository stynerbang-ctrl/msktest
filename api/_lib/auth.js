// 로그인 토큰(JWT) 공통 파일
import jwt from 'jsonwebtoken';

function getSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET 환경 변수가 설정되지 않았습니다.');
  }
  return secret;
}

// 로그인 성공 시 발급하는 토큰 (7일 유지)
export function createToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, getSecret(), { expiresIn: '7d' });
}

// 요청 헤더 Authorization: Bearer <토큰> 에서 사용자 정보를 꺼냅니다.
// 토큰이 없거나 틀리면 null을 돌려줍니다.
export function getUserFromRequest(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return null;
  try {
    return jwt.verify(token, getSecret()); // { id, role }
  } catch {
    return null;
  }
}

// DB에서 회원 + 반려견 목록을 읽어 화면에 보낼 모양으로 만듭니다.
// password_hash 는 절대 내보내지 않습니다.
export async function loadUserProfile(db, userId) {
  const [users] = await db.query(
    'SELECT id, role, phone, name, nickname, address, created_at FROM users WHERE id = ?',
    [userId]
  );
  if (users.length === 0) return null;

  const user = users[0];
  let dogs = [];
  if (user.role === 'owner') {
    const [rows] = await db.query(
      'SELECT id, name, breed FROM dogs WHERE owner_id = ? ORDER BY id',
      [userId]
    );
    dogs = rows;
  }

  return {
    id: user.id,
    role: user.role,
    phone: user.phone,
    name: user.name,
    nickname: user.nickname,
    address: user.address,
    dogs
  };
}


// ===== 비밀번호 무차별 대입(여러 번 찍어 보기) 방지 =====
// 틀린 시도를 auth_attempts 테이블에 기록하고, 15분 안에 너무 많이 틀리면 잠시 막습니다.
// (테이블은 database/add_auth_attempts.sql 로 한 번 만들어야 합니다.)
export const LOCK_MINUTES = 15;

// 접속한 사람의 IP (Vercel은 x-forwarded-for 맨 앞에 실제 IP를 넣어 줍니다)
export function clientIp(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req.socket?.remoteAddress || 'unknown';
}

function wrap(error) {
  if (error.code === 'ER_NO_SUCH_TABLE') {
    const e = new Error('auth_attempts 테이블이 없습니다. database/add_auth_attempts.sql 을 먼저 실행해 주세요.');
    e.code = 'NO_ATTEMPTS_TABLE';
    return e;
  }
  return error;
}

// 최근 LOCK_MINUTES분 동안 틀린 횟수가 max 이상이면 true
export async function isLocked(db, kind, subject, max) {
  try {
    const [rows] = await db.query(
      `SELECT COUNT(*) AS n FROM auth_attempts
        WHERE kind = ? AND subject = ? AND created_at > (NOW() - INTERVAL ${LOCK_MINUTES} MINUTE)`,
      [kind, String(subject).slice(0, 100)]
    );
    return Number(rows[0].n) >= max;
  } catch (error) {
    throw wrap(error);
  }
}

export async function recordFailure(db, kind, subject) {
  try {
    await db.query('INSERT INTO auth_attempts (kind, subject) VALUES (?, ?)', [kind, String(subject).slice(0, 100)]);
    // 오래된 기록은 가끔 정리합니다.
    if (Math.random() < 0.05) {
      await db.query('DELETE FROM auth_attempts WHERE created_at < (NOW() - INTERVAL 1 DAY)');
    }
  } catch (error) {
    throw wrap(error);
  }
}
