import React, { useCallback, useEffect, useState } from 'react';
import { LogoMark, LogoWordmark } from './Logo';
import './Intro.css';

const SEEN_KEY = 'msk_intro_seen';
const PLAY_MS = 2600; // 인트로가 자동으로 닫히기까지의 시간
const CLOSE_MS = 400; // 위로 걷히는 시간 (Intro.css의 transition .4s와 맞춤) → 합쳐서 3초

// 탭을 새로 열어 처음 들어왔을 때만 보여 줍니다. (새로고침, 화면 이동 때는 안 나옴)
// 기기에서 딱 한 번만 보여 주려면 아래 두 곳의 sessionStorage를 localStorage로 바꾸세요.
export function shouldShowIntro() {
  try {
    return !sessionStorage.getItem(SEEN_KEY);
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    sessionStorage.setItem(SEEN_KEY, '1');
  } catch {
    // 저장소를 쓸 수 없는 브라우저에서는 그냥 넘어갑니다.
  }
}

// 걸어 올라오는 발자국: 화면 가운데 기준 위치(px)와 방향, 찍히는 순서
const STEPS = [
  { x: -124, y: 281, rotate: 38, delay: 0 },
  { x: -66, y: 254, rotate: 34, delay: 0.15 },
  { x: -63, y: 193, rotate: 28, delay: 0.3 },
  { x: -14, y: 158, rotate: 22, delay: 0.45 },
  { x: -26, y: 100, rotate: 16, delay: 0.6 }
];

export default function Intro({ onFinish }) {
  const [closing, setClosing] = useState(false);

  const close = useCallback(() => {
    markSeen();
    setClosing(true);
  }, []);

  useEffect(() => {
    // 기기에서 '동작 줄이기'를 켠 경우 움직임 없이 잠깐만 보여 줍니다.
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(close, reduced ? 1500 : PLAY_MS);
    return () => clearTimeout(timer);
  }, [close]);

  useEffect(() => {
    if (!closing) return undefined;
    const timer = setTimeout(onFinish, CLOSE_MS);
    return () => clearTimeout(timer);
  }, [closing, onFinish]);

  return (
    <section className={`intro ${closing ? 'intro--done' : ''}`} aria-label="멍세권 인트로">
      <button type="button" className="intro__skip" onClick={close}>
        건너뛰기
      </button>

      <div className="intro__steps" aria-hidden="true">
        {STEPS.map(({ x, y, rotate, delay }) => (
          <svg
            key={delay}
            viewBox="0 0 40 40"
            style={{ left: x, top: y, rotate: `${rotate}deg`, animationDelay: `${delay}s, 1.15s` }}
          >
            <ellipse cx="20" cy="27" rx="10" ry="8.5" />
            <circle cx="7" cy="18" r="4.5" />
            <circle cx="15" cy="9" r="4.8" />
            <circle cx="26" cy="9" r="4.8" />
            <circle cx="33" cy="18" r="4.5" />
          </svg>
        ))}
      </div>

      {/* 마지막 발바닥이 핀이 되고, 옆으로 비켜서며 가로형 로고가 됩니다 */}
      <div className="intro__logo">
        <LogoMark className="intro__pin" />
        <div className="intro__text">
          <LogoWordmark className="intro__name" />
          <p>주변 반려견 시설 &amp; 육아 커뮤니티</p>
        </div>
      </div>
    </section>
  );
}
