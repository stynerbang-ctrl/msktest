// 신규 NAVER Maps 상품의 Reverse Geocoding REST API
export async function reverseGeocode({ lat, lng }) {
  const id = process.env.NAVER_MAPS_CLIENT_ID?.trim();
  const secret = process.env.NAVER_MAPS_CLIENT_SECRET?.trim();
  if (!id || !secret) {
    throw new Error("NAVER_MAPS_CLIENT_ID 및 NAVER_MAPS_CLIENT_SECRET 환경 변수를 설정해주세요.");
  }

  const params = new URLSearchParams({
    coords: `${lng},${lat}`,
    output: "json",
    orders: "legalcode,admcode,addr"
  });
  const response = await fetch(`https://maps.apigw.ntruss.com/map-reversegeocode/v2/gc?${params}`, {
    headers: {
      "x-ncp-apigw-api-key-id": id,
      "x-ncp-apigw-api-key": secret
    },
    signal: AbortSignal.timeout(8000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data.error?.message || data.errorMessage || data.message || `HTTP ${response.status}`;
    throw new Error(`Reverse Geocoding 오류: ${message}`);
  }

  const result = data.results?.find((item) => item.region?.area2?.name) || data.results?.[0];
  if (!result?.region) throw new Error("해당 좌표의 행정구역을 찾지 못했습니다.");
  const area1 = result.region.area1?.name || "";
  const area2 = result.region.area2?.name || "";
  const area3 = result.region.area3?.name || "";
  return [area1, area2, area3].filter(Boolean).join(" ");
}
