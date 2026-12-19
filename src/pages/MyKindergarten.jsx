import React, { useState, useRef } from 'react';
import Icon from '../components/Icon';

const SAMPLE_KINDERGARTENS = [
  { id: 'k1', name: '햇살반 대형견 전문 유치원', address: '전남 순천시 조례동 124' },
  { id: 'k2', name: '포근포근 소형견 유치원', address: '전남 여수시 학동 55-2' },
  { id: 'k3', name: '해피테일 중형견 플레이 유치원', address: '전남 광양시 중동 1318' }
];

const INITIAL_NOTICES = [
  {
    id: 1,
    title: '12월 겨울철 동절기 등·하원 시간 및 보온 안내',
    date: '2026.12.10',
    author: '이솔이 선생님',
    pinned: true,
    content: '날씨가 많이 쌀쌀해졌습니다. 야외 잔디밭 활동 시 체온이 떨어지지 않도록 따뜻한 외투를 함께 챙겨 보내주세요.'
  }
];

const INITIAL_EVENTS = [
  {
    id: 101,
    title: '🎄 2026 멍멍 크리스마스 파티 & 산타 포토존',
    date: '2026.12.09',
    author: '이솔이 선생님',
    pinned: true,
    content: '12월 24일(목) 유치원에서 크리스마스 파티가 열립니다! 기념 촬영과 수제 간식 파티가 준비되어 있습니다.'
  },
  {
    id: 102,
    title: '🏅 1월 신년 멍멍 반장선거 안내',
    date: '2026.12.15',
    author: '김하늘 원장선생님',
    pinned: false,
    content: '새해 첫 주에 반장선거와 미니 운동회가 열립니다. 보호자님들의 많은 참여 부탁드립니다.'
  }
];

const INITIAL_RECORDS = {
  '2026-12-18': {
    date: '2026-12-18',
    weather: '☀️ 맑음',
    photos: [
      { id: 'p1', caption: '잔디밭에서 공 물고 달려오는 보리', url: 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=800&q=80' },
      { id: 'p2', caption: '친구들이랑 간식 기다리는 중!', url: 'https://images.unsplash.com/photo-1583511655857-d19b40a7a54e?auto=format&fit=crop&w=800&q=80' }
    ],
    teacherNote: '오늘 보리가 친구 초코와 30분 동안 신나게 뛰어놀았어요! 배변 상태도 아주 좋습니다.',
    messages: [
      { id: 'm1', sender: 'teacher', name: '이솔이 선생님', text: '보리 어머니~ 오늘 하원 시 여벌 패딩 가방에 넣어두었습니다!', time: '오후 4:15' },
      { id: 'm2', sender: 'owner', name: '보리 보호자님', text: '감사해요 선생님! 오늘도 즐거워 보이네요ㅎㅎ', time: '오후 4:25' }
    ],
    diary: {
      title: '신나는 공놀이 시간!',
      content: '오늘 유치원에서 친구들이랑 빨간 공놀이를 햇다. 선생님이 간식도 주셔서 기분이 너무 조앗다. 내일도 또 오고십다!',
      sourcePhotoUrl: 'https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=800&q=80'
    }
  }
};

export default function MyKindergarten({ role, userInfo, showToast }) {
  // 유치원 등록 상태: none | pending | approved
  const [ownerStatus, setOwnerStatus] = useState('none');
  const [teacherRegistered, setTeacherRegistered] = useState(false);
  const [selectedKindergarten, setSelectedKindergarten] = useState(null);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [hasNewRequest, setHasNewRequest] = useState(true);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);

  // 상단 4개 탭: notice | event | diary | photo
  const [activeTab, setActiveTab] = useState('notice');

  // 공지사항 / 행사 상태
  const [notices, setNotices] = useState(INITIAL_NOTICES);
  const [events, setEvents] = useState(INITIAL_EVENTS);
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostPinned, setNewPostPinned] = useState(false);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);

  // 날짜 / 사진 / 그림일기 상태
  const [selectedDate, setSelectedDate] = useState('2026-12-18');
  const [records, setRecords] = useState(INITIAL_RECORDS);
  const [slideIdx, setSlideIdx] = useState(0);
  const [chatInput, setChatInput] = useState('');
  const [diaryKeywords, setDiaryKeywords] = useState('공놀이, 간식, 친구들');
  const touchStartX = useRef(null);

  const isRegistered = role === 'teacher' ? teacherRegistered : ownerStatus === 'approved';
  const currentRecord = records[selectedDate] || {
    date: selectedDate,
    weather: '☀️ 맑음',
    photos: [],
    teacherNote: '',
    messages: [],
    diary: null
  };

  const handleSelectKindergarten = (k) => {
    setSelectedKindergarten(k);
    setIsSearchModalOpen(false);
    if (role === 'teacher') {
      setTeacherRegistered(true);
      showToast(`🏫 '${k.name}' 등록이 완료되었습니다!`);
    } else {
      setOwnerStatus('pending');
      setHasNewRequest(true);
      showToast(`📨 '${k.name}'에 등록 신청을 보냈습니다.`);
    }
  };

  const handleCreatePost = (e) => {
    e.preventDefault();
    if (!newPostTitle.trim() || !newPostContent.trim()) return;
    const item = {
      id: Date.now(),
      title: newPostTitle,
      content: newPostContent,
      date: new Date().toISOString().slice(0, 10).replaceAll('-', '.'),
      author: userInfo.nickname,
      pinned: newPostPinned
    };
    if (activeTab === 'notice') {
      setNotices((prev) => [item, ...prev]);
      showToast('📢 공지사항이 등록되었습니다.');
    } else {
      setEvents((prev) => [item, ...prev]);
      showToast('🎉 행사 안내가 등록되었습니다.');
    }
    setNewPostTitle('');
    setNewPostContent('');
    setNewPostPinned(false);
    setIsPostModalOpen(false);
  };

  const handleSendChat = (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const msg = {
      id: `m-${Date.now()}`,
      sender: role,
      name: userInfo.nickname,
      text: chatInput.trim(),
      time: '방금 전'
    };
    setRecords((prev) => ({
      ...prev,
      [selectedDate]: {
        ...currentRecord,
        messages: [...currentRecord.messages, msg]
      }
    }));
    setChatInput('');
  };

  const handleGenerateDiary = () => {
    const kws = diaryKeywords.split(',').map((s) => s.trim()).filter(Boolean);
    const k1 = kws[0] || '친구들';
    const k2 = kws[1] || '간식';
    setRecords((prev) => ({
      ...prev,
      [selectedDate]: {
        ...currentRecord,
        diary: {
          title: '오늘의 즐거운 하루!',
          content: `오늘 유치원에서 ${k1}이랑 신나게 놀앗다. 선생님이 ${k2}도 주셔서 기분이 엄청 조앗다!`,
          sourcePhotoUrl: currentRecord.photos[0]?.url || ''
        }
      }
    }));
    showToast('✨ AI 그림일기(그림체 변환 + 2~3문장 작문)가 생성되었습니다!');
  };

  const filteredKindergartens = SAMPLE_KINDERGARTENS.filter(
    (k) => k.name.includes(searchText) || k.address.includes(searchText)
  );

  return (
    <div className="pb-24">
      {/* 상단 4개 탭: 공지사항 / 행사 / 그림일기 / 사진 */}
      <div className="px-4 py-2.5 bg-[#FFFDF9] border-b border-amber-100 sticky top-[56px] z-20">
        <div className="grid grid-cols-4 bg-amber-100/80 p-1 rounded-2xl gap-1">
          {[
            { id: 'notice', label: '공지사항' },
            { id: 'event', label: '행사' },
            { id: 'diary', label: '그림일기' },
            { id: 'photo', label: '사진' }
          ].map((tab) => (
            <button
              key={tab.id}
              disabled={!isRegistered}
              onClick={() => setActiveTab(tab.id)}
              className={`py-2 rounded-xl text-xs font-extrabold transition ${
                !isRegistered
                  ? 'text-gray-400 cursor-not-allowed'
                  : activeTab === tab.id
                  ? 'bg-white text-amber-950 shadow-xs'
                  : 'text-amber-800/75 hover:text-amber-950'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 선생님 전용: 새로운 등록 신청 알림 박스 */}
      {role === 'teacher' && teacherRegistered && hasNewRequest && (
        <button
          onClick={() => setIsRequestModalOpen(true)}
          className="mx-4 mt-3 w-[calc(100%-2rem)] bg-amber-50 border border-amber-300 rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs font-extrabold text-amber-950"
        >
          <span>🔔 새로운 등록 신청이 있습니다</span>
          <span className="text-amber-700">확인하기 →</span>
        </button>
      )}

      {/* 미등록 상태 화면 */}
      {!isRegistered ? (
        <div className="px-6 py-20 text-center space-y-4">
          <div className="w-20 h-20 mx-auto rounded-3xl bg-amber-100 flex items-center justify-center text-4xl">
            🏫
          </div>
          {role === 'owner' && ownerStatus === 'pending' ? (
            <>
              <h2 className="text-base font-extrabold text-gray-900">유치원 등록 신청 중</h2>
              <p className="text-xs text-gray-500">
                <strong>{selectedKindergarten?.name}</strong> 선생님의 승인을 기다리고 있습니다.
              </p>
              <button
                onClick={() => {
                  setOwnerStatus('approved');
                  showToast('✅ 테스트용: 선생님 승인이 완료된 상태로 전환되었습니다!');
                }}
                className="px-4 py-2 rounded-xl bg-amber-100 text-amber-900 text-xs font-bold"
              >
                (테스트) 승인 완료 처리하기
              </button>
            </>
          ) : (
            <>
              <h2 className="text-base font-extrabold text-gray-900">내 유치원을 등록해주세요</h2>
              <p className="text-xs text-gray-500">
                유치원을 등록하면 공지사항, 행사, 그림일기, 사진 메뉴를 이용할 수 있습니다.
              </p>
              <button
                onClick={() => setIsSearchModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-5 py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-sm shadow-md"
              >
                <Icon name="plus" className="w-4 h-4" />
                <span>유치원 등록 +</span>
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="p-4 space-y-4">
          {/* 1. 공지사항 / 2. 행사 탭 */}
          {(activeTab === 'notice' || activeTab === 'event') && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-gray-900">
                  {activeTab === 'notice' ? '📢 공지사항' : '🎉 행사 안내'}
                </h2>
                {role === 'teacher' && (
                  <button
                    onClick={() => setIsPostModalOpen(true)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-extrabold"
                  >
                    <Icon name="plus" className="w-3.5 h-3.5" />
                    <span>글 작성</span>
                  </button>
                )}
              </div>

              {(activeTab === 'notice' ? notices : events)
                .sort((a, b) => Number(b.pinned) - Number(a.pinned))
                .map((post) => (
                  <div key={post.id} className="bg-white p-4 rounded-2xl border border-amber-100 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold text-amber-700">
                        {post.pinned ? '📌 필독(상단고정)' : '일반'}
                      </span>
                      <span className="text-[11px] text-gray-400">{post.date}</span>
                    </div>
                    <h3 className="text-sm font-extrabold text-gray-900">{post.title}</h3>
                    <p className="text-xs text-gray-600 leading-relaxed">{post.content}</p>
                    <div className="text-[11px] text-gray-400 pt-1">작성자: {post.author}</div>
                  </div>
                ))}
            </div>
          )}

          {/* 3. 그림일기 탭 (분리됨) */}
          {activeTab === 'diary' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-amber-200 bg-white text-xs font-bold"
                />
                {role === 'owner' && currentRecord.diary && (
                  <button
                    onClick={() => showToast('📱 그림일기가 저장되었습니다!')}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-extrabold"
                  >
                    <Icon name="download" className="w-3.5 h-3.5" />
                    <span>일기 저장</span>
                  </button>
                )}
              </div>

              {role === 'teacher' && (
                <div className="bg-sky-50 border border-sky-200 p-3.5 rounded-2xl space-y-2">
                  <div className="text-xs font-extrabold text-sky-900">
                    👩‍🏫 AI 그림일기 작성 (사진→그림체 + 키워드→2~3문장)
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={diaryKeywords}
                      onChange={(e) => setDiaryKeywords(e.target.value)}
                      placeholder="키워드 입력 (쉼표 구분)"
                      className="flex-1 px-3 py-2 rounded-xl border border-sky-200 bg-white text-xs"
                    />
                    <button
                      onClick={handleGenerateDiary}
                      className="px-3 py-2 rounded-xl bg-sky-500 text-white text-xs font-extrabold shrink-0"
                    >
                      그림일기 작성
                    </button>
                  </div>
                </div>
              )}

              {currentRecord.diary ? (
                <div className="bg-[#FFFDF7] p-4 rounded-3xl border-2 border-amber-200 space-y-3">
                  <div className="flex justify-between text-xs font-bold text-amber-900 border-b border-amber-200 pb-2">
                    <span>📅 {selectedDate}</span>
                    <span>제목: {currentRecord.diary.title}</span>
                  </div>
                  {currentRecord.diary.sourcePhotoUrl && (
                    <img
                      src={currentRecord.diary.sourcePhotoUrl}
                      alt="그림일기 변환 예시"
                      className="w-full h-48 object-cover rounded-2xl border-2 border-amber-300"
                    />
                  )}
                  <p className="font-handwriting text-2xl leading-snug text-gray-800 bg-white p-3.5 rounded-2xl border border-amber-100">
                    {currentRecord.diary.content}
                  </p>
                </div>
              ) : (
                <div className="bg-white rounded-2xl p-10 text-center text-xs text-gray-400 border border-amber-100">
                  선택한 날짜({selectedDate})에 등록된 그림일기가 없습니다.
                </div>
              )}
            </div>
          )}

          {/* 4. 사진 탭 (분리됨: 스와이프 + 특이사항 + 소통창) */}
          {activeTab === 'photo' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => {
                    setSelectedDate(e.target.value);
                    setSlideIdx(0);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-amber-200 bg-white text-xs font-bold"
                />
                {role === 'teacher' ? (
                  <button
                    onClick={() => showToast('📸 사진 업로드 & AI 강아지별 분류 모델 연결 위치')}
                    className="px-3 py-1.5 rounded-xl bg-amber-900 text-white text-xs font-extrabold"
                  >
                    + 사진 업로드
                  </button>
                ) : (
                  <button
                    onClick={() => showToast('📱 선택한 사진이 저장되었습니다!')}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-extrabold"
                  >
                    <Icon name="download" className="w-3.5 h-3.5" />
                    <span>사진 저장</span>
                  </button>
                )}
              </div>

              {currentRecord.photos.length > 0 ? (
                <div
                  className="relative rounded-3xl overflow-hidden bg-black shadow-md"
                  onTouchStart={(e) => (touchStartX.current = e.touches[0].clientX)}
                  onTouchEnd={(e) => {
                    if (touchStartX.current === null) return;
                    const diff = touchStartX.current - e.changedTouches[0].clientX;
                    if (diff > 40 && slideIdx < currentRecord.photos.length - 1) setSlideIdx(slideIdx + 1);
                    if (diff < -40 && slideIdx > 0) setSlideIdx(slideIdx - 1);
                    touchStartX.current = null;
                  }}
                >
                  <img
                    src={currentRecord.photos[slideIdx].url}
                    alt=""
                    className="w-full h-72 object-cover"
                  />
                  <div className="bg-white px-4 py-2.5 flex justify-between items-center text-xs">
                    <span className="font-bold text-gray-800">{currentRecord.photos[slideIdx].caption}</span>
                    <span className="text-gray-400">
                      {slideIdx + 1} / {currentRecord.photos.length}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-2xl p-10 text-center text-xs text-gray-400 border border-amber-100">
                  등록된 사진이 없습니다.
                </div>
              )}

              {/* 특이사항 칸 */}
              <div className="bg-white rounded-2xl p-4 border border-amber-200 space-y-1.5">
                <div className="text-xs font-extrabold text-amber-900">📝 선생님 특이사항</div>
                {role === 'teacher' ? (
                  <textarea
                    rows={2}
                    value={currentRecord.teacherNote}
                    onChange={(e) =>
                      setRecords((prev) => ({
                        ...prev,
                        [selectedDate]: { ...currentRecord, teacherNote: e.target.value }
                      }))
                    }
                    className="w-full p-2.5 rounded-xl bg-amber-50/70 text-xs focus:outline-none"
                    placeholder="오늘의 특이사항을 입력하세요."
                  />
                ) : (
                  <p className="text-xs text-gray-700 bg-amber-50/70 p-2.5 rounded-xl">
                    {currentRecord.teacherNote || '등록된 특이사항이 없습니다.'}
                  </p>
                )}
              </div>

              {/* 소통창 */}
              <div className="bg-white rounded-2xl border border-amber-200 overflow-hidden">
                <div className="px-4 py-2.5 bg-amber-100/70 text-xs font-extrabold text-amber-950">
                  💬 선생님 · 보호자 소통창
                </div>
                <div className="p-3 bg-[#F4F6F8] space-y-2 max-h-52 overflow-y-auto">
                  {currentRecord.messages.map((m) => {
                    const isMine = m.sender === role;
                    return (
                      <div key={m.id} className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}>
                        <span className="text-[10px] text-gray-500 mb-0.5">{m.name}</span>
                        <div
                          className={`px-3 py-2 rounded-2xl text-xs max-w-[82%] ${
                            isMine ? 'bg-amber-400 text-amber-950' : 'bg-white text-gray-800 border border-gray-200'
                          }`}
                        >
                          {m.text}
                        </div>
                      </div>
                    );
                  })}
                </div>
                <form onSubmit={handleSendChat} className="p-2 flex gap-2 bg-white border-t border-gray-100">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="메시지를 입력하세요..."
                    className="flex-1 px-3 py-2 rounded-full bg-gray-100 text-xs focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="w-8 h-8 rounded-full bg-amber-500 text-white flex items-center justify-center"
                  >
                    <Icon name="send" className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 유치원 검색 모달 */}
      {isSearchModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-[390px] rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-gray-900">🏫 유치원 검색</h3>
              <button onClick={() => setIsSearchModalOpen(false)}>
                <Icon name="x" className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="유치원 이름 또는 주소 검색"
              className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs"
            />
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {filteredKindergartens.map((k) => (
                <button
                  key={k.id}
                  onClick={() => handleSelectKindergarten(k)}
                  className="w-full text-left p-3 rounded-2xl border border-amber-100 hover:bg-amber-50"
                >
                  <div className="text-xs font-extrabold text-gray-900">{k.name}</div>
                  <div className="text-[11px] text-gray-500">{k.address}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 선생님용 신청 승인/거부 모달 */}
      {isRequestModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-[360px] rounded-3xl p-5 space-y-4">
            <h3 className="text-sm font-extrabold text-gray-900">새로운 유치원 등록 신청</h3>
            <div className="bg-amber-50 p-3.5 rounded-2xl text-xs space-y-1">
              <div><strong>보호자 이름:</strong> 김민지 (보리 보호자님)</div>
              <div><strong>반려견 이름:</strong> 보리 (골든리트리버)</div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setHasNewRequest(false);
                  setIsRequestModalOpen(false);
                  showToast('거부 처리되었습니다.');
                }}
                className="py-2.5 rounded-xl bg-gray-100 text-gray-700 text-xs font-extrabold"
              >
                거부
              </button>
              <button
                onClick={() => {
                  setHasNewRequest(false);
                  setIsRequestModalOpen(false);
                  showToast('✅ 승인 완료! 보호자가 내 유치원 메뉴를 이용할 수 있습니다.');
                }}
                className="py-2.5 rounded-xl bg-amber-500 text-white text-xs font-extrabold"
              >
                승인
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 공지사항/행사 작성 모달 */}
      {isPostModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreatePost} className="bg-white w-full max-w-[390px] rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">{activeTab === 'notice' ? '공지사항 작성' : '행사 안내 작성'}</h3>
              <button type="button" onClick={() => setIsPostModalOpen(false)}>
                <Icon name="x" className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-amber-900">
              <input
                type="checkbox"
                checked={newPostPinned}
                onChange={(e) => setNewPostPinned(e.target.checked)}
              />
              필독 (상단 고정)
            </label>
            <input
              type="text"
              value={newPostTitle}
              onChange={(e) => setNewPostTitle(e.target.value)}
              placeholder="제목을 입력하세요"
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-xs font-bold"
            />
            <textarea
              rows={4}
              value={newPostContent}
              onChange={(e) => setNewPostContent(e.target.value)}
              placeholder="내용을 입력하세요"
              className="w-full p-3 rounded-xl border border-gray-200 text-xs"
            />
            <button type="submit" className="w-full py-3 rounded-xl bg-amber-500 text-white text-xs font-extrabold">
              등록하기
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
