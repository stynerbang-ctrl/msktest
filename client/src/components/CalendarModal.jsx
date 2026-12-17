import "../styles/calendar-modal.css";
import { useState } from "react";
import Icon from "./Icon";

export default function CalendarModal({ selectedDate, diaryDates, onSelectDate, onClose }) {
  const [year, month, day] = selectedDate.split("-").map(Number);
  const [viewYear, setViewYear] = useState(year);
  const [viewMonth, setViewMonth] = useState(month);
  const [isEditingYM, setIsEditingYM] = useState(false);
  const [inputYear, setInputYear] = useState(String(year));
  const [inputMonth, setInputMonth] = useState(String(month).padStart(2, "0"));

  const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();
  const firstDayOfWeek = new Date(viewYear, viewMonth - 1, 1).getDay();

  const handleApplyYM = (e) => {
    e.preventDefault();
    const parsedY = parseInt(inputYear, 10);
    const parsedM = parseInt(inputMonth, 10);
    if (parsedY >= 2000 && parsedY <= 2099 && parsedM >= 1 && parsedM <= 12) {
      setViewYear(parsedY);
      setViewMonth(parsedM);
      setIsEditingYM(false);
    } else {
      alert("올바른 연도(2000~2099)와 월(1~12)을 입력해주세요.");
    }
  };

  const prevMonth = () => {
    if (viewMonth === 1) {
      setViewYear(viewYear - 1);
      setViewMonth(12);
    } else {
      setViewMonth(viewMonth - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 12) {
      setViewYear(viewYear + 1);
      setViewMonth(1);
    } else {
      setViewMonth(viewMonth + 1);
    }
  };

  const formattedHeaderDate = `${viewYear}.${String(viewMonth).padStart(2, "0")}.${String(day).padStart(2, "0")}`;

  const cells = [];
  for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  return (
    <div className="calendar-overlay animate-fadeIn">
      <div className="calendar-dialog">
        <div className="calendar-head">
          <div>
            <p className="calendar-head-year">터치해서 년·월 직접 입력</p>
            {!isEditingYM ? (
              <button
                onClick={() => {
                  setInputYear(String(viewYear));
                  setInputMonth(String(viewMonth).padStart(2, "0"));
                  setIsEditingYM(true);
                }}
                className="calendar-title-button"
              >
                <span>{formattedHeaderDate}</span>
                <Icon name="chevronDown" className="calendar-icon-sm" />
              </button>
            ) : (
              <form onSubmit={handleApplyYM} className="calendar-ym-form">
                <input
                  type="number"
                  value={inputYear}
                  onChange={(e) => setInputYear(e.target.value)}
                  className="calendar-year-input"
                />
                <span className="calendar-ym-unit">년</span>
                <input
                  type="number"
                  value={inputMonth}
                  onChange={(e) => setInputMonth(e.target.value)}
                  className="calendar-month-input"
                />
                <span className="calendar-ym-unit">월</span>
                <button
                  type="submit"
                  className="calendar-ym-apply"
                >
                  이동
                </button>
              </form>
            )}
          </div>
          <button onClick={onClose} className="calendar-close-button">
            <Icon name="x" className="calendar-tab-icon" />
          </button>
        </div>

        <div className="calendar-month-bar">
          <button onClick={prevMonth} className="calendar-month-arrow">
            <Icon name="chevronLeft" className="calendar-tab-icon" />
          </button>
          <span className="calendar-month-label">
            {viewYear}년 {viewMonth}월
          </span>
          <button onClick={nextMonth} className="calendar-month-arrow">
            <Icon name="chevronRight" className="calendar-tab-icon" />
          </button>
        </div>

        <div className="calendar-weekdays">
          <span className="calendar-sunday">일</span>
          <span>월</span>
          <span>화</span>
          <span>수</span>
          <span>목</span>
          <span>금</span>
          <span className="calendar-saturday">토</span>
        </div>

        <div className="calendar-days">
          {cells.map((d, idx) => {
            if (!d) return <div key={`empty-${idx}`} className="calendar-day-empty" />;
            const dateKey = `${viewYear}-${String(viewMonth).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            const hasDiary = diaryDates.includes(dateKey);
            const isSelected = dateKey === selectedDate;

            return (
              <button
                key={dateKey}
                onClick={() => {
                  onSelectDate(dateKey);
                  onClose();
                }}
                className={`calendar-day ${
                  isSelected
                    ? "calendar-is-selected"
                    : hasDiary
                    ? "calendar-has-diary"
                    : "calendar-is-plain"
                }`}
              >
                <span className="calendar-day-number">{d}</span>
                {hasDiary ? <span className="calendar-diary-dot">🐶</span> : <span className="calendar-no-dot" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
