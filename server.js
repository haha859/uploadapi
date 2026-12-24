
const http = require("http");
const fs = require("fs");
const path = require("path");
const { pipeline } = require("stream");
const { Transform } = require("stream");

const DIR = "/tmp/uploads";
const TOKEN = process.env.UPLOAD_TOKEN;
const MAX_SIZE = 100 * 1024 * 1024;

fs.mkdirSync(DIR, { recursive: true });

const server = http.createServer((req, res) => {
  const url = new URL(req.url, "http://localhost");

  if (url.pathname === "/") {
    res.end("Upload API is running");
    return;
  }

  const match = url.pathname.match(/^\/uploads\/([a-zA-Z0-9._-]+)$/);

  if (!match || match[1] === "." || match[1] === "..") {
    res.writeHead(404).end("Not found");
    return;
  }

  const file = path.join(DIR, match[1]);

  if (req.method === "PUT") {
    if (!TOKEN || req.headers.authorization !== `Bearer ${TOKEN}`) {
      res.writeHead(401).end("Unauthorized");
      return;
    }

    let size = 0;
    const limiter = new Transform({
      transform(chunk, encoding, callback) {
        size += chunk.length;
        if (size > MAX_SIZE) {
          callback(new Error("File too large"));
        } else {
          callback(null, chunk);
        }
      }
    });

    pipeline(req, limiter, fs.createWriteStream(file), err => {
      if (err) {
        fs.rmSync(file, { force: true });
        if (!res.headersSent) {
          res.writeHead(413).end("Upload failed or file too large");
        }
        return;
      }
      res.end("Uploaded");
    });
    return;
  }

  if (req.method === "GET") {
    const stream = fs.createReadStream(file);
    stream.on("error", () => res.writeHead(404).end("File not found"));
    stream.pipe(res);
    return;
  }

  res.writeHead(405).end("Method not allowed");
});

server.listen(process.env.PORT || 10000, "0.0.0.0");

