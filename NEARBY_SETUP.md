# 내 주변 시설 검색 기능 배포 안내

## 추가/수정된 파일

- `api/local.js`: NAVER API HUB 지역 검색을 대신 호출하는 Vercel 서버 함수
- `src/pages/MyNearby.jsx`: 현재 위치, 네이버 지도, 시설 마커, 카테고리 필터, 거리순 목록
- `vercel.json`: `/api` 요청을 SPA의 `index.html`로 보내지 않도록 제외

## Vercel 환경 변수

Vercel 프로젝트 Settings > Environment Variables에서 아래 변수를 확인하세요.

| 이름 | 값의 종류 | 사용 위치 |
|---|---|---|
| `VITE_NAVER_MAP_KEY_ID` | Maps 애플리케이션 Client ID | 브라우저 지도 SDK |
| `NAVER_CLIENT_ID` | NAVER API HUB Client ID | 서버 함수 |
| `NAVER_CLIENT_SECRET` | NAVER API HUB Client Secret | 서버 함수 |

`VITE_NAVER_MAP_KEY_ID`에는 Maps 애플리케이션에서 발급한 키를 입력해야 합니다. NAVER API HUB 검색 키와 같은 키라고 가정하면 안 됩니다.

`NAVER_CLIENT_SECRET`에는 `VITE_`를 붙이지 마세요. 브라우저에 노출되면 안 됩니다.

변수를 추가하거나 수정한 뒤에는 Vercel에서 새 배포(Redeploy)를 해야 적용됩니다.

## 네이버 콘솔 설정

Maps 애플리케이션의 Web service URL에 실제 접속 도메인을 등록하세요.

- `https://msktest-two.vercel.app`
- 별도 커스텀 도메인을 사용하는 경우 해당 도메인도 등록

등록한 주소와 실제 접속 주소의 호스트가 일치해야 합니다. `www` 유무나 Preview 배포 주소도 서로 다르게 취급될 수 있습니다.

## 실행 흐름

1. 브라우저가 위치 권한을 요청합니다. 사이트가 HTTPS로 열려 있어야 합니다.
2. NAVER Maps Geocoder로 현재 좌표의 시/구/군을 확인합니다.
3. 각 카테고리별로 `시/구/군 + 검색어`를 `/api/local`에 요청합니다.
4. Vercel 서버 함수가 NAVER API HUB에 인증 헤더를 붙여 요청합니다.
5. 결과 좌표와 현재 지도 중심 사이의 직선거리를 계산해 목록을 정렬합니다.

## 확인 방법

배포 후 `/nearby` 메뉴에 들어가 브라우저 위치 권한을 허용하세요.

- 지도가 보이지 않으면 Maps Client ID, Web service URL, Vercel 환경 변수를 확인하세요.
- `401` 또는 `403`이면 NAVER API HUB 키와 해당 API 사용 신청/권한을 확인하세요.
- `500` 환경 변수 메시지가 나오면 Vercel 변수 이름과 Production 적용 여부를 확인하고 재배포하세요.
- 주변 검색 결과는 지역 검색 API가 반환하는 결과 기준이며, 한 검색어당 최대 5개입니다. 주변 모든 업체를 보장하지 않습니다.
- 거리 표시는 직선거리이며 자동차/도보 이동 경로 거리가 아닙니다.

## 유치원 등록 모달 연동 (추가)

- `src/lib/naverPlaces.js`: 지도 SDK 로드, 현재 위치, 지역명 변환, 거리 계산 등 공통 함수 (내 주변 화면과 공유)
- `src/pages/MyKindergarten.jsx`: '유치원 등록 +' 모달이 열릴 때 `현재 지역 + 애견 유치원`으로 `/api/local`을 호출해 가까운 5곳을 표시
- 위치 권한 거부 시 로그인 정보의 주소(시/군)로 대체하며, API 호출이 모두 실패하면 기존 샘플 3곳을 대신 보여줍니다.
- 내 주변 화면의 '강아지 유치원' 카테고리와 같은 검색어를 쓰므로 두 화면의 결과가 같습니다.
