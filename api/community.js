// /api/community  커뮤니티 (육아QnA · 육아템)
// 읽기: 누구나 / 글·댓글 쓰기: 로그인한 회원 (선생님·보호자 모두)
// 수정·삭제: 내가 쓴 글·댓글만
//
// GET  ?action=list&board=qna|items&page=1   목록 (20개씩)
// GET  ?action=detail&id=                    글 내용 + 사진 + 댓글
// POST ?action=prepareImages                 { files:[{name,type,size}] } → R2 임시 업로드 주소
// POST ?action=create                        { board, title, content, imageKeys }
// POST ?action=update                        { id, title, content, imageKeys }
// POST ?action=remove                        { id }
// POST ?action=comment                       { postId, content }
// POST ?action=removeComment                 { id }
import crypto from 'node:crypto';
import { getPool, readBody } from './_lib/db.js';
import { getUserFromRequest } from './_lib/auth.js';
import { createUploadUrl, createViewUrl, getObjectInfo, deleteObject } from './_lib/r2.js';

const PAGE_SIZE = 20;
const MAX_IMAGES = 5;
const MAX_SIZE = 10 * 1024 * 1024; // 사진 한 장 10MB
const TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const BOARDS = ['qna', 'items'];

export default async function handler(req, res) {
  const me = getUserFromRequest(req); // 로그인 안 했으면 null
  const action = String(req.query.action || '');
  const routes = {
    GET: { list, detail },
    POST: { prepareImages, create, update, remove, comment, removeComment }
  };
  const fn = routes[req.method]?.[action];
  if (!fn) return res.status(404).json({ message: '알 수 없는 요청입니다.' });

  // 쓰기 기능은 로그인 필요
  if (req.method === 'POST' && !me) {
    return res.status(401).json({ message: '로그인 후 이용할 수 있습니다.' });
  }

  try {
    return await fn(req, res, me, getPool());
  } catch (error) {
    console.error(`Community ${action} error:`, error);
    return res.status(500).json({ message: '커뮤니티 처리 중 서버 오류가 발생했습니다.' });
  }
}

// ---------- 공통 함수 ----------
function readPostInput(body) {
  const title = String(body.title || '').trim();
  const content = String(body.content || '').trim();
  if (!title || title.length > 150) return { error: '제목을 입력해 주세요. (150자 이내)' };
  if (!content) return { error: '내용을 입력해 주세요.' };
  if (content.length > 5000) return { error: '내용은 5000자 이내로 입력해 주세요.' };
  return { title, content };
}

// 사진 경로가 "내가 올린" 커뮤니티 사진인지 확인
function isMyImageKey(key, userId) {
  return new RegExp(`^community/${userId}/[0-9a-f-]{36}\\.(jpg|png|webp)$`).test(String(key));
}

// 새로 붙인 사진이 R2에 실제로 있는지 확인
async function checkNewImages(keys, me, existing = []) {
  const unique = [...new Set(Array.isArray(keys) ? keys : [])];
  if (unique.length > MAX_IMAGES) return { error: `사진은 ${MAX_IMAGES}장까지 올릴 수 있습니다.` };
  for (const key of unique) {
    if (existing.includes(key)) continue; // 원래 있던 사진
    if (!isMyImageKey(key, me.id)) return { error: '잘못된 사진 정보입니다.' };
    const info = await getObjectInfo(key);
    if (!info || info.size > MAX_SIZE) return { error: '사진 업로드가 끝나지 않았거나 너무 큽니다. 다시 올려 주세요.' };
  }
  return { keys: unique };
}

async function findMyPost(db, id, me) {
  const [rows] = await db.query('SELECT id, author_id FROM community_posts WHERE id = ?', [Number(id)]);
  if (rows.length === 0) return { status: 404, message: '글을 찾을 수 없습니다.' };
  if (rows[0].author_id !== me.id) return { status: 403, message: '내가 쓴 글만 수정·삭제할 수 있습니다.' };
  return { post: rows[0] };
}

async function getImageKeys(db, postId) {
  const [rows] = await db.query(
    'SELECT image_url FROM community_post_images WHERE post_id = ? ORDER BY sort_order, id',
    [postId]
  );
  return rows.map((r) => r.image_url);
}

async function deleteR2Quietly(keys) {
  for (const key of keys) {
    try {
      await deleteObject(key);
    } catch (error) {
      console.error('R2 delete failed:', key, error);
    }
  }
}

// ---------- GET list ----------
async function list(req, res, me, db) {
  const board = req.query.board;
  if (!BOARDS.includes(board)) return res.status(400).json({ message: '게시판 종류를 확인해 주세요.' });
  const page = Math.max(1, Number(req.query.page) || 1);

  const [rows] = await db.query(
    `SELECT p.id, p.title, p.created_at, p.updated_at,
            u.nickname AS author_nickname, u.role AS author_role,
            (SELECT COUNT(*) FROM community_comments c WHERE c.post_id = p.id) AS comment_count,
            (SELECT COUNT(*) FROM community_post_images i WHERE i.post_id = p.id) AS image_count,
            (SELECT i.image_url FROM community_post_images i
              WHERE i.post_id = p.id ORDER BY i.sort_order, i.id LIMIT 1) AS thumb_key
       FROM community_posts p
       JOIN users u ON u.id = p.author_id
      WHERE p.board_type = ?
      ORDER BY p.created_at DESC, p.id DESC
      LIMIT ? OFFSET ?`,
    [board, PAGE_SIZE + 1, (page - 1) * PAGE_SIZE]
  );

  const hasMore = rows.length > PAGE_SIZE;
  const items = await Promise.all(
    rows.slice(0, PAGE_SIZE).map(async ({ thumb_key, ...r }) => ({
      ...r,
      comment_count: Number(r.comment_count),
      image_count: Number(r.image_count),
      thumb_url: thumb_key ? await createViewUrl(thumb_key) : null
    }))
  );
  return res.status(200).json({ items, hasMore });
}

// ---------- GET detail ----------
async function detail(req, res, me, db) {
  const [rows] = await db.query(
    `SELECT p.id, p.board_type, p.title, p.content, p.created_at, p.updated_at, p.author_id,
            u.nickname AS author_nickname, u.role AS author_role
       FROM community_posts p
       JOIN users u ON u.id = p.author_id
      WHERE p.id = ?`,
    [Number(req.query.id)]
  );
  if (rows.length === 0) return res.status(404).json({ message: '글을 찾을 수 없습니다.' });
  const { author_id, ...post } = rows[0];

  const keys = await getImageKeys(db, post.id);
  const images = await Promise.all(keys.map(async (key) => ({ key, url: await createViewUrl(key) })));

  const [comments] = await db.query(
    `SELECT c.id, c.content, c.created_at, c.author_id,
            u.nickname AS author_nickname, u.role AS author_role
       FROM community_comments c
       JOIN users u ON u.id = c.author_id
      WHERE c.post_id = ?
      ORDER BY c.created_at, c.id`,
    [post.id]
  );

  return res.status(200).json({
    post: { ...post, mine: Boolean(me && me.id === author_id) },
    images,
    comments: comments.map(({ author_id: aid, ...c }) => ({ ...c, mine: Boolean(me && me.id === aid) }))
  });
}

// ---------- POST prepareImages ----------
async function prepareImages(req, res, me) {
  const files = Array.isArray(readBody(req).files) ? readBody(req).files : [];
  if (files.length === 0) return res.status(400).json({ message: '사진을 선택해 주세요.' });
  if (files.length > MAX_IMAGES) return res.status(400).json({ message: `사진은 ${MAX_IMAGES}장까지 올릴 수 있습니다.` });
  for (const f of files) {
    if (!TYPES[f?.type]) return res.status(400).json({ message: `JPG, PNG, WEBP 사진만 올릴 수 있습니다. (${f?.name || ''})` });
    if (!(Number(f.size) > 0) || Number(f.size) > MAX_SIZE) {
      return res.status(400).json({ message: `사진은 한 장에 10MB까지 올릴 수 있습니다. (${f.name})` });
    }
  }
  const uploads = await Promise.all(
    files.map(async (f) => {
      const key = `community/${me.id}/${crypto.randomUUID()}.${TYPES[f.type]}`;
      return { key, contentType: f.type, uploadUrl: await createUploadUrl(key, f.type) };
    })
  );
  return res.status(200).json({ uploads });
}

// ---------- POST create ----------
async function create(req, res, me, db) {
  const body = readBody(req);
  if (!BOARDS.includes(body.board)) return res.status(400).json({ message: '게시판 종류를 확인해 주세요.' });
  const input = readPostInput(body);
  if (input.error) return res.status(400).json({ message: input.error });
  const imgs = await checkNewImages(body.imageKeys, me);
  if (imgs.error) return res.status(400).json({ message: imgs.error });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.query(
      'INSERT INTO community_posts (board_type, author_id, title, content) VALUES (?, ?, ?, ?)',
      [body.board, me.id, input.title, input.content]
    );
    for (const [i, key] of imgs.keys.entries()) {
      await conn.query(
        'INSERT INTO community_post_images (post_id, image_url, sort_order) VALUES (?, ?, ?)',
        [result.insertId, key, i]
      );
    }
    await conn.commit();
    return res.status(201).json({ message: '게시글이 등록되었습니다!', id: result.insertId });
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

// ---------- POST update ----------
async function update(req, res, me, db) {
  const body = readBody(req);
  const found = await findMyPost(db, body.id, me);
  if (!found.post) return res.status(found.status).json({ message: found.message });
  const input = readPostInput(body);
  if (input.error) return res.status(400).json({ message: input.error });

  const oldKeys = await getImageKeys(db, found.post.id);
  const imgs = await checkNewImages(body.imageKeys, me, oldKeys);
  if (imgs.error) return res.status(400).json({ message: imgs.error });

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('UPDATE community_posts SET title = ?, content = ? WHERE id = ?', [
      input.title,
      input.content,
      found.post.id
    ]);
    await conn.query('DELETE FROM community_post_images WHERE post_id = ?', [found.post.id]);
    for (const [i, key] of imgs.keys.entries()) {
      await conn.query(
        'INSERT INTO community_post_images (post_id, image_url, sort_order) VALUES (?, ?, ?)',
        [found.post.id, key, i]
      );
    }
    await conn.commit();
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }

  // 빠진 사진은 R2에서도 지우기
  await deleteR2Quietly(oldKeys.filter((k) => !imgs.keys.includes(k)));
  return res.status(200).json({ message: '글이 수정되었습니다.' });
}

// ---------- POST remove ----------
async function remove(req, res, me, db) {
  const found = await findMyPost(db, readBody(req).id, me);
  if (!found.post) return res.status(found.status).json({ message: found.message });

  const keys = await getImageKeys(db, found.post.id);
  // 댓글·사진 정보는 ON DELETE CASCADE로 함께 지워집니다.
  await db.query('DELETE FROM community_posts WHERE id = ?', [found.post.id]);
  await deleteR2Quietly(keys);
  return res.status(200).json({ message: '글이 삭제되었습니다.' });
}

// ---------- POST comment ----------
async function comment(req, res, me, db) {
  const body = readBody(req);
  const content = String(body.content || '').trim();
  if (!content) return res.status(400).json({ message: '댓글 내용을 입력해 주세요.' });
  if (content.length > 1000) return res.status(400).json({ message: '댓글은 1000자 이내로 입력해 주세요.' });

  const [posts] = await db.query('SELECT id FROM community_posts WHERE id = ?', [Number(body.postId)]);
  if (posts.length === 0) return res.status(404).json({ message: '글을 찾을 수 없습니다.' });

  await db.query('INSERT INTO community_comments (post_id, author_id, content) VALUES (?, ?, ?)', [
    posts[0].id,
    me.id,
    content
  ]);
  return res.status(201).json({ message: '댓글이 등록되었습니다.' });
}

// ---------- POST removeComment ----------
async function removeComment(req, res, me, db) {
  const [rows] = await db.query('SELECT id, author_id FROM community_comments WHERE id = ?', [
    Number(readBody(req).id)
  ]);
  if (rows.length === 0) return res.status(404).json({ message: '댓글을 찾을 수 없습니다.' });
  if (rows[0].author_id !== me.id) return res.status(403).json({ message: '내가 쓴 댓글만 삭제할 수 있습니다.' });

  await db.query('DELETE FROM community_comments WHERE id = ?', [rows[0].id]);
  return res.status(200).json({ message: '댓글이 삭제되었습니다.' });
}
