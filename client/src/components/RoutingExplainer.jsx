export default function RoutingExplainer({ op }) {
  return (
    <div className="panel">
      <h2>Last request</h2>
      <div className="terminal">
        {op ? op.lines.map((l, i) => <div key={i}>{l}</div>) : <div className="dim">Waiting for a request…</div>}
      </div>

      {op?.users?.length > 0 && (
        <div className="results">
          <div className="dim small">
            {op.total > op.users.length
              ? `Showing ${op.users.length} of ${op.total.toLocaleString('en-US')} users`
              : `${op.users.length} user${op.users.length > 1 ? 's' : ''}`}
          </div>
          <table>
            <thead><tr><th className="n">Id</th><th>Name</th><th>Shard</th></tr></thead>
            <tbody>
              {op.users.map((u) => (
                <tr key={u.id}><td className="n">{u.id}</td><td>{u.name}</td><td>Shard {u.shard}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
