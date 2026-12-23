USE sc_25K_DA7_p2_2;

-- ==========================================
-- dog_photos 에 AI 분류 상태 칸 추가
-- 학원 DB에서 이 파일을 한 번만 실행하세요.
--
-- image_url 칸에는 이제 사진 주소가 아니라
-- Cloudflare R2 안의 파일 경로(예: photos/3/2026-12-22/xxxx.jpg)가 들어갑니다.
-- (저장소가 비공개라서, 볼 때마다 서버가 임시 주소를 만들어 줍니다.)
-- ==========================================
ALTER TABLE dog_photos
    ADD COLUMN classify_status ENUM('pending', 'done', 'unknown', 'failed')
        NOT NULL DEFAULT 'pending' AFTER dog_id,      -- 분류 대기 / 완료 / 어느 강아지인지 모름 / 오류
    ADD COLUMN confidence DECIMAL(5,4) NULL AFTER classify_status,   -- AI 확신도 (0 ~ 1)
    ADD COLUMN classified_by ENUM('ai', 'teacher') NULL AFTER confidence,  -- 누가 분류했는지
    ADD COLUMN classified_at TIMESTAMP NULL AFTER classified_by,
    ADD INDEX idx_dog_photos_status (classify_status, created_at);
