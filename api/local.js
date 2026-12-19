export default async function handler(req, res) {
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');

  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'GET 요청만 사용할 수 있습니다.' });
  }

  const query = typeof req.query.query === 'string' ? req.query.query.trim() : '';
  if (!query || query.length > 100) {
    return res.status(400).json({ message: '검색어를 확인해 주세요.' });
  }

  const clientId = process.env.NAVER_CLIENT_ID;
  const clientSecret = process.env.NAVER_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return res.status(500).json({
      message: 'Vercel 환경 변수 NAVER_CLIENT_ID 또는 NAVER_CLIENT_SECRET이 설정되지 않았습니다.'
    });
  }

  try {
    const url = new URL('https://naverapihub.apigw.ntruss.com/search/v1/local');
    url.searchParams.set('query', query);
    url.searchParams.set('display', '5');
    url.searchParams.set('start', '1');
    url.searchParams.set('sort', 'random');
    url.searchParams.set('format', 'json');

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'X-NCP-APIGW-API-KEY-ID': clientId,
        'X-NCP-APIGW-API-KEY': clientSecret
      }
    });

    const data = await response.json();
    if (!response.ok) {
      console.error('NAVER API HUB error:', response.status, data);
      return res.status(response.status).json({
        message: data.message || data.error || '네이버 지역 검색 요청에 실패했습니다.'
      });
    }

    return res.status(200).json(data);
  } catch (error) {
    console.error('Local search error:', error);
    return res.status(500).json({ message: '지역 검색 중 서버 오류가 발생했습니다.' });
  }
}
