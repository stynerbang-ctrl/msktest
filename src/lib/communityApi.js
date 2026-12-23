// 커뮤니티 서버(api/community.js) 호출 함수 모음
import { request } from './authApi';

const BASE = '/api/community';
const post = (action, body) =>
  request(`${BASE}?action=${action}`, { method: 'POST', body: JSON.stringify(body) });

// board: 'qna' | 'items'
export const fetchCommunityPosts = (board, page = 1) =>
  request(`${BASE}?action=list&board=${board}&page=${page}`);
export const fetchCommunityPost = (id) => request(`${BASE}?action=detail&id=${id}`);
export const createCommunityPost = (board, title, content, imageKeys) =>
  post('create', { board, title, content, imageKeys });
export const updateCommunityPost = (id, title, content, imageKeys) =>
  post('update', { id, title, content, imageKeys });
export const deleteCommunityPost = (id) => post('remove', { id });
export const addCommunityComment = (postId, content) => post('comment', { postId, content });
export const deleteCommunityComment = (id) => post('removeComment', { id });

// 사진 여러 장을 R2에 올리고, 저장된 경로(key) 목록을 돌려줍니다.
export async function uploadCommunityImages(files) {
  if (files.length === 0) return [];
  const { uploads } = await post('prepareImages', {
    files: files.map((f) => ({ name: f.name, type: f.type, size: f.size }))
  });
  await Promise.all(
    uploads.map(async (u, i) => {
      const res = await fetch(u.uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': u.contentType },
        body: files[i]
      });
      if (!res.ok) throw new Error('사진 업로드에 실패했습니다. 다시 시도해 주세요.');
    })
  );
  return uploads.map((u) => u.key);
}
