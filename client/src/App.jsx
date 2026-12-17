import "./styles/layout.css";
import { useState } from "react";
import Icon from "./components/Icon";
import CommunityPage from "./pages/CommunityPage";
import NearbyPage from "./pages/NearbyPage";
import NoticePage from "./pages/NoticePage";
import AuthPage from "./pages/AuthPage";
import { INITIAL_DIARIES } from "./data/diaries";
import { INITIAL_QNA } from "./data/qna";
import { INITIAL_ITEMS } from "./data/items";
import { INITIAL_NOTICES } from "./data/notices";

export default function App() {
  const [currentRoute, setCurrentRoute] = useState("/community"); // /community | /nearby | /notice | /auth
  const [role, setRole] = useState("owner");
  const [selectedDate, setSelectedDate] = useState("2026-12-11");
  const [diaries, setDiaries] = useState(INITIAL_DIARIES);
  const [qnaList, setQnaList] = useState(INITIAL_QNA);
  const [itemsList, setItemsList] = useState(INITIAL_ITEMS);
  const [notices, setNotices] = useState(INITIAL_NOTICES);
  const [toastMsg, setToastMsg] = useState("");
  const [userInfo, setUserInfo] = useState({
    loggedIn: true,
    name: "보리 보호자님",
    subInfo: "반려견: 보리 (골든리트리버)",
    address: "서울 강남구 역삼동 123-45",
    fullAddress: "서울 강남구 역삼동 123-45 멍멍아파트 101동 502호"
  });

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg("");
    }, 2800);
  };

  const toggleQuickRole = () => {
    const nextRole = role === "owner" ? "teacher" : "owner";
    setRole(nextRole);
    setUserInfo((prev) => ({
      ...prev,
      name: nextRole === "teacher" ? "이솔이 선생님" : "보리 보호자님",
      subInfo: nextRole === "teacher" ? "햇살반 담임 선생님" : "반려견: 보리 (골든리트리버)"
    }));
    showToast(
      nextRole === "teacher"
        ? "👩‍🏫 선생님 모드로 전환되었습니다 (일기/공지 작성 및 보호자 소통)"
        : "🐶 보호자 모드로 전환되었습니다"
    );
  };

  const handleAddDiary = (newDiary) => {
    setDiaries((prev) => ({
      ...prev,
      [newDiary.date]: newDiary
    }));
  };

  const handleSendDiaryMessage = (dateKey, newMsg) => {
    setDiaries((prev) => {
      const target = prev[dateKey];
      if (!target) return prev;
      return {
        ...prev,
        [dateKey]: {
          ...target,
          messages: [...(target.messages || []), newMsg]
        }
      };
    });
  };

  const handleAddQna = (newPost) => {
    setQnaList((prev) => [newPost, ...prev]);
  };

  const handleAddAnswer = (postId, newAnswer) => {
    setQnaList((prev) =>
      prev.map((q) => (q.id === postId ? { ...q, answers: [...q.answers, newAnswer] } : q))
    );
  };

  const handleAddItem = (newItem) => {
    setItemsList((prev) => [newItem, ...prev]);
  };

  const handleAddItemComment = (itemId, newComment) => {
    setItemsList((prev) =>
      prev.map((it) => (it.id === itemId ? { ...it, comments: [...it.comments, newComment] } : it))
    );
  };

  const handleAddNotice = (newNotice) => {
    setNotices((prev) => [newNotice, ...prev]);
  };

  return (
    <div className="app-screen">
      <div className="app-phone">
        {/* 최상단 앱 헤더 */}
        <header className="app-header">
          <div onClick={() => setCurrentRoute("/community")} className="app-brand">
            <div className="app-brand-logo">
              🐾
            </div>
            <div>
              <h1 className="app-brand-title">
                멍멍다이어리
              </h1>
              <span className="app-brand-subtitle">
                반려견 유치원 & 육아 커뮤니티
              </span>
            </div>
          </div>

          <button
            onClick={toggleQuickRole}
            title="클릭하여 보호자/선생님 권한 전환"
            className={`app-role-button ${
              role === "teacher" ? "app-is-teacher" : "app-is-owner"
            }`}
          >
            <span>{role === "teacher" ? "👩‍🏫 선생님" : "🐶 보호자"}</span>
            <span className="app-role-switch">전환</span>
          </button>
        </header>

        {/* 메인 라우터 영역 */}
        <main className="app-main">
          {currentRoute === "/community" && (
            <CommunityPage
              role={role}
              userInfo={userInfo}
              selectedDate={selectedDate}
              setSelectedDate={setSelectedDate}
              diaries={diaries}
              onAddDiary={handleAddDiary}
              onSendDiaryMessage={handleSendDiaryMessage}
              qnaList={qnaList}
              onAddQna={handleAddQna}
              onAddAnswer={handleAddAnswer}
              itemsList={itemsList}
              onAddItem={handleAddItem}
              onAddItemComment={handleAddItemComment}
              showToast={showToast}
            />
          )}
          {currentRoute === "/nearby" && (
            <NearbyPage showToast={showToast} />
          )}
          {currentRoute === "/notice" && (
            <NoticePage
              role={role}
              notices={notices}
              onAddNotice={handleAddNotice}
              showToast={showToast}
            />
          )}
          {currentRoute === "/auth" && (
            <AuthPage
              role={role}
              setRole={setRole}
              userInfo={userInfo}
              setUserInfo={setUserInfo}
              showToast={showToast}
            />
          )}
        </main>

        {/* 토스트 알림 */}
        {toastMsg && (
          <div className="app-toast animate-fadeIn">
            {toastMsg}
          </div>
        )}

        {/* 하단 4개 모바일 탭 내비게이션: 공지사항 / 내 주변 / 커뮤니티 / 로그인 */}
        <nav className="app-bottom-nav">
          <button
            onClick={() => setCurrentRoute("/notice")}
            className={`app-tab ${
              currentRoute === "/notice"
                ? "app-is-active"
                : "app-is-idle"
            }`}
          >
            <Icon name="bell" className="app-tab-icon" />
            <span className="app-tab-label">공지사항</span>
          </button>

          <button
            onClick={() => setCurrentRoute("/nearby")}
            className={`app-tab ${
              currentRoute === "/nearby"
                ? "app-is-nearby"
                : "app-is-idle"
            }`}
          >
            <Icon name="mapPin" className="app-tab-icon" />
            <span className="app-tab-label">내 주변</span>
          </button>

          <button
            onClick={() => setCurrentRoute("/community")}
            className={`app-tab ${
              currentRoute === "/community"
                ? "app-is-active"
                : "app-is-idle"
            }`}
          >
            <Icon name="community" className="app-tab-icon" />
            <span className="app-tab-label">커뮤니티</span>
          </button>

          <button
            onClick={() => setCurrentRoute("/auth")}
            className={`app-tab ${
              currentRoute === "/auth"
                ? "app-is-active"
                : "app-is-idle"
            }`}
          >
            <Icon name="user" className="app-tab-icon" />
            <span className="app-tab-label">로그인</span>
          </button>
        </nav>
      </div>
    </div>
  );
}
