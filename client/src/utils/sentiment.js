const LABELS = { 5: "매우 좋음", 4: "좋음", 3: "보통", 2: "나쁨", 1: "매우 나쁨" };

export const labelOf = (score) => LABELS[Math.min(5, Math.max(1, Math.round(score)))];

// 후기가 없으면 점수를 만들지 않습니다.
export function buildSentimentStats(reviews = []) {
  if (reviews.length === 0) return { reviews, sentimentScore: null, sentimentLabel: "" };
  const score = reviews.reduce((sum, r) => sum + Number(r.score), 0) / reviews.length;
  return { reviews, sentimentScore: score, sentimentLabel: labelOf(score) };
}
