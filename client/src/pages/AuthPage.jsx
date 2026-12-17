import "../styles/auth.css";
import { useState } from "react";

export default function AuthPage({ role, setRole, userInfo, setUserInfo, showToast }) {
  const [mode, setMode] = useState("signup"); // 회원가입 주소 입력이 바로 보이도록 기본 탭 설정 가능
  const [selectedRole, setSelectedRole] = useState(role);
  const [email, setEmail] = useState("bori_mom@mungmung.kr");
  const [password, setPassword] = useState("12345678");
  const [name, setName] = useState("");
  const [dogOrClass, setDogOrClass] = useState("");
  const [address, setAddress] = useState(userInfo.address || "서울 강남구 역삼동 123-45");
  const [detailAddress, setDetailAddress] = useState("멍멍아파트 101동 502호");

  const handleSearchAddressMock = () => {
    const presets = [
      "서울 강남구 역삼동 123-45",
      "서울 마포구 연남동 224-12",
      "경기 성남시 분당구 정자동 178-1"
    ];
    const next = presets[(presets.indexOf(address) + 1) % presets.length];
    setAddress(next);
    showToast(`📮 주소가 '${next}'(으)로 입력되었습니다! '내 주변' 지도 중심에 반영됩니다.`);
  };

  const handleAuthSubmit = (e) => {
    e.preventDefault();
    const fullAddr = detailAddress.trim() ? `${address} ${detailAddress}` : address;
    setRole(selectedRole);
    setUserInfo({
      loggedIn: true,
      name: name || (selectedRole === "teacher" ? "이솔이 선생님" : "보리 보호자님"),
      subInfo:
        dogOrClass ||
        (selectedRole === "teacher" ? "햇살반 담임 선생님" : "반려견: 보리 (골든리트리버)"),
      address: address || "서울 강남구 역삼동 123-45",
      fullAddress: fullAddr
    });
    showToast(
      mode === "signup"
        ? "🎉 회원가입 완료! 등록한 주소를 중심으로 '내 주변' 지도가 설정되었습니다."
        : selectedRole === "teacher"
        ? "👩‍🏫 유치원 선생님 계정으로 로그인되었습니다!"
        : "🐶 반려견 보호자 계정으로 로그인되었습니다!"
    );
  };

  return (
    <div className="auth-page">
      {/* 현재 로그인 상태 & 등록된 주소 카드 */}
      <div className="auth-hero">
        <div className="auth-row-between">
          <span className="auth-hero-badge">
            현재 접속 정보
          </span>
          <span className="auth-hero-status">
            {role === "teacher" ? "👩‍🏫 유치원 선생님" : "🐶 반려견 보호자"}
          </span>
        </div>
        <h2 className="auth-hero-name">{userInfo.name}</h2>
        <p className="auth-hero-sub">{userInfo.subInfo}</p>

        {/* 등록된 기준 주소 표시 */}
        <div className="auth-address-box">
          <div className="auth-row-between">
            <span className="auth-address-title">📍 내 주변 지도 기준 주소</span>
            <span className="auth-address-tag">
              연동됨
            </span>
          </div>
          <p className="auth-address-text">{userInfo.fullAddress || userInfo.address}</p>
        </div>
      </div>

      {/* 로그인 / 회원가입 폼 */}
      <div className="auth-panel">
        <div className="auth-mode-tabs">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`auth-mode-tab ${
              mode === "login" ? "auth-is-active" : "auth-is-idle"
            }`}
          >
            로그인
          </button>
          <button
            type="button"
            onClick={() => setMode("signup")}
            className={`auth-mode-tab ${
              mode === "signup" ? "auth-is-active" : "auth-is-idle"
            }`}
          >
            회원가입 (주소 등록)
          </button>
        </div>

        <div>
          <label className="auth-role-label">회원 유형 선택</label>
          <div className="auth-two-columns">
            <button
              type="button"
              onClick={() => setSelectedRole("owner")}
              className={`auth-role-card ${
                selectedRole === "owner" ? "auth-is-picked" : "auth-is-unpicked"
              }`}
            >
              <div className="auth-role-emoji">🐶</div>
              <div className="auth-role-name">반려견 보호자</div>
              <div className="auth-role-desc">일기 열람 · 내 주변 지도</div>
            </button>

            <button
              type="button"
              onClick={() => setSelectedRole("teacher")}
              className={`auth-role-card ${
                selectedRole === "teacher" ? "auth-is-picked" : "auth-is-unpicked"
              }`}
            >
              <div className="auth-role-emoji">👩‍🏫</div>
              <div className="auth-role-name">유치원 선생님</div>
              <div className="auth-role-desc">일기 작성 · 보호자 소통</div>
            </button>
          </div>
        </div>

        <form onSubmit={handleAuthSubmit} className="auth-write-form">
          {mode === "signup" && (
            <>
              <div>
                <label className="auth-field-label">이름</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={selectedRole === "teacher" ? "예: 이솔이 선생님" : "예: 김민지"}
                  className="auth-input"
                />
              </div>

              <div>
                <label className="auth-field-label">
                  {selectedRole === "teacher" ? "담당 반 이름" : "반려견 이름 / 견종"}
                </label>
                <input
                  type="text"
                  value={dogOrClass}
                  onChange={(e) => setDogOrClass(e.target.value)}
                  placeholder={selectedRole === "teacher" ? "예: 햇살반 담임" : "예: 보리 (골든리트리버)"}
                  className="auth-input"
                />
              </div>

              {/* [신규] 회원가입 시 주소 기입 칸 ('내 주변' 지도 메뉴 연동) */}
              <div className="auth-address-group">
                <div className="auth-row-between">
                  <label className="auth-address-label">
                    📍 거주지 주소 (필수 · 내 주변 지도 중심)
                  </label>
                  <span className="auth-address-hint">주변 시설 탐색용</span>
                </div>
                <div className="auth-tag-row">
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="도로명 또는 지번 주소 입력"
                    className="auth-address-input"
                  />
                  <button
                    type="button"
                    onClick={handleSearchAddressMock}
                    className="auth-address-button"
                  >
                    주소 검색
                  </button>
                </div>
                <input
                  type="text"
                  value={detailAddress}
                  onChange={(e) => setDetailAddress(e.target.value)}
                  placeholder="상세 주소 입력 (예: 101동 502호)"
                  className="auth-detail-input"
                />
              </div>
            </>
          )}

          <div>
            <label className="auth-field-label">이메일</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="auth-input"
            />
          </div>

          <div>
            <label className="auth-field-label">비밀번호</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="auth-input"
            />
          </div>

          <button
            type="submit"
            className="auth-submit"
          >
            {mode === "login"
              ? `${selectedRole === "teacher" ? "선생님" : "보호자"}으로 로그인하기`
              : "회원가입 및 주소 저장하기"}
          </button>
        </form>
      </div>
    </div>
  );
}
