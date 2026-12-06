import { priceBond } from './engine/pricing.js';
const b = { face: 100, coupon: 0.05, frequency: 2, issueDate: '2020-01-15', maturityDate: '2035-01-15', dayCount: 'ACT/ACT', businessDay: 'Following' };
const t = performance.now(); for (let i = 0; i < 10000; i++) priceBond(b, { yield: 0.04 + i / 1e6, settlementDate: '2024-03-01' });
const ms = performance.now() - t; console.log(`10,000 bonds in ${ms.toFixed(0)}ms = ${Math.round(10000 / (ms / 1000))} bonds/sec`);
