import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { fetchNearbyKindergartens, formatDistance } from '../lib/naverPlaces';
import { formatPhone } from '../lib/authApi';
import {
  fetchMyKindergarten,
  searchKindergartens,
  fetchMembers,
  registerKindergarten,
  joinKindergarten,
  cancelJoin,
  reviewMember
} from '../lib/kindergartenApi';
import {
  fetchPosts,
  fetchPostDetail,
  createPost,
  updatePost,
  deletePost,
  addComment,
  deleteComment,
  formatDate,
  formatDateTime
} from '../lib/postApi';
import {
  fetchPhotos,
  fetchPhotoDates,
  fetchKindergartenDogs,
  assignPhotoDog,
  deletePhoto,
  runAiClassify,
  uploadPhotos,
  downloadPhoto,
  todayString
} from '../lib/photoApi';
import { fetchNote, saveNote, fetchMessages, sendMessage } from '../lib/noteApi';

// 네이버 API 호출이 실패했을 때만 보여주는 예비 샘플 데이터
const SAMPLE_KINDERGARTENS = [
  { id: 'k1', name: '햇살반 대형견 전문 유치원', address: '전남 순천시 조례동 124' },
  { id: 'k2', name: '포근포근 소형견 유치원', address: '전남 여수시 학동 55-2' },
  { id: 'k3', name: '해피테일 중형견 플레이 유치원', address: '전남 광양시 중동 1318' }
];

const INITIAL_RECORDS = {
  '2026-12-18': {
    date: '2026-12-18',
    weather: '맑음',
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
  const navigate = useNavigate();

  // ---------- DB에서 불러오는 유치원 상태 ----------
  const [kgLoading, setKgLoading] = useState(true);
  const [myKindergarten, setMyKindergarten] = useState(null); // 선생님: 내 유치원 / 보호자: 신청한 유치원
  const [ownerStatus, setOwnerStatus] = useState('none'); // 보호자: none | pending | approved | rejected
  const [myKgDogs, setMyKgDogs] = useState([]); // 보호자: 유치원에 보낸 내 반려견
  const [pendingCount, setPendingCount] = useState(0); // 선생님: 대기 중인 신청 수
  const [members, setMembers] = useState([]); // 선생님: 신청/회원 목록
  const [membersLoading, setMembersLoading] = useState(false);
  const [busy, setBusy] = useState(false); // 버튼 연속 클릭 방지

  // 보호자 신청 모달용
  const [registeredKgs, setRegisteredKgs] = useState([]);
  const [registeredLoading, setRegisteredLoading] = useState(false);
  const [pickedKg, setPickedKg] = useState(null);
  const [pickedDogIds, setPickedDogIds] = useState([]);

  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [nearbyKgs, setNearbyKgs] = useState([]);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbyError, setNearbyError] = useState('');
  const [nearbyArea, setNearbyArea] = useState('');
  const [nearbyReloadKey, setNearbyReloadKey] = useState(0);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);

  // 상단 4개 탭: notice | event | diary | photo
  const [activeTab, setActiveTab] = useState('notice');

  // 공지사항 / 행사 상태
  const [posts, setPosts] = useState([]); // 현재 탭(공지/행사) 글 목록
  const [postsLoading, setPostsLoading] = useState(false);
  const [editingPostId, setEditingPostId] = useState(null); // null이면 새 글, 숫자면 수정
  const [detail, setDetail] = useState(null); // 상세 보기 { post, comments }
  const [commentInput, setCommentInput] = useState('');
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostContent, setNewPostContent] = useState('');
  const [newPostPinned, setNewPostPinned] = useState(false);
  const [isPostModalOpen, setIsPostModalOpen] = useState(false);

  // 날짜 / 사진 / 그림일기 상태
  const [selectedDate, setSelectedDate] = useState(todayString());
  const [records, setRecords] = useState(INITIAL_RECORDS);
  const [slideIdx, setSlideIdx] = useState(0);
  const [chatInput, setChatInput] = useState('');
  const [diaryKeywords, setDiaryKeywords] = useState('공놀이, 간식, 친구들');
  const touchStartX = useRef(null);

  // ---------- 사진 (R2 + DB) ----------
  const [photos, setPhotos] = useState([]);
  const [photosLoading, setPhotosLoading] = useState(false);
  const [photoDates, setPhotoDates] = useState([]); // 이번 달 사진 있는 날
  const [dogFilter, setDogFilter] = useState('all'); // 보호자: 반려견별 보기
  const [kgDogs, setKgDogs] = useState([]); // 선생님: 우리 유치원 반려견 (직접 분류용)
  const [uploadProgress, setUploadProgress] = useState(null); // { done, total }
  const [photoDetail, setPhotoDetail] = useState(null); // 선생님: 크게 보기 + 분류 수정
  const fileInputRef = useRef(null);

  // ---------- 특이사항 · 소통창 (반려견별) ----------
  const [noteDogId, setNoteDogId] = useState(null);
  const [noteText, setNoteText] = useState(''); // 저장된 특이사항
  const [noteDraft, setNoteDraft] = useState(''); // 선생님이 쓰는 중인 내용
  const [noteUpdatedAt, setNoteUpdatedAt] = useState(null);
  const [noteLoading, setNoteLoading] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const chatBoxRef = useRef(null);

  const isRegistered = role === 'teacher' ? Boolean(myKindergarten) : ownerStatus === 'approved';

  // ---------- 내 유치원 상태 불러오기 ----------
  const loadMine = useCallback(async () => {
    if (!userInfo.loggedIn) {
      setKgLoading(false);
      return;
    }
    setKgLoading(true);
    try {
      const data = await fetchMyKindergarten();
      setMyKindergarten(data.kindergarten);
      if (data.role === 'teacher') {
        setPendingCount(data.pendingCount);
      } else {
        setOwnerStatus(data.status);
        setMyKgDogs(data.dogs);
      }
    } catch (err) {
      showToast(err.message);
    } finally {
      setKgLoading(false);
    }
  }, [userInfo.loggedIn, userInfo.id]);

  useEffect(() => {
    loadMine();
  }, [loadMine]);

  // ---------- 선생님: 신청/회원 목록 ----------
  const openMembersModal = async () => {
    setIsRequestModalOpen(true);
    setMembersLoading(true);
    try {
      const data = await fetchMembers();
      setMembers(data.items);
    } catch (err) {
      showToast(err.message);
    } finally {
      setMembersLoading(false);
    }
  };

  const handleReview = async (memberId, decision) => {
    if (busy) return;
    setBusy(true);
    try {
      const data = await reviewMember(memberId, decision);
      showToast(data.message);
      const list = await fetchMembers();
      setMembers(list.items);
      setPendingCount(list.items.filter((m) => m.status === 'pending').length);
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  // ---------- 보호자: 신청 취소 ----------
  const handleCancelJoin = async () => {
    if (busy || !window.confirm('유치원 등록 신청을 취소할까요?')) return;
    setBusy(true);
    try {
      const data = await cancelJoin();
      showToast(data.message);
      await loadMine();
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const openSearchModal = () => {
    setSearchText('');
    setPickedKg(null);
    setPickedDogIds((userInfo.dogs || []).map((d) => d.id)); // 기본: 모든 반려견 선택
    setIsSearchModalOpen(true);
  };
  const currentRecord = records[selectedDate] || {
    date: selectedDate,
    weather: '맑음',
    photos: [],
    teacherNote: '',
    messages: [],
    diary: null
  };

  // 선생님: 네이버 검색 결과에서 유치원을 골라 DB에 등록
  const handleRegisterKindergarten = async (k) => {
    if (busy) return;
    setBusy(true);
    try {
      const data = await registerKindergarten(k);
      setMyKindergarten(data.kindergarten);
      setPendingCount(0);
      setIsSearchModalOpen(false);
      showToast(`'${k.name}' 등록이 완료되었습니다!`);
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  // 보호자: 고른 유치원에 반려견과 함께 신청
  const handleJoin = async () => {
    if (busy || !pickedKg) return;
    if (pickedDogIds.length === 0) {
      showToast('유치원에 보낼 반려견을 한 마리 이상 선택해 주세요.');
      return;
    }
    setBusy(true);
    try {
      const data = await joinKindergarten(pickedKg.id, pickedDogIds);
      setIsSearchModalOpen(false);
      showToast(`${data.message}`);
      await loadMine();
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleDog = (dogId) =>
    setPickedDogIds((prev) =>
      prev.includes(dogId) ? prev.filter((id) => id !== dogId) : [...prev, dogId]
    );

  // ---------- 공지사항 / 행사 게시판 ----------
  const boardType = activeTab === 'event' ? 'event' : 'notice';

  const loadPosts = useCallback(async (type) => {
    setPostsLoading(true);
    try {
      const data = await fetchPosts(type);
      setPosts(data.items);
    } catch (err) {
      setPosts([]);
      showToast(err.message);
    } finally {
      setPostsLoading(false);
    }
  }, []);

  // 등록된 상태에서 공지/행사 탭을 누를 때마다 목록 불러오기
  useEffect(() => {
    if (!isRegistered || (activeTab !== 'notice' && activeTab !== 'event')) return;
    loadPosts(activeTab);
  }, [isRegistered, activeTab, loadPosts]);

  const openDetail = async (postId) => {
    try {
      const data = await fetchPostDetail(postId);
      setDetail(data);
      setCommentInput('');
    } catch (err) {
      showToast(err.message);
      loadPosts(boardType);
    }
  };

  const openWriteModal = () => {
    setEditingPostId(null);
    setNewPostTitle('');
    setNewPostContent('');
    setNewPostPinned(false);
    setIsPostModalOpen(true);
  };

  const openEditModal = () => {
    const p = detail.post;
    setEditingPostId(p.id);
    setNewPostTitle(p.title);
    setNewPostContent(p.content);
    setNewPostPinned(Boolean(p.is_pinned));
    setDetail(null);
    setIsPostModalOpen(true);
  };

  // 새 글 저장 / 수정 저장
  const handleSavePost = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!newPostTitle.trim() || !newPostContent.trim()) {
      showToast('제목과 내용을 입력해 주세요.');
      return;
    }
    setBusy(true);
    try {
      const data = editingPostId
        ? await updatePost(editingPostId, newPostTitle, newPostContent, newPostPinned)
        : await createPost(boardType, newPostTitle, newPostContent, newPostPinned);
      showToast(data.message);
      setIsPostModalOpen(false);
      await loadPosts(boardType);
      if (editingPostId) await openDetail(editingPostId); // 수정 후 바뀐 내용 다시 보여주기
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePost = async () => {
    if (busy || !window.confirm('이 글을 삭제할까요? 삭제하면 되돌릴 수 없습니다.')) return;
    setBusy(true);
    try {
      const data = await deletePost(detail.post.id);
      showToast(data.message);
      setDetail(null);
      await loadPosts(boardType);
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (busy || !commentInput.trim()) return;
    setBusy(true);
    try {
      await addComment(detail.post.id, commentInput);
      setCommentInput('');
      await openDetail(detail.post.id);
      loadPosts(boardType); // 목록의 댓글 수 갱신
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteComment = async (commentId) => {
    if (busy || !window.confirm('댓글을 삭제할까요?')) return;
    setBusy(true);
    try {
      const data = await deleteComment(commentId);
      showToast(data.message);
      await openDetail(detail.post.id);
      loadPosts(boardType);
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  // ---------- 사진 탭 ----------
  const loadPhotos = useCallback(async (date) => {
    setPhotosLoading(true);
    try {
      const [list, dates] = await Promise.all([fetchPhotos(date), fetchPhotoDates(date.slice(0, 7))]);
      setPhotos(list.items);
      setPhotoDates(dates.items);
      setSlideIdx(0);
    } catch (err) {
      setPhotos([]);
      showToast(err.message);
    } finally {
      setPhotosLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isRegistered || activeTab !== 'photo') return;
    loadPhotos(selectedDate);
  }, [isRegistered, activeTab, selectedDate, loadPhotos]);

  // 선생님: 직접 분류할 때 고를 반려견 목록
  useEffect(() => {
    if (!isRegistered || activeTab !== 'photo' || role !== 'teacher') return;
    fetchKindergartenDogs()
      .then((data) => setKgDogs(data.items))
      .catch(() => setKgDogs([]));
  }, [isRegistered, activeTab, role]);

  const handlePickFiles = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = ''; // 같은 파일을 다시 고를 수 있게 초기화
    if (files.length === 0 || uploadProgress) return;
    try {
      setUploadProgress({ done: 0, total: files.length });
      const data = await uploadPhotos(selectedDate, files, (done, total) =>
        setUploadProgress({ done, total })
      );
      showToast(data.message);
      await loadPhotos(selectedDate);
    } catch (err) {
      showToast(err.message);
    } finally {
      setUploadProgress(null);
    }
  };

  const handleAssignDog = async (photoId, dogId) => {
    if (busy) return;
    setBusy(true);
    try {
      const data = await assignPhotoDog(photoId, dogId);
      showToast(data.message);
      setPhotoDetail(null);
      await loadPhotos(selectedDate);
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  // 선생님: AI 분류 지금 실행
  const [aiRunning, setAiRunning] = useState(false);
  const handleRunAi = async () => {
    if (aiRunning) return;
    setAiRunning(true);
    try {
      const data = await runAiClassify();
      showToast(data.message);
      await loadPhotos(selectedDate);
    } catch (err) {
      showToast(err.message);
    } finally {
      setAiRunning(false);
    }
  };

  const handleDeletePhoto = async (photoId) => {
    if (busy || !window.confirm('이 사진을 삭제할까요? 삭제하면 되돌릴 수 없습니다.')) return;
    setBusy(true);
    try {
      const data = await deletePhoto(photoId);
      showToast(data.message);
      setPhotoDetail(null);
      await loadPhotos(selectedDate);
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  // 보호자: 반려견 필터 적용한 사진
  const visiblePhotos =
    role === 'owner' && dogFilter !== 'all'
      ? photos.filter((ph) => ph.dogId === dogFilter)
      : photos;

  const handleSavePhoto = async () => {
    const ph = visiblePhotos[slideIdx];
    if (!ph) return;
    try {
      await downloadPhoto(ph.id);
      showToast('사진을 저장했습니다!');
    } catch (err) {
      showToast(err.message);
    }
  };

  const statusBadge = (ph) => {
    if (ph.status === 'done') return { text: ph.dogName, cls: 'bg-amber-500 text-white' };
    if (ph.status === 'pending') return { text: '⏳ 분류 대기', cls: 'bg-gray-800/80 text-white' };
    if (ph.status === 'failed') return { text: '⚠️ 분류 오류', cls: 'bg-red-500 text-white' };
    return { text: '❓ 미분류', cls: 'bg-white/90 text-gray-700' };
  };

  // ---------- 특이사항 · 소통창 ----------
  // 고를 수 있는 반려견 (선생님: 우리 유치원 반려견 / 보호자: 유치원에 보낸 내 반려견)
  const noteDogs = role === 'teacher' ? kgDogs : myKgDogs;

  // 반려견 목록이 바뀌면 첫 번째 반려견 선택
  useEffect(() => {
    if (noteDogs.length === 0) {
      setNoteDogId(null);
    } else if (!noteDogs.some((d) => d.id === noteDogId)) {
      setNoteDogId(noteDogs[0].id);
    }
  }, [noteDogs]);

  // 보호자가 사진에서 반려견을 고르면 특이사항·소통창도 같은 반려견으로
  useEffect(() => {
    if (role === 'owner' && dogFilter !== 'all') setNoteDogId(dogFilter);
  }, [dogFilter, role]);

  // 반려견 또는 날짜가 바뀌면 특이사항 불러오기
  useEffect(() => {
    if (!isRegistered || activeTab !== 'photo' || !noteDogId) return;
    let cancelled = false;
    setNoteLoading(true);
    fetchNote(noteDogId, selectedDate)
      .then((data) => {
        if (cancelled) return;
        setNoteText(data.note?.content || '');
        setNoteDraft(data.note?.content || '');
        setNoteUpdatedAt(data.note?.updated_at || null);
      })
      .catch((err) => !cancelled && showToast(err.message))
      .finally(() => !cancelled && setNoteLoading(false));
    return () => { cancelled = true; };
  }, [isRegistered, activeTab, noteDogId, selectedDate]);

  // 소통창: 처음 불러오고, 10초마다 새 메시지만 가져오기
  useEffect(() => {
    if (!isRegistered || activeTab !== 'photo' || !noteDogId) return;
    let cancelled = false;
    let lastId = 0;
    setChatMessages([]);

    const load = async () => {
      try {
        const data = await fetchMessages(noteDogId, lastId);
        if (cancelled || data.items.length === 0) return;
        lastId = data.items[data.items.length - 1].id;
        setChatMessages((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          return [...prev, ...data.items.filter((m) => !seen.has(m.id))];
        });
      } catch {
        // 잠깐 실패해도 10초 뒤 다시 시도
      }
    };
    load();
    const timer = setInterval(load, 10000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [isRegistered, activeTab, noteDogId]);

  // 새 메시지가 오면 맨 아래로 스크롤
  useEffect(() => {
    if (chatBoxRef.current) chatBoxRef.current.scrollTop = chatBoxRef.current.scrollHeight;
  }, [chatMessages]);

  const handleSaveNote = async () => {
    if (busy || !noteDogId) return;
    setBusy(true);
    try {
      const data = await saveNote(noteDogId, selectedDate, noteDraft);
      showToast(data.message);
      setNoteText(noteDraft.trim());
      setNoteUpdatedAt(new Date().toISOString());
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleSendChat = async (e) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text || !noteDogId || busy) return;
    setBusy(true);
    try {
      const data = await sendMessage(noteDogId, text);
      setChatInput('');
      // 내가 보낸 메시지는 바로 화면에 추가
      setChatMessages((prev) => [
        ...prev,
        {
          id: data.id,
          message: text,
          created_at: new Date().toISOString(),
          sender_nickname: userInfo.nickname,
          sender_role: role,
          mine: true
        }
      ]);
    } catch (err) {
      showToast(err.message);
    } finally {
      setBusy(false);
    }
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
    showToast('AI 그림일기(그림체 변환 + 2~3문장 작문)가 생성되었습니다!');
  };

  // 모달이 열릴 때 내 주변 실제 유치원 5곳을 네이버 API로 불러옵니다.
  useEffect(() => {
    if (!isSearchModalOpen || role !== 'teacher') return;
    let cancelled = false;
    setNearbyLoading(true);
    setNearbyError('');
    fetchNearbyKindergartens(userInfo.address)
      .then(({ area, items }) => {
        if (cancelled) return;
        setNearbyArea(area);
        setNearbyKgs(items);
        if (!items.length) setNearbyError(`${area} 주변에서 검색된 유치원이 없습니다.`);
      })
      .catch((e) => {
        if (cancelled) return;
        setNearbyKgs([]);
        setNearbyError(e.message || '주변 유치원을 불러오지 못했습니다.');
      })
      .finally(() => {
        if (!cancelled) setNearbyLoading(false);
      });
    return () => { cancelled = true; };
  }, [isSearchModalOpen, nearbyReloadKey, userInfo.address, role]);

  // 보호자: 선생님이 등록한 유치원을 검색 (입력 후 0.3초 뒤 검색)
  useEffect(() => {
    if (!isSearchModalOpen || role !== 'owner') return;
    let cancelled = false;
    setRegisteredLoading(true);
    const timer = setTimeout(() => {
      searchKindergartens(searchText)
        .then((data) => { if (!cancelled) setRegisteredKgs(data.items); })
        .catch((err) => { if (!cancelled) showToast(err.message); })
        .finally(() => { if (!cancelled) setRegisteredLoading(false); });
    }, 300);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [isSearchModalOpen, searchText, role]);

  // 검색 실패 시에만 샘플 목록으로 대체
  const kindergartenPool = nearbyError && !nearbyKgs.length ? SAMPLE_KINDERGARTENS : nearbyKgs;
  const filteredKindergartens = kindergartenPool.filter(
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

      {/* 선생님 전용: 내 유치원 이름 + 회원 관리 / 새 신청 알림 */}
      {userInfo.loggedIn && role === 'teacher' && myKindergarten && (
        <button
          onClick={openMembersModal}
          className={`mx-4 mt-3 w-[calc(100%-2rem)] rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs font-extrabold ${
            pendingCount > 0
              ? 'bg-amber-50 border border-amber-300 text-amber-950'
              : 'bg-white border border-amber-100 text-gray-700'
          }`}
        >
          <span>
            {pendingCount > 0
              ? `새로운 등록 신청 ${pendingCount}건`
              : myKindergarten.name}
          </span>
          <span className="text-amber-700">회원 관리 →</span>
        </button>
      )}

      {/* 보호자: 승인된 유치원 이름 */}
      {userInfo.loggedIn && role === 'owner' && ownerStatus === 'approved' && myKindergarten && (
        <div className="mx-4 mt-3 rounded-2xl px-4 py-2.5 bg-white border border-amber-100 text-xs font-extrabold text-gray-700">
          {myKindergarten.name}
          <span className="ml-1 text-[11px] font-bold text-amber-700">
            ({myKgDogs.map((d) => d.name).join(', ')})
          </span>
        </div>
      )}

      {/* 로그인 안 했을 때 / 불러오는 중 / 미등록 상태 화면 */}
      {!userInfo.loggedIn ? (
        <div className="px-6 py-20 text-center space-y-4">
          <h2 className="text-base font-extrabold text-gray-900">로그인이 필요합니다</h2>
          <p className="text-xs text-gray-500">내 유치원은 회원가입 후 이용할 수 있어요.</p>
          <button
            onClick={() => navigate('/login')}
            className="px-5 py-3 rounded-2xl bg-amber-500 text-white font-extrabold text-sm shadow-md"
          >
            로그인 / 회원가입
          </button>
        </div>
      ) : kgLoading ? (
        <div className="py-24 text-center text-xs text-gray-400">불러오는 중...</div>
      ) : !isRegistered ? (
        <div className="px-6 py-20 text-center space-y-4">
          {role === 'owner' && ownerStatus === 'pending' ? (
            <>
              <h2 className="text-base font-extrabold text-gray-900">유치원 등록 신청 중</h2>
              <p className="text-xs text-gray-500">
                <strong>{myKindergarten?.name}</strong> 선생님의 승인을 기다리고 있습니다.
                <br />
                신청한 반려견: {myKgDogs.map((d) => d.name).join(', ')}
              </p>
              <div className="flex justify-center gap-2">
                <button
                  onClick={loadMine}
                  className="px-4 py-2 rounded-xl bg-amber-100 text-amber-900 text-xs font-bold"
                >
                  승인 여부 새로고침
                </button>
                <button
                  onClick={handleCancelJoin}
                  disabled={busy}
                  className="px-4 py-2 rounded-xl bg-gray-100 text-gray-600 text-xs font-bold"
                >
                  신청 취소
                </button>
              </div>
            </>
          ) : (
            <>
              {role === 'owner' && ownerStatus === 'rejected' && (
                <div className="text-[11px] text-red-500 font-bold bg-red-50 rounded-xl p-2.5">
                  '{myKindergarten?.name}' 등록 신청이 거부되었습니다. 다시 신청할 수 있어요.
                </div>
              )}
              <h2 className="text-base font-extrabold text-gray-900">내 유치원을 등록해주세요</h2>
              <p className="text-xs text-gray-500">
                {role === 'teacher'
                  ? '유치원을 등록하면 보호자들이 등록 신청을 보낼 수 있어요.'
                  : '선생님이 등록한 유치원에 신청하고, 승인되면 공지사항·행사·그림일기·사진 메뉴를 이용할 수 있어요.'}
              </p>
              <button
                onClick={openSearchModal}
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
                  {activeTab === 'notice' ? '공지사항' : '행사 안내'}
                </h2>
                {role === 'teacher' && (
                  <button
                    onClick={openWriteModal}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-extrabold"
                  >
                    <Icon name="plus" className="w-3.5 h-3.5" />
                    <span>글 작성</span>
                  </button>
                )}
              </div>

              {postsLoading && (
                <div className="py-10 text-center text-xs text-gray-400">불러오는 중...</div>
              )}
              {!postsLoading && posts.length === 0 && (
                <div className="py-10 text-center text-xs text-gray-400">
                  {activeTab === 'notice' ? '등록된 공지사항이 없습니다.' : '등록된 행사 안내가 없습니다.'}
                </div>
              )}
              {!postsLoading && posts.length > 0 && (
                <div className="bg-white rounded-2xl border border-amber-100 divide-y divide-amber-50">
                  {posts.map((post) => (
                    <button
                      key={post.id}
                      onClick={() => openDetail(post.id)}
                      className="w-full text-left px-4 py-3 hover:bg-amber-50/60 space-y-1"
                    >
                      <div className="flex items-center gap-1.5">
                        {post.is_pinned ? (
                          <span className="shrink-0 text-[10px] font-extrabold text-amber-700 bg-amber-100 px-1.5 py-0.5 rounded-md">
                            필독
                          </span>
                        ) : null}
                        <span className="text-xs font-extrabold text-gray-900 truncate">{post.title}</span>
                        {activeTab === 'event' && post.comment_count > 0 && (
                          <span className="shrink-0 text-[11px] font-extrabold text-amber-600">[{post.comment_count}]</span>
                        )}
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-gray-400">
                        <span>작성자: {post.author_nickname}</span>
                        <span>{formatDate(post.created_at)}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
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
                    onClick={() => showToast('그림일기가 저장되었습니다!')}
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
                    AI 그림일기 작성 (사진→그림체 + 키워드→2~3문장)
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
                    <span>{selectedDate}</span>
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

          {/* 4. 사진 탭 (R2 사진 + 특이사항 + 소통창) */}
          {activeTab === 'photo' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="date"
                  value={selectedDate}
                  max={todayString()}
                  onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                  className="px-3 py-1.5 rounded-xl border border-amber-200 bg-white text-xs font-bold"
                />
                {role === 'teacher' ? (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      multiple
                      onChange={handlePickFiles}
                      className="hidden"
                    />
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      disabled={Boolean(uploadProgress)}
                      className="px-3 py-1.5 rounded-xl bg-amber-900 text-white text-xs font-extrabold disabled:opacity-60"
                    >
                      {uploadProgress
                        ? `업로드 중 ${uploadProgress.done}/${uploadProgress.total}`
                        : '+ 사진 업로드'}
                    </button>
                  </>
                ) : (
                  <button
                    onClick={handleSavePhoto}
                    disabled={visiblePhotos.length === 0}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-extrabold disabled:opacity-50"
                  >
                    <Icon name="download" className="w-3.5 h-3.5" />
                    <span>사진 저장</span>
                  </button>
                )}
              </div>

              {/* 이번 달 사진 있는 날 */}
              {photoDates.length > 0 && (
                <div className="flex flex-wrap gap-1.5 items-center">
                  <span className="text-[10px] text-gray-500">이번 달 사진</span>
                  {photoDates.map((d) => (
                    <button
                      key={d.date}
                      onClick={() => setSelectedDate(d.date)}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                        d.date === selectedDate
                          ? 'bg-amber-500 text-white border-amber-500'
                          : 'bg-white text-amber-800 border-amber-200'
                      }`}
                    >
                      {Number(d.date.slice(5, 7))}/{Number(d.date.slice(8))}
                      {role === 'teacher' && d.pending > 0 ? ' ⏳' : ''}
                    </button>
                  ))}
                </div>
              )}

              {/* 보호자: 반려견이 여러 마리면 반려견별 보기 */}
              {role === 'owner' && myKgDogs.length > 1 && (
                <div className="flex gap-1.5">
                  {[{ id: 'all', name: '전체' }, ...myKgDogs].map((d) => (
                    <button
                      key={d.id}
                      onClick={() => { setDogFilter(d.id); setSlideIdx(0); }}
                      className={`px-3 py-1 rounded-full text-[11px] font-extrabold ${
                        dogFilter === d.id ? 'bg-amber-900 text-white' : 'bg-white text-gray-600 border border-gray-200'
                      }`}
                    >
                      {d.name}
                    </button>
                  ))}
                </div>
              )}

              {photosLoading ? (
                <div className="bg-white rounded-2xl p-10 text-center text-xs text-gray-400 border border-amber-100">
                  사진을 불러오는 중...
                </div>
              ) : visiblePhotos.length === 0 ? (
                <div className="bg-white rounded-2xl p-10 text-center text-xs text-gray-400 border border-amber-100">
                  {role === 'teacher'
                    ? '이 날짜에 올린 사진이 없습니다. "+ 사진 업로드"로 여러 장을 한 번에 올려 보세요.'
                    : '이 날짜의 사진이 없습니다. (선생님이 올린 사진은 AI 분류가 끝나면 보여요)'}
                </div>
              ) : role === 'teacher' ? (
                /* 선생님: 사진 전체를 격자로 + 분류 상태 표시 */
                <div className="space-y-2">
                  <div className="text-[11px] text-gray-500">
                    총 {photos.length}장 · 분류 완료 {photos.filter((ph) => ph.status === 'done').length}장 ·
                    대기 {photos.filter((ph) => ph.status === 'pending').length}장
                    <span className="ml-1 text-gray-400">(사진을 누르면 직접 분류·삭제)</span>
                  </div>
                  {photos.some((ph) => ph.status === 'pending') && (
                    <button
                      onClick={handleRunAi}
                      disabled={aiRunning}
                      className="w-full py-2 rounded-xl bg-amber-100 text-amber-900 text-xs font-extrabold disabled:opacity-60"
                    >
                      {aiRunning ? 'AI 분류 중... (최대 30초)' : '분류 대기 사진 AI 분류 실행'}
                    </button>
                  )}
                  <div className="grid grid-cols-3 gap-1.5">
                    {photos.map((ph) => {
                      const badge = statusBadge(ph);
                      return (
                        <button
                          key={ph.id}
                          onClick={() => setPhotoDetail(ph)}
                          className="relative aspect-square rounded-xl overflow-hidden bg-gray-100"
                        >
                          <img src={ph.url} alt="" loading="lazy" className="w-full h-full object-cover" />
                          <span className={`absolute left-1 bottom-1 px-1.5 py-0.5 rounded-md text-[9px] font-extrabold ${badge.cls}`}>
                            {badge.text}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* 보호자: 스와이프 슬라이드 */
                <div
                  className="relative rounded-3xl overflow-hidden bg-black shadow-md"
                  onTouchStart={(e) => (touchStartX.current = e.touches[0].clientX)}
                  onTouchEnd={(e) => {
                    if (touchStartX.current === null) return;
                    const diff = touchStartX.current - e.changedTouches[0].clientX;
                    if (diff > 40 && slideIdx < visiblePhotos.length - 1) setSlideIdx(slideIdx + 1);
                    if (diff < -40 && slideIdx > 0) setSlideIdx(slideIdx - 1);
                    touchStartX.current = null;
                  }}
                >
                  <img
                    src={visiblePhotos[Math.min(slideIdx, visiblePhotos.length - 1)].url}
                    alt=""
                    className="w-full h-72 object-cover"
                  />
                  {slideIdx > 0 && (
                    <button
                      onClick={() => setSlideIdx(slideIdx - 1)}
                      className="absolute left-2 top-32 w-8 h-8 rounded-full bg-black/40 text-white font-black"
                    >
                      ‹
                    </button>
                  )}
                  {slideIdx < visiblePhotos.length - 1 && (
                    <button
                      onClick={() => setSlideIdx(slideIdx + 1)}
                      className="absolute right-2 top-32 w-8 h-8 rounded-full bg-black/40 text-white font-black"
                    >
                      ›
                    </button>
                  )}
                  <div className="bg-white px-4 py-2.5 flex justify-between items-center text-xs">
                    <span className="font-bold text-gray-800">
                      {visiblePhotos[Math.min(slideIdx, visiblePhotos.length - 1)].dogName}
                    </span>
                    <span className="text-gray-400">
                      {Math.min(slideIdx, visiblePhotos.length - 1) + 1} / {visiblePhotos.length}
                    </span>
                  </div>
                </div>
              )}

              {/* 특이사항 · 소통창: 반려견 선택 */}
              {noteDogs.length === 0 ? (
                <div className="bg-white rounded-2xl p-4 border border-amber-200 text-xs text-gray-400 text-center">
                  {role === 'teacher'
                    ? '승인된 반려견이 생기면 반려견별 특이사항과 소통창을 쓸 수 있어요.'
                    : '유치원에 등록된 반려견이 없습니다.'}
                </div>
              ) : (
                <>
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-extrabold text-amber-900">
                      {role === 'teacher' ? '특이사항·소통창을 볼 반려견' : '반려견 선택'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {noteDogs.map((d) => (
                        <button
                          key={d.id}
                          onClick={() => setNoteDogId(d.id)}
                          className={`px-3 py-1 rounded-full text-[11px] font-extrabold border ${
                            noteDogId === d.id
                              ? 'bg-amber-500 text-white border-amber-500'
                              : 'bg-white text-gray-700 border-gray-200'
                          }`}
                        >
                          {d.name}
                          {role === 'teacher' && d.owner_nickname && (
                            <span className="opacity-70"> ({d.owner_nickname})</span>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 특이사항 칸 */}
                  <div className="bg-white rounded-2xl p-4 border border-amber-200 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-extrabold text-amber-900">
                        {Number(selectedDate.slice(5, 7))}/{Number(selectedDate.slice(8))} 선생님 특이사항
                      </div>
                      {noteUpdatedAt && noteText && (
                        <span className="text-[10px] text-gray-400">{formatDateTime(noteUpdatedAt)} 저장</span>
                      )}
                    </div>
                    {noteLoading ? (
                      <p className="text-xs text-gray-400 p-2.5">불러오는 중...</p>
                    ) : role === 'teacher' ? (
                      <>
                        <textarea
                          rows={3}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          maxLength={2000}
                          className="w-full p-2.5 rounded-xl bg-amber-50/70 text-xs focus:outline-none"
                          placeholder="오늘의 특이사항을 입력하세요. (식사, 배변, 컨디션 등)"
                        />
                        <div className="flex justify-end">
                          <button
                            onClick={handleSaveNote}
                            disabled={busy || noteDraft.trim() === noteText}
                            className="px-4 py-1.5 rounded-xl bg-amber-500 text-white text-xs font-extrabold disabled:opacity-40"
                          >
                            {noteText ? '수정 저장' : '저장'}
                          </button>
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-gray-700 bg-amber-50/70 p-2.5 rounded-xl whitespace-pre-wrap">
                        {noteText || '등록된 특이사항이 없습니다.'}
                      </p>
                    )}
                  </div>

                  {/* 소통창 */}
                  <div className="bg-white rounded-2xl border border-amber-200 overflow-hidden">
                    <div className="px-4 py-2.5 bg-amber-100/70 text-xs font-extrabold text-amber-950">
                      선생님 · 보호자 소통창
                      <span className="font-bold text-amber-800">
                        {' '}({noteDogs.find((d) => d.id === noteDogId)?.name})
                      </span>
                    </div>
                    <div ref={chatBoxRef} className="p-3 bg-[#F4F6F8] space-y-2 max-h-60 overflow-y-auto">
                      {chatMessages.length === 0 && (
                        <div className="py-4 text-center text-[11px] text-gray-400">
                          아직 대화가 없습니다. 첫 메시지를 보내 보세요.
                        </div>
                      )}
                      {chatMessages.map((m, i) => {
                        const day = formatDate(m.created_at);
                        const showDay = i === 0 || formatDate(chatMessages[i - 1].created_at) !== day;
                        const time = formatDateTime(m.created_at).split(' ').slice(1).join(' ');
                        return (
                          <React.Fragment key={m.id}>
                            {showDay && (
                              <div className="text-center text-[10px] text-gray-400 py-1">— {day} —</div>
                            )}
                            <div className={`flex flex-col ${m.mine ? 'items-end' : 'items-start'}`}>
                              {!m.mine && (
                                <span className="text-[10px] text-gray-500 mb-0.5">
                                  {m.sender_nickname}
                                </span>
                              )}
                              <div className="flex items-end gap-1 max-w-[90%]">
                                {m.mine && <span className="text-[9px] text-gray-400 shrink-0">{time}</span>}
                                <div
                                  className={`px-3 py-2 rounded-2xl text-xs whitespace-pre-wrap break-words ${
                                    m.mine ? 'bg-amber-400 text-amber-950' : 'bg-white text-gray-800 border border-gray-200'
                                  }`}
                                >
                                  {m.message}
                                </div>
                                {!m.mine && <span className="text-[9px] text-gray-400 shrink-0">{time}</span>}
                              </div>
                            </div>
                          </React.Fragment>
                        );
                      })}
                    </div>
                    <form onSubmit={handleSendChat} className="p-2 flex gap-2 bg-white border-t border-gray-100">
                      <input
                        type="text"
                        value={chatInput}
                        onChange={(e) => setChatInput(e.target.value)}
                        maxLength={1000}
                        placeholder="메시지를 입력하세요..."
                        className="flex-1 px-3 py-2 rounded-full bg-gray-100 text-xs focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={busy || !chatInput.trim()}
                        className="w-8 h-8 rounded-full bg-amber-500 text-white flex items-center justify-center disabled:opacity-50"
                      >
                        <Icon name="send" className="w-4 h-4" />
                      </button>
                    </form>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* 유치원 검색 모달 */}
      {isSearchModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-[390px] rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-gray-900">
                {role === 'teacher' ? '내 유치원 등록' : pickedKg ? '보낼 반려견 선택' : '유치원 등록 신청'}
              </h3>
              <button onClick={() => setIsSearchModalOpen(false)}>
                <Icon name="x" className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            {/* ----- 선생님: 네이버 검색으로 찾은 실제 유치원 중 선택 ----- */}
            {role === 'teacher' && (
              <>
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="유치원 이름 또는 주소 검색"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs"
                />
                <div className="text-[10px] text-gray-500 px-1">
                  {nearbyLoading
                    ? '내 주변 유치원을 찾고 있어요...'
                    : nearbyError && !nearbyKgs.length
                      ? '샘플 유치원 목록입니다.'
                      : `${nearbyArea} 주변 유치원 ${nearbyKgs.length}곳 (가까운 순)`}
                </div>
                {!nearbyLoading && nearbyError && (
                  <div className="text-[11px] text-amber-700 bg-amber-50 rounded-xl p-2.5 space-y-1">
                    <div>{nearbyError}</div>
                    <button
                      onClick={() => setNearbyReloadKey((n) => n + 1)}
                      className="font-extrabold text-amber-800"
                    >
                      다시 불러오기
                    </button>
                  </div>
                )}
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {nearbyLoading && (
                    <div className="py-8 text-center text-xs text-gray-400">불러오는 중...</div>
                  )}
                  {!nearbyLoading && filteredKindergartens.map((k) => (
                    <button
                      key={k.id}
                      disabled={busy}
                      onClick={() => handleRegisterKindergarten(k)}
                      className="w-full text-left p-3 rounded-2xl border border-amber-100 hover:bg-amber-50 disabled:opacity-60"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-extrabold text-gray-900">{k.name}</div>
                        {k.distance != null && (
                          <span className="text-[11px] font-extrabold text-amber-600 shrink-0">{formatDistance(k.distance)}</span>
                        )}
                      </div>
                      <div className="text-[11px] text-gray-500">{k.address}</div>
                      {k.phone && <div className="text-[10px] text-gray-400 mt-0.5">{k.phone}</div>}
                    </button>
                  ))}
                  {!nearbyLoading && filteredKindergartens.length === 0 && (
                    <div className="py-6 text-center text-xs text-gray-400">검색 결과가 없습니다.</div>
                  )}
                </div>
              </>
            )}

            {/* ----- 보호자 1단계: 선생님이 등록한 유치원 중 선택 ----- */}
            {role === 'owner' && !pickedKg && (
              <>
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="유치원 이름 또는 주소 검색"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-xs"
                />
                <div className="text-[10px] text-gray-500 px-1">
                  선생님이 멍세권에 등록한 유치원만 보여요.
                </div>
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {registeredLoading && (
                    <div className="py-8 text-center text-xs text-gray-400">불러오는 중...</div>
                  )}
                  {!registeredLoading && registeredKgs.map((k) => (
                    <button
                      key={k.id}
                      onClick={() => setPickedKg(k)}
                      className="w-full text-left p-3 rounded-2xl border border-amber-100 hover:bg-amber-50"
                    >
                      <div className="text-xs font-extrabold text-gray-900">{k.name}</div>
                      <div className="text-[11px] text-gray-500">{k.address}</div>
                      <div className="text-[10px] text-gray-400 mt-0.5">선생님 {k.teacher_nickname}</div>
                    </button>
                  ))}
                  {!registeredLoading && registeredKgs.length === 0 && (
                    <div className="py-6 text-center text-xs text-gray-400">
                      등록된 유치원이 없습니다.
                      <br />
                      유치원 선생님께 멍세권 가입을 요청해 보세요.
                    </div>
                  )}
                </div>
              </>
            )}

            {/* ----- 보호자 2단계: 보낼 반려견 선택 ----- */}
            {role === 'owner' && pickedKg && (
              <>
                <div className="bg-amber-50 rounded-2xl p-3 text-xs">
                  <div className="font-extrabold text-gray-900">{pickedKg.name}</div>
                  <div className="text-[11px] text-gray-500">{pickedKg.address}</div>
                </div>
                <div className="text-[11px] font-extrabold text-amber-900">이 유치원에 다니는 반려견을 선택하세요</div>
                <div className="space-y-2">
                  {(userInfo.dogs || []).map((dog) => (
                    <label
                      key={dog.id}
                      className={`flex items-center gap-2 p-3 rounded-2xl border text-xs cursor-pointer ${
                        pickedDogIds.includes(dog.id) ? 'border-amber-500 bg-amber-50' : 'border-gray-200'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={pickedDogIds.includes(dog.id)}
                        onChange={() => toggleDog(dog.id)}
                      />
                      <span className="font-bold">{dog.name}</span>
                      <span className="text-gray-500">({dog.breed})</span>
                    </label>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setPickedKg(null)}
                    className="py-2.5 rounded-xl bg-gray-100 text-gray-700 text-xs font-extrabold"
                  >
                    다른 유치원
                  </button>
                  <button
                    onClick={handleJoin}
                    disabled={busy}
                    className="py-2.5 rounded-xl bg-amber-500 text-white text-xs font-extrabold disabled:opacity-60"
                  >
                    {busy ? '신청 중...' : '등록 신청'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* 선생님용 회원 관리 (신청 승인/거부) 모달 */}
      {isRequestModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-[390px] rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-gray-900">회원 관리</h3>
              <button onClick={() => setIsRequestModalOpen(false)}>
                <Icon name="x" className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            <div className="space-y-2 max-h-[60vh] overflow-y-auto">
              {membersLoading && (
                <div className="py-8 text-center text-xs text-gray-400">불러오는 중...</div>
              )}

              {!membersLoading && (
                <>
                  <div className="text-[11px] font-extrabold text-amber-900">
                    승인 대기 ({members.filter((m) => m.status === 'pending').length})
                  </div>
                  {members.filter((m) => m.status === 'pending').length === 0 && (
                    <div className="py-3 text-center text-xs text-gray-400">대기 중인 신청이 없습니다.</div>
                  )}
                  {members.filter((m) => m.status === 'pending').map((m) => (
                    <div key={m.memberId} className="bg-amber-50 p-3.5 rounded-2xl text-xs space-y-2">
                      <div>
                        <strong>{m.name}</strong> ({m.nickname}) · {formatPhone(m.phone)}
                      </div>
                      <div className="text-gray-600">
                        {m.dogs.map((d) => `${d.name}(${d.breed})`).join(', ')}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          disabled={busy}
                          onClick={() => handleReview(m.memberId, 'reject')}
                          className="py-2 rounded-xl bg-white border border-gray-200 text-gray-700 font-extrabold"
                        >
                          거부
                        </button>
                        <button
                          disabled={busy}
                          onClick={() => handleReview(m.memberId, 'approve')}
                          className="py-2 rounded-xl bg-amber-500 text-white font-extrabold"
                        >
                          승인
                        </button>
                      </div>
                    </div>
                  ))}

                  <div className="pt-2 text-[11px] font-extrabold text-amber-900">
                    우리 유치원 회원 ({members.filter((m) => m.status === 'approved').length})
                  </div>
                  {members.filter((m) => m.status === 'approved').map((m) => (
                    <div key={m.memberId} className="p-3 rounded-2xl border border-gray-100 text-xs">
                      <div>
                        <strong>{m.name}</strong> ({m.nickname}) · {formatPhone(m.phone)}
                      </div>
                      <div className="text-gray-600">
                        {m.dogs.map((d) => `${d.name}(${d.breed})`).join(', ')}
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 선생님: 사진 크게 보기 + 반려견 직접 지정 / 삭제 */}
      {photoDetail && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-[390px] rounded-3xl overflow-hidden">
            <div className="relative bg-black">
              <img src={photoDetail.url} alt="" className="w-full max-h-[50vh] object-contain" />
              <button
                onClick={() => setPhotoDetail(null)}
                className="absolute top-2 right-2 w-8 h-8 rounded-full bg-black/50 flex items-center justify-center"
              >
                <Icon name="x" className="w-5 h-5 text-white" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="text-xs text-gray-600">
                현재: <strong>{statusBadge(photoDetail).text}</strong>
                {photoDetail.classifiedBy === 'ai' && photoDetail.confidence !== null && (
                  <span className="text-gray-400"> (AI 확신도 {Math.round(photoDetail.confidence * 100)}%)</span>
                )}
                {photoDetail.classifiedBy === 'teacher' && <span className="text-gray-400"> (선생님 지정)</span>}
              </div>
              <div className="text-[11px] font-extrabold text-amber-900">이 사진의 반려견 직접 지정</div>
              {kgDogs.length === 0 ? (
                <div className="text-[11px] text-gray-400">승인된 반려견이 없습니다.</div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {kgDogs.map((d) => (
                    <button
                      key={d.id}
                      disabled={busy}
                      onClick={() => handleAssignDog(photoDetail.id, d.id)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border ${
                        photoDetail.dogId === d.id
                          ? 'bg-amber-500 text-white border-amber-500'
                          : 'bg-white text-gray-700 border-gray-200'
                      }`}
                    >
                      {d.name}
                      <span className="opacity-60"> ({d.owner_nickname})</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  disabled={busy}
                  onClick={() => handleDeletePhoto(photoDetail.id)}
                  className="py-2.5 rounded-xl bg-gray-100 text-red-500 text-xs font-extrabold"
                >
                  사진 삭제
                </button>
                <button
                  disabled={busy}
                  onClick={() => handleAssignDog(photoDetail.id, null)}
                  className="py-2.5 rounded-xl bg-gray-100 text-gray-700 text-xs font-extrabold"
                >
                  미분류로 두기
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 공지사항/행사 상세 보기 모달 */}
      {detail && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-[390px] max-h-[85vh] rounded-3xl p-5 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1 min-w-0">
                <div className="text-[10px] font-extrabold text-amber-700">
                  {detail.post.post_type === 'notice' ? '공지사항' : '행사 안내'}
                  {detail.post.is_pinned ? ' · 필독' : ''}
                </div>
                <h3 className="text-sm font-extrabold text-gray-900 break-words">{detail.post.title}</h3>
                <div className="text-[11px] text-gray-400">
                  {detail.post.author_nickname} · {formatDate(detail.post.created_at)}
                  {detail.post.updated_at !== detail.post.created_at && ' (수정됨)'}
                </div>
              </div>
              <button onClick={() => setDetail(null)} className="shrink-0">
                <Icon name="x" className="w-5 h-5 text-gray-500" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-4 flex-1">
              <p className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap break-words">
                {detail.post.content}
              </p>

              {/* 행사 글: 댓글 */}
              {detail.post.post_type === 'event' && (
                <div className="border-t border-amber-100 pt-3 space-y-2">
                  <div className="text-[11px] font-extrabold text-amber-900">
                    댓글 {detail.comments.length}
                  </div>
                  {detail.comments.length === 0 && (
                    <div className="text-[11px] text-gray-400">첫 댓글을 남겨 보세요.</div>
                  )}
                  {detail.comments.map((c) => (
                    <div key={c.id} className="bg-amber-50/70 rounded-xl px-3 py-2 text-xs space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-gray-800">
                          {c.author_nickname}
                        </span>
                        <span className="flex items-center gap-2 text-[10px] text-gray-400 shrink-0">
                          {formatDateTime(c.created_at)}
                          {c.canDelete && (
                            <button
                              onClick={() => handleDeleteComment(c.id)}
                              className="text-red-400 font-bold"
                            >
                              삭제
                            </button>
                          )}
                        </span>
                      </div>
                      <div className="text-gray-700 whitespace-pre-wrap break-words">{c.content}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {detail.post.post_type === 'event' && (
              <form onSubmit={handleAddComment} className="flex gap-2">
                <input
                  type="text"
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder="댓글을 입력하세요"
                  maxLength={1000}
                  className="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-gray-200 text-xs"
                />
                <button
                  type="submit"
                  disabled={busy || !commentInput.trim()}
                  className="px-4 rounded-xl bg-amber-500 text-white text-xs font-extrabold disabled:opacity-50"
                >
                  등록
                </button>
              </form>
            )}

            {/* 선생님만: 수정 / 삭제 */}
            {role === 'teacher' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={handleDeletePost}
                  disabled={busy}
                  className="py-2.5 rounded-xl bg-gray-100 text-red-500 text-xs font-extrabold"
                >
                  삭제
                </button>
                <button
                  onClick={openEditModal}
                  disabled={busy}
                  className="py-2.5 rounded-xl bg-amber-500 text-white text-xs font-extrabold"
                >
                  수정
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 공지사항/행사 작성 모달 */}
      {isPostModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form onSubmit={handleSavePost} className="bg-white w-full max-w-[390px] rounded-3xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
                {activeTab === 'notice' ? '공지사항' : '행사 안내'} {editingPostId ? '수정' : '작성'}
              </h3>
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
            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl bg-amber-500 text-white text-xs font-extrabold disabled:opacity-60"
            >
              {busy ? '저장 중...' : editingPostId ? '수정하기' : '등록하기'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
