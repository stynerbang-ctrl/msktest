import "../../styles/diary.css";
import { useState, useRef, useEffect } from "react";
import Icon from "../../components/Icon";
import CrayonDogIllustration from "../../components/CrayonDogIllustration";
import CalendarModal from "../../components/CalendarModal";
import WriteDiaryModal from "../../components/WriteDiaryModal";

export default function DiarySubView({
  role,
  userInfo,
  selectedDate,
  setSelectedDate,
  diaries,
  onAddDiary,
  onSendDiaryMessage,
  showToast
}) {
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [isWriteOpen, setIsWriteOpen] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);

  // 갤러리 저장 선택 모드 상태
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [selectedItems, setSelectedItems] = useState([]);

  // 선생님 ↔ 견주 소통창 메시지 입력 상태
  const [chatInput, setChatInput] = useState("");

  const touchStartX = useRef(null);
  const touchEndX = useRef(null);

  const currentDiary = diaries[selectedDate];

  useEffect(() => {
    setSlideIndex(0);
    setIsSelectMode(false);
    setSelectedItems([]);
  }, [selectedDate]);

  const totalSlides = currentDiary ? 1 + currentDiary.photos.length : 0;
  const allItemIds = currentDiary ? ["diary-card", ...currentDiary.photos.map((p) => p.id)] : [];

  const handleTouchStart = (e) => {
    touchStartX.current = e.targetTouches[0].clientX;
  };
  const handleTouchMove = (e) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };
  const handleTouchEnd = () => {
    if (!touchStartX.current || !touchEndX.current) return;
    const distance = touchStartX.current - touchEndX.current;
    if (distance > 45 && slideIndex < totalSlides - 1) setSlideIndex((prev) => prev + 1);
    else if (distance < -45 && slideIndex > 0) setSlideIndex((prev) => prev - 1);
    touchStartX.current = null;
    touchEndX.current = null;
  };

  const toggleSelectItem = (id) => {
    setSelectedItems((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleToggleSelectAll = () => {
    setSelectedItems(selectedItems.length === allItemIds.length ? [] : [...allItemIds]);
  };

  const handleSaveToGallery = () => {
    if (!isSelectMode) {
      setIsSelectMode(true);
      setSelectedItems(["diary-card"]);
      return;
    }
    if (selectedItems.length === 0) {
      showToast("저장할 그림일기나 사진을 선택해주세요!");
      return;
    }
    showToast(`📱 선택한 ${selectedItems.length}개 항목이 휴대폰 갤러리에 저장되었습니다!`);
    setIsSelectMode(false);
    setSelectedItems([]);
  };

  const handleChatSubmit = (e) => {
    e.preventDefault();
    if (!chatInput.trim() || !currentDiary) return;
    onSendDiaryMessage(selectedDate, {
      id: `msg-${Date.now()}`,
      sender: role,
      name: userInfo.name,
      text: chatInput.trim(),
      time: "방금 전"
    });
    setChatInput("");
    showToast("💬 소통창에 메시지가 등록되었습니다!");
  };

  const formattedTopDate = selectedDate.replaceAll("-", ".");

  return (
    <div className="diary-view">
      {/* 날짜 & 갤러리 저장 컨트롤 바 */}
      <div className="diary-toolbar">
        <button
          onClick={() => setIsCalendarOpen(true)}
          className="diary-date-button"
        >
          <Icon name="calendar" className="diary-calendar-icon" />
          <span>{formattedTopDate}</span>
          <Icon name="chevronDown" className="diary-calendar-icon" />
        </button>

        <div className="diary-actions">
          {currentDiary && isSelectMode && (
            <>
              <button
                onClick={handleToggleSelectAll}
                className="diary-select-all"
              >
                {selectedItems.length === allItemIds.length ? "전체 해제" : "모두 선택"}
              </button>
              <button
                onClick={() => {
                  setIsSelectMode(false);
                  setSelectedItems([]);
                }}
                className="diary-cancel-select"
              >
                취소
              </button>
            </>
          )}

          {currentDiary && (
            <button
              onClick={handleSaveToGallery}
              className={`diary-select-button ${
                isSelectMode ? "diary-is-confirm" : "diary-is-start"
              }`}
            >
              <Icon name="download" className="diary-icon-small" />
              <span>{isSelectMode ? `저장 (${selectedItems.length})` : "갤러리 저장"}</span>
            </button>
          )}

          {role === "teacher" && (
            <button
              onClick={() => setIsWriteOpen(true)}
              className="diary-write-button"
            >
              <Icon name="plus" className="diary-icon-small" />
              <span>일기쓰기</span>
            </button>
          )}
        </div>
      </div>

      {isSelectMode && currentDiary && (
        <div className="diary-select-banner animate-fadeIn">
          <span>왼쪽 상단 체크박스를 눌러 저장할 항목을 고르세요!</span>
          <span className="diary-select-count">
            {selectedItems.length}/{allItemIds.length}개
          </span>
        </div>
      )}

      {!currentDiary ? (
        <div className="diary-empty">
          <div className="diary-empty-icon">
            🐾
          </div>
          <div>
            <h3 className="diary-empty-title">이 날은 아직 그림일기가 없어요</h3>
            <p className="diary-empty-text">날짜를 눌러 🐶 표시가 있는 날을 확인해보세요!</p>
          </div>
          {role === "teacher" && (
            <button
              onClick={() => setIsWriteOpen(true)}
              className="diary-empty-button"
            >
              <Icon name="sparkles" className="diary-icon-md" />
              <span>AI 그림일기 작성하기</span>
            </button>
          )}
        </div>
      ) : (
        <div className="diary-content">
          {/* 반려견 프로필 & 스와이프 힌트 */}
          <div className="diary-date-row">
            <div className="diary-profile">
              <span className="diary-profile-icon">
                🐕
              </span>
              <div>
                <p className="diary-profile-name">{currentDiary.dogName}</p>
                <p className="diary-profile-sub">날씨: {currentDiary.weather}</p>
              </div>
            </div>
            <span className="diary-weather">
              👈 스와이프 사진 ({slideIndex + 1}/{totalSlides})
            </span>
          </div>

          {/* 스와이프 캐러셀 */}
          <div
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            className="diary-carousel"
          >
            {slideIndex > 0 && (
              <button
                onClick={() => setSlideIndex((prev) => prev - 1)}
                className="diary-arrow-left"
              >
                <Icon name="chevronLeft" className="diary-icon-lg" />
              </button>
            )}
            {slideIndex < totalSlides - 1 && (
              <button
                onClick={() => setSlideIndex((prev) => prev + 1)}
                className="diary-arrow-right"
              >
                <Icon name="chevronRight" className="diary-icon-lg" />
              </button>
            )}

            {slideIndex === 0 && (
              <div className="diary-slide-diary animate-fadeIn">
                {isSelectMode && (
                  <button
                    onClick={() => toggleSelectItem("diary-card")}
                    className={`diary-check-button ${
                      selectedItems.includes("diary-card")
                        ? "diary-is-checked"
                        : "diary-is-unchecked"
                    }`}
                  >
                    <Icon name="check" className="diary-icon-md" />
                  </button>
                )}

                <div className="diary-diary-head">
                  <span>📅 {formattedTopDate}</span>
                  <span>제목: {currentDiary.title}</span>
                </div>

                <div className="diary-drawing">
                  <CrayonDogIllustration type={currentDiary.illustrationType} />
                </div>

                <div className="diary-diary-card">
                  <div className="diary-diary-card-head">
                    <span className="diary-diary-badge">
                      🐶 보리의 그림일기
                    </span>
                    <span className="diary-diary-hint">AI 어린이 작문</span>
                  </div>
                  <p className="diary-diary-text font-handwriting">
                    {currentDiary.content}
                  </p>
                </div>
              </div>
            )}

            {slideIndex > 0 && (() => {
              const photo = currentDiary.photos[slideIndex - 1];
              const isChecked = selectedItems.includes(photo.id);
              return (
                <div className="diary-slide-photo animate-fadeIn">
                  {isSelectMode && (
                    <button
                      onClick={() => toggleSelectItem(photo.id)}
                      className={`diary-check-button ${
                        isChecked
                          ? "diary-is-checked"
                          : "diary-is-unchecked"
                      }`}
                    >
                      <Icon name="check" className="diary-icon-md" />
                    </button>
                  )}
                  <div className="diary-photo-counter">
                    <Icon name="camera" className="diary-counter-icon" />
                    <span>사진 {slideIndex}/{currentDiary.photos.length}</span>
                  </div>
                  <img src={photo.url} alt={photo.caption} className="diary-photo" />
                  <div className="diary-photo-footer">
                    <p className="diary-photo-caption">{photo.caption}</p>
                    <span className="diary-photo-hint">{formattedTopDate}</span>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* 썸네일 바 */}
          <div className="diary-thumbs no-scrollbar">
            <button
              onClick={() => setSlideIndex(0)}
              className={`diary-thumb ${
                slideIndex === 0 ? "diary-is-current" : "diary-is-other"
              }`}
            >
              <div className="diary-thumb-diary">
                <span className="diary-thumb-emoji">🎨</span>
                <span>그림일기</span>
              </div>
            </button>
            {currentDiary.photos.map((photo, idx) => (
              <button
                key={photo.id}
                onClick={() => setSlideIndex(idx + 1)}
                className={`diary-thumb ${
                  slideIndex === idx + 1 ? "diary-is-current" : "diary-is-dimmed"
                }`}
              >
                <img src={photo.url} alt="" className="diary-thumb-image" />
              </button>
            ))}
          </div>

          {/* 유치원 선생님 특이사항 칸 */}
          <div className="diary-teacher-note">
            <div className="diary-row-between">
              <div className="diary-teacher-head">
                <Icon name="note" className="diary-teacher-icon" />
                <span>유치원 선생님 특이사항</span>
              </div>
              <span className="diary-teacher-time">담당: 이솔이 선생님</span>
            </div>
            <p className="diary-teacher-text">
              {currentDiary.teacherNote}
            </p>
          </div>

          {/* [신규 기능] 선생님 ↔ 견주 소통창 (채팅 앱 UI 스타일 게시판형 소통) */}
          <div className="diary-chat-card">
            <div className="diary-chat-head">
              <div className="diary-actions">
                <Icon name="chat" className="diary-chat-head-icon" />
                <span className="diary-chat-title">선생님 · 보호자 알림장 소통창</span>
              </div>
              <span className="diary-chat-badge">
                대화형 게시판
              </span>
            </div>

            {/* 말풍선 대화 영역 */}
            <div className="diary-messages">
              {(currentDiary.messages || []).length === 0 ? (
                <p className="diary-messages-empty">
                  오늘 아이에 대해 궁금한 점이나 전달사항을 남겨보세요!
                </p>
              ) : (
                currentDiary.messages.map((msg) => {
                  const isMine = msg.sender === role;
                  const isTeacherMsg = msg.sender === "teacher";
                  return (
                    <div
                      key={msg.id}
                      className={`diary-message ${isMine ? "diary-is-mine" : "diary-is-theirs"} animate-fadeIn`}
                    >
                      <div className="diary-message-meta">
                        <span className="diary-message-author">
                          {isTeacherMsg ? `👩‍🏫 ${msg.name}` : `🐶 ${msg.name}`}
                        </span>
                      </div>
                      <div className={`diary-bubble-row ${isMine ? "diary-row-reverse" : "diary-row-normal"}`}>
                        <div
                          className={`diary-bubble ${
                            isMine
                              ? "diary-bubble-mine"
                              : "diary-bubble-theirs"
                          }`}
                        >
                          {msg.text}
                        </div>
                        <span className="diary-message-time">{msg.time}</span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* 메시지 입력창 */}
            <form onSubmit={handleChatSubmit} className="diary-chat-form">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={
                  role === "teacher"
                    ? "보호자님께 전달할 메시지를 입력하세요..."
                    : "선생님께 궁금한 점이나 전달사항을 남겨주세요..."
                }
                className="diary-chat-input"
              />
              <button
                type="submit"
                className="diary-chat-send"
              >
                <Icon name="send" className="diary-icon-md" />
              </button>
            </form>
          </div>
        </div>
      )}

      {isCalendarOpen && (
        <CalendarModal
          selectedDate={selectedDate}
          diaryDates={Object.keys(diaries)}
          onSelectDate={(d) => setSelectedDate(d)}
          onClose={() => setIsCalendarOpen(false)}
        />
      )}

      {isWriteOpen && (
        <WriteDiaryModal
          date={selectedDate}
          onSave={(newDiary) => {
            onAddDiary(newDiary);
            showToast("✨ 새로운 AI 그림일기가 등록되었습니다!");
          }}
          onClose={() => setIsWriteOpen(false)}
        />
      )}
    </div>
  );
}
