export const RANGE_SIZE = 1000; // ids per shard (try 1MILLION for real-world scale)
export const START_SHARDS = 3;
export const MAX_SHARDS = 8;

const NAMES = ['Aarav', 'Asha', 'Rohan', 'Priya', 'Kabir', 'Meera', 'Vikram', 'Isha', 'Arjun', 'Diya',
  'Kunal', 'Sana', 'Dev', 'Neha', 'Rahul', 'Anya', 'Kiran', 'Tara', 'Nikhil', 'Zoya'];
const randomName = () => NAMES[Math.floor(Math.random() * NAMES.length)];
const fmt = (n) => n.toLocaleString('en-US');

export class ShardCluster {
  constructor() {
    this.reset();
  }

  newShard(id) {
    return { id, name: `Shard ${id}`, from: id * RANGE_SIZE + 1, to: (id + 1) * RANGE_SIZE, users: new Map(), queries: 0 };
  }

  // The routing rule: which block does this id fall in
  route(userId) {
    return Math.floor((userId - 1) / RANGE_SIZE);
  }

  get capacity() {
    return this.shards.length * RANGE_SIZE; // highest id the cluster can store
  }

  get totalUsers() {
    return this.shards.reduce((n, s) => n + s.users.size, 0);
  }

  addLog(text) {
    this.log.unshift({ at: new Date().toISOString(), text });
    this.log = this.log.slice(0, 20);
  }

  rangeText(s) {
    return `${fmt(s.from)}–${fmt(s.to)}`;
  }

  // Every operation returns { type, lines, touched, users? } describing what the router did
  reset() {
    this.shards = Array.from({ length: START_SHARDS }, (_, i) => this.newShard(i));
    this.nextId = 1;
    this.log = [];
    this.addLog(`System reset: ${START_SHARDS} shards, 0 users`);
    return {
      type: 'reset',
      touched: [],
      lines: ['System reset', ...this.shards.map((s) => `  ${s.name}  owns ids ${this.rangeText(s)}`)],
    };
  }

  addUser(name) {
    const id = this.nextId;
    if (id > this.capacity) throw new Error(`All shards are full (ids up to ${fmt(this.capacity)}). Add a shard.`);
    this.nextId++;
    const user = { id, name: (name || '').trim() || randomName() };
    const s = this.shards[this.route(id)];
    s.users.set(id, user);
    s.queries++;
    this.addLog(`INSERT user ${fmt(id)} (${user.name}) → ${s.name}`);
    return {
      type: 'insert',
      touched: [s.id],
      lines: [
        `POST /users  { name: "${user.name}" }`,
        `New user_id = ${fmt(id)}`,
        `${fmt(id)} is in ${this.rangeText(s)}  →  ${s.name}`,
        `INSERT INTO users VALUES (${id}, '${user.name}')  on ${s.name}`,
      ],
    };
  }

  generate(count) {
    count = Math.max(1, Math.min(10000, Number(count) || 1000));
    const room = this.capacity - this.nextId + 1;
    if (room <= 0) throw new Error(`All shards are full (ids up to ${fmt(this.capacity)}). Add a shard.`);
    const n = Math.min(count, room);
    const first = this.nextId;
    const perShard = new Map();
    for (let i = 0; i < n; i++) {
      const id = this.nextId++;
      const s = this.shards[this.route(id)];
      s.users.set(id, { id, name: randomName() });
      perShard.set(s.id, (perShard.get(s.id) ?? 0) + 1);
    }
    const touched = [...perShard.keys()];
    touched.forEach((i) => this.shards[i].queries++);
    const last = this.nextId - 1;
    this.addLog(`Bulk INSERT ${fmt(n)} users (ids ${fmt(first)}–${fmt(last)})`);
    return {
      type: 'bulk',
      touched,
      lines: [
        `POST /users/bulk  { count: ${count} }`,
        `New ids ${fmt(first)} to ${fmt(last)}`,
        ...[...perShard].map(([i, c]) => `  ${this.shards[i].name} (${this.rangeText(this.shards[i])})  ←  ${fmt(c)} users`),
        ...(n < count ? [`Stopped after ${fmt(n)}: all shards are full. Add a shard to continue.`] : []),
      ],
    };
  }

  findUser(id) {
    id = Number(id);
    if (!Number.isInteger(id) || id < 1) throw new Error('User ID must be a positive whole number');
    const idx = this.route(id);
    if (idx >= this.shards.length) {
      this.addLog(`SELECT user ${fmt(id)} → no shard owns this id`);
      return {
        type: 'select',
        touched: [],
        users: [],
        lines: [`GET /users/${id}`, `${fmt(id)} is above the last range (${fmt(this.capacity)})`, 'No shard owns this id, so nothing to query'],
      };
    }
    const s = this.shards[idx];
    s.queries++;
    const user = s.users.get(id);
    this.addLog(`SELECT user ${fmt(id)} → ${s.name} (${user ? 'found' : 'not found'})`);
    return {
      type: 'select',
      touched: [s.id],
      users: user ? [{ ...user, shard: s.id }] : [],
      lines: [
        `GET /users/${id}`,
        `${fmt(id)} is in ${this.rangeText(s)}  →  ${s.name}`,
        `SELECT * FROM users WHERE id = ${id}  on ${s.name} only`,
        user ? `Found: ${user.name} (id ${fmt(id)})` : `No user with id ${fmt(id)}`,
      ],
    };
  }

  // First N users by id: the router knows the ranges, so it reads shards in order and stops once it has enough.
  fetchFirst(limit) {
    limit = Math.max(1, Number(limit) || 10);
    const users = [];
    const touched = [];
    const lines = [`GET /users?limit=${limit}  (lowest ids first)`];
    for (const s of this.shards) {
      if (users.length >= limit) break;
      s.queries++;
      touched.push(s.id);
      const rows = [...s.users.values()].slice(0, limit - users.length).map((u) => ({ ...u, shard: s.id }));
      users.push(...rows);
      lines.push(`  ${s.name} (${this.rangeText(s)})  →  ${rows.length} rows`);
    }
    const skipped = this.shards.length - touched.length;
    lines.push(skipped ? `Got ${users.length} users. Skipped the other ${skipped} shards: their ids are all higher.` : `Got ${users.length} users`);
    this.addLog(`SELECT first ${limit} users → ${touched.length} of ${this.shards.length} shards`);
    return { type: 'select', touched, users, total: users.length, lines };
  }

  // All users: every shard has to answer.
  fetchAll() {
    const users = [];
    const lines = ['GET /users', `Every shard holds some users → ask all ${this.shards.length} shards`];
    for (const s of this.shards) {
      s.queries++;
      users.push(...[...s.users.values()].map((u) => ({ ...u, shard: s.id })));
      lines.push(`  ${s.name}  →  ${fmt(s.users.size)} rows`);
    }
    lines.push(`Router joined the results → ${fmt(users.length)} users`);
    this.addLog(`SELECT all users → all ${this.shards.length} shards (${fmt(users.length)} rows)`);
    return { type: 'scatter', touched: this.shards.map((s) => s.id), users: users.slice(0, 100), total: users.length, lines };
  }

  // A new shard simply takes the next block of ids. Existing users never move.
  addShard() {
    if (this.shards.length >= MAX_SHARDS) throw new Error(`Maximum is ${MAX_SHARDS} shards`);
    const s = this.newShard(this.shards.length);
    this.shards.push(s);
    this.addLog(`Added ${s.name} for ids ${this.rangeText(s)}: 0 users moved`);
    return {
      type: 'add-shard',
      touched: [s.id],
      lines: [
        `Added ${s.name}`,
        `It owns the next block: ids ${this.rangeText(s)}`,
        'Existing users stay where they are → 0 users moved',
        `Cluster can now hold ids up to ${fmt(this.capacity)}`,
      ],
    };
  }

  snapshot() {
    return {
      rangeSize: RANGE_SIZE,
      shardCount: this.shards.length,
      maxShards: MAX_SHARDS,
      totalUsers: this.totalUsers,
      nextId: this.nextId,
      capacity: this.capacity,
      shards: this.shards.map((s) => ({
        id: s.id,
        name: s.name,
        from: s.from,
        to: s.to,
        count: s.users.size,
        fill: s.users.size / RANGE_SIZE,
        queries: s.queries,
        recent: [...s.users.values()].slice(-4).reverse(),
      })),
      log: this.log,
    };
  }
}
