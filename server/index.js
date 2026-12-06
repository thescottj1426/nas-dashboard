import http from 'node:http';

const SERVICES = [
  { name: 'JELLYFIN', url: 'http://10.0.0.54:8096', checkUrl: 'http://10.0.0.54:8096' },
  { name: 'IMMICH', url: 'http://10.0.0.54:30036', checkUrl: 'http://10.0.0.54:30036' },
  { name: 'PI-HOLE', url: 'http://10.0.0.54:20720/admin', checkUrl: 'http://10.0.0.54:20720/admin' },
  { name: 'JELLYSEERR', url: 'http://10.0.0.54:5055', checkUrl: 'http://10.0.0.54:5055' },
  { name: 'SABNZBD', url: 'http://10.0.0.54:8085', checkUrl: 'http://10.0.0.54:8085' },
];

const ARR_SERVICES = [
  { name: 'SONARR', kind: 'sonarr', baseUrl: 'http://10.0.0.54:8989', apiKey: process.env.SONARR_API_KEY },
  { name: 'RADARR', kind: 'radarr', baseUrl: 'http://10.0.0.54:7878', apiKey: process.env.RADARR_API_KEY },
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

async function checkArrService(svc) {
  if (!svc.apiKey) {
    return { name: svc.name, healthIssues: null, missingCount: null, error: 'no API key configured' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
  try {
    const headers = { 'X-Api-Key': svc.apiKey };
    const [healthRes, missingRes] = await Promise.all([
      fetch(`${svc.baseUrl}/api/v3/health`, { headers, signal: controller.signal }),
      fetch(`${svc.baseUrl}/api/v3/wanted/missing?pageSize=1`, { headers, signal: controller.signal }),
    ]);

    const health = await healthRes.json();
    const missing = await missingRes.json();

    return {
      name: svc.name,
      healthIssues: Array.isArray(health) ? health.length : null,
      missingCount: typeof missing?.totalRecords === 'number' ? missing.totalRecords : null,
    };
  } catch {
    return { name: svc.name, healthIssues: null, missingCount: null, error: 'unreachable' };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson(url, headers, signal) {
  const res = await fetch(url, { headers, signal });
  return res.json();
}

async function getArrDetail(svc) {
  if (!svc.apiKey) {
    return { name: svc.name, items: [], error: 'no API key configured' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
  try {
    const headers = { 'X-Api-Key': svc.apiKey };
    const { signal } = controller;

    if (svc.kind === 'sonarr') {
      const [series, queue] = await Promise.all([
        fetchJson(`${svc.baseUrl}/api/v3/series`, headers, signal),
        fetchJson(`${svc.baseUrl}/api/v3/queue?pageSize=1000`, headers, signal),
      ]);

      const queueBySeriesId = new Map();
      for (const record of queue.records ?? []) {
        const list = queueBySeriesId.get(record.seriesId) ?? [];
        list.push({
          title: record.title,
          progressPct: record.size > 0 ? Math.round(((record.size - record.sizeleft) / record.size) * 100) : 0,
          timeleft: record.timeleft ?? null,
        });
        queueBySeriesId.set(record.seriesId, list);
      }

      const items = series
        .filter((s) => s.monitored && s.statistics?.percentOfEpisodes < 100)
        .map((s) => ({
          id: s.id,
          title: s.title,
          episodeFileCount: s.statistics?.episodeFileCount ?? 0,
          episodeCount: s.statistics?.episodeCount ?? 0,
          totalEpisodeCount: s.statistics?.totalEpisodeCount ?? 0,
          percentOfEpisodes: s.statistics?.percentOfEpisodes ?? 0,
          downloading: queueBySeriesId.get(s.id) ?? [],
        }))
        .sort((a, b) => b.percentOfEpisodes - a.percentOfEpisodes);

      return { name: svc.name, items };
    }

    if (svc.kind === 'radarr') {
      const [movies, queue] = await Promise.all([
        fetchJson(`${svc.baseUrl}/api/v3/movie`, headers, signal),
        fetchJson(`${svc.baseUrl}/api/v3/queue?pageSize=1000`, headers, signal),
      ]);

      const queueByMovieId = new Map();
      for (const record of queue.records ?? []) {
        const list = queueByMovieId.get(record.movieId) ?? [];
        list.push({
          title: record.title,
          progressPct: record.size > 0 ? Math.round(((record.size - record.sizeleft) / record.size) * 100) : 0,
          timeleft: record.timeleft ?? null,
        });
        queueByMovieId.set(record.movieId, list);
      }

      const items = movies
        .filter((m) => m.monitored && !m.hasFile)
        .map((m) => ({
          id: m.id,
          title: m.title,
          hasFile: false,
          downloading: queueByMovieId.get(m.id) ?? [],
        }));

      return { name: svc.name, items };
    }

    return { name: svc.name, items: [] };
  } catch {
    return { name: svc.name, items: [], error: 'unreachable' };
  } finally {
    clearTimeout(timer);
  }
}

const server = http.createServer(async (req, res) => {
  if (req.url === '/api/status') {
    const results = await Promise.all(SERVICES.map(checkService));
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(results));
    return;
  }

  if (req.url === '/api/arr-status') {
    const results = await Promise.all(ARR_SERVICES.map(checkArrService));
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(results));
    return;
  }

  if (req.url === '/api/arr-detail') {
    const results = await Promise.all(ARR_SERVICES.map(getArrDetail));
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(results));
    return;
  }

  res.writeHead(404).end();
});

server.listen(PORT, () => {
  console.log(`status server listening on ${PORT}`);
});
