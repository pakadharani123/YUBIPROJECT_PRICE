import { priceBond, ytm } from '../src/engine/pricing.js'; import { yearFraction } from '../src/engine/dayCount.js';
import crypto from 'crypto';
const bond = { face: 100, coupon: 0.05, frequency: 2, issueDate: '2024-01-15', maturityDate: '2029-01-15', dayCount: '30/360', businessDay: 'Unadjusted' };
test('par bond prices at 100 when coupon = yield', () => {
  expect(Number(priceBond(bond, { yield: 0.05, settlementDate: '2024-01-15' }).cleanPrice)).toBeCloseTo(100, 6); });
test('zero-coupon closed form', () => {
  const z = { ...bond, coupon: 0, zeroCoupon: true, frequency: 1, maturityDate: '2029-01-15' };
  expect(Number(priceBond(z, { yield: 0.04, settlementDate: '2024-01-15' }).cleanPrice)).toBeCloseTo(100 / 1.04 ** 5, 6); });
test('ACT/ACT across leap year', () => { expect(yearFraction(new Date('2023-07-01'), new Date('2024-07-01'), 'ACT/ACT').toNumber()).toBeCloseTo(1, 2); });
test('accrued interest 30/360 mid-period', () => {
  expect(Number(priceBond(bond, { yield: 0.05, settlementDate: '2024-04-15' }).accruedInterest)).toBeCloseTo(1.25, 8); });
test('ytm round-trips', () => {
  const p = priceBond(bond, { yield: 0.0637, settlementDate: '2024-03-01' });
  expect(Number(ytm(bond, p.cleanPrice, '2024-03-01'))).toBeCloseTo(0.0637, 9); });
test('deterministic over 1000 runs', () => {
  const h = new Set(); for (let i = 0; i < 1000; i++) h.add(crypto.createHash('sha256').update(JSON.stringify(priceBond(bond, { yield: 0.06, settlementDate: '2024-03-01' }))).digest('hex'));
  expect(h.size).toBe(1); });
