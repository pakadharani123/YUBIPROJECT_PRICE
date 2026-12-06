import Decimal from 'decimal.js';
import { schedule } from './schedule.js';
import { yearFraction, days } from './dayCount.js';
Decimal.set({ precision: 28, rounding: Decimal.ROUND_HALF_EVEN });
const D = (x) => new Decimal(x);
export function context(bond, settle) {
  const rows = schedule(bond), s = new Date(settle);
  const k = rows.findIndex((r) => r.accrualEnd > s);
  if (k < 0) throw new Error('Settlement on/after maturity');
  const r = rows[k], w = D(days(s, r.accrualEnd)).div(days(r.accrualStart, r.accrualEnd));
  return { rows, k, w, s };
}
// Dirty price per 100 face. y is the annual yield compounded at bond.frequency.
export function dirtyPrice(bond, y, settle, ctx = context(bond, settle)) {
  const f = bond.frequency, base = D(1).plus(D(y).div(f)); let pv = D(0);
  for (let j = ctx.k; j < ctx.rows.length; j++)
    pv = pv.plus(ctx.rows[j].total.div(base.pow(ctx.w.plus(j - ctx.k))));
  return pv.mul(100).div(bond.face ?? 100);
}
export function accruedInterest(bond, settle, ctx = context(bond, settle)) {
  const r = ctx.rows[ctx.k], frac = yearFraction(r.accrualStart, ctx.s, bond.dayCount);
  return D(bond.zeroCoupon ? 0 : bond.coupon).mul(frac).mul(100);
}
export const cleanPrice = (b, y, s) => dirtyPrice(b, y, s).minus(accruedInterest(b, s));
// Bisection on [-0.5, 2]: robust and deterministic.
export function ytm(bond, clean, settle) {
  const ctx = context(bond, settle), ai = accruedInterest(bond, settle, ctx), target = D(clean).plus(ai);
  let lo = D(-0.5), hi = D(2);
  for (let i = 0; i < 120; i++) { const mid = lo.plus(hi).div(2);
    dirtyPrice(bond, mid, settle, ctx).gt(target) ? (lo = mid) : (hi = mid);
    if (hi.minus(lo).lt('1e-14')) break; }
  return lo.plus(hi).div(2);
}
// Risk measures via central finite differences (bump h = 1bp).
export function risk(bond, y, settle) {
  const ctx = context(bond, settle), h = D('0.0001'), p = (v) => dirtyPrice(bond, v, settle, ctx);
  const p0 = p(y), up = p(D(y).plus(h)), dn = p(D(y).minus(h));
  const modDur = dn.minus(up).div(h.mul(2).mul(p0)), conv = up.plus(dn).minus(p0.mul(2)).div(h.pow(2).mul(p0));
  return { modifiedDuration: modDur, macaulayDuration: modDur.mul(D(1).plus(D(y).div(bond.frequency))),
    convexity: conv, dv01: modDur.mul(p0).mul('0.0001') };
}
export function priceBond(bond, { yield: y, cleanPrice: cp, settlementDate }) {
  const yld = y !== undefined ? D(y) : ytm(bond, cp, settlementDate), ctx = context(bond, settlementDate);
  const dirty = dirtyPrice(bond, yld, settlementDate, ctx), ai = accruedInterest(bond, settlementDate, ctx);
  const out = { yield: yld, dirtyPrice: dirty, accruedInterest: ai, cleanPrice: dirty.minus(ai), ...risk(bond, yld, settlementDate) };
  const num = (v) => (v instanceof Decimal ? v.toDecimalPlaces(10).toString() : v);
  return { ...Object.fromEntries(Object.entries(out).map(([k, v]) => [k, num(v)])),
    cashflows: ctx.rows.slice(ctx.k).map((r) => ({ date: r.date.toISOString().slice(0, 10), coupon: r.coupon.toString(), principal: r.principal.toString(), total: r.total.toString() })) };
}
