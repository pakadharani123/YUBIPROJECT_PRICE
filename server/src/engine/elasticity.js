import Decimal from 'decimal.js';
import { dirtyPrice, context } from './pricing.js';
const D = (x) => new Decimal(x);
// Price-yield elasticity (dP/P)/(dy/y) and Q = Q0*(P/P0)^(-e) demand model.
export function elasticity(bond, y, settle, { e = 1.5, Q0 = 1000, points = 21, span = 0.03 } = {}) {
  const ctx = context(bond, settle), P = (v) => dirtyPrice(bond, v, settle, ctx), y0 = D(y), P0 = P(y0);
  const h = D('0.0001'), dP = P(y0.plus(h)).minus(P(y0.minus(h))).div(h.mul(2));
  const priceYieldElasticity = dP.div(P0).mul(y0).toDecimalPlaces(8).toString();
  const curve = []; for (let i = 0; i < points; i++) {
    const yy = y0.minus(span).plus(D(span).mul(2).mul(i).div(points - 1)), p = P(yy);
    const q = D(Q0).mul(p.div(P0).pow(-e));
    curve.push({ yield: yy.toNumber(), price: p.toNumber(), demand: q.toNumber(), proceeds: p.mul(q).toNumber() }); }
  return { priceYieldElasticity, e, curve };
}
