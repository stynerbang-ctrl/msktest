import React, { useEffect, useState } from 'react';
import {
  BREEDS,
  updateProfile,
  changePassword,
  fetchWithdrawPreview,
  withdraw,
  findId,
  resetPassword,
  formatPhone
} from '../lib/authApi';

// 로그인 화면에서 쓰는 팝업 모음 (파일 수를 줄이려고 한 파일에 모았습니다)
//   ProfileEditModal    회원정보 수정
//   PasswordChangeModal 비밀번호 변경
//   WithdrawModal       회원탈퇴
//   FindAccountModal    아이디 찾기 / 비밀번호 재설정

// ---------- 공통 팝업 틀: 바깥을 누르면 닫힙니다 ----------
// 공통 팝업 틀: 바깥을 누르면 닫힙니다.
function Modal({ title, titleClass = 'text-amber-950', onClose, onSubmit, children }) {
  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4" onClick={onClose}>
      <form
        onSubmit={onSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[400px] max-h-[90vh] overflow-y-auto bg-white rounded-3xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className={`text-sm font-black ${titleClass}`}>{title}</h2>
          <button type="button" onClick={onClose} className="text-gray-400 text-sm" aria-label="닫기">✕</button>
        </div>
        {children}
      </form>
    </div>
  );
}

const inputClass = 'w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs';

// ---------- 회원정보 수정 ----------
// 회원정보 수정: 이름·닉네임·주소, 보호자는 반려견 추가/수정/삭제까지
// (아이디인 휴대폰 번호는 바꿀 수 없습니다.)
export function ProfileEditModal({ userInfo, onClose, onSaved }) {
  const isOwner = userInfo.role === 'owner';
  const [name, setName] = useState(userInfo.name || '');
  const [nickname, setNickname] = useState(userInfo.nickname || '');
  const [address, setAddress] = useState(userInfo.address || '');
  const [dogs, setDogs] = useState((userInfo.dogs || []).map((d) => ({ id: d.id, name: d.name, breed: d.breed })));
  const [removed, setRemoved] = useState(0); // 기존 반려견을 지운 개수 (안내 문구용)
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const updateDog = (index, key, value) =>
    setDogs((prev) => prev.map((d, i) => (i === index ? { ...d, [key]: value } : d)));
  const addDog = () => setDogs((prev) => [...prev, { id: null, name: '', breed: BREEDS[0] }]);
  const removeDog = (index) => {
    if (dogs[index].id) setRemoved((n) => n + 1);
    setDogs((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await updateProfile({ name, nickname, address, ...(isOwner ? { dogs } : {}) });
      onSaved(user);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <Modal title="회원정보 수정" onClose={onClose} onSubmit={handleSubmit}>
      <div className="space-y-3">
        <div>
          <div className="text-[11px] font-extrabold text-amber-900 mb-1">아이디 (변경 불가)</div>
          <input type="text" value={formatPhone(userInfo.phone)} disabled className={`${inputClass} bg-gray-50 text-gray-400`} />
        </div>
        <div>
          <div className="text-[11px] font-extrabold text-amber-900 mb-1">이름</div>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} maxLength={50} required />
        </div>
        <div>
          <div className="text-[11px] font-extrabold text-amber-900 mb-1">닉네임</div>
          <input type="text" value={nickname} onChange={(e) => setNickname(e.target.value)} className={inputClass} maxLength={50} required />
        </div>
        <div>
          <div className="text-[11px] font-extrabold text-amber-900 mb-1">주소 (내 주변 지도 기준)</div>
          <input type="text" value={address} onChange={(e) => setAddress(e.target.value)} className={inputClass} maxLength={255} required />
        </div>

        {isOwner && (
          <div className="space-y-2">
            <div className="text-[11px] font-extrabold text-amber-900">반려견 정보</div>
            {dogs.map((dog, index) => (
              <div key={dog.id ?? `new-${index}`} className="flex gap-2 items-center">
                <input
                  type="text"
                  value={dog.name}
                  onChange={(e) => updateDog(index, 'name', e.target.value)}
                  placeholder={`반려견 이름 ${index + 1}`}
                  className="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-gray-200 text-xs"
                  maxLength={50}
                  required
                />
                <select
                  value={dog.breed}
                  onChange={(e) => updateDog(index, 'breed', e.target.value)}
                  className="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-gray-200 text-xs bg-white"
                >
                  {!BREEDS.includes(dog.breed) && <option value={dog.breed}>{dog.breed}</option>}
                  {BREEDS.map((b) => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
                {dogs.length > 1 && (
                  <button type="button" onClick={() => removeDog(index)} className="px-2 py-2 text-xs text-gray-400" title="삭제">
                    ✕
                  </button>
                )}
              </div>
            ))}
            {dogs.length < 10 && (
              <button
                type="button"
                onClick={addDog}
                className="w-full py-2 rounded-xl border border-dashed border-amber-300 text-amber-700 text-xs font-bold"
              >
                + 반려견 추가
              </button>
            )}
            {removed > 0 && (
              <div className="text-[11px] text-red-500 font-bold leading-relaxed">
                삭제한 반려견 {removed}마리의 특이사항·소통창·그림일기·유치원 등록 정보는 저장하면 함께 삭제됩니다.
              </div>
            )}
          </div>
        )}
      </div>

      {error && <div className="text-[11px] text-red-500 font-bold">{error}</div>}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onClose} className="py-3 rounded-2xl bg-gray-200 text-gray-700 text-xs font-extrabold">
          취소
        </button>
        <button type="submit" disabled={loading} className="py-3 rounded-2xl bg-amber-500 text-white text-xs font-extrabold disabled:opacity-60">
          {loading ? '저장 중...' : '저장'}
        </button>
      </div>
    </Modal>
  );
}

// ---------- 비밀번호 변경 ----------
// 비밀번호 변경: 현재 비밀번호를 확인한 뒤 새 비밀번호로 바꿉니다.
export function PasswordChangeModal({ onClose, onChanged }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [nextCheck, setNextCheck] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (next.length < 8) {
      setError('새 비밀번호는 8자 이상으로 입력해 주세요.');
      return;
    }
    if (next !== nextCheck) {
      setError('새 비밀번호 확인이 일치하지 않습니다.');
      return;
    }
    setLoading(true);
    try {
      await changePassword(current, next);
      onChanged();
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <Modal title="비밀번호 변경" onClose={onClose} onSubmit={handleSubmit}>
      <div className="space-y-3">
        <input type="password" value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="현재 비밀번호" autoComplete="current-password" className={inputClass} required />
        <input type="password" value={next} onChange={(e) => setNext(e.target.value)} placeholder="새 비밀번호 (8자 이상)" autoComplete="new-password" className={inputClass} required />
        <input type="password" value={nextCheck} onChange={(e) => setNextCheck(e.target.value)} placeholder="새 비밀번호 확인" autoComplete="new-password" className={inputClass} required />
      </div>

      {error && <div className="text-[11px] text-red-500 font-bold">{error}</div>}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onClose} className="py-3 rounded-2xl bg-gray-200 text-gray-700 text-xs font-extrabold">
          취소
        </button>
        <button type="submit" disabled={loading} className="py-3 rounded-2xl bg-amber-500 text-white text-xs font-extrabold disabled:opacity-60">
          {loading ? '변경 중...' : '변경하기'}
        </button>
      </div>
    </Modal>
  );
}

// ---------- 회원탈퇴 ----------
// 회원탈퇴 확인 창
// 1) 서버에서 "무엇이 지워지는지" 요약을 받아 보여주고
// 2) 안내 확인 체크 + 비밀번호 입력 후에만 탈퇴 버튼이 켜집니다.
export function WithdrawModal({ role, onClose, onWithdrawn }) {
  const [summary, setSummary] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [agree, setAgree] = useState(false);
  const [agreeKg, setAgreeKg] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchWithdrawPreview()
      .then(setSummary)
      .catch((err) => setLoadError(err.message));
  }, []);

  const kg = summary?.kindergarten;
  const canSubmit = !loading && summary && agree && (!kg || agreeKg) && password.length > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError('');
    setLoading(true);
    try {
      await withdraw(password, Boolean(kg) && agreeKg);
      onWithdrawn();
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const row = (label, value) => (
    <div className="flex justify-between">
      <span>{label}</span>
      <span className="font-extrabold">{value}</span>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-4" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[400px] max-h-[90vh] overflow-y-auto bg-white rounded-3xl p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-black text-red-600">회원탈퇴</h2>
          <button type="button" onClick={onClose} className="text-gray-400 text-sm" aria-label="닫기">✕</button>
        </div>

        <p className="text-xs text-gray-700 leading-relaxed">
          탈퇴하면 계정과 아래 정보가 <b>모두 삭제되며 복구할 수 없습니다.</b>{' '}
          같은 휴대폰 번호로 다시 가입은 할 수 있지만 이전 기록은 돌아오지 않습니다.
        </p>

        {loadError && <div className="text-[11px] text-red-500 font-bold">{loadError}</div>}
        {!summary && !loadError && <div className="text-xs text-gray-400">삭제될 내용을 확인하는 중...</div>}

        {summary && (
          <div className="bg-red-50 rounded-2xl p-3 text-xs text-gray-700 space-y-1.5">
            <div className="font-extrabold text-red-700 mb-1">삭제되는 내용</div>
            {role === 'owner' && row('반려견 정보', `${summary.dogs}마리`)}
            {role === 'owner' && summary.dogPhotos > 0 && row('우리 아이가 찍힌 유치원 사진', `${summary.dogPhotos}장`)}
            {row('커뮤니티 작성글 (사진 포함)', `${summary.communityPosts}개`)}
            {row('커뮤니티 작성 댓글', `${summary.communityComments}개`)}
            {kg && (
              <div className="mt-2 pt-2 border-t border-red-100 space-y-1.5">
                <div className="font-extrabold text-red-700">등록한 유치원: {kg.name}</div>
                {row('승인된 보호자', `${kg.approvedMembers}명`)}
                {row('승인 대기 신청', `${kg.pendingMembers}건`)}
                {row('공지사항·행사', `${kg.posts}개`)}
                {row('유치원 사진', `${kg.photos}장`)}
                <div className="text-[11px] text-red-600 leading-relaxed">
                  유치원이 삭제되면 보호자들은 더 이상 이 유치원의 공지·사진·특이사항·소통창을 볼 수 없습니다.
                </div>
              </div>
            )}
            <div className="text-[11px] text-gray-500 pt-1 leading-relaxed">
              내가 쓴 글에 다른 분이 단 댓글도 글과 함께 삭제됩니다.
            </div>
          </div>
        )}

        <div className="space-y-2">
          <label className="flex items-start gap-2 text-xs text-gray-700">
            <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5" />
            <span>위 내용을 확인했으며, 삭제된 정보는 복구할 수 없음에 동의합니다.</span>
          </label>
          {kg && (
            <label className="flex items-start gap-2 text-xs text-red-600 font-bold">
              <input type="checkbox" checked={agreeKg} onChange={(e) => setAgreeKg(e.target.checked)} className="mt-0.5" />
              <span>등록한 유치원과 보호자들의 관련 기록이 함께 삭제되는 것에 동의합니다.</span>
            </label>
          )}
        </div>

        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="비밀번호를 다시 입력해 주세요"
          autoComplete="current-password"
          className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs"
        />

        {error && <div className="text-[11px] text-red-500 font-bold">{error}</div>}

        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onClose} className="py-3 rounded-2xl bg-gray-200 text-gray-700 text-xs font-extrabold">
            취소
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="py-3 rounded-2xl bg-red-500 text-white text-xs font-extrabold disabled:opacity-40"
          >
            {loading ? '처리 중...' : '탈퇴하기'}
          </button>
        </div>
      </form>
    </div>
  );
}

// ---------- 아이디 찾기 / 비밀번호 재설정 ----------
// 아이디 찾기 / 비밀번호 재설정 (로그인 전)
// 아이디는 휴대폰 번호입니다. 문자 인증이 없어서 이름·닉네임으로 본인 확인을 합니다.
export function FindAccountModal({ initialTab = 'id', onClose, onDone }) {
  const [tab, setTab] = useState(initialTab); // id | pw
  const [phone, setPhone] = useState('');
  const [name, setName] = useState('');
  const [nickname, setNickname] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newPasswordCheck, setNewPasswordCheck] = useState('');
  const [foundPhones, setFoundPhones] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const switchTab = (next) => {
    setTab(next);
    setError('');
    setFoundPhones(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setFoundPhones(null);

    if (tab === 'pw') {
      if (newPassword.length < 8) {
        setError('새 비밀번호는 8자 이상으로 입력해 주세요.');
        return;
      }
      if (newPassword !== newPasswordCheck) {
        setError('새 비밀번호 확인이 일치하지 않습니다.');
        return;
      }
    }

    setLoading(true);
    try {
      if (tab === 'id') {
        setFoundPhones(await findId(name, nickname));
      } else {
        await resetPassword({ phone, name, nickname, newPassword });
        onDone('비밀번호가 재설정되었습니다. 새 비밀번호로 로그인해 주세요.', phone);
        return;
      }
    } catch (err) {
      setError(err.message);
    }
    setLoading(false);
  };

  return (
    <Modal title="아이디 · 비밀번호 찾기" onClose={onClose} onSubmit={handleSubmit}>
      <div className="grid grid-cols-2 bg-gray-100 p-1 rounded-2xl">
        <button
          type="button"
          onClick={() => switchTab('id')}
          className={`py-2 rounded-xl text-xs font-extrabold ${tab === 'id' ? 'bg-white shadow-2xs' : 'text-gray-500'}`}
        >
          아이디 찾기
        </button>
        <button
          type="button"
          onClick={() => switchTab('pw')}
          className={`py-2 rounded-xl text-xs font-extrabold ${tab === 'pw' ? 'bg-white shadow-2xs' : 'text-gray-500'}`}
        >
          비밀번호 재설정
        </button>
      </div>

      <p className="text-[11px] text-gray-500 leading-relaxed">
        {tab === 'id'
          ? '가입할 때 입력한 이름과 닉네임을 입력하면 아이디(휴대폰 번호)를 일부 가려서 알려드립니다.'
          : '휴대폰 번호, 이름, 닉네임이 모두 가입 정보와 같으면 새 비밀번호로 바꿀 수 있습니다.'}
      </p>

      <div className="space-y-3">
        {tab === 'pw' && (
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(formatPhone(e.target.value))}
            placeholder="휴대폰 번호 (아이디)"
            className={inputClass}
            required
          />
        )}
        <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="이름" className={inputClass} required />
        <input type="text" value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder="닉네임" className={inputClass} required />
        {tab === 'pw' && (
          <>
            <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="새 비밀번호 (8자 이상)" autoComplete="new-password" className={inputClass} required />
            <input type="password" value={newPasswordCheck} onChange={(e) => setNewPasswordCheck(e.target.value)} placeholder="새 비밀번호 확인" autoComplete="new-password" className={inputClass} required />
          </>
        )}
      </div>

      {foundPhones && (
        <div className="bg-amber-50 rounded-2xl p-3 text-xs space-y-1">
          <div className="font-extrabold text-amber-900">찾은 아이디</div>
          {foundPhones.map((p) => (
            <div key={p} className="font-bold text-gray-800">{p}</div>
          ))}
          <div className="text-[11px] text-gray-500 pt-1">비밀번호가 기억나지 않으면 "비밀번호 재설정"을 이용해 주세요.</div>
        </div>
      )}

      {error && <div className="text-[11px] text-red-500 font-bold">{error}</div>}

      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onClose} className="py-3 rounded-2xl bg-gray-200 text-gray-700 text-xs font-extrabold">
          닫기
        </button>
        <button type="submit" disabled={loading} className="py-3 rounded-2xl bg-amber-500 text-white text-xs font-extrabold disabled:opacity-60">
          {loading ? '확인 중...' : tab === 'id' ? '아이디 찾기' : '비밀번호 재설정'}
        </button>
      </div>
    </Modal>
  );
}
