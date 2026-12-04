import { useEffect, useState } from 'react';
import { api } from './api.js';
import Controls from './components/Controls.jsx';
import RoutingExplainer from './components/RoutingExplainer.jsx';
import Architecture from './components/Architecture.jsx';
import EventLog from './components/EventLog.jsx';

const fmt = (n) => n.toLocaleString('en-US');

export default function App() {
  const [state, setState] = useState(null);
  const [op, setOp] = useState(null); // what the last operation did
  const [opCount, setOpCount] = useState(0); // bumps on every op so highlights replay
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const run = async (call) => {
    setBusy(true);
    try {
      const data = await call();
      setState(data.state);
      if (data.op) {
        setOp(data.op);
        setOpCount((c) => c + 1);
      }
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    run(api.state);
  }, []);

  if (!state) {
    return <p className="loading">{error ? `Can't reach the API (${error}). Is the server running on port 5050?` : 'Connecting…'}</p>;
  }

  return (
    <>
      <header className="bar">
        <div className="bar-inner">
          <span className="brand">Sharding Visualizer</span>
          <span className="bar-meta">
            Range sharding on user_id · {fmt(state.rangeSize)} ids per shard · {state.shardCount} shards ·{' '}
            {fmt(state.totalUsers)} users
          </span>
        </div>
      </header>

      <main className="app">
        <p className="lede">
          Users are stored across database shards by id range. Add users, look them up, or add a shard, and see which
          shard handles each request.
        </p>

        <div className="layout">
          <div className="col">
            <Controls state={state} busy={busy} run={run} />
            {error && <p className="error" role="alert">{error}</p>}
            <RoutingExplainer op={op} />
          </div>
          <div className="col">
            <Architecture state={state} op={op} opCount={opCount} />
            <EventLog log={state.log} />
          </div>
        </div>
      </main>
    </>
  );
}
