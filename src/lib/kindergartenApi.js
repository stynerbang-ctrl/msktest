// 유치원 등록·신청·승인 서버(api/kindergartens.js) 호출 함수 모음
import { request } from './authApi';

const BASE = '/api/kindergartens';

// 내 유치원 상태
export const fetchMyKindergarten = () => request(`${BASE}?action=mine`);

// 보호자: 선생님이 등록한 유치원 검색
export const searchKindergartens = (q) =>
  request(`${BASE}?action=search&q=${encodeURIComponent(q || '')}`);

// 선생님: 신청 대기 + 승인 회원 목록
export const fetchMembers = () => request(`${BASE}?action=requests`);

// 선생님: 유치원 등록
export const registerKindergarten = (k) =>
  request(`${BASE}?action=register`, {
    method: 'POST',
    body: JSON.stringify({ name: k.name, address: k.address, lat: k.lat, lng: k.lng })
  });

// 보호자: 등록 신청
export const joinKindergarten = (kindergartenId, dogIds) =>
  request(`${BASE}?action=join`, {
    method: 'POST',
    body: JSON.stringify({ kindergartenId, dogIds })
  });

// 보호자: 대기 중인 신청 취소
export const cancelJoin = () => request(`${BASE}?action=cancel`, { method: 'POST' });

// 선생님: 승인(approve) / 거부(reject)
export const reviewMember = (memberId, decision) =>
  request(`${BASE}?action=review`, {
    method: 'POST',
    body: JSON.stringify({ memberId, decision })
  });
