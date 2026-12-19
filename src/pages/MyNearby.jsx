import React, { useState } from 'react';
import Icon from '../components/Icon';

const PLACES = [
  { id: 'p1', name: '햇살반 대형견 유치원', category: '유치원', distance: 350, rating: 4.8, address: '전남 순천시 조례동 124' },
  { id: 'p2', name: '24시 멍멍동물의료센터', category: '동물병원', distance: 410, rating: 4.9, address: '전남 순천시 연향동 158' },
  { id: 'p3', name: '스위트포즈 펫호텔', category: '호텔', distance: 750, rating: 4.4, address: '전남 여수시 학동 14' },
  { id: 'p4', name: '가위손 댕댕이 미용실', category: '미용실', distance: 490, rating: null, address: '전남 광양시 중동 21' }
];

export default function MyNearby({ userAddress, showToast }) {
  const [sortBy, setSortBy] = useState('distance'); // distance | rating
  const [category, setCategory] = useState('전체');
  const [moved, setMoved] = useState(false);

  const sortedPlaces = PLACES.filter((p) => category === '전체' || p.category === category).sort((a, b) => {
    if (sortBy === 'distance') return a.distance - b.distance;
    if (a.rating === null && b.rating === null) return a.distance - b.distance;
    if (a.rating === null) return 1;
    if (b.rating === null) return -1;
    return b.rating - a.rating;
  });

  return (
    <div className="pb-24">
      <div className="px-4 py-2.5 bg-[#03C75A]/10 border-b border-[#03C75A]/20 flex items-center justify-between text-xs">
        <span className="font-extrabold text-gray-800 truncate">📍 {userAddress}</span>
        <span className="text-[10px] font-bold text-[#03C75A]">네이버지도 연동 예정</span>
      </div>

      {/* 카테고리 */}
      <div className="px-4 py-2.5 bg-white border-b border-gray-100 flex gap-1.5 overflow-x-auto no-scrollbar">
        {['전체', '유치원', '호텔', '미용실', '동물병원'].map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`px-3 py-1.5 rounded-full text-xs font-extrabold shrink-0 ${
              category === c ? 'bg-[#03C75A] text-white' : 'bg-gray-100 text-gray-700'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* 지도 영역 시뮬레이션 */}
      <div
        onMouseDown={() => setMoved(true)}
        className="relative h-56 bg-[#E9F2E6] border-b border-gray-200 flex items-center justify-center text-xs text-gray-600 select-none"
      >
        <span>지도 영역 (드래그하면 상단 '현재 위치에서 검색' 버튼 표시)</span>
        {moved && (
          <button
            onClick={() => {
              setMoved(false);
              showToast('📍 현재 지도 위치 주변 매장을 다시 불러왔습니다.');
            }}
            className="absolute top-3 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-white text-[#03C75A] font-extrabold text-xs shadow-md border border-[#03C75A]/30"
          >
            ↻ 현재 위치에서 검색
          </button>
        )}
        <button
          onClick={() => showToast('📍 현재 위치로 이동했습니다.')}
          className="absolute bottom-3 right-3 p-2 rounded-full bg-white shadow-md text-gray-700"
        >
          <Icon name="navigation" className="w-4 h-4" />
        </button>
      </div>

      {/* 거리순 / 추천순 토글 */}
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold text-gray-800">주변 매장 ({sortedPlaces.length}곳)</span>
          <div className="flex bg-gray-100 p-1 rounded-xl text-[11px] font-extrabold">
            <button
              onClick={() => setSortBy('distance')}
              className={`px-2.5 py-1 rounded-lg ${sortBy === 'distance' ? 'bg-white text-gray-900 shadow-2xs' : 'text-gray-500'}`}
            >
              거리순
            </button>
            <button
              onClick={() => setSortBy('rating')}
              className={`px-2.5 py-1 rounded-lg ${sortBy === 'rating' ? 'bg-white text-[#03C75A] shadow-2xs' : 'text-gray-500'}`}
            >
              추천순
            </button>
          </div>
        </div>

        {sortedPlaces.map((p) => (
          <div key={p.id} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-2xs space-y-1">
            <div className="flex justify-between items-center">
              <span className="text-xs font-extrabold text-gray-900">{p.name}</span>
              <span className="text-xs font-bold text-[#03C75A]">{p.distance}m</span>
            </div>
            <div className="text-[11px] text-gray-500">{p.address}</div>
            <div className="text-[11px] font-bold text-amber-500">
              {p.rating !== null ? `★ ${p.rating.toFixed(1)} (감성분석 평점)` : '평점 없음 (거리순 정렬)'}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
