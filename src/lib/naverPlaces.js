// 네이버 지도 SDK 로드 / 현재 위치 / 지역 검색 공통 모듈
// (내 주변 화면과 유치원 등록 모달이 같이 사용합니다)

export function loadNaverMaps() {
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

export function getCurrentPosition() {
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

export function reverseGeocode(naver, point) {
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
export function normalizePlaceCoordinates(mapx, mapy) {
  const rawLng = Number(String(mapx ?? '').replace(/,/g, '').trim());
  const rawLat = Number(String(mapy ?? '').replace(/,/g, '').trim());

  if (!Number.isFinite(rawLng) || !Number.isFinite(rawLat)) return null;

  if (rawLng >= 124 && rawLng <= 132 && rawLat >= 33 && rawLat <= 39) {
    return { lat: rawLat, lng: rawLng };
  }

  const scaledLng = rawLng / 10000000;
  const scaledLat = rawLat / 10000000;
  if (scaledLng >= 124 && scaledLng <= 132 && scaledLat >= 33 && scaledLat <= 39) {
    return { lat: scaledLat, lng: scaledLng };
  }

  return null;
}

export function distanceInMeters(from, to) {
  const rad = (value) => value * Math.PI / 180;
  const earthRadius = 6371000;
  const dLat = rad(to.lat - from.lat);
  const dLng = rad(to.lng - from.lng);
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(from.lat)) * Math.cos(rad(to.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function formatDistance(distance) {
  return distance < 1000 ? `${distance}m` : `${(distance / 1000).toFixed(1)}km`;
}

export function cleanTitle(title = '') {
  return title.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
}

// 유치원 등록 모달용: 현재 위치 → 지역명 → "지역 + 애견 유치원" 검색 → 거리순 정렬
// (내 주변 화면의 '강아지 유치원' 카테고리와 같은 검색어를 사용합니다)
export async function fetchNearbyKindergartens(fallbackAddress = '') {
  const naver = await loadNaverMaps();

  let center = null;
  let positionError = null;
  try {
    center = await getCurrentPosition();
  } catch (e) {
    positionError = e;
  }

  let area = '';
  if (center) area = await reverseGeocode(naver, center);
  if (!area) area = (fallbackAddress || '').split(' ').slice(0, 2).join(' ');
  if (!area) throw positionError || new Error('현재 위치의 지역명을 확인하지 못했습니다.');

  const response = await fetch(`/api/local?query=${encodeURIComponent(`${area} 애견 유치원`)}`);
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || '유치원 검색에 실패했습니다.');

  const seen = new Set();
  const list = [];
  (data.items || []).forEach((place) => {
    const coordinates = normalizePlaceCoordinates(place.mapx, place.mapy);
    const name = cleanTitle(place.title);
    const address = place.roadAddress || place.address || '';
    const key = `${name}|${address}`;
    if (seen.has(key)) return;
    seen.add(key);
    list.push({
      id: `naver-${key}`,
      name,
      address,
      phone: place.telephone || '',
      link: place.link || '',
      lat: coordinates?.lat ?? null,
      lng: coordinates?.lng ?? null,
      distance: center && coordinates ? distanceInMeters(center, coordinates) : null
    });
  });

  list.sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity));
  return { area, usedCurrentPosition: Boolean(center), items: list.slice(0, 5) };
}
