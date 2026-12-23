// 회원가입 / 로그인 / 계정 관리 서버(api/auth) 호출 함수 모음 (한 파일을 ?action= 으로 구분)
const TOKEN_KEY = 'msk_token';

// 회원가입·회원정보 수정에서 같이 쓰는 견종 목록
export const BREEDS = ['골든리트리버', '말티즈', '푸들', '비숑 프리제', '시바이누', '포메라니안', '기타'];

export async function request(url, options = {}) {
  const token = localStorage.getItem(TOKEN_KEY);
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
  });

  let data = {};
  try {
    data = await response.json();
  } catch {
    // 서버가 JSON이 아닌 응답을 준 경우 (예: vite만 켜고 api 서버를 안 켠 경우)
  }

  if (!response.ok) {
    throw new Error(data.message || `서버 요청에 실패했습니다. (${response.status})`);
  }
  return data;
}

export async function signup(form) {
  const data = await request('/api/auth?action=signup', {
    method: 'POST',
    body: JSON.stringify(form)
  });
  localStorage.setItem(TOKEN_KEY, data.token);
  return data.user;
}

export async function login(phone, password) {
  const data = await request('/api/auth?action=login', {
    method: 'POST',
    body: JSON.stringify({ phone, password })
  });
  localStorage.setItem(TOKEN_KEY, data.token);
  return data.user;
}

// 새로고침 시 저장된 토큰으로 로그인 상태 복구
export async function fetchMe() {
  if (!localStorage.getItem(TOKEN_KEY)) return null;
  try {
    const data = await request('/api/auth?action=me');
    return data.user;
  } catch {
    localStorage.removeItem(TOKEN_KEY);
    return null;
  }
}

export function logout() {
  localStorage.removeItem(TOKEN_KEY);
}

// 01012345678 → 010-1234-5678 (화면 표시용)
export function formatPhone(value) {
  const d = String(value || '').replace(/\D/g, '').slice(0, 11);
  if (d.length < 4) return d;
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`;
  if (d.length === 10) return `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}`;
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`;
}

// ---------- 회원정보 수정 · 비밀번호 · 탈퇴 · 찾기 ----------
const ACCOUNT = '/api/auth';

// 회원정보 수정 (보호자는 dogs 도 함께). 수정된 회원 정보를 돌려받습니다.
export async function updateProfile(form) {
  const data = await request(`${ACCOUNT}?action=updateProfile`, {
    method: 'POST',
    body: JSON.stringify(form)
  });
  return data.user;
}

export async function changePassword(currentPassword, newPassword) {
  await request(`${ACCOUNT}?action=changePassword`, {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword })
  });
}

// 탈퇴하면 지워지는 내용 요약
export async function fetchWithdrawPreview() {
  const data = await request(`${ACCOUNT}?action=withdrawPreview`);
  return data.summary;
}

// 회원탈퇴: 성공하면 저장된 로그인 토큰도 지웁니다.
export async function withdraw(password, confirmKindergarten) {
  await request(`${ACCOUNT}?action=withdraw`, {
    method: 'POST',
    body: JSON.stringify({ password, confirmKindergarten })
  });
  localStorage.removeItem(TOKEN_KEY);
}

// 아이디 찾기: 가려진 휴대폰 번호 목록 (예: 010-****-5678)
export async function findId(name, nickname) {
  const data = await request(`${ACCOUNT}?action=findId`, {
    method: 'POST',
    body: JSON.stringify({ name, nickname })
  });
  return data.phones;
}

export async function resetPassword({ phone, name, nickname, newPassword }) {
  await request(`${ACCOUNT}?action=resetPassword`, {
    method: 'POST',
    body: JSON.stringify({ phone, name, nickname, newPassword })
  });
}
