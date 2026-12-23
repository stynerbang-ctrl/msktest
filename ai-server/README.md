# 멍세권 AI 서버 (Google Cloud Run)

선생님이 올린 사진 중 **분류 대기(`pending`)** 사진을 찾아, 모델로 어느 반려견인지 분류하고 결과를 학원 MySQL에 저장합니다.

```
선생님 사진 업로드 → Vercel(api/photos.js) → 이 서버 POST /classify
                                              ├─ MySQL: pending 사진 찾기 / 결과 저장
                                              └─ R2: 사진 내려받기
```

## 파일

| 파일 | 하는 일 |
|---|---|
| `main.py` | 웹 서버. `POST /classify`(분류 실행), `GET /health`(상태 확인) |
| `classifier.py` | **모델 자리** ← 모델이 준비되면 여기만 채우면 됩니다 |
| `db.py` | MySQL 연결, 대기 사진 찾기, 결과 저장 |
| `storage.py` | R2에서 사진·모델 파일 내려받기 |
| `requirements.txt` | 필요한 파이썬 라이브러리 (모델용 라이브러리 추가) |
| `Dockerfile` | Cloud Run에 올리기 위한 포장 설명서 |
| `env.example.yaml` | 환경 변수 예시 → 복사해서 `env.yaml` 만들기 |

## 시험 모드 (DRY_RUN)

- `DRY_RUN: "true"` 이거나 `classifier.py`의 `MODEL_READY = False` 이면 **DB에 아무것도 쓰지 않고**
  사진을 R2에서 내려받아 열어 보는 것까지만 합니다. (연결 확인용)
- 모델을 넣은 뒤 `MODEL_READY = True`, `DRY_RUN: "false"` 로 바꾸면 실제로 분류 결과를 저장합니다.

| 결과 | dog_photos.classify_status |
|---|---|
| 반려견을 찾음 | `done` (+ dog_id, confidence) |
| 못 찾음 / 확신도 낮음 | `unknown` (미분류) |
| 사진을 열 수 없음 등 오류 | `failed` |

선생님이 이미 직접 지정한 사진(pending 이 아닌 사진)은 덮어쓰지 않습니다.

---

# Cloud Run에 올리기 (처음 한 번)

## 1. gcloud 설치 (Windows)

1. 브라우저에서 **"Google Cloud CLI 설치"** 를 검색해 Google 공식 문서(cloud.google.com/sdk/docs/install)로 갑니다.
2. Windows 설치 파일(`GoogleCloudSDKInstaller.exe`)을 내려받아 실행 → 기본값으로 설치합니다.
3. 설치가 끝나면 **새 터미널**(VS Code 터미널도 새로 열기)에서 확인:
   ```
   gcloud --version
   ```

## 2. 로그인 + 프로젝트 선택

```
gcloud auth login
gcloud config set project 프로젝트ID
gcloud config set run/region asia-northeast3
```
- `프로젝트ID`는 Google Cloud 프로젝트를 만들 때 메모한 값 (예: `mungsekwon-ai-123456`)

## 3. 환경 변수 파일 만들기

`ai-server` 폴더에서 `env.example.yaml` 을 복사 → 이름을 **`env.yaml`** 로 바꾸고 값을 채웁니다.

- DB, R2 값은 Vercel 환경 변수와 같습니다.
- `AI_SECRET`: 새로 만든 긴 랜덤 문자열. 만들기:
  ```
  node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
  ```
- 처음에는 `DRY_RUN: "true"` 그대로 둡니다.

## 4. 배포

터미널에서 `ai-server` 폴더로 이동한 뒤 실행:

```
cd ai-server
gcloud run deploy mungsekwon-ai --source . --region asia-northeast3 --allow-unauthenticated --env-vars-file env.yaml --memory 1Gi --cpu 1 --concurrency 1 --max-instances 1 --timeout 600
```

- 처음에 "Artifact Registry 저장소를 만들까요?" 같은 질문이 나오면 `Y`
- 몇 분 뒤 `Service URL: https://mungsekwon-ai-xxxxx.asia-northeast3.run.app` 이 나오면 성공 → **이 주소를 메모**

| 옵션 | 뜻 |
|---|---|
| `--allow-unauthenticated` | Vercel이 부를 수 있게 공개 주소로 (대신 `AI_SECRET` 이 맞아야만 분류 실행) |
| `--memory 1Gi` | 메모리. 모델을 넣으면 2Gi~4Gi 로 늘립니다 |
| `--concurrency 1 --max-instances 1` | 한 번에 하나씩만 처리 → 같은 사진을 두 번 분류하지 않고, 요금도 안전 |
| `--timeout 600` | 한 번 요청에 최대 10분 |

## 5. 확인

브라우저에서 `Service URL/health` 를 열어 봅니다.
```
{"ok":true,"dryRun":true,"modelReady":false}
```

## 6. Vercel에 연결

Vercel → Settings → Environment Variables 에 2개 추가 (Config, 3개 환경 모두) 후 **Redeploy**:

| Key | Value |
|---|---|
| `AI_SERVER_URL` | 4번에서 메모한 Service URL (끝에 `/` 없이) |
| `AI_SECRET` | `env.yaml` 의 `AI_SECRET` 과 **똑같은 값** |

그다음 선생님 계정 → 사진 탭 → **"분류 대기 사진 AI 분류 실행"** 버튼을 누르면
`AI 서버 연결 확인 완료 (시험 모드: 사진 N장 확인, 결과는 저장하지 않음)` 이 나오면 연결 성공입니다.

---

# 모델을 넣을 때

1. `requirements.txt` 에 모델 라이브러리 추가 (예: `torch`, `torchvision`)
2. 모델 파일을 R2의 `models/` 폴더에 올리기 (Cloudflare R2 화면에서 업로드)
3. `classifier.py` 에서 `load_model()`, `classify()` 채우고 `MODEL_READY = True`
4. `env.yaml` 에서 `DRY_RUN: "false"`
5. 다시 배포 (4번 명령어, 메모리는 `--memory 2Gi` 이상 권장)

# 코드를 고친 뒤 다시 올릴 때

`ai-server` 폴더에서 4번 명령어를 그대로 다시 실행하면 됩니다.

# 오류 확인

Google Cloud 콘솔 → Cloud Run → `mungsekwon-ai` → **로그(Logs)** 탭
