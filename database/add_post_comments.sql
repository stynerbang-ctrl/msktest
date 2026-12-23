USE sc_25K_DA7_p2_2;

-- ==========================================
-- 16. 유치원 행사 게시글 댓글
-- (공지사항은 댓글 없음, 행사 글에만 사용)
-- 학원 DB에서 이 파일을 한 번만 실행하세요.
-- ==========================================
CREATE TABLE IF NOT EXISTS kindergarten_post_comments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    post_id INT NOT NULL,
    author_id INT NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

    FOREIGN KEY (post_id)
        REFERENCES kindergarten_posts(id) ON DELETE CASCADE,

    FOREIGN KEY (author_id)
        REFERENCES users(id) ON DELETE CASCADE,

    INDEX idx_kg_post_comments (post_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
