import { createServer } from 'http'; import { readFileSync } from 'fs';
createServer((q, s) => { s.setHeader('content-type', 'text/html; charset=utf-8'); s.setHeader('cache-control', 'no-store'); s.end(readFileSync('dist/index.html')); }).listen(5199);
