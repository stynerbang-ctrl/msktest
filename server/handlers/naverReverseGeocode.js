import { reverseGeocode } from "../services/naverReverseGeocodeService.js";

export default async function naverReverseGeocodeHandler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "GET 요청만 지원합니다." });
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 32 || lat > 44 || lng < 123 || lng > 133) {
    return res.status(400).json({ error: "올바른 대한민국 위도(lat), 경도(lng)가 필요합니다." });
  }
  try {
    const region = await reverseGeocode({ lat, lng });
    return res.status(200).json({ region });
  } catch (error) {
    console.error("Reverse Geocoding 오류:", error);
    return res.status(502).json({ error: error.message || "주소 변환에 실패했습니다." });
  }
}
