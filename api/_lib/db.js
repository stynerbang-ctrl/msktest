// MySQL 연결 공통 파일
// 폴더 이름이 _(밑줄)로 시작하면 Vercel이 API 주소로 만들지 않습니다.
// 접속 정보는 코드에 직접 쓰지 말고 환경 변수(.env.local / Vercel 설정)에 넣습니다.
import mysql from 'mysql2/promise';

let pool;

export function getPool() {
  if (!pool) {
    const { DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME } = process.env;

    if (!DB_HOST || !DB_USER || !DB_NAME) {
      throw new Error('DB 환경 변수(DB_HOST, DB_USER, DB_PASSWORD, DB_NAME)가 설정되지 않았습니다.');
    }

    pool = mysql.createPool({
      host: DB_HOST,
      port: Number(DB_PORT || 3306),
      user: DB_USER,
      password: DB_PASSWORD,
      database: DB_NAME,
      charset: 'utf8mb4',
      waitForConnections: true,
      connectionLimit: 3, // 서버리스 함수는 여러 개가 동시에 뜰 수 있어서 작게 둡니다.
      connectTimeout: 10000
    });
  }
  return pool;
}

// 전화번호를 숫자만 남겨서 통일합니다. (010-1234-5678 → 01012345678)
export function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

export function isValidPhone(phone) {
  return /^01[016789]\d{7,8}$/.test(phone);
}

// 요청 본문(JSON)을 안전하게 꺼냅니다.
export function readBody(req) {
  if (!req.body) return {};
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  return req.body;
}
