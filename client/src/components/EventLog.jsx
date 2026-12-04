export default function EventLog({ log }) {
  return (
    <div className="panel">
      <h2>Event log</h2>
      <ul className="log">
        {log.map((l, i) => (
          <li key={i}>
            <time>{new Date(l.at).toLocaleTimeString()}</time>
            <span>{l.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
