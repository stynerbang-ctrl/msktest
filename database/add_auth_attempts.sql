USE sc_25K_DA7_p2_2;

-- ==========================================
-- 17. 인증 시도 기록 (비밀번호 무차별 대입 방지)
-- 아이디/비밀번호 찾기, 비밀번호 변경, 회원탈퇴에서 틀린 횟수를 세어
-- 15분 안에 너무 많이 틀리면 잠시 막습니다.
-- 학원 DB에서 이 파일을 한 번만 실행하세요.
-- ==========================================
CREATE TABLE IF NOT EXISTS auth_attempts (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    kind VARCHAR(20) NOT NULL COMMENT 'find_ip, reset_ip, reset_phone, pw_user',
    subject VARCHAR(100) NOT NULL COMMENT 'IP, 휴대폰 번호, 회원 번호',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    INDEX idx_auth_attempts (kind, subject, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
