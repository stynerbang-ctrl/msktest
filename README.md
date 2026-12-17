# 멍멍다이어리

React(Vite) 화면 + Node.js API 프로젝트입니다.

## 폴더 구조
```
api/naver/local.js        Vercel 서버리스 함수 (server/ 의 로직을 연결)
server/                   Node.js
  index.js                로컬 개발 서버 (Express)
  handlers/               요청 처리
  services/               네이버 지역 검색 API 호출
client/                   React
  src/App.jsx             상태 관리, 상단바, 하단 탭
  src/pages/              CommunityPage, NearbyPage, NoticePage, AuthPage
  src/pages/community/    그림일기, 육아 QnA, 육아템
  src/components/         모달, 지도, 시설 카드, 아이콘
  src/styles/             페이지별 CSS
  src/data/               예시 데이터, 카테고리
  src/services/, utils/   API 호출, 지도 로더, 거리·감성점수 계산
```

## GitHub에 올리고 Vercel에 배포하기
1. 저장소에서 **기존 루트 `index.html`과 `api/naver/local.js`를 삭제**하고, 이 폴더의 내용 전체를 저장소 루트에 올립니다.
2. Vercel > Settings > Build and Deployment
   - Root Directory: 비워 둠(저장소 루트)
   - Build/Output 설정의 Override는 끔 (`vercel.json` 사용)
   - Node.js Version: 22.x
3. Vercel > Settings > Environment Variables
   - `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET` (필수, Production 선택)
   - `NAVER_API_TYPE`: 기존 설정을 유지하려면 비워두고, NAVER API HUB 인증키를 사용하는 경우 `hub` 또는 `legacy` (선택, 비우면 자동 판별)
   - `VITE_NAVER_MAP_KEY_ID`: 지도 Client ID (선택)
4. 환경 변수를 바꾼 뒤에는 **Redeploy** 해야 적용됩니다.
5. 네이버 클라우드 콘솔 > Maps 애플리케이션: **Dynamic Map** 선택, **Web 서비스 URL**에 Vercel 주소 등록

## 내 컴퓨터에서 실행
```
cp .env.example .env    # 값 입력
npm install
npm run dev             # http://localhost:5173
```
지도를 로컬에서 보려면 Web 서비스 URL에 `http://localhost:5173`도 등록합니다.

## API 오류가 날 때
배포 주소 뒤에 `/api/naver/local?query=순천 동물병원`을 붙여 열면 원인이 `error`에 표시됩니다.
- `환경 변수 ... 설정되지 않았습니다`: 변수 이름/환경 확인 후 Redeploy
- `401`: 키 종류나 값이 다름
- `403`: 해당 애플리케이션에 검색 API 사용 설정이 없음
- `429`: 호출 한도 초과

## 참고
- 그림일기·QnA·공지 등은 메모리에만 저장되어 새로고침하면 초기화됩니다. 로그인도 화면만 있습니다.
- 네이버 지역 검색은 검색어당 최대 5건입니다.


## 지도 이동 기반 주변 매장 검색 추가

내 주변 페이지에서 지도를 드래그하면 지도 상단에 **이 지역에서 검색** 버튼이 나타납니다. 버튼을 눌렀을 때만 이동한 지도 중심 좌표를 기준으로 Reverse Geocoding을 실행하고, 반환된 행정구역명과 선택한 업종/검색어를 네이버 지역검색에 전달합니다. 검색 결과는 지도 마커와 목록에 반영되며, 검색 결과 갱신만으로 지도 중심이 자동으로 재이동하지 않습니다.

### 환경 변수 설정

Vercel 프로젝트의 Settings → Environment Variables에 다음 값을 등록하세요. 로컬에서는 루트 `.env` 파일에 등록합니다.

- `VITE_NAVER_MAP_KEY_ID`: 신규 Maps 상품의 Web Dynamic Map Client ID
- `NAVER_MAPS_CLIENT_ID`: 신규 Maps 상품의 Reverse Geocoding 인증 Client ID
- `NAVER_MAPS_CLIENT_SECRET`: 신규 Maps 상품의 Reverse Geocoding Client Secret
- `NAVER_CLIENT_ID`: NAVER API HUB 지역검색 Client ID
- `NAVER_CLIENT_SECRET`: NAVER API HUB 지역검색 Client Secret
- `NAVER_API_TYPE`: 기존 설정을 유지하려면 비워두고, NAVER API HUB 인증키를 사용하는 경우 `hub`

**중요:** 신규 Maps 상품의 Web Dynamic Map과 Reverse Geocoding, NAVER API HUB 지역검색은 서로 다른 상품/인증 설정입니다. Maps 애플리케이션에는 Web Dynamic Map과 Reverse Geocoding을 신청하고, Web 서비스 URL에는 `localhost`(개발용)와 실제 Vercel 도메인을 등록해야 합니다. Client Secret은 `VITE_` 접두사를 붙이지 말고 서버 환경 변수로만 보관하세요.

### 지역검색 API의 검색 범위 한계

NAVER 지역검색 API는 좌표 반경 검색 API가 아니라 검색어 기반 API이며, 요청당 최대 5개 결과를 반환합니다. 이 프로젝트는 지도 중심 좌표를 Reverse Geocoding으로 행정구역명으로 바꾼 다음 지역명+업종 검색을 수행하고, 결과 좌표를 기준으로 선택한 반경(1km/5km/전체)을 필터링합니다. 따라서 지도 중심 주변의 모든 업체가 반환된다고 보장할 수는 없습니다.
