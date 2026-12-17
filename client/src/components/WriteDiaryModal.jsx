import "../styles/write-diary-modal.css";
import { useState } from "react";
import Icon from "./Icon";
import CrayonDogIllustration from "./CrayonDogIllustration";

export default function WriteDiaryModal({ date, onSave, onClose }) {
  const samplePhotos = [
    {
      id: "up1",
      label: "잔디밭 공놀이 사진",
      url: "https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=800&q=80",
      styleType: "park"
    },
    {
      id: "up2",
      label: "고구마 간식 기다리는 사진",
      url: "https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=800&q=80",
      styleType: "snack"
    }
  ];

  const [selectedPhotoIdx, setSelectedPhotoIdx] = useState(0);
  const [isConvertingArt, setIsConvertingArt] = useState(false);
  const [convertedDone, setConvertedDone] = useState(false);

  const [keywords, setKeywords] = useState("친구들, 산책, 간식, 신남");
  const [isGeneratingText, setIsGeneratingText] = useState(false);
  const [title, setTitle] = useState("신나는 유치원 하루!");
  const [diaryText, setDiaryText] = useState("");
  const [teacherNote, setTeacherNote] = useState("");

  const handleConvertIllustration = () => {
    setIsConvertingArt(true);
    setConvertedDone(false);
    setTimeout(() => {
      setIsConvertingArt(false);
      setConvertedDone(true);
    }, 700);
  };

  const handleGenerateChildDiary = () => {
    setIsGeneratingText(true);
    setTimeout(() => {
      const kwList = keywords.split(",").map((k) => k.trim()).filter(Boolean);
      const k1 = kwList[0] || "친구들";
      const k2 = kwList[1] || "공놀이";
      const k3 = kwList[2] || "간식";
      setDiaryText(
        `오늘 유치원에서 ${k1}이랑 ${k2}를 햇다. 선생님이 맛잇는 ${k3}도 주셔서 기분이 엄청 조앗다. 내일도 빨리 유치원 가고십다!`
      );
      setIsGeneratingText(false);
    }, 650);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!diaryText.trim()) {
      alert("AI 글짓기 버튼을 누르거나 일기 내용을 입력해주세요!");
      return;
    }
    onSave({
      date,
      dogName: "보리 (골든리트리버)",
      weather: "☀️ 맑음",
      title: title || "오늘의 그림일기",
      illustrationType: samplePhotos[selectedPhotoIdx].styleType,
      content: diaryText,
      teacherNote:
        teacherNote ||
        "오늘 하루도 친구들과 사이좋게 잘 지냈어요! 컨디션도 최고였습니다.",
      messages: [
        {
          id: `m-${Date.now()}`,
          sender: "teacher",
          name: "이솔이 선생님",
          text: "오늘 그림일기 등록 완료했습니다! 궁금하신 점은 편하게 남겨주세요 😊",
          time: "방금 전"
        }
      ],
      photos: [
        {
          id: `new-${Date.now()}-1`,
          caption: samplePhotos[selectedPhotoIdx].label,
          url: samplePhotos[selectedPhotoIdx].url
        },
        {
          id: `new-${Date.now()}-2`,
          caption: "선생님과 함께한 오후 놀이",
          url: "https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&w=800&q=80"
        }
      ]
    });
    onClose();
  };

  return (
    <div className="write-overlay animate-fadeIn">
      <div className="write-sheet">
        <div className="write-sheet-head">
          <div>
            <span className="write-head-date">
              👩‍🏫 선생님 전용 AI 일기 생성기
            </span>
            <h2 className="write-head-title">{date} 그림일기 작성</h2>
          </div>
          <button onClick={onClose} className="write-close-button">
            <Icon name="x" className="write-tab-icon" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="write-form">
          <div className="write-photo-box">
            <div className="write-box-head">
              <span className="write-box-title">
                1️⃣ 원본 사진 선택 → 어린이 그림체 변환
              </span>
              <span className="write-box-badge">
                Hugging Face Model
              </span>
            </div>

            <div className="write-photo-grid">
              {samplePhotos.map((p, idx) => (
                <button
                  type="button"
                  key={p.id}
                  onClick={() => {
                    setSelectedPhotoIdx(idx);
                    setConvertedDone(false);
                  }}
                  className={`write-photo-choice ${
                    selectedPhotoIdx === idx
                      ? "write-is-picked"
                      : "write-is-unpicked"
                  }`}
                >
                  <img src={p.url} alt={p.label} className="write-photo-image" />
                  <div className="write-photo-name">
                    {p.label}
                  </div>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleConvertIllustration}
              disabled={isConvertingArt}
              className="write-ai-button"
            >
              <Icon name="sparkles" className="write-icon-sm" />
              {isConvertingArt ? "크레파스 그림체로 변환 중..." : "선택한 사진 어린이 그림체로 변환하기"}
            </button>

            {convertedDone && (
              <div className="write-ai-preview">
                <div className="write-preview-image">
                  <CrayonDogIllustration type={samplePhotos[selectedPhotoIdx].styleType} />
                </div>
                <p className="write-preview-caption">
                  ✨ 어린이 크레파스 그림체 변환 완료!
                </p>
              </div>
            )}
          </div>

          <div className="write-chat-box">
            <span className="write-chat-label">
              2️⃣ 키워드 입력 → 어린이 작문 AI 일기 생성
            </span>
            <div className="write-chat-row">
              <input
                type="text"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                className="write-chat-input"
                placeholder="예: 공놀이, 고구마 간식, 낮잠"
              />
              <button
                type="button"
                onClick={handleGenerateChildDiary}
                disabled={isGeneratingText}
                className="write-chat-send"
              >
                {isGeneratingText ? "작성중..." : "AI 글짓기"}
              </button>
            </div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="write-title-input"
            />
            <textarea
              rows={3}
              value={diaryText}
              onChange={(e) => setDiaryText(e.target.value)}
              placeholder="AI 글짓기 버튼을 누르면 귀여운 일기가 자동 생성됩니다."
              className="write-ai-textarea font-handwriting"
            />
          </div>

          <div className="write-field">
            <label className="write-field-label">
              3️⃣ 유치원 선생님 특이사항
            </label>
            <textarea
              rows={2}
              value={teacherNote}
              onChange={(e) => setTeacherNote(e.target.value)}
              placeholder="보호자님께 전달할 특이사항을 적어주세요."
              className="write-note-textarea"
            />
          </div>

          <button
            type="submit"
            className="write-submit"
          >
            그림일기 등록하기
          </button>
        </form>
      </div>
    </div>
  );
}
