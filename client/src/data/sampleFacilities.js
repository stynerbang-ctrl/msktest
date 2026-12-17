// 네이버 검색이 실패했을 때만 보여주는 샘플 목록입니다. 주소와 좌표는 확인이 필요합니다.
// 실제로 수집한 후기가 있으면 항목에 아래처럼 추가하면 감성점수가 표시됩니다.
//   reviews: [{ text: "후기 내용", score: 4, source: "출처 URL" }]
export const SAMPLE_FACILITIES = [
  {
    id: "f-tori",
    name: "토리애견샵",
    category: "유치원",
    address: "전남 순천시 우석로 96 (남정동)",
    lat: 34.9522,
    lng: 127.4885,
    hours: "매일 운영 (문의 필요)",
    tags: ["유치원", "호텔", "미용"]
  },
  {
    id: "f-petmonde",
    name: "펫몽드카페드봉",
    category: "호텔",
    address: "전남 순천시 팔마로 106-1",
    lat: 34.9535,
    lng: 127.4912,
    hours: "매일 운영 (문의 필요)",
    tags: ["호텔", "유치원", "카페"]
  },
  {
    id: "f-myungga",
    name: "애견명가",
    category: "호텔",
    address: "전남 순천시 연자로 (동외동)",
    lat: 34.9489,
    lng: 127.4841,
    hours: "매일 운영 (문의 필요)",
    tags: ["호텔", "유치원", "케어 상담"]
  },
  {
    id: "f-jungwon",
    name: "정원동물병원",
    category: "동물병원",
    address: "전남 순천시 오천지구 인근",
    lat: 34.9468,
    lng: 127.4928,
    hours: "진료/미용 사전 예약 안내",
    tags: ["동물병원", "미용 안내", "건강 관리"]
  },
  {
    id: "f-hyu",
    name: "휴동물병원",
    category: "동물병원",
    address: "전남 순천시 조례연동길 18",
    lat: 34.9558,
    lng: 127.4952,
    hours: "진료 시간 문의",
    tags: ["동물병원", "진료/상담"]
  },
  {
    id: "f-brew",
    name: "브루웍스",
    category: "출입가능시설",
    address: "전남 순천시 역전길 61 (조곡동)",
    lat: 34.9455,
    lng: 127.4820,
    hours: "매일 10:00 - 22:00",
    tags: ["출입가능시설", "애견동반 카페", "야외 좌석"]
  },
  {
    id: "f-happypet",
    name: "순천 해피펫 용품샵",
    category: "반려견용품샵",
    address: "전남 순천시 중앙로 인근",
    lat: 34.9510,
    lng: 127.4860,
    hours: "10:00 - 21:00",
    tags: ["반려견용품샵", "사료/간식", "산책용품"]
  }
];
