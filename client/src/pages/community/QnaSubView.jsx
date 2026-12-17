import "../../styles/qna.css";
import { useState } from "react";
import Icon from "../../components/Icon";

export default function QnaSubView({ userInfo, qnaList, onAddQna, onAddAnswer, showToast }) {
  const [selectedTag, setSelectedTag] = useState("전체");
  const [selectedPostId, setSelectedPostId] = useState(null);
  const [answerText, setAnswerText] = useState("");
  const [isWriting, setIsWriting] = useState(false);

  // 새 질문 폼
  const [newTag, setNewTag] = useState("건강/증상");
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");

  const tags = ["전체", "건강/증상", "식사/영양", "행동/훈련"];
  const filtered = selectedTag === "전체" ? qnaList : qnaList.filter((q) => q.tag === selectedTag);
  const activePost = qnaList.find((q) => q.id === selectedPostId);

  const handleCreatePost = (e) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim()) return;
    onAddQna({
      id: `q-${Date.now()}`,
      tag: newTag,
      title: newTitle,
      author: userInfo.name,
      time: "방금 전",
      views: 1,
      content: newContent,
      answers: []
    });
    setNewTitle("");
    setNewContent("");
    setIsWriting(false);
    showToast("🩺 육아 QnA 질문이 등록되었습니다!");
  };

  const handleAnswerSubmit = (e) => {
    e.preventDefault();
    if (!answerText.trim() || !activePost) return;
    onAddAnswer(activePost.id, {
      id: `ans-${Date.now()}`,
      author: userInfo.name,
      text: answerText.trim(),
      time: "방금 전"
    });
    setAnswerText("");
    showToast("💡 답변이 등록되었습니다!");
  };

  return (
    <div className="qna-view">
      {/* 상단 필터 & 질문하기 버튼 */}
      <div className="qna-top-row">
        <div className="qna-filters no-scrollbar">
          {tags.map((t) => (
            <button
              key={t}
              onClick={() => setSelectedTag(t)}
              className={`qna-filter ${
                selectedTag === t
                  ? "qna-is-active"
                  : "qna-is-idle"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <button
          onClick={() => setIsWriting(true)}
          className="qna-ask-button"
        >
          <Icon name="plus" className="qna-icon-small" />
          <span>질문하기</span>
        </button>
      </div>

      {/* 안내 배너 */}
      <div className="qna-notice-banner">
        <span className="qna-banner-icon">🩺</span>
        <span>아이가 갑자기 아프거나 이상 행동을 보일 때 선배 견주님들과 경험을 나눠보세요!</span>
      </div>

      {/* 질문 리스트 */}
      <div className="qna-list">
        {filtered.map((q) => (
          <div
            key={q.id}
            onClick={() => setSelectedPostId(q.id)}
            className="qna-card"
          >
            <div className="qna-row-between">
              <span className="qna-card-tag">
                Q. {q.tag}
              </span>
              <span className="qna-photo-hint">{q.time}</span>
            </div>
            <h3 className="qna-card-title">{q.title}</h3>
            <p className="qna-card-text">{q.content}</p>
            <div className="qna-card-meta">
              <span>{q.author}</span>
              <span className="qna-card-count">
                💬 답변 {q.answers.length}개
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* 질문 상세 & 답변 달기 모달 */}
      {activePost && (
        <div className="qna-overlay animate-fadeIn">
          <div className="qna-dialog">
            <div className="qna-dialog-head">
              <span className="qna-dialog-tag">
                {activePost.tag}
              </span>
              <button onClick={() => setSelectedPostId(null)} className="qna-close-button">
                <Icon name="x" className="qna-close-icon" />
              </button>
            </div>

            <div className="qna-dialog-body">
              <div>
                <h3 className="qna-dialog-title">{activePost.title}</h3>
                <p className="qna-dialog-meta">
                  {activePost.author} · {activePost.time}
                </p>
              </div>

              <div className="qna-question">
                {activePost.content}
              </div>

              <div className="qna-answers">
                <h4 className="qna-strong-text">
                  견주님들의 답변 ({activePost.answers.length})
                </h4>
                {activePost.answers.length === 0 ? (
                  <p className="qna-no-answer">
                    아직 답변이 없어요. 첫 번째 따뜻한 조언을 남겨주세요!
                  </p>
                ) : (
                  activePost.answers.map((ans) => (
                    <div key={ans.id} className="qna-answer">
                      <div className="qna-answer-head">
                        <span className="qna-answer-author">🐾 {ans.author}</span>
                        <span className="qna-answer-time">{ans.time}</span>
                      </div>
                      <p className="qna-answer-text">{ans.text}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <form onSubmit={handleAnswerSubmit} className="qna-answer-form">
              <input
                type="text"
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="비슷한 경험이나 조언을 남겨주세요..."
                className="qna-answer-input"
              />
              <button
                type="submit"
                className="qna-answer-send"
              >
                답변등록
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 질문 작성 모달 */}
      {isWriting && (
        <div className="qna-overlay animate-fadeIn">
          <div className="qna-write-sheet">
            <div className="qna-row-between">
              <h3 className="qna-write-title">🩺 육아 QnA 질문 올리기</h3>
              <button onClick={() => setIsWriting(false)}>
                <Icon name="x" className="qna-close-icon" />
              </button>
            </div>
            <form onSubmit={handleCreatePost} className="qna-write-form">
              <div className="qna-form-row">
                {["건강/증상", "식사/영양", "행동/훈련"].map((t) => (
                  <button
                    type="button"
                    key={t}
                    onClick={() => setNewTag(t)}
                    className={`qna-tag-choice ${
                      newTag === t
                        ? "qna-tag-on"
                        : "qna-tag-off"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <input
                type="text"
                placeholder="증상이나 궁금한 점을 한 줄로 요약해주세요"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="qna-title-input"
              />
              <textarea
                rows={4}
                placeholder="아이의 나이, 견종, 증상 시작 시점 등을 자세히 적어주시면 더 정확한 도움을 받을 수 있어요."
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                className="qna-body-input"
              />
              <button
                type="submit"
                className="qna-submit"
              >
                질문 등록하기
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
