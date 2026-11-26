import { useEffect, useState } from 'react';

interface EventItem {
  id: number;
  title: string;
  city: string;
  date: string;
  seatsLeft: number;
}

interface AnalyticsStats {
  totalEvents?: number;
  byType?: Record<string, number>;
  error?: string;
}

export default function App() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [stats, setStats] = useState<AnalyticsStats | null>(null);
  const [userName, setUserName] = useState('');
  const [message, setMessage] = useState('');

  async function loadData() {
    const resEvents = await fetch('/api/events');
    if (resEvents.ok) {
      setEvents(await resEvents.json());
    }

    const resStats = await fetch('/api/analytics');
    if (resStats.ok) {
      setStats(await resStats.json());
    }
  }

  useEffect(() => {
    let ignore = false;

    async function init() {
      const resEvents = await fetch('/api/events');
      if (!ignore && resEvents.ok) {
        setEvents(await resEvents.json());
      }

      const resStats = await fetch('/api/analytics');
      if (!ignore && resStats.ok) {
        setStats(await resStats.json());
      }
    }

    init();

    return () => {
      ignore = true;
    };
  }, []);

  async function handleBook(eventId: number) {
    if (!userName.trim()) {
      setMessage('Введіть імʼя перед бронюванням.');
      return;
    }

    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventId, userName })
    });

    const data = await res.json();
    if (res.ok) {
      setMessage(`Заброньовано: ${data.booking.eventTitle} для ${data.booking.userName}`);
      setUserName('');
      await loadData();
    } else {
      setMessage(data.error || 'Помилка бронювання');
    }
  }

  return (
    <div style={{ maxWidth: 800, margin: '40px auto', fontFamily: 'sans-serif', padding: '0 16px' }}>
      <h1>EVENT HUB — Пошук та бронювання заходів</h1>

      <div style={{ marginBottom: 20 }}>
        <input
          type="text"
          placeholder="Ваше імʼя"
          value={userName}
          onChange={(e) => setUserName(e.target.value)}
          style={{ padding: 8, marginRight: 8 }}
        />
        <button onClick={loadData} style={{ padding: '8px 14px' }}>
          Оновити дані
        </button>
      </div>

      {message && <p style={{ padding: 10, background: '#eef6ff' }}>{message}</p>}

      <h2>Доступні заходи</h2>
      <ul>
        {events.map((ev) => (
          <li key={ev.id} style={{ marginBottom: 12 }}>
            <strong>{ev.title}</strong> — {ev.city} ({ev.date}) | Вільних місць: {ev.seatsLeft}{' '}
            <button onClick={() => handleBook(ev.id)} style={{ marginLeft: 8 }}>
              Забронювати
            </button>
          </li>
        ))}
      </ul>

      <h2>Аналітика (через backend → analytics)</h2>
      <pre style={{ background: '#f4f4f4', padding: 12 }}>
        {JSON.stringify(stats, null, 2)}
      </pre>
    </div>
  );
}