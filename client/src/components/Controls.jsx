import { useState } from 'react';
import { api } from '../api.js';

export default function Controls({ state, busy, run }) {
  const [userId, setUserId] = useState('');

  return (
    <div className="panel">
      <h2>Controls</h2>

      <div className="group">
        <span className="group-label">Write</span>
        <button className="primary" disabled={busy} onClick={() => run(() => api.addUser())}>Add new user</button>
        <button disabled={busy} onClick={() => run(() => api.generate(1000))}>Generate 1,000 users</button>
      </div>

      <div className="group">
        <span className="group-label">Read</span>
        <form className="search" onSubmit={(e) => { e.preventDefault(); if (userId.trim()) run(() => api.findUser(userId.trim())); }}>
          <input value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="User id" inputMode="numeric" aria-label="User id" />
          <button disabled={busy || !userId.trim()}>Search</button>
        </form>
        <button disabled={busy} onClick={() => run(() => api.fetchUsers(10))}>Fetch first 10 users</button>
        <button disabled={busy} onClick={() => run(() => api.fetchUsers())}>Fetch all users</button>
      </div>

      <div className="group">
        <span className="group-label">Cluster</span>
        <button disabled={busy || state.shardCount >= state.maxShards} onClick={() => run(api.addShard)}>Add a shard</button>
        <button className="quiet" disabled={busy} onClick={() => run(api.reset)}>Reset everything</button>
      </div>
    </div>
  );
}
