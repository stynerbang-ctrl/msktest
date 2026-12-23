import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import Icon from './Icon';

export default function Layout({ children, role, loggedIn, toastMsg }) {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex justify-center bg-[#EAE4DC]">
      <div className="w-full max-w-[430px] min-h-screen bg-[#FFFBF2] shadow-2xl relative flex flex-col border-x border-amber-200/60">
        {/* 상단 헤더 */}
        <header className="h-[56px] px-4 bg-white/95 backdrop-blur-sm border-b border-amber-100 flex items-center justify-between sticky top-0 z-30">
          <div onClick={() => navigate('/kindergarten')} className="flex items-center gap-2 cursor-pointer">
            <div className="w-8 h-8 rounded-2xl bg-amber-400 flex items-center justify-center text-lg shadow-2xs">
              🐾
            </div>
            <div>
              <h1 className="text-sm font-black text-amber-950 tracking-tight leading-none">
                멍세권
              </h1>
              <span className="text-[10px] font-semibold text-amber-600">
                반려견 유치원 &amp; 육아 커뮤니티
              </span>
            </div>
          </div>

          {/* 로그인하면 회원 유형만 표시, 로그인 전에는 로그인 버튼 */}
          {loggedIn ? (
            <span
              className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold shadow-2xs ${
                role === 'teacher' ? 'bg-amber-900 text-amber-100' : 'bg-amber-100 text-amber-900'
              }`}
            >
              {role === 'teacher' ? '선생님' : '보호자'}
            </span>
          ) : (
            <button
              onClick={() => navigate('/login')}
              className="px-3 py-1.5 rounded-full text-[11px] font-extrabold bg-amber-500 text-white shadow-2xs"
            >
              로그인
            </button>
          )}
        </header>

        {/* 메인 컨텐츠 */}
        <main className="flex-1">{children}</main>

        {/* 토스트 알림 */}
        {toastMsg && (
          <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[90%] max-w-[380px] bg-gray-900/95 text-white text-xs font-bold px-4 py-3 rounded-2xl shadow-xl text-center animate-fadeIn">
            {toastMsg}
          </div>
        )}

        {/* 하단 4개 메인 메뉴: 내 유치원 / 내 주변 / 커뮤니티 / 로그인 */}
        <nav className="fixed bottom-0 w-full max-w-[430px] bg-white/95 backdrop-blur-md border-t border-amber-100 px-2 py-2 grid grid-cols-4 z-30">
          <NavLink
            to="/kindergarten"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 py-1 rounded-2xl transition ${
                isActive ? 'text-amber-600 font-extrabold' : 'text-gray-400 font-medium hover:text-gray-600'
              }`
            }
          >
            <Icon name="home" className="w-5 h-5" />
            <span className="text-[11px]">내 유치원</span>
          </NavLink>

          <NavLink
            to="/nearby"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 py-1 rounded-2xl transition ${
                isActive ? 'text-[#03C75A] font-extrabold' : 'text-gray-400 font-medium hover:text-gray-600'
              }`
            }
          >
            <Icon name="mapPin" className="w-5 h-5" />
            <span className="text-[11px]">내 주변</span>
          </NavLink>

          <NavLink
            to="/community"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 py-1 rounded-2xl transition ${
                isActive ? 'text-amber-600 font-extrabold' : 'text-gray-400 font-medium hover:text-gray-600'
              }`
            }
          >
            <Icon name="community" className="w-5 h-5" />
            <span className="text-[11px]">커뮤니티</span>
          </NavLink>

          <NavLink
            to="/login"
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 py-1 rounded-2xl transition ${
                isActive ? 'text-amber-600 font-extrabold' : 'text-gray-400 font-medium hover:text-gray-600'
              }`
            }
          >
            <Icon name="user" className="w-5 h-5" />
            <span className="text-[11px]">로그인</span>
          </NavLink>
        </nav>
      </div>
    </div>
  );
}
