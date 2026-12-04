# Sharding Lab (Express + React + Node, no database)

An interactive demo of database sharding. The Express server holds an in-memory "cluster":
each shard is its own `Map` of rows, a router decides where each row lives, and rows are
physically migrated between shards when you add/remove shards or change strategy.

## Run it

Needs Node 18.11 or newer.

```bash
npm run install:all   # installs root, server and client deps
npm run dev           # API on :5050, React on :5173
```

Open http://localhost:5173

Or run them separately: `cd server && npm run dev` and `cd client && npm run dev`.

## What to try

1. **Hash mod N**: add a shard and watch ~80% of rows turn orange (moved).
2. Switch to **Consistent hash** and add a shard again: only ~1/N move. Drag the virtual-nodes slider to 1 to see imbalance.
3. **Range**: click "+40 signups" a few times. Sequential ids all land on the last shard, a hotspot.
4. **Directory**: remap a country, add an empty shard, then hit Rebalance.
5. Set the shard key to **country** under Hash mod N: only 8 distinct values, so shards never balance.
6. **Query router**: `id = 123` is targeted when the key is user_id; `country = IN` scatters to every shard unless the key is country; `id between 1 and 2500` is pruned only under range sharding.

## API

| Method | Path | Body |
| --- | --- | --- |
| GET | /api/state | |
| POST | /api/reset | |
| POST | /api/shards | |
| DELETE | /api/shards/:id | |
| PUT | /api/config | `{ strategy?, shardKey?, vnodes? }` |
| POST | /api/records | `{ count, mode: "seq" \| "random" }` |
| PUT | /api/directory/:country | `{ shardId }` |
| POST | /api/directory/rebalance | |
| GET | /api/query?q=... | |

Every response is `{ state, ...extra }`; errors are `400 { error }`.

## Structure

```
server/
  index.js        Express routes
  sharding.js     Cluster class: shards, routing strategies, rebalancing, query router
client/
  src/App.jsx     controls and layout
  src/api.js      fetch wrapper
  src/components/ ShardBoard, RoutingPanel, HashRing, QueryRouter, TradeoffTable
```
