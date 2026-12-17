// 지도 Client ID는 브라우저에 공개되는 값이며, NCP 콘솔의 "Web 서비스 URL"로 사용처를 제한합니다.
export const NAVER_MAP_KEY_ID = import.meta.env.VITE_NAVER_MAP_KEY_ID || "sp346p2qlm";

export const DEFAULT_REGION = "순천";
export const DEFAULT_COORDS = { lat: 34.9506, lng: 127.4872 };
export const DEFAULT_LOCATION_LABEL = "기본 기준 위치 (전남 순천시)";
