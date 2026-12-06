import { useEffect, useState } from 'react';
import './App.css';
import ArrDetailTable from './ArrDetailTable.jsx';

const POLL_INTERVAL_MS = 30000;

function usePolledJson(url) {
  const [data, setData] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function poll() {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        const json = await res.json();
        if (!cancelled) setData(json);
      } catch {
        // leave previous data in place on a failed poll
      }
    }

    poll();
    const id = setInterval(poll, POLL_INTERVAL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [url]);

  return data;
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

function ArrStatusRow({ name, healthIssues, missingCount, error }) {
  const ok = !error && healthIssues === 0;
  const s = error ? 'down' : ok ? 'up' : 'checking';
  const dot = s === 'up' ? '●' : s === 'down' ? '○' : '◆';

  const statusText = error
    ? error.toUpperCase()
    : `${missingCount ?? '?'} MISSING, ${healthIssues ?? '?'} WARNING${healthIssues === 1 ? '' : 'S'}`;

  return (
    <div className="service-row">
      <span className={`dot dot-${s}`}>{dot}</span>
      <span className="service-name">{name}</span>
      <span className="service-status">[{statusText}]</span>
    </div>
  );
}

export default function App() {
  const [now, setNow] = useState(new Date());
  const statusData = usePolledJson('/api/status');
  const arrStatusData = usePolledJson('/api/arr-status');
  const arrDetailData = usePolledJson('/api/arr-detail');

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const services = statusData ?? [];
  const arrServices = arrStatusData ?? [];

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
      <div className="subheader">SEARCH / LIBRARY HEALTH</div>
      <div className="services">
        {arrServices.map((svc) => (
          <ArrStatusRow key={svc.name} {...svc} />
        ))}
      </div>

      <div className="divider">{'='.repeat(48)}</div>
      <div style={{ padding: '16px 0' }}>
        <ArrDetailTable data={arrDetailData} />
      </div>

      <div className="divider">{'='.repeat(48)}</div>
      <div className="footer">root@nas:~$ _</div>
    </div>
  );
}
