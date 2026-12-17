// keywords: 네이버 지역 검색은 검색어당 최대 5건이라, 여러 검색어의 결과를 합칩니다.
export const CATEGORIES = [
  { id: "전체", label: "전체", icon: "🐾", keywords: [] },
  { id: "유치원", label: "유치원", icon: "🏫", keywords: ["애견유치원", "강아지유치원"] },
  { id: "호텔", label: "호텔", icon: "🏨", keywords: ["애견호텔", "강아지호텔"] },
  { id: "반려견용품샵", label: "반려견용품샵", icon: "🦴", keywords: ["애견용품", "반려동물용품"] },
  { id: "미용실", label: "미용실", icon: "✂️", keywords: ["애견미용", "강아지미용"] },
  { id: "동물병원", label: "동물병원", icon: "🏥", keywords: ["동물병원", "동물의료센터"] },
  { id: "출입가능시설", label: "출입가능시설", icon: "☕", keywords: ["애견동반카페", "애견동반식당"] }
];

export const getCategory = (id) => CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
