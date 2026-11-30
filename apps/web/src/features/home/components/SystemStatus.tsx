import { healthResponse } from '@stockmiles/shared';
import { useEffect, useState } from 'react';
import { useOnlineStatus } from '@/shared/hooks/useOnlineStatus.ts';

type Status = 'checking' | 'ok' | 'api' | 'database';

const labels: Record<Status, string> = {
  checking: 'Checking the service…',
  ok: 'All systems working',
  api: 'Service not reachable',
  database: 'Database not reachable',
};

// A small dot with the state of the API and its database.
export function SystemStatus() {
  const isOnline = useOnlineStatus();
  const [status, setStatus] = useState<Status>('checking');

  useEffect(() => {
    if (!isOnline) return;
    setStatus('checking');
    fetch('/api/health')
      // A 503 still has a JSON body that says which part failed, so parse it too.
      .then((response) => response.json())
      .then((body) => setStatus(healthResponse.parse(body).db === 'ok' ? 'ok' : 'database'))
      .catch(() => setStatus('api'));
  }, [isOnline]);

  const waiting = !isOnline || status === 'checking';
  const color = waiting ? 'bg-slate-400' : status === 'ok' ? 'bg-brand-green' : 'bg-red-400';
  return (
    <p role="status" className="flex items-center gap-2">
      <span aria-hidden="true" className={`size-2.5 rounded-full ${color}`} />
      {isOnline ? labels[status] : 'You are offline'}
    </p>
  );
}
