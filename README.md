# Sharding Visualizer

An interactive demo of **database sharding**. Users are split across shards by `user_id` range, a router sends each request to the right shard, and you can watch which shard handles every insert and lookup.

**Live demo:** https://sharding-visualizer.onrender.com
*(Free hosting: the first load can take ~30 seconds while the server wakes up.)*

![Sharding Visualizer](docs/screenshot.png)

---

## What is sharding?

When one database can no longer keep up with your users (too many writes, too much data, backups that take hours), you split the table across several databases. Each one holds part of the rows and is called a **shard**. A **router** looks at each request and decides which shard should handle it.

This project shows that process on a `users` table.

## How it works

Each shard owns one continuous block of user ids:

| Shard   | Owns user ids   |
| ------- | --------------- |
| Shard 0 | 1 – 1,000       |
| Shard 1 | 1,001 – 2,000   |
| Shard 2 | 2,001 – 3,000   |
| …       | next 1,000 each |

The router's rule is simple: **find the range that contains the `user_id`, and send the request there.**

```
GET /users/1500
1,500 is in 1,001–2,000  →  Shard 1
SELECT * FROM users WHERE id = 1500  on Shard 1 only
```

## Features

| Action | What happens |
| --- | --- |
| **Add new user** | Gets the next id and is written to the shard that owns it |
| **Generate 1,000 users** | Bulk insert. Watch shards fill up one after another |
| **Search by user id** | Router queries exactly **one** shard |
| **Fetch first 10 users** | Router reads only the first shard it needs and skips the rest |
| **Fetch all users** | No shard key to route on, so **every** shard is queried and results are merged (scatter-gather) |
| **Add a shard** | The new shard takes the next id range. **0 existing users move** |
| **Reset** | Back to 3 empty shards |

The UI shows:
- **The id number line:** the whole id space split into shard ranges, with a marker for where the next user will land
- **Shard rows:** users, how full each shard is, query count, latest user. The shard a request touched lights up.
- **Last request:** the exact routing steps and the SQL each shard would run
- **Event log:** every operation in order

## What I learned building it

**1. The shard key decides everything.**
Sharding by `user_id` makes "get user 1500" a single-shard lookup. Any query that doesn't include the `user_id` has to ask every shard.

**2. Plain modulo routing (`user_id % N`) makes growth painful.**
My first version used it. Adding one shard moved **~80% of users** to a different shard, because changing N changes almost every remainder. In production, that's a huge live data migration.

**3. Range sharding has its own trap: hotspots.**
Adding a shard moves nothing, but every new signup gets the next id, so **all writes land on the newest shard** while older shards sit idle. Real systems handle this by hashing the key first or by auto-splitting hot ranges (like MongoDB and CockroachDB).

## Tech stack

- **Frontend:** React 18 + Vite
- **Backend:** Node.js + Express
- **Storage:** in memory. Each shard is its own `Map`, so no database setup is needed to run it.

## Run locally

Requires Node.js 18.11+.

```bash
git clone https://github.com/klll09/Sharding-visualizer.git
cd Sharding-visualizer
```

**Terminal 1: API server (port 5050)**
```bash
cd server
npm install
npm run dev
```

**Terminal 2: React app (port 5173)**
```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173

Or from the root folder: `npm run install:all` once, then `npm run dev` to start both.

## Production build

The Express server also serves the built React app, so the whole project runs as one service:

```bash
npm run build   # installs deps and builds client/dist
npm start       # serves the app and API on $PORT
```

On Render: **Build command** `npm run build`, **Start command** `npm start`.

## API

Every response is `{ op, state }`, where `op` describes what the router did.

| Method | Endpoint | Body / query |
| --- | --- | --- |
| GET | `/api/state` | |
| POST | `/api/users` | `{ name? }` |
| POST | `/api/users/bulk` | `{ count }` |
| GET | `/api/users/:id` | |
| GET | `/api/users` | `?limit=10` for the first N, no limit for all |
| POST | `/api/shards` | |
| POST | `/api/reset` | |

## Project structure

```
server/
  index.js        Express routes; serves client/dist in production
  sharding.js     ShardCluster: ranges, router, inserts, lookups, adding shards
client/
  src/App.jsx                       layout and state
  src/api.js                        fetch wrapper
  src/components/Controls.jsx       buttons and search
  src/components/Architecture.jsx   id number line, router and shard rows
  src/components/RoutingExplainer.jsx  last request steps and results
  src/components/EventLog.jsx       operation history
```

**Change the range size:** edit `RANGE_SIZE` at the top of `server/sharding.js`. Real systems use millions of ids per shard; the demo uses 1,000 so you can fill shards in a few clicks.

## Limitations

- Data lives in server memory and resets when the server restarts.
- All visitors share the same cluster.

## Ideas to extend

- Replication: a primary and replicas per shard, with failover
- Splitting a hot shard into two
- Hash-based routing with fixed slots (like Redis Cluster) for comparison
- Cross-shard transactions with two-phase commit
