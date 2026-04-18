const http = require('http');
const fs = require('fs');
const path = require('path');

const root = __dirname;
const port = Number(process.env.PORT || 5173);
const host = '127.0.0.1';

const types = {
 '.html': 'text/html; charset=utf-8',
 '.js': 'text/javascript; charset=utf-8',
 '.css': 'text/css; charset=utf-8',
};

const server = http.createServer((req, res) => {
 const url = new URL(req.url, `http://${host}:${port}`);
 let filePath = path.join(root, decodeURIComponent(url.pathname));

 if (!filePath.startsWith(root)) {
  res.writeHead(403);
  res.end('Forbidden');
  return;
 }

 if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
  filePath = path.join(filePath, 'index.html');
 }

 fs.readFile(filePath, (error, data) => {
  if (error) {
   res.writeHead(404);
   res.end('Not found');
   return;
  }

  res.writeHead(200, {
   'Content-Type': types[path.extname(filePath)] || 'application/octet-stream',
  });
  res.end(data);
 });
});

server.listen(port, host, () => {
 console.log(`Worms Codex running at http://${host}:${port}/`);
});
