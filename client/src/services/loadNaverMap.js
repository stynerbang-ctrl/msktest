import { NAVER_MAP_KEY_ID } from "../config";

let promise = null;

// 지도 스크립트를 한 번만 불러옵니다.
export function loadNaverMap() {
  if (window.naver?.maps) return Promise.resolve(window.naver.maps);
  promise ||= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${NAVER_MAP_KEY_ID}`;
    script.onload = () => (window.naver?.maps ? resolve(window.naver.maps) : reject(new Error("지도 초기화 실패")));
    script.onerror = () => {
      promise = null;
      script.remove();
      reject(new Error("지도 스크립트를 불러오지 못했습니다."));
    };
    document.head.appendChild(script);
  });
  return promise;
}
