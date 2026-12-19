import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const CATEGORIES = [
  { id: 'all', label: '전체', query: '' },
  { id: 'kindergarten', label: '강아지 유치원', query: '애견 유치원', keywords: ['유치원', '애견학교', '반려견교육', '강아지학교'] },
  { id: 'hotel', label: '애견 호텔', query: '애견 호텔', keywords: ['호텔', '애견숙박', '반려견호텔'] },
  { id: 'grooming', label: '애견 미용실', query: '애견 미용', keywords: ['미용', '애견미용', '반려견미용'] },
  { id: 'shop', label: '반려동물 용품샵', query: '반려동물 용품', keywords: ['용품', '펫샵', '애견용품', '반려동물용품'] },
  { id: 'hospital', label: '동물병원', query: '동물병원', keywords: ['동물병원', '동물의료', '수의'] }
];

function loadNaverMaps() {
  if (window.naver?.maps) return Promise.resolve(window.naver);
  if (window.__naverMapsLoading) return window.__naverMapsLoading;

  const keyId = import.meta.env.VITE_NAVER_MAP_KEY_ID;
  if (!keyId) return Promise.reject(new Error('VITE_NAVER_MAP_KEY_ID 환경 변수가 없습니다.'));

  window.__naverMapsLoading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${encodeURIComponent(keyId)}&submodules=geocoder`;
    script.async = true;
    script.onload = () => window.naver?.maps ? resolve(window.naver) : reject(new Error('네이버 지도 SDK를 불러오지 못했습니다.'));
    script.onerror = () => reject(new Error('네이버 지도 SDK 로드에 실패했습니다. Client ID와 등록된 Web service URL을 확인해 주세요.'));
    document.head.appendChild(script);
  });
  return window.__naverMapsLoading;
}

function getCurrentPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('이 브라우저에서는 현재 위치 기능을 지원하지 않습니다.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ lat: position.coords.latitude, lng: position.coords.longitude }),
      (error) => {
        const messages = {
          1: '위치 권한이 거부되었습니다. 브라우저 주소창에서 위치 권한을 허용해 주세요.',
          2: '현재 위치를 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.',
          3: '위치 확인 시간이 초과되었습니다. 다시 시도해 주세요.'
        };
        reject(new Error(messages[error.code] || '현재 위치를 가져오지 못했습니다.'));
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
    );
  });
}

function reverseGeocode(naver, point) {
  return new Promise((resolve) => {
    naver.maps.Service.reverseGeocode(
      { coords: new naver.maps.LatLng(point.lat, point.lng) },
      (status, response) => {
        if (status !== naver.maps.Service.Status.OK) {
          resolve('');
          return;
        }
        const region = response?.v2?.results?.find((item) => item.name === 'legalcode')?.region;
        const city = region?.area1?.name || '';
        const district = region?.area2?.name || '';
        resolve(`${city} ${district}`.trim());
      }
    );
  });
}

// NAVER API HUB 문서상 mapx=경도, mapy=위도(WGS84)입니다.
// 다만 응답값에 소수점이 빠진 정수 형태가 들어오는 경우를 대비해
// 정상적인 경위도 범위인지 검사하고, 1e7 배율 후보를 확인합니다.
function normalizePlaceCoordinates(mapx, mapy) {
  const rawLng = Number(String(mapx ?? '').replace(/,/g, '').trim());
  const rawLat = Number(String(mapy ?? '').replace(/,/g, '').trim());

  if (!Number.isFinite(rawLng) || !Number.isFinite(rawLat)) return null;

  // 정상적인 WGS84 좌표라면 변환하지 않습니다.
  if (rawLng >= 124 && rawLng <= 132 && rawLat >= 33 && rawLat <= 39) {
    return { lat: rawLat, lng: rawLng };
  }

  // 소수점이 생략되어 1271234567 / 349876543처럼 전달된 경우를 보정합니다.
  const scaledLng = rawLng / 10000000;
  const scaledLat = rawLat / 10000000;
  if (scaledLng >= 124 && scaledLng <= 132 && scaledLat >= 33 && scaledLat <= 39) {
    return { lat: scaledLat, lng: scaledLng };
  }

  // 한국 내 반려동물 시설 검색이므로 한국 좌표 범위를 벗어난 결과는 제외합니다.
  return null;
}

function distanceInMeters(from, to) {
  const rad = (value) => value * Math.PI / 180;
  const earthRadius = 6371000;
  const dLat = rad(to.lat - from.lat);
  const dLng = rad(to.lng - from.lng);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function formatDistance(distance) {
  return distance < 1000 ? `${distance}m` : `${(distance / 1000).toFixed(1)}km`;
}

function cleanTitle(title = '') {
  return title.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

export default function MyNearby({ userAddress, showToast }) {
  const mapElement = useRef(null);
  const mapObject = useRef(null);
  const markers = useRef([]);
  const userMarker = useRef(null);
  const firstIdle = useRef(true);
  const selectedPlaceRef = useRef(null);

  const [naverReady, setNaverReady] = useState(false);
  const [currentPosition, setCurrentPosition] = useState(null);
  const [mapCenter, setMapCenter] = useState(null);
  const [areaName, setAreaName] = useState('현재 위치 확인 중');
  const [places, setPlaces] = useState([]);
  const [category, setCategory] = useState('all');
  const [sortBy, setSortBy] = useState('distance');
  const [loading, setLoading] = useState(false);
  const [mapMoved, setMapMoved] = useState(false);
  const [error, setError] = useState('');
  const [selectedPlace, setSelectedPlace] = useState(null);

  const searchPlaces = useCallback(async (center, naver) => {
    setLoading(true);
    setError('');
    try {
      const area = await reverseGeocode(naver, center);
      const fallbackArea = (userAddress || '').split(' ').slice(0, 2).join(' ');
      const searchArea = area || fallbackArea;
      if (!searchArea) throw new Error('현재 위치의 지역명을 확인하지 못했습니다. 위치 권한과 지도 API 설정을 확인해 주세요.');
      setAreaName(searchArea);

      const categoriesToSearch = CATEGORIES.filter((item) => item.id !== 'all');
      const responses = await Promise.all(categoriesToSearch.map(async (item) => {
        const query = `${searchArea} ${item.query}`;
        const response = await fetch(`/api/local?query=${encodeURIComponent(query)}`);
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || `${item.label} 검색에 실패했습니다.`);
        return { category: item, items: data.items || [] };
      }));

      const collected = [];
      responses.forEach(({ category: item, items }) => {
        items.forEach((place) => {
          const coordinates = normalizePlaceCoordinates(place.mapx, place.mapy);
          if (!coordinates) {
            console.warn('[내 주변] 좌표 형식을 확인할 수 없어 제외한 시설:', {
              title: place.title,
              mapx: place.mapx,
              mapy: place.mapy
            });
            return;
          }
          const { lat, lng } = coordinates;
          const title = cleanTitle(place.title);
          const address = place.roadAddress || place.address || '';
          const duplicate = collected.some((saved) => saved.title === title && saved.address === address);
          if (duplicate) return;
          collected.push({
            id: `${item.id}-${title}-${address}`,
            title,
            categoryId: item.id,
            categoryLabel: item.label,
            address,
            link: place.link,
            lat,
            lng,
            distance: distanceInMeters(center, { lat, lng })
          });
        });
      });

      setPlaces(collected.sort((a, b) => a.distance - b.distance));
      setMapCenter(center);
      setSelectedPlace(null);
      if (!collected.length) setError(`${searchArea} 주변에서 검색된 시설이 없습니다. 다른 지역이나 검색어로 다시 시도해 주세요.`);
    } catch (searchError) {
      setError(searchError.message || '시설을 불러오지 못했습니다.');
      setPlaces([]);
    } finally {
      setLoading(false);
    }
  }, [userAddress]);

  useEffect(() => {
    let cancelled = false;
    let naverInstance;

    async function initialize() {
      try {
        const naver = await loadNaverMaps();
        if (cancelled || !mapElement.current) return;
        naverInstance = naver;
        setNaverReady(true);

        const position = await getCurrentPosition();
        if (cancelled) return;
        setCurrentPosition(position);
        setMapCenter(position);

        const map = new naver.maps.Map(mapElement.current, {
          center: new naver.maps.LatLng(position.lat, position.lng),
          zoom: 15,
          minZoom: 7,
          zoomControl: true,
          zoomControlOptions: { position: naver.maps.Position.TOP_RIGHT }
        });
        mapObject.current = map;

        userMarker.current = new naver.maps.Marker({
          position: new naver.maps.LatLng(position.lat, position.lng),
          map,
          title: '내 현재 위치',
          icon: {
            content: '<div style="width:20px;height:20px;border:4px solid white;border-radius:50%;background:#2878ff;box-shadow:0 1px 6px #777"></div>',
            anchor: new naver.maps.Point(10, 10)
          },
          zIndex: 100
        });

        naver.maps.Event.addListener(map, 'idle', () => {
          if (firstIdle.current) {
            firstIdle.current = false;
            return;
          }
          setMapMoved(true);
        });

        await searchPlaces(position, naver);
      } catch (initialError) {
        if (!cancelled) setError(initialError.message || '지도 초기화에 실패했습니다.');
      }
    }

    initialize();
    return () => { cancelled = true; };
  }, [searchPlaces]);

  useEffect(() => {
    if (!naverReady || !mapObject.current || !window.naver?.maps) return;
    markers.current.forEach((marker) => marker.setMap(null));
    markers.current = [];

    const visiblePlaces = places.filter((place) => category === 'all' || place.categoryId === category);
    visiblePlaces.forEach((place, index) => {
      const marker = new window.naver.maps.Marker({
        position: new window.naver.maps.LatLng(place.lat, place.lng),
        map: mapObject.current,
        title: place.title,
        icon: {
          content: `<div style="background:#03C75A;color:white;border:2px solid white;border-radius:18px;padding:5px 8px;font-size:11px;font-weight:800;white-space:nowrap;box-shadow:0 2px 5px #0003">${index + 1}</div>`,
          anchor: new window.naver.maps.Point(13, 13)
        }
      });
      window.naver.maps.Event.addListener(marker, 'click', () => {
        selectedPlaceRef.current = place;
        setSelectedPlace(place);
      });
      markers.current.push(marker);
    });

    if (userMarker.current) userMarker.current.setMap(mapObject.current);
  }, [places, category, naverReady]);

  const visiblePlaces = useMemo(() => {
    const filtered = places.filter((place) => category === 'all' || place.categoryId === category);
    return [...filtered].sort((a, b) => sortBy === 'distance' ? a.distance - b.distance : a.title.localeCompare(b.title, 'ko'));
  }, [places, category, sortBy]);

  const moveToCurrentLocation = () => {
    if (!currentPosition || !mapObject.current || !window.naver?.maps) return;
    mapObject.current.setCenter(new window.naver.maps.LatLng(currentPosition.lat, currentPosition.lng));
    mapObject.current.setZoom(15);
    setMapMoved(false);
  };

  const searchMapCenter = async () => {
    if (!mapObject.current || !window.naver?.maps) return;
    const center = mapObject.current.getCenter();
    const point = { lat: center.lat(), lng: center.lng() };
    setMapMoved(false);
    await searchPlaces(point, window.naver);
  };

  const selectPlace = (place) => {
    setSelectedPlace(place);
    if (mapObject.current && window.naver?.maps) {
      mapObject.current.panTo(new window.naver.maps.LatLng(place.lat, place.lng));
    }
  };

  return (
    <div className="pb-24 bg-[#F8FAF8] min-h-screen">
      <div className="px-4 py-3 bg-[#03C75A]/10 border-b border-[#03C75A]/20 flex items-center justify-between gap-2 text-xs">
        <div className="min-w-0">
          <div className="font-extrabold text-gray-800 truncate">📍 {areaName}</div>
          <div className="text-[10px] text-gray-500 mt-0.5">현재 위치 기준 주변 반려견 시설</div>
        </div>
        <button onClick={moveToCurrentLocation} className="shrink-0 px-3 py-2 rounded-full bg-white text-[#03C75A] font-extrabold shadow-sm">내 위치</button>
      </div>

      <div className="px-4 py-3 bg-white border-b border-gray-100 flex gap-2 overflow-x-auto no-scrollbar">
        {CATEGORIES.map((item) => (
          <button key={item.id} onClick={() => setCategory(item.id)} className={`px-3 py-2 rounded-full text-xs font-extrabold shrink-0 ${category === item.id ? 'bg-[#03C75A] text-white' : 'bg-gray-100 text-gray-600'}`}>
            {item.label}
          </button>
        ))}
      </div>

      <div className="relative h-[340px] bg-[#E9F2E6] border-b border-gray-200">
        <div ref={mapElement} className="w-full h-full" />
        {!naverReady && !error && <div className="absolute inset-0 flex items-center justify-center text-sm text-gray-600">네이버 지도를 불러오는 중...</div>}
        {mapMoved && (
          <button onClick={searchMapCenter} disabled={loading} className="absolute top-3 left-1/2 -translate-x-1/2 px-4 py-2.5 rounded-full bg-white text-[#03C75A] font-extrabold text-xs shadow-lg border border-[#03C75A]/30 disabled:opacity-60">
            {loading ? '검색 중...' : '현재 지도에서 다시 검색'}
          </button>
        )}
        <button onClick={moveToCurrentLocation} className="absolute bottom-4 right-4 w-10 h-10 rounded-full bg-white shadow-lg text-blue-600 font-bold" aria-label="현재 위치로 이동">◎</button>
      </div>

      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-extrabold text-gray-900">주변 시설 <span className="text-[#03C75A]">{visiblePlaces.length}</span>곳</div>
            <div className="text-[10px] text-gray-500 mt-1">현재 위치와 시설 좌표 사이의 직선거리</div>
          </div>
          <div className="flex bg-gray-100 p-1 rounded-xl text-[11px] font-extrabold shrink-0">
            <button onClick={() => setSortBy('distance')} className={`px-3 py-2 rounded-lg ${sortBy === 'distance' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}>거리순</button>
            <button onClick={() => setSortBy('recommend')} disabled className="px-3 py-2 rounded-lg text-gray-400 opacity-60" title="추천순은 추후 추가됩니다.">추천순</button>
          </div>
        </div>

        {loading && <div className="bg-white rounded-2xl p-5 text-center text-sm text-gray-500">주변 시설을 검색하고 있어요...</div>}
        {!loading && error && <div className="bg-white rounded-2xl p-4 border border-amber-200 text-sm text-gray-600">{error}<button onClick={() => currentPosition && searchPlaces(currentPosition, window.naver)} className="block mt-3 text-[#03C75A] font-extrabold">다시 검색하기</button></div>}
        {!loading && !error && visiblePlaces.length === 0 && <div className="bg-white rounded-2xl p-5 text-center text-sm text-gray-500">검색된 시설이 없습니다.</div>}

        {!loading && visiblePlaces.map((place, index) => (
          <button key={place.id} onClick={() => selectPlace(place)} className={`w-full text-left bg-white p-4 rounded-2xl border shadow-sm space-y-2 ${selectedPlace?.id === place.id ? 'border-[#03C75A]' : 'border-gray-100'}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-gray-900">{index + 1}. {place.title}</div>
                <div className="text-[10px] text-[#03C75A] font-bold mt-1">{place.categoryLabel}</div>
              </div>
              <span className="text-xs font-extrabold text-[#03C75A] shrink-0">{formatDistance(place.distance)}</span>
            </div>
            <div className="text-[11px] text-gray-500">{place.address || '주소 정보 없음'}</div>
            {place.link && <div className="text-[10px] text-blue-600">네이버 업체 정보 검색 결과</div>}
          </button>
        ))}
        <p className="text-[10px] leading-relaxed text-gray-400">검색 결과는 네이버 지역 검색 API에 등록된 업체 기준이며, 모든 주변 시설이 표시되는 것은 아닙니다. 거리는 직선거리로 실제 이동 거리와 다를 수 있습니다.</p>
      </div>
    </div>
  );
}
