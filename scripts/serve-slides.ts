import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const port = Number(process.env.SLIDES_PORT || 3040);
const deckPath = resolve(process.cwd(), "slides/teammate-deck.html");

const server = createServer((_req, res) => {
  const html = readFileSync(deckPath, "utf8");
  res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
  res.end(html);
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Presentation slides live at http://127.0.0.1:${port}`);
});
