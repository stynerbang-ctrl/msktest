import { CATEGORIES, getCategory } from "../data/categories";
import { parseNaverCoords } from "../utils/geo";

const cache = new Map();
const plainText = (s = "") =>
  s.replace(/<[^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").trim();

async function requestLocal(query) {
  if (cache.has(query)) return cache.get(query);
  const res = await fetch(`/api/naver/local?${new URLSearchParams({ query, display: 5 })}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
  const items = Array.isArray(data.items) ? data.items : [];
  cache.set(query, items);
  return items;
}

function toFacility(item, categoryId) {
  const coords = parseNaverCoords(item.mapx, item.mapy);
  if (!coords) return null;
  const name = plainText(item.title);
  const address = item.roadAddress || item.address || "";
  const detail = item.category ? item.category.split(">").pop().trim() : "";
  return {
    id: `${name}|${address}`,
    name,
    category: categoryId,
    address,
    ...coords,
    hours: item.telephone ? `문의: ${item.telephone}` : "운영시간 문의 필요",
    link: /^https?:\/\//.test(item.link || "") ? item.link : "",
    tags: [categoryId, detail].filter(Boolean),
    reviews: []
  };
}

export async function searchFacilities({ region, categoryId, keyword }) {
  // 검색할 (카테고리, 검색어) 목록 만들기
  let jobs;
  if (keyword) {
    jobs = [[categoryId === "전체" ? "검색결과" : categoryId, keyword]];
  } else if (categoryId === "전체") {
    jobs = CATEGORIES.filter((c) => c.keywords.length).map((c) => [c.id, c.keywords[0]]);
  } else {
    jobs = getCategory(categoryId).keywords.map((k) => [categoryId, k]);
  }

  const results = [];
  let firstError = null;
  // 호출 속도 제한을 피하려고 하나씩 요청합니다.
  for (const [category, word] of jobs) {
    try {
      const items = await requestLocal(`${region} ${word}`.trim());
      results.push(...items.map((item) => toFacility(item, category)).filter(Boolean));
    } catch (err) {
      firstError ||= err;
    }
  }
  if (results.length === 0 && firstError) throw firstError;

  return [...new Map(results.map((p) => [p.id, p])).values()];
}

// 지도 중심 좌표를 서버에 전달해 Reverse Geocoding으로 지역명을 알아냅니다.
export async function getRegionFromCoords({ lat, lng }) {
  const params = new URLSearchParams({ lat: String(lat), lng: String(lng) });
  const response = await fetch(`/api/naver/reverse-geocode?${params}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `주소 변환 실패 (HTTP ${response.status})`);
  return data.region || "";
}
