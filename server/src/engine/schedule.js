import Decimal from 'decimal.js';
import { yearFraction } from './dayCount.js';
const HOLIDAYS = new Set(['01-01', '12-25']); // simple fixed-date holidays (MM-DD)
const isBiz = (d) => d.getUTCDay() % 6 !== 0 && !HOLIDAYS.has(d.toISOString().slice(5, 10));
const step = (d, n) => { const r = new Date(d); r.setUTCDate(r.getUTCDate() + n); return r; };
export function adjust(d, conv = 'Following') {
  if (conv === 'Unadjusted' || isBiz(d)) return d;
  const fwd = (x) => { while (!isBiz(x)) x = step(x, 1); return x; };
  const back = (x) => { while (!isBiz(x)) x = step(x, -1); return x; };
  if (conv === 'Preceding') return back(d);
  const f = fwd(d);
  return conv === 'ModifiedFollowing' && f.getUTCMonth() !== d.getUTCMonth() ? back(d) : f;
}
// Unadjusted period dates, generated backward from maturity (creates a short first stub if needed).
export function periodDates(bond) {
  const issue = new Date(bond.issueDate), mat = new Date(bond.maturityDate), m = 12 / bond.frequency;
  const out = [mat]; let i = 1, d;
  do { d = new Date(Date.UTC(mat.getUTCFullYear(), mat.getUTCMonth() - m * i, mat.getUTCDate())); i++;
    if (d > issue) out.unshift(d); } while (d > issue);
  out.unshift(issue); return out;
}
export function schedule(bond) {
  const ds = periodDates(bond), f = bond.frequency, face = new Decimal(bond.face ?? 100);
  const rate = new Decimal(bond.coupon ?? 0), rows = [];
  for (let k = 1; k < ds.length; k++) {
    const full = face.mul(rate).div(f);
    const stub = k === 1 && ds.length > 2 && (ds[1] - ds[0]) < (ds[2] - ds[1]) * 0.98;
    const coupon = bond.zeroCoupon ? new Decimal(0)
      : stub ? face.mul(rate).mul(yearFraction(ds[0], ds[1], bond.dayCount)) : full;
    const last = k === ds.length - 1, principal = last ? face : new Decimal(0);
    rows.push({ accrualStart: ds[k - 1], date: adjust(ds[k], bond.businessDay), accrualEnd: ds[k],
      coupon, principal, total: coupon.plus(principal) });
  }
  return rows;
}
