async function request(method, path, body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({ error: `Server returned ${res.status}` }));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data; // { op, state }
}

export const api = {
  state: () => request('GET', '/state'),
  reset: () => request('POST', '/reset'),
  addUser: (name) => request('POST', '/users', { name }),
  generate: (count) => request('POST', '/users/bulk', { count }),
  findUser: (id) => request('GET', `/users/${encodeURIComponent(id)}`),
  fetchUsers: (limit) => request('GET', limit ? `/users?limit=${limit}` : '/users'),
  addShard: () => request('POST', '/shards'),
};
