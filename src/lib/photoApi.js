// 유치원 사진 서버(api/photos.js) 호출 함수 모음
import { request } from './authApi';

const BASE = '/api/photos';
const post = (action, body) =>
  request(`${BASE}?action=${action}`, { method: 'POST', body: JSON.stringify(body) });

export const fetchPhotos = (date) => request(`${BASE}?action=list&date=${date}`);
export const fetchPhotoDates = (month) => request(`${BASE}?action=dates&month=${month}`);
export const fetchKindergartenDogs = () => request(`${BASE}?action=dogs`);
export const assignPhotoDog = (photoId, dogId) => post('assign', { photoId, dogId });
export const deletePhoto = (photoId) => post('remove', { photoId });
export const runAiClassify = () => post('classify', {});

// 선생님: 사진 여러 장 업로드
// 1) 서버에서 R2 임시 업로드 주소 받기 → 2) 브라우저가 R2로 직접 올리기 → 3) 서버에 완료 알리기
export async function uploadPhotos(date, files, onProgress) {
  const { uploads } = await post('prepare', {
    date,
    files: files.map((f) => ({ name: f.name, type: f.type, size: f.size }))
  });

  let done = 0;
  onProgress?.(done, files.length);

  const okKeys = [];
  // 한 번에 3장씩 올리기 (너무 많이 동시에 올리면 느려짐)
  for (let i = 0; i < uploads.length; i += 3) {
    await Promise.all(
      uploads.slice(i, i + 3).map(async (u, j) => {
        try {
          const res = await fetch(u.uploadUrl, {
            method: 'PUT',
            headers: { 'Content-Type': u.contentType },
            body: files[i + j]
          });
          if (res.ok) okKeys.push(u.key);
        } catch {
          // 실패한 사진은 건너뜀 (confirm 에서 실패 수로 알려줌)
        }
        done += 1;
        onProgress?.(done, files.length);
      })
    );
  }

  if (okKeys.length === 0) {
    throw new Error('사진 업로드에 실패했습니다. R2 CORS 설정을 확인해 주세요.');
  }
  return post('confirm', { date, keys: okKeys });
}

// 사진 파일로 저장 ("사진 저장" 버튼)
// 누를 때마다 서버에서 새 내려받기 주소(5분)를 받아서 저장하므로,
// 페이지를 오래 열어 두었어도 저장이 됩니다.
export async function downloadPhoto(photoId) {
  const { url } = await request(`${BASE}?action=download&photoId=${photoId}`);
  const a = document.createElement('a');
  a.href = url;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

// 오늘 날짜 YYYY-MM-DD (한국 시간 기준, 내 컴퓨터 시계)
export function todayString() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
