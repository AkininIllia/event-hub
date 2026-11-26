const http = require('http');

const PORT = process.env.PORT || 5000;
const stats = {
  totalEvents: 0,
  byType: {},
  recentEvents: []
};

const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'GET' && req.url === '/health') {
    res.writeHead(200);
    return res.end(JSON.stringify({ service: 'analytics', status: 'ok' }));
  }

  if (req.method === 'GET' && req.url === '/stats') {
    res.writeHead(200);
    return res.end(JSON.stringify(stats));
  }

  if (req.method === 'POST' && req.url === '/track') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      try {
        const data = JSON.parse(body || '{}');
        const eventType = data.type || 'unknown';

        stats.totalEvents += 1;
        stats.byType[eventType] = (stats.byType[eventType] || 0) + 1;
        stats.recentEvents.unshift({
          ...data,
          receivedAt: new Date().toISOString()
        });
        stats.recentEvents = stats.recentEvents.slice(0, 20);

        res.writeHead(201);
        res.end(JSON.stringify({ tracked: true, totalEvents: stats.totalEvents }));
      } catch {
        res.writeHead(400);
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }
    });
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, () => {
  console.log(`Analytics service running on port ${PORT}`);
});