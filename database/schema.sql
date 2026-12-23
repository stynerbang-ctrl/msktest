
USE sc_25K_DA7_p2_2;

-- ==========================================
-- 1. 회원 정보
-- ==========================================
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    role ENUM('owner', 'teacher') NOT NULL COMMENT 'owner: 보호자, teacher: 선생님',
    phone VARCHAR(20) NOT NULL UNIQUE COMMENT '로그인 아이디',
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(50) NOT NULL,
    nickname VARCHAR(50) NOT NULL,
    address VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- 2. 반려견 정보
-- ==========================================
CREATE TABLE IF NOT EXISTS dogs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    owner_id INT NOT NULL,
    name VARCHAR(50) NOT NULL,
    breed VARCHAR(50) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (owner_id)
        REFERENCES users(id) ON DELETE CASCADE,

    INDEX idx_dogs_owner (owner_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- 3. 유치원 정보
-- 선생님 한 명당 유치원 하나
-- ==========================================
CREATE TABLE IF NOT EXISTS kindergartens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    teacher_id INT NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    address VARCHAR(255) NOT NULL,
    dog_size_type ENUM('소형견', '중형견', '대형견', '전견종')
        DEFAULT '전견종',
    lat DECIMAL(10, 7),
    lng DECIMAL(10, 7),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (teacher_id)
        REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- 4. 유치원 가입 신청 및 승인
-- ==========================================
CREATE TABLE IF NOT EXISTS kindergarten_members (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kindergarten_id INT NOT NULL,
    user_id INT NOT NULL,
    status ENUM('pending', 'approved', 'rejected')
        DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TIMESTAMP NULL,

    UNIQUE KEY uq_kindergarten_user (kindergarten_id, user_id),

    FOREIGN KEY (kindergarten_id)
        REFERENCES kindergartens(id) ON DELETE CASCADE,

    FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE,

    INDEX idx_member_status (kindergarten_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- 5. 유치원에 등록된 반려견
-- ==========================================
CREATE TABLE IF NOT EXISTS kindergarten_dogs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kindergarten_id INT NOT NULL,
    dog_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    UNIQUE KEY uq_kindergarten_dog (kindergarten_id, dog_id),

    FOREIGN KEY (kindergarten_id)
        REFERENCES kindergartens(id) ON DELETE CASCADE,

    FOREIGN KEY (dog_id)
        REFERENCES dogs(id) ON DELETE CASCADE,

    INDEX idx_kindergarten_dogs (kindergarten_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- 6. 유치원 공지사항 및 행사
-- ==========================================
CREATE TABLE IF NOT EXISTS kindergarten_posts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kindergarten_id INT NOT NULL,
    author_id INT NOT NULL,
    post_type ENUM('notice', 'event') NOT NULL,
    title VARCHAR(150) NOT NULL,
    content TEXT NOT NULL,
    is_pinned TINYINT(1) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (kindergarten_id)
        REFERENCES kindergartens(id) ON DELETE CASCADE,

    FOREIGN KEY (author_id)
        REFERENCES users(id),

    INDEX idx_kindergarten_posts (kindergarten_id, post_type, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- 7. 유치원 반려견 사진
-- AI 분류 전에는 dog_id가 NULL일 수 있음
-- ==========================================
CREATE TABLE IF NOT EXISTS dog_photos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kindergarten_id INT NOT NULL,
    dog_id INT NULL,
    photo_date DATE NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    caption VARCHAR(200),
    uploaded_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (kindergarten_id)
        REFERENCES kindergartens(id) ON DELETE CASCADE,

    FOREIGN KEY (dog_id)
        REFERENCES dogs(id) ON DELETE SET NULL,

    FOREIGN KEY (uploaded_by)
        REFERENCES users(id),

    INDEX idx_dog_photos_date (kindergarten_id, photo_date),
    INDEX idx_dog_photos_dog (dog_id, photo_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- 8. 날짜별 특이사항
-- ==========================================
CREATE TABLE IF NOT EXISTS daily_notes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kindergarten_id INT NOT NULL,
    dog_id INT NOT NULL,
    note_date DATE NOT NULL,
    content TEXT NOT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY uq_dog_date (kindergarten_id, dog_id, note_date),

    FOREIGN KEY (kindergarten_id)
        REFERENCES kindergartens(id) ON DELETE CASCADE,

    FOREIGN KEY (dog_id)
        REFERENCES dogs(id) ON DELETE CASCADE,

    INDEX idx_daily_notes_date (note_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- 9. 선생님과 보호자 채팅
-- ==========================================
CREATE TABLE IF NOT EXISTS diary_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    kindergarten_id INT NOT NULL,
    dog_id INT NOT NULL,
    sender_id INT NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (kindergarten_id)
        REFERENCES kindergartens(id) ON DELETE CASCADE,

    FOREIGN KEY (dog_id)
        REFERENCES dogs(id) ON DELETE CASCADE,

    FOREIGN KEY (sender_id)
        REFERENCES users(id),

    INDEX idx_diary_messages (kindergarten_id, dog_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- 10. 반려견 그림일기
-- ==========================================
CREATE TABLE IF NOT EXISTS picture_diaries (
    id INT AUTO_INCREMENT PRIMARY KEY,
    dog_id INT NOT NULL,
    diary_date DATE NOT NULL,
    source_photo_id INT NULL,
    illustration_url VARCHAR(500),
    keywords VARCHAR(255),
    title VARCHAR(100),
    content TEXT NOT NULL,
    created_by INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    UNIQUE KEY uq_diary_dog_date (dog_id, diary_date),

    FOREIGN KEY (dog_id)
        REFERENCES dogs(id) ON DELETE CASCADE,

    FOREIGN KEY (source_photo_id)
        REFERENCES dog_photos(id) ON DELETE SET NULL,

    FOREIGN KEY (created_by)
        REFERENCES users(id),

    INDEX idx_picture_diaries_date (diary_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- 11. 내 주변 시설 정보
-- ==========================================
CREATE TABLE IF NOT EXISTS places (
    id INT AUTO_INCREMENT PRIMARY KEY,
    naver_place_id VARCHAR(100) UNIQUE,
    name VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL,
    address VARCHAR(255) NOT NULL,
    lat DECIMAL(10, 7) NOT NULL,
    lng DECIMAL(10, 7) NOT NULL,
    sentiment_rating DECIMAL(3, 2) NULL
        COMMENT '감성분석 평균 평점 1.00~5.00',
    review_count INT DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_places_category (category),
    INDEX idx_places_rating (sentiment_rating)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- 12. 주변 시설 후기 및 감성분석 결과
-- ==========================================
CREATE TABLE IF NOT EXISTS place_reviews (
    id INT AUTO_INCREMENT PRIMARY KEY,
    place_id INT NOT NULL,
    review_text TEXT NOT NULL,
    sentiment_score DECIMAL(3, 2) NULL
        COMMENT 'AI 분석 점수 1.00~5.00',
    sentiment_label ENUM('positive', 'neutral', 'negative') NULL,
    source VARCHAR(50),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (place_id)
        REFERENCES places(id) ON DELETE CASCADE,

    INDEX idx_place_reviews (place_id, sentiment_score)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- 13. 커뮤니티 게시글
-- ==========================================
CREATE TABLE IF NOT EXISTS community_posts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    board_type ENUM('qna', 'items') NOT NULL,
    author_id INT NOT NULL,
    title VARCHAR(150) NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (author_id)
        REFERENCES users(id),

    INDEX idx_community_posts (board_type, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- 14. 커뮤니티 댓글
-- ==========================================
CREATE TABLE IF NOT EXISTS community_comments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    post_id INT NOT NULL,
    author_id INT NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    FOREIGN KEY (post_id)
        REFERENCES community_posts(id) ON DELETE CASCADE,

    FOREIGN KEY (author_id)
        REFERENCES users(id),

    INDEX idx_community_comments (post_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- 15. 커뮤니티 게시글 사진
-- ==========================================
CREATE TABLE IF NOT EXISTS community_post_images (
    id INT AUTO_INCREMENT PRIMARY KEY,
    post_id INT NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    sort_order INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (post_id)
        REFERENCES community_posts(id) ON DELETE CASCADE,

    INDEX idx_community_post_images (post_id, sort_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- ==========================================
-- 생성 결과 확인
-- ==========================================
SHOW TABLES;
