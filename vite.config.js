import tailwind from "@tailwindcss/vite";
import { readFileSync } from "node:fs";
const headers = JSON.parse(readFileSync("vercel.json")).headers[0].headers;
export default {
  plugins: [tailwind()],
  build: {
    target: "es2022",
    rollupOptions: {
      input: process.env.CHECKS
        ? ["index.html", "checks.html"]
        : ["index.html"],
    },
  },
  preview: {
    headers: Object.fromEntries(headers.map((h) => [h.key, h.value])),
  },
};
