# 회원가입 / 로그인 (MySQL 연동) 안내

## 추가·수정된 파일

| 파일 | 하는 일 |
|---|---|
| `api/_lib/db.js` | MySQL 연결(커넥션 풀), 전화번호 정리 함수 |
| `api/_lib/auth.js` | 로그인 토큰(JWT) 만들기·확인, 회원+반려견 정보 읽기 |
| `api/auth.js` | 회원가입(`?action=signup`) → `users`, `dogs` 저장 / 로그인(`?action=login`, 휴대폰 번호 + 비밀번호) / 내 정보(`?action=me`, 새로고침해도 로그인 유지) + 아래 "회원정보 수정 · 탈퇴 · 찾기" 기능까지 한 파일 |
| `src/lib/authApi.js` | 화면에서 위 API를 부르는 함수 |
| `src/pages/Login.jsx` | 반려견 여러 마리 추가/삭제, 비밀번호 확인, 오류 표시, 로그아웃 |
| `src/App.jsx` | 진짜 로그인 정보로 `userInfo`/`role` 설정 |
| `.env.example`, `.gitignore` | 환경 변수 예시, 비밀 파일 깃 업로드 방지 |

`database/schema.sql`은 **수정하지 않았습니다.** 기존 `users`, `dogs` 테이블을 그대로 씁니다.

## 저장 방식

- 전화번호는 숫자만 저장합니다. `010-1234-5678` → `01012345678`
- 비밀번호는 bcrypt로 암호화(해시)해서 `password_hash`에 저장합니다. DB를 열어도 원래 비밀번호는 보이지 않습니다.
- 보호자 가입 시 `users` 1줄 + `dogs` 여러 줄을 **트랜잭션**으로 저장합니다. 중간에 실패하면 전부 취소됩니다.
- 로그인에 성공하면 토큰을 브라우저 localStorage(`msk_token`)에 저장합니다.

## 1. 학원 DB에 테이블 만들기

`database/schema.sql`을 MySQL Workbench 등에서 학원 DB에 실행합니다. (이미 만들었다면 생략)

## 2. 환경 변수 설정

`.env.example`을 복사해서 `.env.local`을 만들고 값을 채웁니다.

```
DB_HOST=학원 DB 서버 주소
DB_PORT=포트 (기본 3306)
DB_USER=DB 아이디
DB_PASSWORD=DB 비밀번호
DB_NAME=sc_25K_DA7_p2_2
JWT_SECRET=긴 랜덤 문자열
```

Vercel에도 같은 6개를 **Settings > Environment Variables**에 넣고 **Redeploy** 하세요.
`VITE_`를 붙이면 브라우저에 노출되니 절대 붙이지 마세요.

## 3. 로컬에서 실행하기

`npm run dev`(vite)는 화면만 띄우고 `api/` 폴더는 실행하지 않습니다. API까지 함께 돌리려면:

```
npm install
npx vercel dev
```

처음 한 번 `npx vercel login`, `npx vercel link`가 필요합니다.

## 4. 꼭 확인할 것: Vercel → 학원 DB 접속

Vercel 서버는 학원 밖(해외 클라우드)에 있습니다. 학원 DB 서버가 **외부 접속을 허용해야** 연결됩니다.

- 학원 DB 주소가 외부에서 접속되는 주소인지 (집에서 Workbench로 접속되면 대부분 OK)
- 해당 DB 계정이 외부 접속(`'아이디'@'%'`)을 허용하는지
- 방화벽에서 DB 포트가 열려 있는지

Vercel에서 `회원가입 중 서버 오류`가 뜨면 Vercel 대시보드 **Logs**에서 `Signup error`를 확인하세요.
`ETIMEDOUT`, `ECONNREFUSED`이면 접속 차단, `ER_ACCESS_DENIED_ERROR`이면 아이디/비밀번호 문제입니다.

## 5. 다른 기능에서 로그인 정보 쓰기

유치원·커뮤니티 API를 만들 때 다음처럼 권한을 확인할 수 있습니다.

```js
import { getUserFromRequest } from '../_lib/auth.js';

const me = getUserFromRequest(req); // { id, role } 또는 null
if (!me) return res.status(401).json({ message: '로그인이 필요합니다.' });
if (me.role !== 'teacher') return res.status(403).json({ message: '선생님만 쓸 수 있습니다.' });
```

화면에서 호출할 때는 `Authorization: Bearer <토큰>` 헤더를 붙여야 합니다. (`src/lib/authApi.js`의 `request` 함수 참고)

---

# 회원정보 수정 · 비밀번호 변경 · 회원탈퇴 · 아이디/비밀번호 찾기

## ⚠️ 먼저 할 일: 시도 기록 테이블 추가

학원 DB에서 `database/add_auth_attempts.sql`을 **한 번** 실행하세요.
비밀번호를 여러 번 틀렸을 때 잠시 막기 위한 `auth_attempts` 테이블이 만들어집니다.
(이 테이블이 없으면 아이디/비밀번호 찾기, 비밀번호 변경, 회원탈퇴가 "서버 설정이 끝나지 않았습니다"라고 응답합니다.)

## 추가·수정된 파일

| 파일 | 하는 일 |
|---|---|
| `database/add_auth_attempts.sql` | 틀린 시도를 세는 `auth_attempts` 테이블 |
| `api/auth.js` | 회원가입·로그인·내 정보·회원정보 수정·비밀번호 변경·회원탈퇴·아이디/비밀번호 찾기 (한 파일에 `?action=`으로 구분) |
| `api/_lib/auth.js` | 로그인 토큰 + 틀린 횟수 기록·확인(15분 안에 너무 많이 틀리면 잠금) |
| `src/lib/authApi.js` | 위 API를 부르는 함수, 견종 목록(`BREEDS`) |
| `src/components/AccountModals.jsx` | 회원정보 수정 / 비밀번호 변경 / 회원탈퇴 / 아이디·비밀번호 찾기 팝업 모음 |
| `src/pages/Login.jsx` | 로그인 화면에 찾기 링크, 내 정보 화면에 수정·변경·탈퇴 버튼 |
| `src/App.jsx` | 수정·탈퇴 후 화면의 내 정보 갱신 |
| `.gitignore`, `.env.example` | 비밀 파일(.env.local)·node_modules가 GitHub에 올라가지 않게, 환경 변수 예시 |

### 파일·서버 함수 개수 (Vercel 무료 / GitHub 업로드 제한 대비)

- Vercel 무료(Hobby)는 배포당 서버 함수(`api/` 아래 파일, `_lib` 제외)가 **12개까지**입니다.
  이전 `api/auth/login.js`, `signup.js`, `me.js`를 `api/auth.js` 하나로 합쳐서 **10개 → 7개**입니다.
  (`auth`, `community`, `kindergartens`, `local`, `notes`, `photos`, `posts`)
- 프로젝트 파일은 `node_modules`, `dist`를 빼고 **약 50개**입니다. (`ai-server/` 8개는 Vercel이 아닌 Cloud Run용)
- 새 기능을 더 만들 때는 파일을 늘리지 말고 `api/auth.js`처럼 `?action=` 방식으로 기존 파일에 추가하세요.

## API 정리

| 요청 | 로그인 | 설명 |
|---|---|---|
| `POST /api/auth?action=signup` | 불필요 | 회원가입 |
| `POST /api/auth?action=login` | 불필요 | 로그인 |
| `GET /api/auth?action=me` | 필요 | 내 정보 |
| `POST /api/auth?action=updateProfile` | 필요 | `{ name, nickname, address, dogs? }` 보호자는 `dogs`로 반려견 추가·수정·삭제 |
| `POST /api/auth?action=changePassword` | 필요 | `{ currentPassword, newPassword }` |
| `GET /api/auth?action=withdrawPreview` | 필요 | 탈퇴하면 지워지는 내용 요약 |
| `POST /api/auth?action=withdraw` | 필요 | `{ password, confirmKindergarten }` |
| `POST /api/auth?action=findId` | 불필요 | `{ name, nickname }` → 가려진 휴대폰 번호 (010-****-5678) |
| `POST /api/auth?action=resetPassword` | 불필요 | `{ phone, name, nickname, newPassword }` |

## 규칙

**회원정보 수정**
- 이름·닉네임·주소를 바꿀 수 있습니다. 아이디(휴대폰 번호)는 바꿀 수 없습니다.
- 보호자는 반려견을 추가·수정·삭제할 수 있고, 1마리 이상 남아야 합니다. (최대 10마리)
- 반려견을 삭제하면 그 아이의 특이사항·소통창·그림일기·유치원 등록 정보가 함께 삭제됩니다.
  유치원 사진은 남고 "미분류"로 바뀝니다.
- 내 반려견이 아닌 번호를 보내면 거절하고, 모두 트랜잭션으로 처리해서 중간에 실패하면 아무것도 바뀌지 않습니다.

**아이디 / 비밀번호 찾기**
- 문자 인증이 없어서 **이름 + 닉네임**(비밀번호는 휴대폰 번호까지)이 가입 정보와 같은지로 본인 확인을 합니다.
- 아이디 찾기는 번호 가운데를 가려서 보여줍니다. 없는 번호와 정보가 다른 경우는 같은 메시지를 보여줍니다.
- 틀린 시도는 `auth_attempts`에 기록하고, 15분 안에 같은 IP 10번 / 같은 번호·회원 5번 틀리면 잠깁니다.
- ⚠️ 이름·닉네임은 다른 사람이 알 수도 있는 정보라서, 실제 서비스에서는 문자(SMS) 인증번호나 이메일 인증으로 바꾸는 것을 권장합니다.

**비밀번호 변경 / 회원탈퇴**
- 현재 비밀번호를 다시 입력해야 합니다. 틀린 횟수는 같이 세어서 5번 틀리면 15분간 막습니다.
- 비밀번호를 바꿔도 이미 발급된 로그인 토큰(7일)은 바로 무효가 되지 않습니다. (필요하면 토큰 버전 칸을 추가해야 합니다.)

**회원탈퇴**
- 삭제되는 것: 내 정보, 반려견, 내 커뮤니티 글(사진 포함)과 그 글에 달린 댓글, 내 댓글, 내가 보낸 소통창 메시지·그림일기,
  보호자는 내 반려견이 찍힌 유치원 사진.
- 선생님은 등록한 유치원과 그 안의 모든 기록(회원 신청, 공지·행사, 사진, 특이사항, 소통창)도 함께 삭제되므로
  화면에서 한 번 더 동의해야 합니다.
- 모든 삭제는 트랜잭션 하나로 처리하고, R2 사진 파일은 DB 삭제가 끝난 뒤에 지웁니다. (일부 실패해도 탈퇴는 완료)

---

# 유치원 등록 · 승인 (DB 연동)

## 추가·수정된 파일

| 파일 | 하는 일 |
|---|---|
| `api/kindergartens.js` | 유치원 등록·검색·신청·취소·승인/거부 (한 파일에 `?action=`으로 구분) |
| `src/lib/kindergartenApi.js` | 화면에서 위 API를 부르는 함수 |
| `src/lib/authApi.js` | `request` 함수를 다른 파일에서도 쓰도록 export |
| `src/pages/MyKindergarten.jsx` | 가짜 상태 대신 DB 상태로 동작, 회원 관리 모달 |

> Vercel 무료(Hobby) 요금제는 배포당 서버 함수 개수에 제한이 있어서, 기능마다 파일을 만들지 않고
> 한 파일에 모았습니다. 앞으로 공지사항·사진·커뮤니티도 `api/posts.js`처럼 묶어서 만드는 걸 추천합니다.

## 흐름과 저장되는 테이블

1. **선생님 유치원 등록**: 네이버 검색 결과에서 선택 → `kindergartens` (선생님 1명당 1곳)
2. **보호자 신청**: 선생님이 등록한 유치원만 검색 가능 → 보낼 반려견 선택
   → `kindergarten_members` (status = `pending`) + `kindergarten_dogs`
3. **선생님 승인/거부**: 상단 "회원 관리" → `approved` 또는 `rejected`
   - 거부하면 `kindergarten_dogs`에서 그 보호자의 반려견도 지워집니다.
   - 보호자는 거부된 뒤 다시 신청할 수 있고, 대기 중일 때는 신청을 취소할 수 있습니다.
4. 승인되면 보호자 화면에 공지사항·행사·그림일기·사진 탭이 열립니다.

## API 정리 (모두 로그인 토큰 필요)

| 요청 | 누가 | 설명 |
|---|---|---|
| `GET /api/kindergartens?action=mine` | 모두 | 내 유치원 / 신청 상태 |
| `GET /api/kindergartens?action=search&q=` | 보호자 | 등록된 유치원 검색 |
| `GET /api/kindergartens?action=requests` | 선생님 | 대기·승인 회원 목록 |
| `POST /api/kindergartens?action=register` | 선생님 | 유치원 등록 |
| `POST /api/kindergartens?action=join` | 보호자 | 등록 신청 `{ kindergartenId, dogIds }` |
| `POST /api/kindergartens?action=cancel` | 보호자 | 대기 중 신청 취소 |
| `POST /api/kindergartens?action=review` | 선생님 | `{ memberId, decision: 'approve' \| 'reject' }` |

## 참고

- 로컬(`localhost`)에서는 네이버 지도 키가 등록되지 않아 선생님 등록 목록에 **샘플 유치원 3곳**이 나올 수 있습니다.
  테스트로 샘플을 등록했다면 Workbench에서 `DELETE FROM kindergartens WHERE id = ?;`로 지우면 됩니다.
- 보호자는 한 번에 유치원 한 곳만 신청/등록할 수 있습니다.

---

# 유치원 공지사항 · 행사 게시판 (DB 연동)

## ⚠️ 먼저 할 일: 댓글 테이블 추가

학원 DB에서 `database/add_post_comments.sql`을 **한 번** 실행하세요.
행사 댓글을 저장할 `kindergarten_post_comments` 테이블이 새로 만들어집니다.
(글은 기존 `kindergarten_posts` 테이블을 그대로 씁니다.)

## 추가·수정된 파일

| 파일 | 하는 일 |
|---|---|
| `database/add_post_comments.sql` | 행사 댓글 테이블 생성 |
| `api/posts.js` | 목록·상세·작성·수정·삭제·댓글 작성/삭제 |
| `src/lib/postApi.js` | 화면에서 위 API를 부르는 함수 + 날짜 표시 함수 |
| `src/pages/MyKindergarten.jsx` | 제목만 보이는 목록, 상세 보기 모달, 수정/삭제, 댓글 |

## 권한 (화면뿐 아니라 서버에서도 막습니다)

| 기능 | 선생님 | 승인된 보호자 | 그 외 |
|---|---|---|---|
| 목록·내용 보기 | ✅ | ✅ | ❌ |
| 글 작성·수정·삭제 | ✅ | ❌ | ❌ |
| 행사 댓글 쓰기 | ✅ | ✅ | ❌ |
| 댓글 삭제 | 모든 댓글 | 내 댓글만 | ❌ |

- 공지사항에는 댓글을 달 수 없습니다.
- 글을 삭제하면 달린 댓글도 함께 지워집니다.
- 다른 유치원의 글은 보거나 고칠 수 없습니다.

## API 정리

| 요청 | 설명 |
|---|---|
| `GET /api/posts?action=list&type=notice` (또는 `event`) | 목록 (제목·작성자·날짜·댓글 수) |
| `GET /api/posts?action=detail&id=` | 내용 + 댓글 |
| `POST /api/posts?action=create` | `{ type, title, content, isPinned }` |
| `POST /api/posts?action=update` | `{ id, title, content, isPinned }` |
| `POST /api/posts?action=remove` | `{ id }` |
| `POST /api/posts?action=comment` | `{ postId, content }` |
| `POST /api/posts?action=removeComment` | `{ id }` |

---

# 유치원 사진 (Cloudflare R2 + AI 분류 대기열)

## ⚠️ 먼저 할 일

1. 학원 DB에서 `database/add_photo_classify.sql`을 **한 번** 실행 (dog_photos에 분류 상태 칸 추가)
2. 새 패키지 설치: `npm install` (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`)
3. Vercel 환경 변수 4개: `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`
4. R2 버킷 CORS에 `https://msktest2.vercel.app`, `http://localhost:3000` (GET, PUT) 허용

## 추가·수정된 파일

| 파일 | 하는 일 |
|---|---|
| `database/add_photo_classify.sql` | `classify_status`, `confidence`, `classified_by`, `classified_at` 칸 추가 |
| `api/_lib/r2.js` | R2 연결, 임시 업로드/보기 주소 만들기, 삭제 |
| `api/photos.js` | 업로드 준비·완료, 날짜별 목록, 사진 있는 날짜, 직접 분류, 삭제 |
| `src/lib/photoApi.js` | 화면에서 쓰는 함수 (여러 장 업로드, 사진 저장) |
| `src/pages/MyKindergarten.jsx` | 사진 탭 (선생님 격자 + 분류 상태 / 보호자 슬라이드) |

## 동작 방식

1. 선생님이 날짜를 고르고 사진 여러 장 선택 (한 번에 30장, 한 장 15MB, JPG·PNG·WEBP)
2. 서버가 R2 **임시 업로드 주소**(10분)를 만들어 주고, 브라우저가 R2에 직접 올림
   (Vercel은 요청 크기 제한이 있어서 사진을 서버를 거치지 않고 바로 R2로 보냅니다)
3. 업로드가 끝나면 서버가 R2에 실제로 있는지 확인하고 `dog_photos`에 `pending`(분류 대기)으로 저장
4. **AI(Cloud Run)**가 `pending` 사진을 분류해서 `dog_id`, `classify_status='done'`을 채움 ← 다음 단계
5. 보호자는 `done`이면서 **내 반려견**인 사진만 봄. 사진 주소는 1시간짜리 임시 주소

- 저장소는 비공개이고, 파일 이름은 추측할 수 없는 무작위 이름(`photos/유치원id/날짜/무작위.jpg`)입니다.
- `image_url` 칸에는 주소 대신 R2 파일 경로가 저장됩니다.
- 선생님은 사진을 눌러 반려견을 **직접 지정**하거나(AI 수정용) 미분류로 두거나 삭제할 수 있습니다.

## 분류 상태

| classify_status | 뜻 | 보호자에게 보이나 |
|---|---|---|
| `pending` | AI 분류 대기 | ❌ |
| `done` | 반려견 분류 완료 | ✅ (그 반려견 보호자만) |
| `unknown` | 어느 반려견인지 모름 | ❌ |
| `failed` | 분류 중 오류 | ❌ |

---

# 반려견별 특이사항 · 소통창 (DB 연동)

기존 `daily_notes`, `diary_messages` 테이블을 그대로 씁니다. **DB 작업은 필요 없습니다.**

## 추가·수정된 파일

| 파일 | 하는 일 |
|---|---|
| `api/notes.js` | 특이사항 보기·저장, 소통창 메시지 보기·보내기 |
| `src/lib/noteApi.js` | 화면에서 위 API를 부르는 함수 |
| `src/pages/MyKindergarten.jsx` | 사진 탭 아래 반려견 선택 + 특이사항 + 소통창 |

## 동작 방식

- **특이사항**: 반려견 1마리 · 날짜 1개당 하나. 선생님만 쓰기/수정(내용을 비우고 저장하면 삭제), 보호자는 보기만.
- **소통창**: 반려견 1마리당 대화방 하나(날짜와 상관없이 이어짐). 선생님과 그 반려견 보호자만 참여.
  10초마다 새 메시지를 확인합니다. 최근 100개까지 표시.
- 선생님은 우리 유치원 반려견 중에서, 보호자는 유치원에 보낸 내 반려견 중에서 고릅니다.
- 다른 유치원 반려견, 다른 보호자의 반려견은 서버에서 막습니다.

---

# 커뮤니티 (육아QnA · 육아템) DB 연동

기존 `community_posts`, `community_comments`, `community_post_images` 테이블을 그대로 씁니다.
**DB 작업·패키지 설치는 필요 없습니다.** (사진은 이미 설정한 R2를 같이 씁니다)

## 추가·수정된 파일

| 파일 | 하는 일 |
|---|---|
| `api/community.js` | 목록(20개씩)·상세·작성·수정·삭제·사진 업로드 준비·댓글 작성/삭제 |
| `src/lib/communityApi.js` | 화면에서 쓰는 함수 (사진 여러 장 R2 업로드 포함) |
| `src/pages/Community.jsx` | 제목 목록 + 썸네일, 상세 보기, 글쓰기/수정(사진 5장), 댓글 |

## 권한

| 기능 | 로그인 안 함 | 회원(선생님·보호자) |
|---|---|---|
| 목록·글·사진·댓글 보기 | ✅ | ✅ |
| 글쓰기, 댓글 쓰기 | ❌ (로그인 화면으로) | ✅ |
| 글 수정·삭제 | ❌ | 내 글만 |
| 댓글 삭제 | ❌ | 내 댓글만 |

## 사진

- 글 하나에 최대 5장, 한 장 10MB, JPG·PNG·WEBP
- R2 경로: `community/회원id/무작위.jpg` (다른 사람이 올린 사진 경로는 쓸 수 없게 서버에서 확인)
- 글을 수정하면서 뺀 사진, 글을 삭제할 때의 사진은 R2에서도 지워집니다.

---

# AI 분류 서버 연결 (Google Cloud Run)

파이썬 AI 서버 코드와 배포 방법은 **`ai-server/README.md`** 를 보세요.

## Vercel 쪽 변경

| 파일 | 하는 일 |
|---|---|
| `api/_lib/ai.js` | AI 서버에 "분류해 줘" 요청 (AI_SERVER_URL 이 비어 있으면 아무것도 안 함) |
| `api/photos.js` | 사진 업로드가 끝나면 **자동으로** AI 서버 호출, `?action=classify`(선생님 수동 실행) 추가 |
| `src/pages/MyKindergarten.jsx` | 선생님 사진 탭에 "분류 대기 사진 AI 분류 실행" 버튼 |
| `package.json` | `@vercel/functions` 추가 (응답을 보낸 뒤 뒤에서 AI 서버 호출) |

## Vercel 환경 변수 (AI 서버 배포 후 추가)

- `AI_SERVER_URL` : Cloud Run Service URL
- `AI_SECRET` : AI 서버 env.yaml 의 AI_SECRET 과 같은 값
