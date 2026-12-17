import { NAVER_MAP_KEY_ID } from "../config";

let promise = null;

// 신규 Maps 상품의 Web Dynamic Map SDK를 한 번만 로드합니다.
export function loadNaverMap() {
  if (window.naver?.maps) return Promise.resolve(window.naver.maps);
  if (!NAVER_MAP_KEY_ID) return Promise.reject(new Error("VITE_NAVER_MAP_KEY_ID 환경 변수가 없습니다."));

  promise ||= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpClientId=${encodeURIComponent(NAVER_MAP_KEY_ID)}`;
    script.async = true;
    script.onload = () => (window.naver?.maps ? resolve(window.naver.maps) : reject(new Error("지도 초기화에 실패했습니다.")));
    script.onerror = () => {
      promise = null;
      script.remove();
      reject(new Error("네이버 Maps SDK를 불러오지 못했습니다. Client ID와 Web 서비스 URL을 확인해주세요."));
    };
    document.head.appendChild(script);
  });
  return promise;
}
