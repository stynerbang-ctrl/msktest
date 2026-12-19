-- 멍멍다이어리 MySQL 테이블 설계 (MySQL 8.0+)
CREATE DATABASE IF NOT EXISTS mungsekwon DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE mungsekwon;

-- 1. 회원 (보호자 / 유치원 선생님)
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  role ENUM('owner', 'teacher') NOT NULL,
  phone VARCHAR(20) NOT NULL UNIQUE COMMENT '전화번호를 아이디로 사용',
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(50) NOT NULL,
  nickname VARCHAR(50) NOT NULL,
  address VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. 반려견 정보 (보호자 소속)
CREATE TABLE dogs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  owner_id INT NOT NULL,
  name VARCHAR(50) NOT NULL,
  breed VARCHAR(50) NOT NULL,
  FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 3. 유치원 정보
CREATE TABLE kindergartens (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  address VARCHAR(255) NOT NULL,
  dog_size_type ENUM('소형견', '중형견', '대형견', '전견종') DEFAULT '전견종',
  lat DECIMAL(10, 7),
  lng DECIMAL(10, 7)
);

-- 4. 유치원 등록 / 승인 매핑
CREATE TABLE kindergarten_members (
  id INT AUTO_INCREMENT PRIMARY KEY,
  kindergarten_id INT NOT NULL,
  user_id INT NOT NULL,
  dog_id INT NULL,
  status ENUM('pending', 'approved', 'rejected') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (kindergarten_id) REFERENCES kindergartens(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (dog_id) REFERENCES dogs(id) ON DELETE SET NULL
);

-- 5. 공지사항 & 행사 (내 유치원)
CREATE TABLE kindergarten_posts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  kindergarten_id INT NOT NULL,
  author_id INT NOT NULL,
  post_type ENUM('notice', 'event') NOT NULL,
  title VARCHAR(150) NOT NULL,
  content TEXT NOT NULL,
  is_pinned TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (kindergarten_id) REFERENCES kindergartens(id) ON DELETE CASCADE,
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 6. 사진 (AI 강아지 분류 결과 연결)
CREATE TABLE dog_photos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  kindergarten_id INT NOT NULL,
  dog_id INT NULL COMMENT '파이썬 AI 분류 모델이 매칭한 반려견 ID',
  photo_date DATE NOT NULL,
  image_url VARCHAR(500) NOT NULL,
  caption VARCHAR(200),
  uploaded_by INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (kindergarten_id) REFERENCES kindergartens(id) ON DELETE CASCADE,
  FOREIGN KEY (dog_id) REFERENCES dogs(id) ON DELETE SET NULL,
  FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE CASCADE
);

-- 7. 특이사항 (날짜별)
CREATE TABLE daily_notes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  kindergarten_id INT NOT NULL,
  dog_id INT NOT NULL,
  note_date DATE NOT NULL,
  content TEXT,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_dog_date (dog_id, note_date),
  FOREIGN KEY (kindergarten_id) REFERENCES kindergartens(id) ON DELETE CASCADE,
  FOREIGN KEY (dog_id) REFERENCES dogs(id) ON DELETE CASCADE
);

-- 8. 선생님 ↔ 보호자 소통창
CREATE TABLE diary_messages (
  id INT AUTO_INCREMENT PRIMARY KEY,
  dog_id INT NOT NULL,
  msg_date DATE NOT NULL,
  sender_id INT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (dog_id) REFERENCES dogs(id) ON DELETE CASCADE,
  FOREIGN KEY (sender_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 9. 그림일기 (사진→그림체 변환 + 키워드→2~3문장 일기)
CREATE TABLE picture_diaries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  dog_id INT NOT NULL,
  diary_date DATE NOT NULL,
  source_photo_id INT NULL,
  illustration_url VARCHAR(500),
  keywords VARCHAR(255),
  title VARCHAR(100),
  content TEXT NOT NULL,
  created_by INT NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_diary_dog_date (dog_id, diary_date),
  FOREIGN KEY (dog_id) REFERENCES dogs(id) ON DELETE CASCADE,
  FOREIGN KEY (source_photo_id) REFERENCES dog_photos(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
);

-- 10. 내 주변 매장 & 감성분석 평점
CREATE TABLE places (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL,
  address VARCHAR(255) NOT NULL,
  lat DECIMAL(10, 7) NOT NULL,
  lng DECIMAL(10, 7) NOT NULL,
  sentiment_rating DECIMAL(2, 1) NULL COMMENT '1.0~5.0 감성분석 평균 평점'
);

-- 11. 커뮤니티 게시글 (육아QnA / 육아템)
CREATE TABLE community_posts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  board_type ENUM('qna', 'items') NOT NULL,
  author_id INT NOT NULL,
  title VARCHAR(150) NOT NULL,
  content TEXT NOT NULL,
  image_url VARCHAR(500) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 12. 커뮤니티 댓글
CREATE TABLE community_comments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  post_id INT NOT NULL,
  author_id INT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (post_id) REFERENCES community_posts(id) ON DELETE CASCADE,
  FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
);
