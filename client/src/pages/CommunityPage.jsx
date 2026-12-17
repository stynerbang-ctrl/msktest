import "../styles/community.css";
import { useState } from "react";
import DiarySubView from "./community/DiarySubView";
import QnaSubView from "./community/QnaSubView";
import ItemsSubView from "./community/ItemsSubView";

export default function CommunityPage({
  role,
  userInfo,
  selectedDate,
  setSelectedDate,
  diaries,
  onAddDiary,
  onSendDiaryMessage,
  qnaList,
  onAddQna,
  onAddAnswer,
  itemsList,
  onAddItem,
  onAddItemComment,
  showToast
}) {
  const [subMenu, setSubMenu] = useState("diary"); // diary | qna | items

  return (
    <div className="community-page">
      {/* 상단 세부 메뉴 탭: 그림일기 | 육아 QnA | 육아템 */}
      <div className="community-subnav">
        <div className="community-subnav-grid">
          <button
            onClick={() => setSubMenu("diary")}
            className={`community-subnav-tab ${
              subMenu === "diary"
                ? "community-is-active"
                : "community-is-idle"
            }`}
          >
            <span>🎨</span>
            <span>그림일기</span>
          </button>
          <button
            onClick={() => setSubMenu("qna")}
            className={`community-subnav-tab ${
              subMenu === "qna"
                ? "community-is-active"
                : "community-is-idle"
            }`}
          >
            <span>🩺</span>
            <span>육아 QnA</span>
          </button>
          <button
            onClick={() => setSubMenu("items")}
            className={`community-subnav-tab ${
              subMenu === "items"
                ? "community-is-active"
                : "community-is-idle"
            }`}
          >
            <span>🛍️</span>
            <span>육아템</span>
          </button>
        </div>
      </div>

      {subMenu === "diary" && (
        <DiarySubView
          role={role}
          userInfo={userInfo}
          selectedDate={selectedDate}
          setSelectedDate={setSelectedDate}
          diaries={diaries}
          onAddDiary={onAddDiary}
          onSendDiaryMessage={onSendDiaryMessage}
          showToast={showToast}
        />
      )}

      {subMenu === "qna" && (
        <QnaSubView
          userInfo={userInfo}
          qnaList={qnaList}
          onAddQna={onAddQna}
          onAddAnswer={onAddAnswer}
          showToast={showToast}
        />
      )}

      {subMenu === "items" && (
        <ItemsSubView
          userInfo={userInfo}
          itemsList={itemsList}
          onAddItem={onAddItem}
          onAddItemComment={onAddItemComment}
          showToast={showToast}
        />
      )}
    </div>
  );
}
