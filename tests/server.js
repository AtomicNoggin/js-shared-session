import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const server = createServer(async (request, response) => {
  if (request.url === "/") {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end("<!doctype html><html><body></body></html>");
    return;
  }
  if (request.url === "/SharedSession.js") {
    try {
      const source = await readFile(fileURLToPath(new URL("SharedSession.js", root)));
      response.writeHead(200, {
        "content-type": "text/javascript; charset=utf-8",
      });
      response.end(source);
    } catch (error) {
      response.writeHead(500);
      response.end("Failed to load SharedSession.js");
      console.error(error);
    }
    return;
  }
  response.writeHead(404);
  response.end("Not found");
});

server.listen(4173, "127.0.0.1");
