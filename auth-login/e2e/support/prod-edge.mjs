// What the hosting does in front of the production images: /api goes to the API, the rest to the web. It passes
// requests and responses through, so the headers the browser receives are the ones of each image.
import { createServer, request } from 'node:http';

createServer((req, res) => {
  const [hostname, port] = req.url.startsWith('/api/') ? ['api', 3000] : ['webprod', 8080];
  const upstream = request({ hostname, port, path: req.url, method: req.method, headers: req.headers }, (answer) => {
    res.writeHead(answer.statusCode, answer.headers);
    answer.pipe(res);
  });
  upstream.on('error', (error) => {
    console.error(`${req.method} ${hostname}: ${error.message}`);
    res.writeHead(502).end();
  });
  req.pipe(upstream);
}).listen(5173, '0.0.0.0');
