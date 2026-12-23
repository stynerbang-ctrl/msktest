// 파이썬 AI 서버(Google Cloud Run) 부르기
// AI_SERVER_URL 이 비어 있으면 아무것도 하지 않습니다. (AI 서버를 올리기 전)

export function aiServerConfigured() {
  return Boolean(process.env.AI_SERVER_URL && process.env.AI_SECRET);
}

// "분류 대기" 사진을 분류해 달라고 요청
// timeoutMs 안에 답이 없으면 기다리지 않고 넘어갑니다. (AI 서버는 계속 일합니다)
export async function requestClassification(timeoutMs = 25000) {
  if (!aiServerConfigured()) return { skipped: true };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${process.env.AI_SERVER_URL.replace(/\/$/, '')}/classify`, {
      method: 'POST',
      headers: { 'X-AI-Secret': process.env.AI_SECRET },
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`AI 서버 응답 ${res.status}`);
    return await res.json();
  } catch (error) {
    if (error.name === 'AbortError') return { timeout: true };
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
