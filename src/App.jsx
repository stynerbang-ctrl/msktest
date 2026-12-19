import React, { useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import MyKindergarten from './pages/MyKindergarten';
import MyNearby from './pages/MyNearby';
import Community from './pages/Community';
import Login from './pages/Login';

export default function App() {
  const [role, setRole] = useState('owner'); // owner | teacher
  const [toastMsg, setToastMsg] = useState('');
  const [userInfo, setUserInfo] = useState({
    loggedIn: true,
    phone: '010-1234-5678',
    name: '김민지',
    nickname: '보리 보호자님',
    dogName: '보리',
    dogBreed: '골든리트리버',
    address: '전남 순천시 조례동 123-45',
    detailAddress: '멍멍아파트 101동 502호'
  });

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2800);
  };

  const toggleQuickRole = () => {
    const nextRole = role === 'owner' ? 'teacher' : 'owner';
    setRole(nextRole);
    setUserInfo((prev) => ({
      ...prev,
      nickname: nextRole === 'teacher' ? '이솔이 선생님' : '보리 보호자님'
    }));
    showToast(
      nextRole === 'teacher'
        ? '👩‍🏫 선생님 모드로 전환되었습니다.'
        : '🐶 반려견 보호자 모드로 전환되었습니다.'
    );
  };

  return (
    <Layout role={role} toggleQuickRole={toggleQuickRole} toastMsg={toastMsg}>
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
              role={role}
              setRole={setRole}
              userInfo={userInfo}
              setUserInfo={setUserInfo}
              showToast={showToast}
            />
          }
        />
      </Routes>
    </Layout>
  );
}
