"""
멍세권 AI 서버 (Google Cloud Run)

POST /classify  : '분류 대기' 사진을 찾아 분류하고 결과를 DB에 저장
GET  /health    : 서버가 살아 있는지 확인

Vercel 서버만 부를 수 있도록 요청 헤더 X-AI-Secret 이 AI_SECRET 과 같아야 합니다.
"""
import hmac
import io
import logging
import os
import time

from fastapi import FastAPI, Header, HTTPException
from PIL import Image

import classifier
import db
import storage

logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
log = logging.getLogger("mungsekwon-ai")

app = FastAPI(title="멍세권 AI 서버")

# 한 번 요청에 최대 몇 초 동안 일할지 (Cloud Run 요청 시간 제한보다 짧게)
TIME_LIMIT_SECONDS = int(os.environ.get("TIME_LIMIT_SECONDS", 480))


def dry_run():
    """DRY_RUN=true 이거나 모델이 아직 없으면 DB에 결과를 쓰지 않습니다."""
    return os.environ.get("DRY_RUN", "true").lower() != "false" or not classifier.MODEL_READY


@app.on_event("startup")
def startup():
    classifier.load_model()
    log.info("서버 시작 (DRY_RUN=%s, MODEL_READY=%s)", dry_run(), classifier.MODEL_READY)


@app.get("/health")
def health():
    return {"ok": True, "dryRun": dry_run(), "modelReady": classifier.MODEL_READY}


@app.post("/classify")
def classify_pending(x_ai_secret: str = Header(default="")):
    secret = os.environ.get("AI_SECRET", "")
    if not secret or not hmac.compare_digest(x_ai_secret, secret):
        raise HTTPException(status_code=401, detail="unauthorized")

    started = time.time()
    is_dry = dry_run()
    summary = {"dryRun": is_dry, "checked": 0, "done": 0, "unknown": 0, "failed": 0, "items": []}
    seen = set()  # DRY_RUN 에서는 상태가 안 바뀌므로 같은 사진을 두 번 보지 않게

    conn = db.connect()
    try:
        candidates_cache = {}
        while time.time() - started < TIME_LIMIT_SECONDS:
            photos = [p for p in db.get_pending_photos(conn, limit=20) if p["id"] not in seen]
            if not photos:
                break

            for photo in photos:
                seen.add(photo["id"])
                summary["checked"] += 1
                kg_id = photo["kindergarten_id"]
                if kg_id not in candidates_cache:
                    candidates_cache[kg_id] = db.get_candidate_dogs(conn, kg_id)
                candidates = candidates_cache[kg_id]

                item = {"photoId": photo["id"], "candidates": len(candidates)}
                try:
                    data = storage.download_bytes(photo["image_url"])
                    image = Image.open(io.BytesIO(data)).convert("RGB")
                    item["size"] = f"{image.width}x{image.height}"

                    if is_dry:
                        item["result"] = "dry-run (사진 확인만 함)"
                    else:
                        dog_id, confidence = classifier.classify(image, candidates)
                        db.save_result(conn, photo["id"], dog_id, confidence)
                        item.update(dogId=dog_id, confidence=confidence)
                        summary["done" if dog_id is not None else "unknown"] += 1
                except Exception as error:  # 사진 한 장이 실패해도 나머지는 계속
                    log.exception("photo %s 분류 실패", photo["id"])
                    item["error"] = str(error)[:200]
                    if not is_dry:
                        db.mark_failed(conn, photo["id"])
                        summary["failed"] += 1

                summary["items"].append(item)
                if time.time() - started >= TIME_LIMIT_SECONDS:
                    break
    finally:
        conn.close()

    summary["items"] = summary["items"][:50]  # 응답이 너무 길어지지 않게
    summary["seconds"] = round(time.time() - started, 1)
    log.info("classify 완료: %s", {k: v for k, v in summary.items() if k != "items"})
    return summary
