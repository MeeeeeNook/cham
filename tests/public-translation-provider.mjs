import http from 'node:http';
import assert from 'node:assert/strict';
const known = { 'Bài công khai': 'Public article comment.', 'Bát nào?': 'Which bowl?', 'Bát gốm': 'A ceramic bowl.' };
let calls = 0;
const server = http.createServer((req, res) => {
  if (req.method === 'GET' && req.url === '/count') { res.end(String(calls)); return; }
  let body = '';
  req.on('data', chunk => body += chunk);
  req.on('end', () => {
    try {
      const r = JSON.parse(body), source = JSON.parse(r.messages[1].content[0].text);
      assert.ok(Object.keys(source).every(k => ['body','question','answer'].includes(k)));
      for (const value of Object.values(source)) assert.ok(Object.hasOwn(known, value));
      calls++;
      const result = Object.fromEntries(Object.entries(source).map(([k, v]) => [k, known[v]]));
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(result) } }] }));
    } catch (e) { console.error('unexpected mock request'); res.statusCode = 400; res.end('invalid'); process.exitCode = 1; }
  });
});
server.listen(3127, '127.0.0.1', () => console.log('Local mock provider ready'));
