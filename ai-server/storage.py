"""Cloudflare R2 에서 사진(과 나중에 모델 파일)을 가져오기"""
import os

import boto3
from botocore.config import Config

_client = None


def _r2():
    global _client
    if _client is None:
        endpoint = os.environ.get("R2_ENDPOINT") or (
            f"https://{os.environ['R2_ACCOUNT_ID']}.r2.cloudflarestorage.com"
        )
        _client = boto3.client(
            "s3",
            endpoint_url=endpoint,
            aws_access_key_id=os.environ["R2_ACCESS_KEY_ID"],
            aws_secret_access_key=os.environ["R2_SECRET_ACCESS_KEY"],
            region_name="auto",
            config=Config(retries={"max_attempts": 3}),
        )
    return _client


def download_bytes(key):
    """R2 파일을 메모리로 내려받기 (사진용)"""
    obj = _r2().get_object(Bucket=os.environ["R2_BUCKET"], Key=key)
    return obj["Body"].read()


def download_file(key, local_path):
    """R2 파일을 서버 디스크에 내려받기 (모델 파일용, 예: models/dog_classifier.pt)"""
    os.makedirs(os.path.dirname(local_path) or ".", exist_ok=True)
    _r2().download_file(os.environ["R2_BUCKET"], key, local_path)
    return local_path
