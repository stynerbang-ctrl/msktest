import "../../styles/items.css";
import { useState } from "react";
import Icon from "../../components/Icon";

export default function ItemsSubView({ userInfo, itemsList, onAddItem, onAddItemComment, showToast }) {
  const [selectedCat, setSelectedCat] = useState("전체");
  const [selectedItemId, setSelectedItemId] = useState(null);
  const [commentText, setCommentText] = useState("");
  const [isWriting, setIsWriting] = useState(false);

  // 글쓰기 상태
  const [cat, setCat] = useState("사료/간식");
  const [title, setTitle] = useState("");
  const [itemName, setItemName] = useState("");
  const [price, setPrice] = useState("");
  const [content, setContent] = useState("");

  const categories = ["전체", "사료/간식", "의류/하네스", "장난감/용품"];
  const filtered = selectedCat === "전체" ? itemsList : itemsList.filter((i) => i.category === selectedCat);
  const activeItem = itemsList.find((i) => i.id === selectedItemId);

  const handleCreateItem = (e) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;
    onAddItem({
      id: `item-${Date.now()}`,
      category: cat,
      title,
      itemName: itemName || "추천 반려견 용품",
      price: price || "가격 문의",
      author: userInfo.name,
      time: "방금 전",
      likes: 1,
      content,
      comments: []
    });
    setTitle("");
    setItemName("");
    setPrice("");
    setContent("");
    setIsWriting(false);
    showToast("🛍️ 육아템 게시글이 등록되었습니다!");
  };

  const handleCommentSubmit = (e) => {
    e.preventDefault();
    if (!commentText.trim() || !activeItem) return;
    onAddItemComment(activeItem.id, {
      id: `ic-${Date.now()}`,
      author: userInfo.name,
      text: commentText.trim(),
      time: "방금 전"
    });
    setCommentText("");
    showToast("💬 댓글이 등록되었습니다!");
  };

  return (
    <div className="items-view">
      {/* 카테고리 & 글쓰기 */}
      <div className="items-top-row">
        <div className="items-filters no-scrollbar">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setSelectedCat(c)}
              className={`items-filter ${
                selectedCat === c
                  ? "items-is-active"
                  : "items-is-idle"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <button
          onClick={() => setIsWriting(true)}
          className="items-ask-button"
        >
          <Icon name="plus" className="items-icon-small" />
          <span>추천/문의</span>
        </button>
      </div>

      {/* 육아템 카드 목록 */}
      <div className="items-write-form">
        {filtered.map((item) => (
          <div
            key={item.id}
            onClick={() => setSelectedItemId(item.id)}
            className="items-card"
          >
            <div className="items-row-between">
              <span className="items-card-tag">
                🛍️ {item.category}
              </span>
              <span className="items-muted-text">{item.time}</span>
            </div>

            <h3 className="items-card-title">{item.title}</h3>

            {/* 제품명 & 가격 태그 박스 */}
            <div className="items-price-box">
              <span className="items-price-name">📦 {item.itemName}</span>
              <span className="items-price">{item.price}</span>
            </div>

            <p className="items-card-text">{item.content}</p>

            <div className="items-card-meta">
              <span>{item.author}</span>
              <div className="items-stats">
                <span className="items-likes">❤️ {item.likes}</span>
                <span className="items-comments">💬 {item.comments.length}</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* 육아템 상세 & 댓글 모달 */}
      {activeItem && (
        <div className="items-overlay animate-fadeIn">
          <div className="items-dialog">
            <div className="items-dialog-head">
              <span className="items-detail-tag">
                {activeItem.category}
              </span>
              <button onClick={() => setSelectedItemId(null)} className="items-close-button">
                <Icon name="x" className="items-close-icon" />
              </button>
            </div>

            <div className="items-dialog-body">
              <div>
                <h3 className="items-dialog-title">{activeItem.title}</h3>
                <p className="items-dialog-meta">
                  {activeItem.author} · {activeItem.time}
                </p>
              </div>

              <div className="items-price-panel">
                <div className="items-price-panel-shop">제품 정보 / 가격</div>
                <div className="items-price-panel-name">{activeItem.itemName}</div>
                <div className="items-price-panel-price">{activeItem.price}</div>
              </div>

              <p className="items-detail-text">{activeItem.content}</p>

              <div className="items-comment-list">
                <h4 className="items-strong-text">
                  댓글 ({activeItem.comments.length})
                </h4>
                {activeItem.comments.map((c) => (
                  <div key={c.id} className="items-comment">
                    <div className="items-comment-head">
                      <span className="items-comment-author">{c.author}</span>
                      <span className="items-answer-time">{c.time}</span>
                    </div>
                    <p className="items-comment-text">{c.text}</p>
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={handleCommentSubmit} className="items-answer-form">
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="구매처, 최저가 정보나 후기를 댓글로 공유해보세요..."
                className="items-answer-input"
              />
              <button
                type="submit"
                className="items-answer-send"
              >
                등록
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 육아템 작성 모달 */}
      {isWriting && (
        <div className="items-overlay animate-fadeIn">
          <div className="items-write-sheet">
            <div className="items-row-between">
              <h3 className="items-write-title">🛍️ 육아템 추천 / 가격 문의</h3>
              <button onClick={() => setIsWriting(false)}>
                <Icon name="x" className="items-close-icon" />
              </button>
            </div>
            <form onSubmit={handleCreateItem} className="items-write-form">
              <div className="items-tag-row">
                {["사료/간식", "의류/하네스", "장난감/용품"].map((c) => (
                  <button
                    type="button"
                    key={c}
                    onClick={() => setCat(c)}
                    className={`items-tag-choice ${
                      cat === c
                        ? "items-tag-on"
                        : "items-tag-off"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <input
                type="text"
                placeholder="게시글 제목 (예: 눈물 사료 추천 / 대형견 옷 가격 문의)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="items-title-input"
              />
              <div className="items-field-grid">
                <input
                  type="text"
                  placeholder="제품/브랜드명"
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  className="items-field-input"
                />
                <input
                  type="text"
                  placeholder="가격 또는 희망가격대"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="items-field-input"
                />
              </div>
              <textarea
                rows={3}
                placeholder="추천 이유나 궁금한 점을 자유롭게 적어주세요."
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="items-body-input"
              />
              <button
                type="submit"
                className="items-submit"
              >
                등록하기
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
