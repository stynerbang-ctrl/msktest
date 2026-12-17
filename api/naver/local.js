export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "GET 요청만 지원합니다." });
  }

  const query = String(req.query.query || "").trim();
  const display = Math.min(Math.max(Number(req.query.display || 10), 1), 10);

  if (!query) {
    return res.status(400).json({ error: "query 파라미터가 필요합니다." });
  }

  const clientId = process.env.NAVER_CLIENT_ID;
  const clientSecret = process.env.NAVER_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return res.status(500).json({
      error: "Vercel 환경 변수(NAVER_CLIENT_ID, NAVER_CLIENT_SECRET)가 설정되지 않았습니다."
    });
  }

  try {
    const apiUrl = `[https://openapi.naver.com/v1/search/local.json?query=$](https://openapi.naver.com/v1/search/local.json?query=$){encodeURIComponent(
      query
    )}&display=${display}&sort=random`;

    const response = await fetch(apiUrl, {
      headers: {
        "X-Naver-Client-Id": clientId,
        "X-Naver-Client-Secret": clientSecret
      }
    });

    const data = await response.json();
    return res.status(response.status).json(data);
  } catch (err) {
    return res.status(500).json({ error: "네이버 지역 검색 API 호출 중 오류가 발생했습니다." });
  }
}
