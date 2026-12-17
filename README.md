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
   - `NAVER_API_TYPE`: `hub` 또는 `legacy` (선택, 비우면 자동 판별)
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
