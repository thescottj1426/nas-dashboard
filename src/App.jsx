import { useEffect, useState } from 'react';
import './App.css';

const SERVICES = [
  { name: 'JELLYFIN', url: 'http://10.0.0.54:8096' },
  { name: 'IMMICH', url: 'http://10.0.0.54:30036' },
  { name: 'PI-HOLE', url: 'http://10.0.0.54:20720/admin' },
  { name: 'JELLYSEERR', url: 'http://10.0.0.54:5055' },
  { name: 'SABNZBD', url: 'http://10.0.0.54:8085' },
];

const CHECK_TIMEOUT_MS = 4000;

function useReachable(url) {
  const [status, setStatus] = useState('checking');

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);

    fetch(url, { mode: 'no-cors', signal: controller.signal })
      .then(() => {
        if (!cancelled) setStatus('up');
      })
      .catch(() => {
        if (!cancelled) setStatus('down');
      })
      .finally(() => clearTimeout(timer));

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [url]);

  return status;
}

function ServiceRow({ name, url }) {
  const status = useReachable(url);
  const dot = status === 'up' ? '●' : status === 'down' ? '○' : '◌';
  const label = status === 'up' ? 'ONLINE' : status === 'down' ? 'OFFLINE' : 'CHECKING';

  return (
    <a className="service-row" href={url} target="_blank" rel="noreferrer">
      <span className={`dot dot-${status}`}>{dot}</span>
      <span className="service-name">{name}</span>
      <span className="service-status">[{label}]</span>
    </a>
  );
}

export default function App() {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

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
        {SERVICES.map((svc) => (
          <ServiceRow key={svc.name} {...svc} />
        ))}
      </div>

      <div className="divider">{'='.repeat(48)}</div>
      <div className="footer">root@nas:~$ _</div>
    </div>
  );
}
