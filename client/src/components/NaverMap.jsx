import { useEffect, useRef, useState } from "react";
import { loadNaverMap } from "../services/loadNaverMap";
import { getCategory } from "../data/categories";

const AUTH_ERROR = "네이버 Maps 인증에 실패했습니다. 신규 Maps 상품의 Web Dynamic Map 신청 여부와 Web 서비스 URL, Client ID를 확인해주세요.";
const escapeHtml = (s = "") => s.replace(/[&<>\"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
function markerHtml(place, selected) {
  const name = place.name.length > 9 ? `${place.name.slice(0, 9)}…` : place.name;
  return `<div class="map-marker${selected ? " map-marker-selected" : ""}"><span>${getCategory(place.category).icon}</span><span>${escapeHtml(name)}</span></div>`;
}

export default function NaverMap({ center, places, selectedId, onSelect, onSearchHere }) {
  const elementRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef(new Map());
  const homeMarkerRef = useRef(null);
  const onSearchHereRef = useRef(onSearchHere);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [movedCenter, setMovedCenter] = useState(null);
  const [searching, setSearching] = useState(false);

  useEffect(() => { onSearchHereRef.current = onSearchHere; }, [onSearchHere]);

  useEffect(() => {
    let cancelled = false;
    window.navermap_authFailure = () => setError(AUTH_ERROR);
    loadNaverMap().then((maps) => {
      if (cancelled || mapRef.current) return;
      const map = new maps.Map(elementRef.current, {
        center: new maps.LatLng(center.lat, center.lng), zoom: 14, minZoom: 7,
        zoomControl: true, zoomControlOptions: { position: maps.Position.TOP_RIGHT }
      });
      mapRef.current = map;
      maps.Event.addListener(map, "dragend", () => {
        const point = map.getCenter();
        setMovedCenter({ lat: point.lat(), lng: point.lng() });
      });
      setReady(true);
    }).catch((err) => setError(err.message));
    return () => { cancelled = true; };
  }, []);

  // 현재 검색 기준 위치 마커만 갱신합니다. 검색 결과가 바뀌어도 지도 중심은 자동 이동하지 않습니다.
  useEffect(() => {
    if (!ready) return;
    const { maps } = window.naver;
    const position = new maps.LatLng(center.lat, center.lng);
    if (homeMarkerRef.current) homeMarkerRef.current.setMap(null);
    homeMarkerRef.current = new maps.Marker({
      map: mapRef.current, position,
      icon: { content: '<div class="map-home"></div>', anchor: new maps.Point(8, 8) }
    });
    mapRef.current.setCenter(position);
    setMovedCenter(null);
  }, [ready, center.lat, center.lng]);

  const listKey = places.map((p) => p.id).join(",");
  useEffect(() => {
    if (!ready) return;
    const { maps } = window.naver;
    const map = mapRef.current;
    markersRef.current.forEach(({ marker }) => marker.setMap(null));
    const markers = new Map();
    places.forEach((place) => {
      const marker = new maps.Marker({
        map, position: new maps.LatLng(place.lat, place.lng), title: place.name,
        icon: { content: markerHtml(place, false), anchor: new maps.Point(12, 30) }
      });
      maps.Event.addListener(marker, "click", () => onSelect(place.id));
      markers.set(place.id, { marker, place });
    });
    markersRef.current = markers;
    return () => markers.forEach(({ marker }) => marker.setMap(null));
  }, [ready, listKey]);

  useEffect(() => {
    if (!ready) return;
    const { maps } = window.naver;
    markersRef.current.forEach(({ marker, place }, id) => {
      const selected = id === selectedId;
      marker.setIcon({ content: markerHtml(place, selected), anchor: new maps.Point(12, 30) });
      marker.setZIndex(selected ? 100 : 1);
      if (selected) mapRef.current.panTo(marker.getPosition());
    });
  }, [ready, selectedId, listKey]);

  const searchThisArea = async () => {
    if (!movedCenter || searching) return;
    setSearching(true);
    try { await onSearchHereRef.current?.(movedCenter); setMovedCenter(null); }
    catch { /* 부모 컴포넌트에서 사용자에게 오류를 안내합니다. */ }
    finally { setSearching(false); }
  };

  return (
    <div className="nearby-map-wrap">
      <div ref={elementRef} className="nearby-map" />
      {movedCenter && !error && (
        <button type="button" className="map-search-area" onClick={searchThisArea} disabled={searching}>
          {searching ? "주변 매장 검색 중..." : "⌖ 이 지역에서 검색"}
        </button>
      )}
      {error && <div className="nearby-map-error"><p className="nearby-map-error-title">🗺️ 지도를 표시할 수 없습니다.</p><p className="nearby-map-error-text">{error}</p></div>}
    </div>
  );
}
