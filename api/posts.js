// /api/posts  유치원 공지사항 · 행사 게시판
// 선생님: 글 작성·수정·삭제 / 승인된 보호자: 조회만
// 행사(event) 글에만 댓글 (선생님 + 승인된 보호자)
//
// GET  ?action=list&type=notice|event  목록 (제목·날짜·작성자만)
// GET  ?action=detail&id=              글 내용 (+ 행사면 댓글)
// POST ?action=create                  { type, title, content, isPinned }
// POST ?action=update                  { id, title, content, isPinned }
// POST ?action=remove                  { id }
// POST ?action=comment                 { postId, content }
// POST ?action=removeComment           { id }
import { getPool, readBody } from './_lib/db.js';
import { getUserFromRequest } from './_lib/auth.js';

export default async function handler(req, res) {
  const me = getUserFromRequest(req);
  if (!me) {
    return res.status(401).json({ message: '로그인이 필요합니다.' });
  }

  const action = String(req.query.action || '');
  const routes = {
    GET: { list, detail },
    POST: { create, update, remove, comment, removeComment }
  };
  const fn = routes[req.method]?.[action];
  if (!fn) {
    return res.status(404).json({ message: '알 수 없는 요청입니다.' });
  }

  try {
    const db = getPool();
    // 모든 기능 공통: 내가 속한 유치원 확인 (선생님: 내 유치원 / 보호자: 승인된 유치원)
    const kindergartenId = await getMyKindergartenId(db, me);
    if (!kindergartenId) {
      return res.status(403).json({ message: '등록(승인)된 유치원이 있어야 이용할 수 있습니다.' });
    }
    return await fn(req, res, me, db, kindergartenId);
  } catch (error) {
    console.error(`Posts ${action} error:`, error);
    return res.status(500).json({ message: '게시판 처리 중 서버 오류가 발생했습니다.' });
  }
}

// ---------- 공통 함수 ----------
async function getMyKindergartenId(db, me) {
  if (me.role === 'teacher') {
    const [rows] = await db.query('SELECT id FROM kindergartens WHERE teacher_id = ?', [me.id]);
    return rows[0]?.id || null;
  }
  const [rows] = await db.query(
    "SELECT kindergarten_id FROM kindergarten_members WHERE user_id = ? AND status = 'approved' LIMIT 1",
    [me.id]
  );
  return rows[0]?.kindergarten_id || null;
}

function onlyTeacher(me, res) {
  if (me.role !== 'teacher') {
    res.status(403).json({ message: '유치원 선생님만 글을 작성·수정·삭제할 수 있습니다.' });
    return false;
  }
  return true;
}

// 내 유치원 글인지 확인하고 가져오기 (다른 유치원 글은 못 보게)
async function findPost(db, postId, kindergartenId) {
  const [rows] = await db.query(
    `SELECT p.id, p.post_type, p.title, p.content, p.is_pinned, p.created_at, p.updated_at,
            p.author_id, u.nickname AS author_nickname
       FROM kindergarten_posts p
       JOIN users u ON u.id = p.author_id
      WHERE p.id = ? AND p.kindergarten_id = ?`,
    [Number(postId), kindergartenId]
  );
  return rows[0] || null;
}

function readPostInput(body) {
  const title = String(body.title || '').trim();
  const content = String(body.content || '').trim();
  const isPinned = body.isPinned ? 1 : 0;
  if (!title || title.length > 150) return { error: '제목을 입력해 주세요. (150자 이내)' };
  if (!content) return { error: '내용을 입력해 주세요.' };
  if (content.length > 5000) return { error: '내용은 5000자 이내로 입력해 주세요.' };
  return { title, content, isPinned };
}

// ---------- GET list ----------
async function list(req, res, me, db, kindergartenId) {
  const type = req.query.type;
  if (type !== 'notice' && type !== 'event') {
    return res.status(400).json({ message: '게시판 종류를 확인해 주세요.' });
  }
  const [rows] = await db.query(
    `SELECT p.id, p.title, p.is_pinned, p.created_at, p.updated_at,
            u.nickname AS author_nickname,
            (SELECT COUNT(*) FROM kindergarten_post_comments c WHERE c.post_id = p.id) AS comment_count
       FROM kindergarten_posts p
       JOIN users u ON u.id = p.author_id
      WHERE p.kindergarten_id = ? AND p.post_type = ?
      ORDER BY p.is_pinned DESC, p.created_at DESC, p.id DESC`,
    [kindergartenId, type]
  );
  return res.status(200).json({ items: rows });
}

// ---------- GET detail ----------
async function detail(req, res, me, db, kindergartenId) {
  const post = await findPost(db, req.query.id, kindergartenId);
  if (!post) {
    return res.status(404).json({ message: '글을 찾을 수 없습니다.' });
  }

  let comments = [];
  if (post.post_type === 'event') {
    const [rows] = await db.query(
      `SELECT c.id, c.content, c.created_at, c.author_id,
              u.nickname AS author_nickname, u.role AS author_role
         FROM kindergarten_post_comments c
         JOIN users u ON u.id = c.author_id
        WHERE c.post_id = ?
        ORDER BY c.created_at, c.id`,
      [post.id]
    );
    // 삭제 버튼을 보여줄지: 내가 쓴 댓글이거나, 내가 선생님이면
    comments = rows.map((c) => ({
      ...c,
      canDelete: c.author_id === me.id || me.role === 'teacher'
    }));
  }

  return res.status(200).json({ post, comments });
}

// ---------- POST create ----------
async function create(req, res, me, db, kindergartenId) {
  if (!onlyTeacher(me, res)) return;
  const body = readBody(req);
  if (body.type !== 'notice' && body.type !== 'event') {
    return res.status(400).json({ message: '게시판 종류를 확인해 주세요.' });
  }
  const input = readPostInput(body);
  if (input.error) return res.status(400).json({ message: input.error });

  const [result] = await db.query(
    `INSERT INTO kindergarten_posts (kindergarten_id, author_id, post_type, title, content, is_pinned)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [kindergartenId, me.id, body.type, input.title, input.content, input.isPinned]
  );
  return res.status(201).json({
    message: body.type === 'notice' ? '공지사항이 등록되었습니다.' : '행사 안내가 등록되었습니다.',
    id: result.insertId
  });
}

// ---------- POST update ----------
async function update(req, res, me, db, kindergartenId) {
  if (!onlyTeacher(me, res)) return;
  const body = readBody(req);
  const post = await findPost(db, body.id, kindergartenId);
  if (!post) return res.status(404).json({ message: '글을 찾을 수 없습니다.' });

  const input = readPostInput(body);
  if (input.error) return res.status(400).json({ message: input.error });

  await db.query(
    'UPDATE kindergarten_posts SET title = ?, content = ?, is_pinned = ? WHERE id = ?',
    [input.title, input.content, input.isPinned, post.id]
  );
  return res.status(200).json({ message: '글이 수정되었습니다.' });
}

// ---------- POST remove ----------
async function remove(req, res, me, db, kindergartenId) {
  if (!onlyTeacher(me, res)) return;
  const body = readBody(req);
  const post = await findPost(db, body.id, kindergartenId);
  if (!post) return res.status(404).json({ message: '글을 찾을 수 없습니다.' });

  // 댓글은 ON DELETE CASCADE로 함께 지워집니다.
  await db.query('DELETE FROM kindergarten_posts WHERE id = ?', [post.id]);
  return res.status(200).json({ message: '글이 삭제되었습니다.' });
}

// ---------- POST comment ----------
async function comment(req, res, me, db, kindergartenId) {
  const body = readBody(req);
  const post = await findPost(db, body.postId, kindergartenId);
  if (!post) return res.status(404).json({ message: '글을 찾을 수 없습니다.' });
  if (post.post_type !== 'event') {
    return res.status(400).json({ message: '공지사항에는 댓글을 달 수 없습니다.' });
  }

  const content = String(body.content || '').trim();
  if (!content) return res.status(400).json({ message: '댓글 내용을 입력해 주세요.' });
  if (content.length > 1000) return res.status(400).json({ message: '댓글은 1000자 이내로 입력해 주세요.' });

  await db.query(
    'INSERT INTO kindergarten_post_comments (post_id, author_id, content) VALUES (?, ?, ?)',
    [post.id, me.id, content]
  );
  return res.status(201).json({ message: '댓글이 등록되었습니다.' });
}

// ---------- POST removeComment ----------
async function removeComment(req, res, me, db, kindergartenId) {
  const body = readBody(req);
  const [rows] = await db.query(
    `SELECT c.id, c.author_id
       FROM kindergarten_post_comments c
       JOIN kindergarten_posts p ON p.id = c.post_id
      WHERE c.id = ? AND p.kindergarten_id = ?`,
    [Number(body.id), kindergartenId]
  );
  if (rows.length === 0) return res.status(404).json({ message: '댓글을 찾을 수 없습니다.' });

  if (rows[0].author_id !== me.id && me.role !== 'teacher') {
    return res.status(403).json({ message: '내가 쓴 댓글만 삭제할 수 있습니다.' });
  }

  await db.query('DELETE FROM kindergarten_post_comments WHERE id = ?', [rows[0].id]);
  return res.status(200).json({ message: '댓글이 삭제되었습니다.' });
}
