const fmt = (n) => n.toLocaleString('en-US');

// The whole user-id space as one line, cut into each shard's range.
function IdLine({ state, touched }) {
  const pos = Math.min(100, ((state.nextId - 1) / state.capacity) * 100);
  const full = state.nextId > state.capacity;
  const align = pos > 80 ? 'right' : pos < 20 ? 'left' : 'center';

  return (
    <div className="idline">
      <div className="idline-track">
        <span className={`marker ${align}`} style={{ left: `${pos}%` }}>
          <span className="tag">{full ? `next id ${fmt(state.nextId)} · needs a new shard` : `next id ${fmt(state.nextId)}`}</span>
        </span>
        {state.shards.map((s) => (
          <div key={s.id} className={`seg${touched.has(s.id) ? ' on' : ''}`}>
            <i style={{ width: `${s.fill * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="idline-labels">
        {state.shards.map((s) => (
          <span key={s.id}>
            <b>{s.name}</b> {fmt(s.from)}–{fmt(s.to)}
          </span>
        ))}
      </div>
    </div>
  );
}

// Router on the left, wired to one row per shard. Rows the last request touched light up.
export default function Architecture({ state, op, opCount }) {
  const touched = new Set(op?.touched ?? []);

  return (
    <div className="panel">
      <h2>Shards</h2>
      <IdLine state={state} touched={touched} />

      <div className="arch">
        <div className="router">
          <b>Router</b>
          <span>finds the range that holds the user_id</span>
        </div>
        <div className="bus" aria-hidden="true" />
        <ul className="rows">
          {state.shards.map((s) => {
            const active = touched.has(s.id);
            const full = s.count >= state.rangeSize;
            const last = s.recent[0];
            return (
              <li key={`${s.id}-${active ? opCount : 'idle'}`} className={`row${active ? ' active' : ''}`}>
                <div className="row-name">
                  <b>{s.name}</b>
                  <span className={`status${active ? ' on' : ''}`}>{active ? 'Active' : full ? 'Full' : 'Idle'}</span>
                </div>
                <code className="row-range">{fmt(s.from)} – {fmt(s.to)}</code>
                <div className="row-fill">
                  <div className="row-bar"><i style={{ width: `${s.fill * 100}%` }} /></div>
                  <span>{Math.round(s.fill * 100)}% full</span>
                </div>
                <div className="row-num"><b>{fmt(s.count)}</b> {s.count === 1 ? 'user' : 'users'}</div>
                <div className="row-num"><b>{s.queries}</b> {s.queries === 1 ? 'query' : 'queries'}</div>
                <code className="row-last">{last ? `latest #${fmt(last.id)} ${last.name}` : 'empty'}</code>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
