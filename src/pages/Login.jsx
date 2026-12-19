import React, { useState } from 'react';

const BREEDS = ['골든리트리버', '말티즈', '푸들', '비숑 프리제', '시바이누', '포메라니안', '기타'];

export default function Login({ role, setRole, userInfo, setUserInfo, showToast }) {
  const [mode, setMode] = useState('signup'); // login | signup
  const [selectedRole, setSelectedRole] = useState(role);
  const [phone, setPhone] = useState(userInfo.phone || '');
  const [password, setPassword] = useState('');
  const [name, setName] = useState(userInfo.name || '');
  const [nickname, setNickname] = useState(userInfo.nickname || '');
  const [dogName, setDogName] = useState(userInfo.dogName || '');
  const [dogBreed, setDogBreed] = useState(userInfo.dogBreed || '골든리트리버');
  const [address, setAddress] = useState(userInfo.address || '');

  const handleSubmit = (e) => {
    e.preventDefault();
    setRole(selectedRole);
    setUserInfo({
      loggedIn: true,
      phone,
      name: name || '사용자',
      nickname: nickname || (selectedRole === 'teacher' ? '유치원 선생님' : '보호자님'),
      dogName: selectedRole === 'owner' ? dogName : '',
      dogBreed: selectedRole === 'owner' ? dogBreed : '',
      address: address || '전남 순천시 조례동 123-45'
    });
    showToast(mode === 'signup' ? '🎉 회원가입이 완료되었습니다!' : '로그인되었습니다!');
  };

  return (
    <div className="p-5 pb-24 space-y-4">
      <div className="bg-white rounded-3xl p-5 border border-amber-100 space-y-4">
        <div className="grid grid-cols-2 bg-gray-100 p-1 rounded-2xl">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`py-2 rounded-xl text-xs font-extrabold ${mode === 'login' ? 'bg-white shadow-2xs' : 'text-gray-500'}`}
          >
            로그인
          </button>
          <button
            type="button"
            onClick={() => setMode('signup')}
            className={`py-2 rounded-xl text-xs font-extrabold ${mode === 'signup' ? 'bg-white shadow-2xs' : 'text-gray-500'}`}
          >
            회원가입
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setSelectedRole('owner')}
            className={`p-3 rounded-2xl border-2 text-xs font-extrabold ${selectedRole === 'owner' ? 'border-amber-500 bg-amber-50' : 'border-gray-200'}`}
          >
            🐶 반려견 보호자
          </button>
          <button
            type="button"
            onClick={() => setSelectedRole('teacher')}
            className={`p-3 rounded-2xl border-2 text-xs font-extrabold ${selectedRole === 'teacher' ? 'border-amber-500 bg-amber-50' : 'border-gray-200'}`}
          >
            👩‍🏫 유치원 선생님
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="전화번호 (아이디)"
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="비밀번호"
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs"
          />

          {mode === 'signup' && (
            <>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="이름"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs"
              />
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="닉네임"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs"
              />
              {selectedRole === 'owner' && (
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={dogName}
                    onChange={(e) => setDogName(e.target.value)}
                    placeholder="반려견 이름"
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-xs"
                  />
                  <select
                    value={dogBreed}
                    onChange={(e) => setDogBreed(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-xs bg-white"
                  >
                    {BREEDS.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
              )}
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="주소 (내 주변 지도 기준)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs"
              />
            </>
          )}

          <button type="submit" className="w-full py-3 rounded-2xl bg-amber-500 text-white text-xs font-extrabold">
            {mode === 'login' ? '로그인' : '회원가입'}
          </button>
        </form>
      </div>
    </div>
  );
}
