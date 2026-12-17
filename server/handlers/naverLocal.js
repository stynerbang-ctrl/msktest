import { searchLocal } from "../services/naverLocalService.js";

export default async function naverLocalHandler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "GET 요청만 지원합니다." });
  }

  const query = String(req.query.query || "").trim();
  if (!query) {
    return res.status(400).json({ error: "query 파라미터가 필요합니다." });
  }

  // 네이버 지역 검색은 한 번에 최대 5건
  const display = Math.min(Math.max(Math.trunc(Number(req.query.display)) || 5, 1), 5);
  const sort = req.query.sort === "comment" ? "comment" : "random";

  try {
    const { status, body } = await searchLocal({ query, display, sort });
    return res.status(status).json(body);
  } catch (err) {
    console.error("네이버 지역 검색 호출 오류:", err);
    return res.status(502).json({ error: "네이버 지역 검색 API에 연결하지 못했습니다." });
  }
}
