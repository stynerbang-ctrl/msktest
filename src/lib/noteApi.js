// 반려견별 특이사항 · 소통창 서버(api/notes.js) 호출 함수 모음
import { request } from './authApi';

const BASE = '/api/notes';
const post = (action, body) =>
  request(`${BASE}?action=${action}`, { method: 'POST', body: JSON.stringify(body) });

export const fetchNote = (dogId, date) => request(`${BASE}?action=note&dogId=${dogId}&date=${date}`);
export const saveNote = (dogId, date, content) => post('saveNote', { dogId, date, content });
export const fetchMessages = (dogId, after = 0) =>
  request(`${BASE}?action=messages&dogId=${dogId}&after=${after}`);
export const sendMessage = (dogId, message) => post('send', { dogId, message });
