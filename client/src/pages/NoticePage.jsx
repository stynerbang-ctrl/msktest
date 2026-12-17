import "../styles/notice.css";
import { useState } from "react";
import Icon from "../components/Icon";

export default function NoticePage({ role, notices, onAddNotice, showToast }) {
  const [subTab, setSubTab] = useState("전체");
  const [selectedNotice, setSelectedNotice] = useState(null);
  const [isWriting, setIsWriting] = useState(false);

  const [newCategory, setNewCategory] = useState("공지사항");
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");

  const filteredNotices =
    subTab === "전체" ? notices : notices.filter((item) => item.category === subTab);

  const handleCreateNotice = (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    onAddNotice({
      id: Date.now(),
      category: newCategory,
      title: newTitle,
      date: "2026.12.13",
      author: "이솔이 선생님",
      pinned: false,
      content: newContent
    });
    setNewTitle("");
    setNewContent("");
    setIsWriting(false);
    showToast("📢 공지사항이 등록되었습니다!");
  };

  return (
    <div className="notice-wrapper">
      <div className="notice-toolbar">
        <div className="notice-tabs">
          {["전체", "공지사항", "행사 안내"].map((tab) => (
            <button
              key={tab}
              onClick={() => setSubTab(tab)}
              className={`notice-tab ${
                subTab === tab ? "notice-tab-active" : "notice-is-idle"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {role === "teacher" && (
          <button
            onClick={() => setIsWriting(true)}
            className="notice-write-button"
          >
            <Icon name="plus" className="notice-icon-small" />
            <span>글쓰기</span>
          </button>
        )}
      </div>

      <div className="notice-view">
        {filteredNotices.map((notice) => (
          <div
            key={notice.id}
            onClick={() => setSelectedNotice(notice)}
            className="notice-card"
          >
            <div className="notice-row-between">
              <div className="notice-inline-group">
                <span
                  className={`notice-badge ${
                    notice.category === "행사 안내"
                      ? "notice-is-event"
                      : "notice-is-general"
                  }`}
                >
                  {notice.category}
                </span>
                {notice.pinned && <span className="notice-pinned">📌 필독</span>}
              </div>
              <span className="notice-muted-text">{notice.date}</span>
            </div>
            <h3 className="notice-card-title">{notice.title}</h3>
            <p className="notice-card-text">{notice.content}</p>
            <div className="notice-card-meta">작성자: {notice.author}</div>
          </div>
        ))}
      </div>

      {selectedNotice && (
        <div className="notice-overlay animate-fadeIn">
          <div className="notice-dialog">
            <div className="notice-dialog-head">
              <span
                className={`notice-dialog-badge ${
                  selectedNotice.category === "행사 안내"
                    ? "notice-is-event"
                    : "notice-is-general"
                }`}
              >
                {selectedNotice.category}
              </span>
              <button onClick={() => setSelectedNotice(null)} className="notice-close-button">
                <Icon name="x" className="notice-close-icon" />
              </button>
            </div>
            <div>
              <h3 className="notice-dialog-title">{selectedNotice.title}</h3>
              <p className="notice-dialog-date">
                {selectedNotice.date} · {selectedNotice.author}
              </p>
            </div>
            <div className="notice-dialog-body">
              {selectedNotice.content}
            </div>
            <button
              onClick={() => setSelectedNotice(null)}
              className="notice-dialog-button"
            >
              확인
            </button>
          </div>
        </div>
      )}

      {isWriting && (
        <div className="notice-overlay-2 animate-fadeIn">
          <div className="notice-write-sheet">
            <div className="notice-row-between">
              <h3 className="notice-write-title">👩‍🏫 공지사항 / 행사 안내 등록</h3>
              <button onClick={() => setIsWriting(false)}>
                <Icon name="x" className="notice-close-icon" />
              </button>
            </div>
            <form onSubmit={handleCreateNotice} className="notice-write-form">
              <div className="notice-form-row">
                {["공지사항", "행사 안내"].map((cat) => (
                  <button
                    type="button"
                    key={cat}
                    onClick={() => setNewCategory(cat)}
                    className={`notice-tag-choice ${
                      newCategory === cat
                        ? "notice-tag-on"
                        : "notice-tag-off"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              <input
                type="text"
                placeholder="제목을 입력하세요"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="notice-title-input"
              />
              <textarea
                rows={4}
                placeholder="공지 내용을 입력하세요"
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                className="notice-body-input"
              />
              <button
                type="submit"
                className="notice-submit"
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
