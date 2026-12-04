// Local development server: serves dist/ and routes /api/* to the Netlify Function handler.
//   node scripts/build.mjs && node scripts/dev.mjs           (needs ANTHROPIC_API_KEY for real answers)
//   MOCK_CLAUDE=1 node scripts/dev.mjs                        (fake Claude answers, no key, for UI testing)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIST = path.join(WEB, "dist");
const PORT = Number(process.env.PORT) || 8888;

if (process.env.MOCK_CLAUDE) {
  process.env.ANTHROPIC_API_KEY ||= "mock-key";
  const { installMockClaude } = await import("./mock-claude.mjs");
  installMockClaude();
}
const { default: handler } = await import("../netlify/functions/api.mjs");

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname.startsWith("/api/")) {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const request = new Request(url, { method: req.method, headers: req.headers, body: req.method === "POST" ? Buffer.concat(chunks) : undefined });
    const response = await handler(request);
    res.writeHead(response.status, Object.fromEntries(response.headers));
    if (response.body) for await (const chunk of response.body) res.write(chunk);
    return res.end();
  }
  let file = path.join(DIST, decodeURIComponent(url.pathname));
  if (!file.startsWith(DIST)) { res.writeHead(403); return res.end(); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end("Not found"); }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`DailyCommit dev server: http://localhost:${PORT}${process.env.MOCK_CLAUDE ? " (mock Claude)" : ""}`));
