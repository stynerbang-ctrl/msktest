# 멍멍다이어리 (Vercel 루트 구조 + MySQL)

Vercel 배포 시 `index.html`, `package.json`, `vite.config.js`가 **저장소 루트(최상위)**에 있어야 바로 인식됩니다. 이 프로젝트는 그 구조로 재정리되어 있습니다.

## 1. VS Code에서 로컬 테스트
```bash
npm install
npm run dev
```
브라우저에서 `http://localhost:5173` 접속

## 2. GitHub 업로드 & Vercel 무료 배포
1. GitHub에서 새 저장소(Repository)를 만듭니다.
2. 이 폴더(`mungsekwon_vercel`) 안의 파일들을 저장소 **최상위(루트)**에 올립니다.
3. Vercel(https://vercel.com)에 로그인 → `Add New > Project` → 방금 올린 GitHub 저장소 선택 → `Deploy` 클릭.
4. 발급된 `https://프로젝트명.vercel.app` 주소를 네이버 개발자센터(네이버 지도 API, 네이버 지역검색 API) 서비스 URL에 등록합니다.

※ `vercel.json`이 포함되어 있어 `/nearby`, `/community`, `/login` 등에서 새로고침해도 404 오류가 나지 않습니다.

## 3. MySQL 테이블 생성
- `database/schema.sql` 파일을 MySQL Workbench에서 열어 실행하면 12개 테이블이 생성됩니다.
