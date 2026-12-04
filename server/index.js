import express from 'express';
import cors from 'cors';
import { ShardCluster } from './sharding.js';

const app = express();
const cluster = new ShardCluster();

app.use(cors());
app.use(express.json());

const handle = (fn) => (req, res) => {
  try {
    const op = fn(req) ?? null;
    res.json({ op, state: cluster.snapshot() });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};

app.get('/api/state', handle(() => null));
app.post('/api/reset', handle(() => cluster.reset()));
app.post('/api/users', handle((req) => cluster.addUser(req.body?.name)));     
app.post('/api/users/bulk', handle((req) => cluster.generate(req.body?.count)));   
app.get('/api/users/:id', handle((req) => cluster.findUser(req.params.id)));
app.get('/api/users', handle((req) => (req.query.limit ? cluster.fetchFirst(req.query.limit) : cluster.fetchAll()))); 
app.post('/api/shards', handle(() => cluster.addShard()));

const PORT = process.env.PORT || 5050;
const server = app.listen(PORT, () => console.log(`Sharding API on http://localhost:${PORT}`));
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use. Run with another port, e.g. PORT=5060 npm run dev`);
    console.error('(and change the proxy target in client/vite.config.js to match)');
    process.exit(1);
  }
  throw err;
});
