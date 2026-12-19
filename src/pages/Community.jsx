import React, { useState } from 'react';
import Icon from '../components/Icon';

export default function Community({ userInfo, showToast }) {
  const [subTab, setSubTab] = useState('qna'); // qna | items
  const [qnaPosts, setQnaPosts] = useState([
    { id: 1, title: '산책 후 앞발을 계속 핥는데 병원 가봐야 할까요?', author: '초코누나', content: '왼쪽 앞발바닥 사이가 살짝 붉어요.', comments: [] }
  ]);
  const [itemPosts, setItemPosts] = useState([
    { id: 1, title: '눈물자국 잡힌 연어 사료 추천', author: '망고언니', content: '화이트독 연어 1.5kg 추천합니다!', comments: [] }
  ]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isWriting, setIsWriting] = useState(false);

  const handleCreate = (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    const newPost = { id: Date.now(), title, content, author: userInfo.nickname, comments: [] };
    if (subTab === 'qna') setQnaPosts((prev) => [newPost, ...prev]);
    else setItemPosts((prev) => [newPost, ...prev]);
    setTitle('');
    setContent('');
    setIsWriting(false);
    showToast('게시글이 등록되었습니다!');
  };

  const list = subTab === 'qna' ? qnaPosts : itemPosts;

  return (
    <div className="p-4 pb-24 space-y-3">
      <div className="grid grid-cols-2 bg-amber-100/80 p-1 rounded-2xl">
        <button
          onClick={() => setSubTab('qna')}
          className={`py-2 rounded-xl text-xs font-extrabold ${subTab === 'qna' ? 'bg-white text-amber-950 shadow-xs' : 'text-amber-800/75'}`}
        >
          🩺 육아QnA
        </button>
        <button
          onClick={() => setSubTab('items')}
          className={`py-2 rounded-xl text-xs font-extrabold ${subTab === 'items' ? 'bg-white text-amber-950 shadow-xs' : 'text-amber-800/75'}`}
        >
          🛍️ 육아템
        </button>
      </div>

      <div className="flex justify-end">
        <button
          onClick={() => setIsWriting(true)}
          className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-900 text-white text-xs font-extrabold"
        >
          <Icon name="plus" className="w-3.5 h-3.5" />
          <span>글쓰기</span>
        </button>
      </div>

      <div className="space-y-2.5">
        {list.map((p) => (
          <div key={p.id} className="bg-white p-4 rounded-2xl border border-amber-100 space-y-1">
            <h3 className="text-sm font-extrabold text-gray-900">{p.title}</h3>
            <p className="text-xs text-gray-600">{p.content}</p>
            <div className="text-[11px] text-gray-400">작성자: {p.author}</div>
          </div>
        ))}
      </div>

      {isWriting && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="bg-white w-full max-w-[390px] rounded-3xl p-5 space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="text-sm font-extrabold">{subTab === 'qna' ? '육아QnA 글쓰기' : '육아템 글쓰기'}</h3>
              <button type="button" onClick={() => setIsWriting(false)}>
                <Icon name="x" className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="제목"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
            />
            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="내용"
              className="w-full p-3 rounded-xl border border-gray-200 text-xs"
            />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-amber-500 text-white text-xs font-extrabold">
              등록하기
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
