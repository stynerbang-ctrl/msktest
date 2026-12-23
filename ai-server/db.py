"""학원 MySQL 연결 (멍세권 Vercel 서버와 같은 DB를 씁니다)"""
import os

import pymysql


def connect():
    """DB에 접속합니다. 요청이 올 때마다 새로 접속하고 끝나면 닫습니다."""
    return pymysql.connect(
        host=os.environ["DB_HOST"],
        port=int(os.environ.get("DB_PORT", 3306)),
        user=os.environ["DB_USER"],
        password=os.environ.get("DB_PASSWORD", ""),
        database=os.environ["DB_NAME"],
        charset="utf8mb4",
        cursorclass=pymysql.cursors.DictCursor,
        autocommit=True,
        connect_timeout=10,
    )


def get_pending_photos(conn, limit=20):
    """AI 분류를 기다리는 사진 (오래된 것부터)"""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT id, kindergarten_id, photo_date, image_url
              FROM dog_photos
             WHERE classify_status = 'pending'
             ORDER BY id
             LIMIT %s
            """,
            (limit,),
        )
        return cur.fetchall()


def get_candidate_dogs(conn, kindergarten_id):
    """사진이 올라온 유치원에 다니는(승인된) 반려견 = AI가 고를 수 있는 후보"""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT d.id, d.name, d.breed
              FROM kindergarten_dogs kd
              JOIN dogs d ON d.id = kd.dog_id
              JOIN kindergarten_members km
                ON km.kindergarten_id = kd.kindergarten_id
               AND km.user_id = d.owner_id
               AND km.status = 'approved'
             WHERE kd.kindergarten_id = %s
             ORDER BY d.id
            """,
            (kindergarten_id,),
        )
        return cur.fetchall()


def save_result(conn, photo_id, dog_id, confidence):
    """분류 결과 저장. 반려견을 못 찾았으면 dog_id=None → 'unknown'(미분류)"""
    status = "done" if dog_id is not None else "unknown"
    with conn.cursor() as cur:
        # 그 사이 선생님이 직접 지정했으면(pending 이 아니면) 덮어쓰지 않습니다.
        cur.execute(
            """
            UPDATE dog_photos
               SET dog_id = %s, classify_status = %s, confidence = %s,
                   classified_by = 'ai', classified_at = NOW()
             WHERE id = %s AND classify_status = 'pending'
            """,
            (dog_id, status, confidence, photo_id),
        )


def mark_failed(conn, photo_id):
    """사진을 열 수 없는 등 오류가 난 사진 → 'failed'"""
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE dog_photos
               SET classify_status = 'failed', classified_by = 'ai', classified_at = NOW()
             WHERE id = %s AND classify_status = 'pending'
            """,
            (photo_id,),
        )
