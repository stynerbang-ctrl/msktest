import React, { useCallback, useEffect, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Intro, { shouldShowIntro } from './components/Intro';
import MyKindergarten from './pages/MyKindergarten';
import MyNearby from './pages/MyNearby';
import Community from './pages/Community';
import Login from './pages/Login';
import { fetchMe, logout } from './lib/authApi';

// 로그인하지 않았을 때의 기본값
const GUEST = {
  loggedIn: false,
  id: null,
  role: 'owner',
  phone: '',
  name: '',
  nickname: '손님',
  address: '',
  dogs: [],
  dogName: '',
  dogBreed: ''
};

// 서버에서 받은 회원 정보 → 화면에서 쓰는 userInfo 모양으로 변환
// (기존 화면이 dogName/dogBreed를 쓰고 있어서 첫 번째 반려견을 넣어 둡니다)
function toUserInfo(user) {
  return {
    loggedIn: true,
    ...user,
    dogName: user.dogs?.[0]?.name || '',
    dogBreed: user.dogs?.[0]?.breed || ''
  };
}

export default function App() {
  const [role, setRole] = useState('owner'); // owner | teacher
  const [toastMsg, setToastMsg] = useState('');
  const [userInfo, setUserInfo] = useState(GUEST);
  const [showIntro, setShowIntro] = useState(shouldShowIntro); // 첫 진입 인트로
  const finishIntro = useCallback(() => setShowIntro(false), []);

  // 새로고침해도 로그인 유지: 저장된 토큰으로 내 정보 다시 불러오기
  useEffect(() => {
    fetchMe().then((user) => {
      if (user) {
        setUserInfo(toUserInfo(user));
        setRole(user.role);
      }
    });
  }, []);

  const handleLogin = (user) => {
    setUserInfo(toUserInfo(user));
    setRole(user.role);
  };

  const handleLogout = () => {
    logout();
    setUserInfo(GUEST);
    setRole('owner');
    showToast('로그아웃되었습니다.');
  };

  // 회원정보 수정 후 화면의 내 정보를 새 값으로 바꿉니다. (주소가 바뀌면 내 주변 지도도 따라갑니다)
  const handleUserUpdated = (user) => {
    setUserInfo(toUserInfo(user));
  };

  // 회원탈퇴 완료: 토큰은 withdraw()에서 이미 지웠으므로 화면만 손님 상태로 돌립니다.
  const handleWithdrawn = () => {
    setUserInfo(GUEST);
    setRole('owner');
    showToast('회원탈퇴가 완료되었습니다.');
  };

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2800);
  };

  return (
    <>
      {showIntro && <Intro onFinish={finishIntro} />}
      {/* 인트로가 떠 있는 동안에는 뒤 화면이 눌리거나 포커스되지 않게 합니다 */}
      <div inert={showIntro ? '' : undefined}>
        <Layout role={role} loggedIn={userInfo.loggedIn} toastMsg={toastMsg}>
          <Routes>
            <Route path="/" element={<Navigate to="/kindergarten" replace />} />
            <Route
              path="/kindergarten"
              element={<MyKindergarten role={role} userInfo={userInfo} showToast={showToast} />}
            />
            <Route
              path="/nearby"
              element={<MyNearby userAddress={userInfo.address} showToast={showToast} />}
            />
            <Route
              path="/community"
              element={<Community role={role} userInfo={userInfo} showToast={showToast} />}
            />
            <Route
              path="/login"
              element={
                <Login
                  userInfo={userInfo}
                  onLogin={handleLogin}
                  onLogout={handleLogout}
                  onUserUpdated={handleUserUpdated}
                  onWithdrawn={handleWithdrawn}
                  showToast={showToast}
                />
              }
            />
          </Routes>
        </Layout>
      </div>
    </>
  );
}
