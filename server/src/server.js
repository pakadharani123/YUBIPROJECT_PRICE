import express from 'express'; import cors from 'cors'; import crypto from 'crypto'; import { z } from 'zod';
import { connect, dbReady, saveResult, listResults, saveBond, listBonds, deleteBond } from './db.js';
import { priceBond } from './engine/pricing.js'; import { elasticity } from './engine/elasticity.js';
const bondS = z.object({ face: z.number().default(100), coupon: z.number().min(0), frequency: z.union([z.literal(1), z.literal(2), z.literal(4), z.literal(12)]),
  issueDate: z.string(), maturityDate: z.string(), zeroCoupon: z.boolean().optional(),
  dayCount: z.enum(['30/360', '30E/360', 'ACT/360', 'ACT/365', 'ACT/ACT']).default('30/360'),
  businessDay: z.enum(['Following', 'ModifiedFollowing', 'Preceding', 'Unadjusted']).default('ModifiedFollowing') });
const priceS = z.object({ bond: bondS, settlementDate: z.string(), yield: z.number().optional(), cleanPrice: z.number().optional() })
  .refine((v) => v.yield !== undefined || v.cleanPrice !== undefined, 'yield or cleanPrice required');
const cache = new Map(), history = [];
const hash = (o) => crypto.createHash('sha256').update(JSON.stringify(o)).digest('hex');
function cached(input, fn) { const key = hash(input); if (cache.has(key)) return { ...cache.get(key), cached: true };
  const out = { inputHash: key, result: fn() }; cache.set(key, out); if (cache.size > 5000) cache.delete(cache.keys().next().value); return out; }
const run = (v) => cached(v, () => priceBond(v.bond, v));
export const app = express(); app.use(cors(), express.json({ limit: '5mb' }));
app.get('/api/health', (_, r) => r.json({ ok: true }));
app.post('/api/price', (q, r) => { const v = priceS.parse(q.body), out = run(v); history.unshift({ at: new Date().toISOString(), ...out }); saveResult({ inputHash: out.inputHash, input: v, output: out.result }); r.json(out); });
app.post('/api/price/batch', (q, r) => { const items = z.array(priceS).parse(q.body.items), t = performance.now();
  const results = items.map(run), ms = performance.now() - t; r.json({ count: items.length, ms, bondsPerSec: Math.round(items.length / (ms / 1000)), results }); });
app.post('/api/elasticity', (q, r) => { const v = z.object({ bond: bondS, settlementDate: z.string(), yield: z.number(), e: z.number().optional() }).parse(q.body);
  r.json(elasticity(v.bond, v.yield, v.settlementDate, { e: v.e })); });
app.get('/api/results', async (_, r) => r.json(dbReady ? await listResults() : history.slice(0, 100)));
const needDb = (_q, r, n) => (dbReady ? n() : r.status(503).json({ error: 'MongoDB not connected' }));
app.post('/api/bonds', needDb, async (q, r) => r.status(201).json(await saveBond(bondS.parse(q.body))));
app.get('/api/bonds', needDb, async (_, r) => r.json(await listBonds()));
app.delete('/api/bonds/:id', needDb, async (q, r) => { await deleteBond(q.params.id); r.status(204).end(); });
app.use((err, _q, r, _n) => r.status(err.name === 'ZodError' ? 400 : 500).json({ error: err.issues ?? err.message }));
if (process.argv[1].endsWith('server.js')) connect().then(() => app.listen(5000, () => console.log('API on :5000')));
