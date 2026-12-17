// 네이버 지역 검색 API 호출.
// 키를 발급받은 곳에 따라 주소와 헤더가 다릅니다.
const PROVIDERS = {
  hub: {
    label: "NAVER API HUB",
    url: "https://naverapihub.apigw.ntruss.com/search/v1/local",
    headers: (id, secret) => ({ "X-NCP-APIGW-API-KEY-ID": id, "X-NCP-APIGW-API-KEY": secret })
  },
  legacy: {
    label: "네이버 개발자센터",
    url: "https://openapi.naver.com/v1/search/local.json",
    headers: (id, secret) => ({ "X-Naver-Client-Id": id, "X-Naver-Client-Secret": secret })
  }
};

async function callProvider(provider, params, id, secret) {
  const response = await fetch(`${provider.url}?${new URLSearchParams(params)}`, {
    headers: provider.headers(id, secret),
    signal: AbortSignal.timeout(7000)
  });
  const body = await response.json().catch(() => ({}));
  return { status: response.status, ok: response.ok, body };
}

export async function searchLocal({ query, display, sort }) {
  const id = process.env.NAVER_CLIENT_ID?.trim();
  const secret = process.env.NAVER_CLIENT_SECRET?.trim();
  if (!id || !secret) {
    return {
      status: 500,
      body: { error: "환경 변수(NAVER_CLIENT_ID, NAVER_CLIENT_SECRET)가 설정되지 않았습니다." }
    };
  }

  // NAVER_API_TYPE 을 지정하지 않으면 HUB → 개발자센터 순서로 시도
  const type = process.env.NAVER_API_TYPE?.trim().toLowerCase();
  const order = PROVIDERS[type] ? [type] : ["hub", "legacy"];
  const failures = [];

  for (const key of order) {
    const provider = PROVIDERS[key];
    const result = await callProvider(provider, { query, display, sort }, id, secret);
    if (result.ok) return { status: 200, body: result.body };

    const reason =
      result.body?.errorMessage || result.body?.error?.message || result.body?.message || "알 수 없는 오류";
    failures.push({ status: result.status, text: `${provider.label} ${result.status}: ${reason}` });

    // 인증/경로 문제가 아니면(예: 호출 한도 초과) 다른 방식으로 다시 시도하지 않음
    if (![401, 403, 404].includes(result.status)) break;
  }

  return {
    status: failures.at(-1).status,
    body: { error: failures.map((f) => f.text).join(" / ") }
  };
}
