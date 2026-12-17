import { fileURLToPath } from "node:url";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

export default {
  content: [here("./index.html"), here("./src/**/*.{js,jsx}")],
  theme: { extend: {} },
  plugins: []
};
