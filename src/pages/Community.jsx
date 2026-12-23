import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { formatDate, formatDateTime } from '../lib/postApi';
import {
  fetchCommunityPosts,
  fetchCommunityPost,
  createCommunityPost,
  updateCommunityPost,
  deleteCommunityPost,
  addCommunityComment,
  deleteCommunityComment,
  uploadCommunityImages
} from '../lib/communityApi';

const MAX_IMAGES = 5;

export default function Community({ userInfo, showToast }) {
  const navigate = useNavigate();
  const [subTab, setSubTab] = useState('qna'); // qna | items

  // ---------- 목록 ----------
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);

  // ---------- 상세 보기 ----------
  const [detail, setDetail] = useState(null); // { post, images, comments }
  const [commentInput, setCommentInput] = useState('');

  // ---------- 글쓰기 / 수정 ----------
  const [isWriting, setIsWriting] = useState(false);
  const [editingId, setEditingId] = useState(null); // null: 새 글
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [keptImages, setKeptImages] = useState([]); // 수정할 때 남겨 둘 기존 사진 [{key,url}]
  const [newFiles, setNewFiles] = useState([]); // 새로 고른 사진 [{file, preview}]
  const fileInputRef = useRef(null);

  const [busy, setBusy] = useState(false);

  const loadPosts = useCallback(async (board, pageNo = 1) => {
    setLoading(true);
    try {
      const data = await fetchCommunityPosts(board, pageNo);
      setPosts((prev) => (pageNo === 1 ? data.items : [...prev, ...data.items]));
      setHasMore(data.hasMore);
      setPage(pageNo);
    } catch (err) {
      showToast(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPosts(subTab, 1);
  }, [subTab, loadPosts]);

  const needLogin = () => {
    if (userInfo.loggedIn) return false;
    showToast('로그인 후 이용할 수 있습니다.');
    navigate('/login');
    return true;
  };

  // ---------- 상세 ----------
  const openDetail = async (id) => {
    try {
      setDetail(await fetchCommunityPost(id));
      setCommentInput('');
    } catch (err) {
      showToast(err.message);
      loadPosts(subTab, 1);
    }
  };

  // ---------- 글쓰기 / 수정 ----------
  const openWrite = () => {
    if (needLogin()) return;
    setEditingId(null);
    setTitle('');
    setContent('');
    setKeptImages([]);
    setNewFiles([]);
    setIsWriting(true);
  };

  const openEdit = () => {
    setEditingId(detail.post.id);
    setTitle(detail.post.title);
    setContent(detail.post.content);
    setKeptImages(detail.images);
    setNewFiles([]);
    setDetail(null);
    setIsWriting(true);
  };

  const handlePickImages = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    const room = MAX_IMAGES - keptImages.length - newFiles.length;
    if (files.length > room) showToast(`사진은 ${MAX_IMAGES}장까지 올릴 수 있습니다.`);
    setNewFiles((prev) => [
      ...prev,
      ...files.slice(0, Math.max(0, room)).map((file) => ({ file, preview: URL.createObjectURL(file) }))
    ]);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!title.trim() || !content.trim()) {
      showToast('제목과 내용을 입력해 주세요.');
      return;
    }
    setBusy(true);
    try {
      const newKeys = await uploadCommunityImages(newFiles.map((f) => f.file));
      const imageKeys = [...keptImages.map((img) => img.key), ...newKeys];
      const data = editingId
        ? await updateCommunityPost(editingId, title, content, imageKeys)
        : await createCommunityPost(subTab, title, content, imageKeys);
      showToast(data.message);
      setIsWriting(false);
      await loadPosts(subTab, 1);
      if (editingId) await openDetail(editingId);
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (busy || !window.confirm('이 글을 삭제할까요? 삭제하면 되돌릴 수 없습니다.')) return;
    setBusy(true);
    try {
      const data = await deleteCommunityPost(detail.post.id);
      showToast(data.message);
      setDetail(null);
      await loadPosts(subTab, 1);
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  // ---------- 댓글 ----------
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (needLogin() || busy || !commentInput.trim()) return;
    setBusy(true);
    try {
      await addCommunityComment(detail.post.id, commentInput);
      setCommentInput('');
      await openDetail(detail.post.id);
      loadPosts(subTab, 1); // 목록의 댓글 수 갱신
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteComment = async (id) => {
    if (busy || !window.confirm('댓글을 삭제할까요?')) return;
    setBusy(true);
    try {
      const data = await deleteCommunityComment(id);
      showToast(data.message);
      await openDetail(detail.post.id);
      loadPosts(subTab, 1);
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const imageCount = keptImages.length + newFiles.length;

  return (
    <div className="p-4 pb-24 space-y-3">
      <div className="grid grid-cols-2 bg-amber-100/80 p-1 rounded-2xl">
        <button
          onClick={() => setSubTab('qna')}
          className={`py-2 rounded-xl text-xs font-extrabold ${subTab === 'qna' ? 'bg-white text-amber-950 shadow-xs' : 'text-amber-800/75'}`}
        >
          육아QnA
        </button>
        <button
          onClick={() => setSubTab('items')}
          className={`py-2 rounded-xl text-xs font-extrabold ${subTab === 'items' ? 'bg-white text-amber-950 shadow-xs' : 'text-amber-800/75'}`}
        >
          육아템
        </button>
      </div>

      <div className="flex justify-end">
        <button
          onClick={openWrite}
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-900 text-white text-xs font-extrabold"
        >
          <Icon name="plus" className="w-3.5 h-3.5" />
          <span>글쓰기</span>
        </button>
      </div>

      {/* 목록 */}
      {loading && posts.length === 0 && (
        <div className="py-10 text-center text-xs text-gray-400">불러오는 중...</div>
      )}
      {!loading && posts.length === 0 && (
        <div className="py-10 text-center text-xs text-gray-400">
          아직 글이 없습니다. 첫 글을 남겨 보세요!
        </div>
      )}
      {posts.length > 0 && (
        <div className="bg-white rounded-2xl border border-amber-100 divide-y divide-amber-50">
          {posts.map((p) => (
            <button
              key={p.id}
              onClick={() => openDetail(p.id)}
              className="w-full text-left px-4 py-3 hover:bg-amber-50/60 flex gap-3 items-center"
            >
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-extrabold text-gray-900 truncate">{p.title}</span>
                  {p.comment_count > 0 && (
                    <span className="shrink-0 text-[11px] font-extrabold text-amber-600">[{p.comment_count}]</span>
                  )}
                </div>
                <div className="flex items-center justify-between text-[11px] text-gray-400">
                  <span>{p.author_nickname}</span>
                  <span>{formatDate(p.created_at)}</span>
                </div>
              </div>
              {p.thumb_url && (
                <div className="relative shrink-0">
                  <img src={p.thumb_url} alt="" loading="lazy" className="w-12 h-12 rounded-lg object-cover bg-gray-100" />
                  {p.image_count > 1 && (
                    <span className="absolute right-0.5 bottom-0.5 px-1 rounded bg-black/60 text-white text-[9px] font-bold">
                      +{p.image_count - 1}
                    </span>
                  )}
                </div>
              )}
            </button>
          ))}
        </div>
      )}
      {hasMore && (
        <button
          onClick={() => loadPosts(subTab, page + 1)}
          disabled={loading}
          className="w-full py-2.5 rounded-xl bg-white border border-amber-200 text-amber-800 text-xs font-extrabold"
        >
          {loading ? '불러오는 중...' : '더 보기'}
        </button>
      )}

      {/* 상세 보기 */}
      {detail && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-[390px] max-h-[88vh] rounded-3xl p-5 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1 min-w-0">
                <div className="text-[10px] font-extrabold text-amber-700">
                  {detail.post.board_type === 'qna' ? '육아QnA' : '육아템'}
                </div>
                <h3 className="text-sm font-extrabold text-gray-900 break-words">{detail.post.title}</h3>
                <div className="text-[11px] text-gray-400">
                  {detail.post.author_nickname} · {formatDate(detail.post.created_at)}
                  {detail.post.updated_at !== detail.post.created_at && ' (수정됨)'}
                </div>
              </div>
              <button onClick={() => setDetail(null)} className="shrink-0">
                <Icon name="x" className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-3 flex-1">
              <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap break-words">
                {detail.post.content}
              </p>
              {detail.images.length > 0 && (
                <div className="space-y-2">
                  {detail.images.map((img) => (
                    <img key={img.key} src={img.url} alt="" className="w-full rounded-xl bg-gray-100" />
                  ))}
                </div>
              )}

              {/* 댓글 */}
              <div className="border-t border-amber-100 pt-3 space-y-2">
                <div className="text-[11px] font-extrabold text-amber-900">댓글 {detail.comments.length}</div>
                {detail.comments.length === 0 && (
                  <div className="text-[11px] text-gray-400">첫 댓글을 남겨 보세요.</div>
                )}
                {detail.comments.map((c) => (
                  <div key={c.id} className="bg-amber-50/70 rounded-xl px-3 py-2 text-xs space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-gray-800">{c.author_nickname}</span>
                      <span className="flex items-center gap-2 text-[10px] text-gray-400 shrink-0">
                        {formatDateTime(c.created_at)}
                        {c.mine && (
                          <button onClick={() => handleDeleteComment(c.id)} className="text-red-400 font-bold">
                            삭제
                          </button>
                        )}
                      </span>
                    </div>
                    <div className="text-gray-700 whitespace-pre-wrap break-words">{c.content}</div>
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={handleAddComment} className="flex gap-2">
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                onFocus={() => !userInfo.loggedIn && needLogin()}
                maxLength={1000}
                placeholder={userInfo.loggedIn ? '댓글을 입력하세요' : '로그인 후 댓글을 쓸 수 있어요'}
                className="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-gray-200 text-xs"
              />
              <button
                type="submit"
                disabled={busy || !commentInput.trim()}
                className="px-4 rounded-xl bg-amber-500 text-white text-xs font-extrabold disabled:opacity-50"
              >
                등록
              </button>
            </form>

            {/* 내 글만: 수정 / 삭제 */}
            {detail.post.mine && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleDelete}
                  disabled={busy}
                  className="py-2.5 rounded-xl bg-gray-100 text-red-500 text-xs font-extrabold"
                >
                  삭제
                </button>
                <button
                  onClick={openEdit}
                  disabled={busy}
                  className="py-2.5 rounded-xl bg-amber-500 text-white text-xs font-extrabold"
                >
                  수정
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 글쓰기 / 수정 */}
      {isWriting && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="bg-white w-full max-w-[390px] max-h-[88vh] overflow-y-auto rounded-3xl p-5 space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-extrabold">
                {subTab === 'qna' ? '육아QnA' : '육아템'} {editingId ? '수정' : '글쓰기'}
              </h3>
              <button type="button" onClick={() => setIsWriting(false)}>
                <Icon name="x" className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={150}
              placeholder="제목"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
            />
            <textarea
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              maxLength={5000}
              placeholder={subTab === 'qna' ? '궁금한 점을 자세히 적어 주세요.' : '추천하는 육아템과 이유를 적어 주세요.'}
              className="w-full p-3 rounded-xl border border-gray-200 text-xs"
            />

            {/* 사진 */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold text-gray-600">
                사진 ({imageCount}/{MAX_IMAGES})
              </div>
              <div className="flex flex-wrap gap-2">
                {keptImages.map((img) => (
                  <div key={img.key} className="relative">
                    <img src={img.url} alt="" className="w-16 h-16 rounded-lg object-cover bg-gray-100" />
                    <button
                      type="button"
                      onClick={() => setKeptImages((prev) => prev.filter((x) => x.key !== img.key))}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-gray-800 text-white text-[10px]"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                {newFiles.map((f) => (
                  <div key={f.preview} className="relative">
                    <img src={f.preview} alt="" className="w-16 h-16 rounded-lg object-cover bg-gray-100" />
                    <button
                      type="button"
                      onClick={() => setNewFiles((prev) => prev.filter((x) => x.preview !== f.preview))}
                      className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-gray-800 text-white text-[10px]"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                {imageCount < MAX_IMAGES && (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-16 h-16 rounded-lg border-2 border-dashed border-amber-300 text-amber-600 text-xl"
                  >
                    +
                  </button>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handlePickImages}
                className="hidden"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-amber-500 text-white text-xs font-extrabold disabled:opacity-60"
            >
              {busy ? '저장 중...' : editingId ? '수정하기' : '등록하기'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
