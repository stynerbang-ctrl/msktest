// 유치원 공지사항·행사 게시판 서버(api/posts.js) 호출 함수 모음
import { request } from './authApi';

const BASE = '/api/posts';
const post = (action, body) =>
  request(`${BASE}?action=${action}`, { method: 'POST', body: JSON.stringify(body) });

// type: 'notice' | 'event'
export const fetchPosts = (type) => request(`${BASE}?action=list&type=${type}`);
export const fetchPostDetail = (id) => request(`${BASE}?action=detail&id=${id}`);
export const createPost = (type, title, content, isPinned) =>
  post('create', { type, title, content, isPinned });
export const updatePost = (id, title, content, isPinned) =>
  post('update', { id, title, content, isPinned });
export const deletePost = (id) => post('remove', { id });
export const addComment = (postId, content) => post('comment', { postId, content });
export const deleteComment = (id) => post('removeComment', { id });

// DB 날짜 → 2026.12.21 형식
export function formatDate(value) {
  if (!value) return '';
  const d = new Date(value);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())}`;
}

// DB 날짜 → 12.21 오후 3:05 형식 (댓글용)
export function formatDateTime(value) {
  if (!value) return '';
  const d = new Date(value);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${d.getMonth() + 1}.${d.getDate()} ${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${m}`;
}
