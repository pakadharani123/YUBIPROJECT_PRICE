import Decimal from 'decimal.js';
const D = (x) => new Decimal(x);
const dim = (y) => ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365);
export const days = (a, b) => Math.round((b - a) / 86400000);
// All dates are UTC Date objects. Returns Decimal year fraction.
export function yearFraction(a, b, conv = 'ACT/365') {
  const [y1, m1, y2, m2] = [a.getUTCFullYear(), a.getUTCMonth() + 1, b.getUTCFullYear(), b.getUTCMonth() + 1];
  let d1 = a.getUTCDate(), d2 = b.getUTCDate();
  switch (conv) {
    case '30/360': { if (d1 === 31) d1 = 30; if (d2 === 31 && d1 === 30) d2 = 30;
      return D(360 * (y2 - y1) + 30 * (m2 - m1) + (d2 - d1)).div(360); }
    case '30E/360': { d1 = Math.min(d1, 30); d2 = Math.min(d2, 30);
      return D(360 * (y2 - y1) + 30 * (m2 - m1) + (d2 - d1)).div(360); }
    case 'ACT/360': return D(days(a, b)).div(360);
    case 'ACT/365': return D(days(a, b)).div(365);
    case 'ACT/ACT': { // ISDA: split by calendar year
      if (y1 === y2) return D(days(a, b)).div(dim(y1));
      const eoy1 = new Date(Date.UTC(y1 + 1, 0, 1)), soy2 = new Date(Date.UTC(y2, 0, 1));
      return D(days(a, eoy1)).div(dim(y1)).plus(y2 - y1 - 1).plus(D(days(soy2, b)).div(dim(y2))); }
    default: throw new Error(`Unknown day-count: ${conv}`);
  }
}
