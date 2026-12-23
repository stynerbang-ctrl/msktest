import React, { useCallback, useEffect, useState } from 'react';
import { LogoMark } from './Logo';
import './Intro.css';

const SEEN_KEY = 'msk_intro_seen';
const PLAY_MS = 4200; // 인트로가 자동으로 닫히기까지의 시간
const CLOSE_MS = 850; // 원형으로 닫히는 시간 (Intro.css의 transition .8s와 맞춤)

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

const PAWS = [
  { left: 4, top: 232, rotate: '60deg', animationDelay: '0s' },
  { left: 40, top: 205, rotate: '45deg', animationDelay: '.25s' },
  { left: 72, top: 216, rotate: '75deg', animationDelay: '.5s' },
  { left: 104, top: 187, rotate: '55deg', animationDelay: '.75s' }
];

const SPOTS = [
  { label: '유치원', style: { left: 0, top: 60, animationDelay: '1.7s' } },
  { label: '동물병원', style: { right: 0, top: 40, animationDelay: '1.9s' } },
  { label: '산책 친구', style: { right: 14, top: 150, animationDelay: '2.1s' } }
];

// 로고 글자 외곽선 (Logo.jsx의 글자와 같은 모양, 한 글자씩 튀어오르도록 나눔)
const LETTERS = [
  { char: '멍', viewBox: '7 3.5 76.5 94.2', delay: '2.2s', d: 'M66.6 3.7H82.8V58.3H66.6ZM49 24.8H69.8V37.7H49ZM7.1 10.2H52.3V53.8H7.1ZM36.5 22.9H23V41.2H36.5ZM50.5 60.5Q65.6 60.5 74.4 65.4Q83.1 70.3 83.1 79Q83.1 87.8 74.4 92.7Q65.6 97.6 50.5 97.6Q35.4 97.6 26.6 92.7Q17.9 87.8 17.9 79Q17.9 70.3 26.6 65.4Q35.4 60.5 50.5 60.5ZM50.5 72.8Q44.9 72.8 41.2 73.4Q37.6 74 35.8 75.3Q34 76.7 34 79Q34 81.3 35.8 82.7Q37.6 84.1 41.2 84.8Q44.9 85.4 50.5 85.4Q56.1 85.4 59.8 84.8Q63.4 84.1 65.2 82.7Q67 81.3 67 79Q67 76.7 65.2 75.3Q63.4 74 59.8 73.4Q56.1 72.8 50.5 72.8Z' },
  { char: '세', viewBox: '90 3.5 84 94.2', delay: '2.32s', d: 'M129.5 34.1H143.7V47.1H129.5ZM108.1 11.4H120.3V26Q120.3 34.3 119.3 42.3Q118.4 50.4 116.1 57.5Q113.8 64.6 109.8 70.3Q105.9 76 100 79.6L90.4 67.5Q95.8 64.2 99.2 59.5Q102.7 54.9 104.7 49.4Q106.6 43.9 107.3 38Q108.1 32 108.1 26ZM111.7 11.4H123.7V25.2Q123.7 31 124.3 36.7Q124.9 42.4 126.5 47.6Q128.1 52.8 131.1 57.2Q134.1 61.6 139 64.9L130.4 77.5Q124.6 73.9 120.9 68.3Q117.2 62.7 115.2 55.8Q113.2 48.8 112.5 41Q111.7 33.2 111.7 25.2ZM158.3 3.6H173.6V97.4H158.3ZM139.2 4.8H154.2V93.5H139.2Z' },
  { char: '권', viewBox: '180.5 3.5 84.5 94.2', delay: '2.44s', d: 'M204.5 48.3H220.6V68.5H204.5ZM246.4 3.6H262.6V74.1H246.4ZM193.1 83.3H264.6V96.1H193.1ZM193.1 67.5H209.2V86.3H193.1ZM182.8 50.8 180.9 38.2Q189.5 38.1 199.7 37.9Q209.8 37.7 220.4 37Q231.1 36.4 241 35.1L242 46.4Q231.9 48.2 221.4 49.1Q211 50.1 201.2 50.4Q191.3 50.7 182.8 50.8ZM229.6 53.2H249.9V65.5H229.6ZM189.5 7.7H228.9V20.4H189.5ZM218.7 7.7H234.7V10.8Q234.7 14.8 234.4 22.4Q234.1 30 232.3 40.6L216.5 39.6Q218.2 29.1 218.4 21.9Q218.7 14.7 218.7 10.8Z' }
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
    const timer = setTimeout(close, reduced ? 1800 : PLAY_MS);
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

      <div className="intro__stage" aria-hidden="true">
        <div className="intro__ring" />
        {PAWS.map((style) => (
          <svg key={style.left} className="intro__paw" style={style} viewBox="0 0 40 40">
            <ellipse cx="20" cy="27" rx="10" ry="8.5" />
            <circle cx="7" cy="18" r="4.5" />
            <circle cx="15" cy="9" r="4.8" />
            <circle cx="26" cy="9" r="4.8" />
            <circle cx="33" cy="18" r="4.5" />
          </svg>
        ))}
        <LogoMark className="intro__pin" />
        {SPOTS.map(({ label, style }) => (
          <span key={label} className="intro__spot" style={style}>{label}</span>
        ))}
      </div>

      <div className="intro__name" role="img" aria-label="멍세권">
        {LETTERS.map(({ char, viewBox, delay, d }) => (
          <svg key={char} viewBox={viewBox} style={{ animationDelay: delay }} aria-hidden="true">
            <path d={d} />
          </svg>
        ))}
      </div>
      <p className="intro__tagline">주변 반려견 시설 &amp; 육아 커뮤니티</p>
    </section>
  );
}
