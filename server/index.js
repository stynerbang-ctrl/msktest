// 로컬 개발용 Node.js 서버. Vercel에서는 api/ 폴더가 같은 핸들러를 실행합니다.
import express from "express";
import { fileURLToPath } from "node:url";
import naverLocalHandler from "./handlers/naverLocal.js";
import naverReverseGeocodeHandler from "./handlers/naverReverseGeocode.js";

try {
  process.loadEnvFile(fileURLToPath(new URL("../.env", import.meta.url)));
} catch {
  console.warn(".env 파일이 없습니다. 네이버 검색은 동작하지 않습니다.");
}

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.all("/api/naver/local", naverLocalHandler);
app.all("/api/naver/reverse-geocode", naverReverseGeocodeHandler);
app.listen(PORT, () => console.log(`API 서버: http://localhost:${PORT}`));
