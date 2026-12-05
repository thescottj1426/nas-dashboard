import http from 'node:http';

const SERVICES = [
  { name: 'JELLYFIN', url: 'http://10.0.0.54:8096', checkUrl: 'http://10.0.0.54:8096' },
  { name: 'IMMICH', url: 'http://10.0.0.54:30036', checkUrl: 'http://10.0.0.54:30036' },
  { name: 'PI-HOLE', url: 'http://10.0.0.54:20720/admin', checkUrl: 'http://10.0.0.54:20720/admin' },
  { name: 'JELLYSEERR', url: 'http://10.0.0.54:5055', checkUrl: 'http://10.0.0.54:5055' },
  { name: 'SABNZBD', url: 'http://10.0.0.54:8085', checkUrl: 'http://10.0.0.54:8085' },
];

const CHECK_TIMEOUT_MS = 4000;
const PORT = 8080;

async function checkService(svc) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
  try {
    await fetch(svc.checkUrl, { signal: controller.signal });
    return { name: svc.name, url: svc.url, status: 'up' };
  } catch {
    return { name: svc.name, url: svc.url, status: 'down' };
  } finally {
    clearTimeout(timer);
  }
}

const server = http.createServer(async (req, res) => {
  if (req.url !== '/api/status') {
    res.writeHead(404).end();
    return;
  }

  const results = await Promise.all(SERVICES.map(checkService));

  res.writeHead(200, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(results));
});

server.listen(PORT, () => {
  console.log(`status server listening on ${PORT}`);
});
