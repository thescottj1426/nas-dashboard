import { useEffect, useState } from 'react';
import './App.css';

const POLL_INTERVAL_MS = 30000;

function useServiceStatuses() {
  const [statuses, setStatuses] = useState({});

  useEffect(() => {
    let cancelled = false;

    async function poll() {
      try {
        const res = await fetch('/api/status', { cache: 'no-store' });
        const data = await res.json();
        if (!cancelled) {
          setStatuses(Object.fromEntries(data.map((s) => [s.name, s])));
        }
      } catch {
        // leave previous statuses in place on a failed poll
      }
    }

    poll();
    const id = setInterval(poll, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  return statuses;
}

function ServiceRow({ name, url, status }) {
  const s = status ?? 'checking';
  const dot = s === 'up' ? '●' : s === 'down' ? '○' : '◌';
  const label = s === 'up' ? 'ONLINE' : s === 'down' ? 'OFFLINE' : 'CHECKING';

  return (
    <a className="service-row" href={url} target="_blank" rel="noreferrer">
      <span className={`dot dot-${s}`}>{dot}</span>
      <span className="service-name">{name}</span>
      <span className="service-status">[{label}]</span>
    </a>
  );
}

export default function App() {
  const [now, setNow] = useState(new Date());
  const statuses = useServiceStatuses();

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const services = Object.values(statuses);

  return (
    <div className="terminal">
      <pre className="ascii-header">
{String.raw`
 _   _    _    ____
| \ | |  / \  / ___|
|  \| | / _ \ \___ \
| |\  |/ ___ \ ___) |
|_| \_/_/   \_\____/
`}
      </pre>
      <div className="subheader">HOME NETWORK STATUS :: {now.toLocaleTimeString()}</div>
      <div className="divider">{'='.repeat(48)}</div>

      <div className="services">
        {services.map((svc) => (
          <ServiceRow key={svc.name} {...svc} />
        ))}
      </div>

      <div className="divider">{'='.repeat(48)}</div>
      <div className="footer">root@nas:~$ _</div>
    </div>
  );
}
