export function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistance(km) {
  return km < 1 ? `${Math.round(km * 1000)}m` : `${km.toFixed(2)}km`;
}

// 네이버 지역 검색의 mapx/mapy 는 WGS84 좌표 × 10,000,000
export function parseNaverCoords(mapx, mapy) {
  const x = Number(mapx);
  const y = Number(mapy);
  const lng = Math.abs(x) > 10000 ? x / 1e7 : x;
  const lat = Math.abs(y) > 10000 ? y / 1e7 : y;
  if (!(lat >= 32 && lat <= 44 && lng >= 123 && lng <= 133)) return null;
  return { lat, lng };
}
