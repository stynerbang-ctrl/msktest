import { useEffect, useMemo, useRef, useState } from "react";
import "../styles/nearby.css";
import Icon from "../components/Icon";
import NaverMap from "../components/NaverMap";
import FacilityCard from "../components/FacilityCard";
import { CATEGORIES } from "../data/categories";
import { SAMPLE_FACILITIES } from "../data/sampleFacilities";
import { searchFacilities, getRegionFromCoords } from "../services/facilityApi";
import { calculateDistanceKm, formatDistance } from "../utils/geo";
import { buildSentimentStats } from "../utils/sentiment";
import { DEFAULT_COORDS, DEFAULT_LOCATION_LABEL, DEFAULT_REGION } from "../config";

const RADIUS_OPTIONS = [1, 5, Infinity]; // km, Infinity = 전체

export default function NearbyPage({ showToast }) {
  const [radiusKm, setRadiusKm] = useState(5);
  const [region, setRegion] = useState(DEFAULT_REGION);
  const [keyword, setKeyword] = useState("");
  const [category, setCategory] = useState("전체");
  const [sortMode, setSortMode] = useState("distance");
  const [selectedId, setSelectedId] = useState("");
  const [coords, setCoords] = useState(DEFAULT_COORDS);
  const [searchCenterLabel, setSearchCenterLabel] = useState("검색 기준 위치");
  const [locationLabel, setLocationLabel] = useState(DEFAULT_LOCATION_LABEL);
  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorText, setErrorText] = useState("");
  const requestId = useRef(0);
  const cardRefs = useRef(new Map());

  const search = async (categoryId = category, word = keyword, center = coords, searchRegion = region) => {
    const current = ++requestId.current;
    setIsLoading(true);
    setErrorText("");
    setSelectedId("");
    try {
      const found = await searchFacilities({ region: searchRegion.trim(), categoryId, keyword: word.trim() });
      if (current === requestId.current) setResults(found);
    } catch (err) {
      if (current !== requestId.current) return;
      setResults([]);
      setErrorText(err.message);
    } finally {
      if (current === requestId.current) setIsLoading(false);
    }
  };

  const locate = () => {
    if (!navigator.geolocation) return;
    setLocationLabel("현재 GPS 위치 불러오는 중...");
    navigator.geolocation.getCurrentPosition(
      ({ coords: c }) => {
        const next = { lat: c.latitude, lng: c.longitude };
        setCoords(next);
        setLocationLabel(`GPS 현재 위치 (${c.latitude.toFixed(4)}, ${c.longitude.toFixed(4)})`);
        (async () => {
          try {
            const detectedRegion = await getRegionFromCoords(next);
            setRegion(detectedRegion);
            setSearchCenterLabel(detectedRegion);
            await search(category, keyword, next, detectedRegion);
          } catch (error) {
            showToast(`주소 확인 실패: ${error.message}`);
          }
        })();
        showToast("📍 현재 위치를 확인했습니다.");
      },
      () => { setLocationLabel(DEFAULT_LOCATION_LABEL); showToast("현재 위치 권한을 확인할 수 없어 기본 위치를 사용합니다."); },
      { enableHighAccuracy: true, timeout: 7000 }
    );
  };

  useEffect(() => {
    locate();
  }, []);

  useEffect(() => {
    search(category, keyword);
  }, [category]);

  // 검색 API가 실패하면 샘플 목록을 대신 표시
  const places = useMemo(() => {
    let source = results;
    if (errorText) {
      const word = keyword.trim().toLowerCase();
      source = SAMPLE_FACILITIES.filter(
        (p) =>
          (category === "전체" || p.category === category || p.tags.includes(category)) &&
          (!word || [p.name, ...p.tags].some((t) => t.toLowerCase().includes(word)))
      );
    }
    return source
      .map((place) => {
        const distanceKm = calculateDistanceKm(coords.lat, coords.lng, place.lat, place.lng);
        return { ...place, ...buildSentimentStats(place.reviews), distanceKm, distanceText: formatDistance(distanceKm) };
      })
      .filter((place) => place.distanceKm <= radiusKm)
      .sort((a, b) =>
        sortMode === "sentiment"
          ? (b.sentimentScore ?? 0) - (a.sentimentScore ?? 0)
          : a.distanceKm - b.distanceKm
      );
  }, [results, errorText, category, keyword, coords, radiusKm, sortMode]);

  const selectFromMap = (id) => {
    setSelectedId(id);
    cardRefs.current.get(id)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const submit = (e) => {
    e.preventDefault();
    search();
  };

  const hasReviews = places.some((p) => p.sentimentScore != null);
  const radiusText = radiusKm === Infinity ? "전체" : `${radiusKm}km`;
  const hiddenByRadius = !isLoading && places.length === 0 && radiusKm !== Infinity;

  return (
    <div className="nearby-page">
      <div className="nearby-banner">
        <div className="nearby-banner-main">
          <div className="nearby-banner-row">
            <button
              type="button"
              className="nearby-radius"
              title="클릭 시 1km / 5km / 전체 전환"
              onClick={() => setRadiusKm((r) => RADIUS_OPTIONS[(RADIUS_OPTIONS.indexOf(r) + 1) % RADIUS_OPTIONS.length])}
            >
              반경 {radiusText}
            </button>
            <span className="nearby-location">📍 {locationLabel}</span>
          </div>
          <form onSubmit={submit} className="nearby-region">
            <span className="nearby-region-label">지역:</span>
            <input className="nearby-region-input" value={region} onChange={(e) => setRegion(e.target.value)} placeholder="예: 순천" />
            <button type="submit" className="nearby-region-button">조회</button>
          </form>
        </div>
        <button type="button" onClick={locate} className="nearby-locate">위치 갱신</button>
      </div>

      <div className="nearby-controls">
        <form onSubmit={submit} className="nearby-search">
          <input
            className="nearby-search-input"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="유치원, 호텔, 반려견용품샵 검색 후 Enter..."
          />
          <div className="nearby-search-icon">
            <Icon name="search" className="nearby-icon" />
          </div>
          {keyword && (
            <button
              type="button"
              className="nearby-search-clear"
              onClick={() => {
                setKeyword("");
                search(category, "");
              }}
            >
              <Icon name="x" className="nearby-icon" />
            </button>
          )}
        </form>

        <div className="nearby-categories no-scrollbar">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`nearby-chip ${category === c.id ? "nearby-chip-active" : ""}`}
            >
              <span>{c.icon}</span>
              <span>{c.label}</span>
            </button>
          ))}
        </div>

        {isLoading && <p className="nearby-loading">🔄 네이버 지역 검색 중...</p>}
        {errorText && <p className="nearby-notice">검색 API 오류로 샘플 목록을 표시합니다. ({errorText})</p>}
      </div>

      <NaverMap
        center={coords}
        places={places}
        selectedId={selectedId}
        onSelect={selectFromMap}
        onSearchHere={async (center) => {
          setCoords(center);
          setLocationLabel(`지도에서 선택한 위치 (${center.lat.toFixed(4)}, ${center.lng.toFixed(4)})`);
          try {
            const detectedRegion = await getRegionFromCoords(center);
            setRegion(detectedRegion);
            setSearchCenterLabel(detectedRegion);
            await search(category, keyword, center, detectedRegion);
            showToast(`📍 ${detectedRegion} 주변 매장을 검색했습니다.`);
          } catch (error) {
            setErrorText(error.message);
            showToast(`주변 검색 실패: ${error.message}`);
            throw error;
          }
        }}
      />

      <div className="nearby-list">
        <div className="nearby-list-head">
          <h3 className="nearby-list-title">
            {searchCenterLabel} 주변 시설 <span className="nearby-count">{places.length}곳</span>
          </h3>
          {hasReviews && (
            <button type="button" className="nearby-sort" onClick={() => setSortMode((m) => (m === "distance" ? "sentiment" : "distance"))}>
              {sortMode === "distance" ? "📍 거리순" : "⭐ 감성 리뷰점수순"}
            </button>
          )}
        </div>

        {places.length === 0 ? (
          <div className="nearby-empty">
            {isLoading ? "시설을 찾고 있습니다." : "조건에 맞는 시설이 없습니다."}
            {hiddenByRadius && (
              <button type="button" className="nearby-show-all" onClick={() => setRadiusKm(Infinity)}>
                거리 제한 없이 보기
              </button>
            )}
          </div>
        ) : (
          places.map((place, i) => (
            <FacilityCard
              key={place.id}
              place={place}
              rank={i + 1}
              selected={place.id === selectedId}
              onSelect={() => setSelectedId(place.id)}
              cardRef={(el) => (el ? cardRefs.current.set(place.id, el) : cardRefs.current.delete(place.id))}
            />
          ))
        )}
      </div>
    </div>
  );
}
