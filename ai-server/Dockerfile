# Cloud Run 에 올릴 파이썬 서버 포장 설명서
FROM python:3.11-slim

# 파이썬 로그가 바로바로 보이게
ENV PYTHONUNBUFFERED=1

WORKDIR /app

# 라이브러리 먼저 설치 (코드만 바뀌면 이 단계는 다시 안 해서 빨라짐)
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# 코드 복사
COPY . .

# Cloud Run 이 정해 주는 PORT(기본 8080)로 서버 실행
CMD exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8080}
