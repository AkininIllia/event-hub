const http = require('http');

const PORT = process.env.PORT || 4000;
const ANALYTICS_HOST = process.env.ANALYTICS_HOST || 'analytics';
const ANALYTICS_PORT = process.env.ANALYTICS_PORT || 5000;

const events = [
  { id: 1, title: 'Tech & Cloud Meetup', city: 'Kyiv', date: '2026-12-10', seatsLeft: 24 },
  { id: 2, title: 'Indie Jazz Night', city: 'Lviv', date: '2026-12-15', seatsLeft: 12 },
  { id: 3, title: 'Design Systems Workshop', city: 'Krakow', date: '2026-12-20', seatsLeft: 8 }
];

const bookings = [];

function sendToAnalytics(payload) {
  return new Promise((resolve) => {
    const body = JSON.stringify(payload);
    const req = http.request(
      {
        hostname: ANALYTICS_HOST,
        port: ANALYTICS_PORT,
        path: '/track',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body)
        },
        timeout: 2000
      },
      (res) => {
        res.resume();
        resolve({ delivered: res.statusCode >= 200 && res.statusCode < 300 });
      }
    );

    req.on('error', (err) => {
      resolve({ delivered: false, error: err.message });
    });

    req.on('timeout', () => {
      req.destroy();
      resolve({ delivered: false, error: 'Timeout' });
    });

    req.write(body);
    req.end();
  });
}

function fetchAnalyticsStats() {
  return new Promise((resolve) => {
    const req = http.request(
      {
        hostname: ANALYTICS_HOST,
        port: ANALYTICS_PORT,
        path: '/stats',
        method: 'GET',
        timeout: 2000
      },
      (res) => {
        let raw = '';
        res.on('data', (chunk) => (raw += chunk));
        res.on('end', () => {
          try {
            resolve(JSON.parse(raw));
          } catch {
            resolve({ error: 'Parse error' });
          }
        });
      }
    );

    req.on('error', (err) => {
      resolve({ available: false, error: err.message });
    });

    req.end();
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'GET' && req.url === '/api/health') {
    res.writeHead(200);
    return res.end(JSON.stringify({ service: 'backend', status: 'ok' }));
  }

  if (req.method === 'GET' && req.url === '/api/events') {
    await sendToAnalytics({ type: 'events_listed', count: events.length });
    res.writeHead(200);
    return res.end(JSON.stringify(events));
  }

  if (req.method === 'GET' && req.url === '/api/analytics') {
    const stats = await fetchAnalyticsStats();
    res.writeHead(200);
    return res.end(JSON.stringify(stats));
  }

  if (req.method === 'POST' && req.url === '/api/bookings') {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', async () => {
      try {
        const { eventId, userName } = JSON.parse(body || '{}');
        const event = events.find((e) => e.id === Number(eventId));

        if (!event || !userName) {
          res.writeHead(400);
          return res.end(JSON.stringify({ error: 'eventId and userName are required' }));
        }

        if (event.seatsLeft <= 0) {
          res.writeHead(409);
          return res.end(JSON.stringify({ error: 'No seats left' }));
        }

        event.seatsLeft -= 1;
        const booking = {
          id: bookings.length + 1,
          eventId: event.id,
          eventTitle: event.title,
          userName,
          createdAt: new Date().toISOString()
        };
        bookings.push(booking);

        const analyticsResult = await sendToAnalytics({
          type: 'booking_created',
          eventId: event.id,
          eventTitle: event.title,
          userName
        });

        res.writeHead(201);
        res.end(JSON.stringify({ booking, analytics: analyticsResult }));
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
  console.log(`Backend API running on port ${PORT}`);
});