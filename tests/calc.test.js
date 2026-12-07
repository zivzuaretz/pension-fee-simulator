const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../calc.js');

const near = (actual, expected, msg) =>
  assert.ok(Math.abs(actual - expected) < 1e-6, `${msg || ''} expected ${expected}, got ${actual}`);
const names = { a: 'אופציה א׳', b: 'אופציה ב׳' };
const run = (salary, balance, ad, ab, bd, bb) =>
  C.compare({ salary, balance, a: { depositFee: ad, balanceFee: ab }, b: { depositFee: bd, balanceFee: bb } });

test('הפקדה חודשית ושנתית', () => {
  const d = C.deposits(10000);
  near(d.monthly, 2083);
  near(d.annual, 24996);
});

test('צבירה אפסית – עדיין נגבים דמי ניהול מצבירה על ההפקדות', () => {
  const r = run(10000, 0, 1.5, 0.2, 1, 0.22);
  near(r.a.fromDeposit, 374.94);
  near(r.a.fromBalance, 24.996);
  near(r.a.total, 399.936);
  near(r.b.total, 249.96 + 27.4956);
  assert.equal(r.winner, 'b');
  near(r.saving, 399.936 - 277.4556);
  near(r.savingPercent, ((399.936 - 277.4556) / 399.936) * 100);
  assert.equal(r.breakEven.above, 'a'); // לא רלוונטי מתחתיה: ב׳ זולה יותר
  assert.equal(r.breakEven.below, 'b');
});

test('צבירה גבוהה', () => {
  const r = run(30000, 5000000, 1, 0.22, 2, 0.15);
  near(r.a.total, 749.88 + (5000000 + 37494) * 0.0022);
  near(r.b.total, 1499.76 + (5000000 + 37494) * 0.0015);
  assert.equal(r.winner, 'b');
  assert.match(C.insight(r, names), /למרות שדמי הניהול מההפקדה/);
});

test('שכר אפסי – רק צבירה משפיעה, אין נקודת איזון חיובית', () => {
  const r = run(0, 200000, 1, 0.3, 2, 0.2);
  near(r.a.total, 600);
  near(r.b.total, 400);
  assert.equal(r.winner, 'b');
  assert.equal(r.breakEven, null);
  assert.match(C.insight(r, names), /ללא הפקדות שוטפות/);
});

test('דמי ניהול אפסיים – ללא חלוקה באפס', () => {
  const r = run(15000, 100000, 0, 0, 0, 0);
  assert.equal(r.a.total, 0);
  assert.equal(r.winner, null);
  assert.equal(r.savingPercent, 0);
  assert.equal(r.breakEven, null);
  const one = run(15000, 100000, 0, 0, 1, 0.1);
  assert.equal(one.winner, 'a');
  near(one.savingPercent, 100);
});

test('הכול אפס', () => {
  const r = run(0, 0, 1, 0.2, 2, 0.1);
  assert.equal(r.winner, null);
  assert.equal(r.savingPercent, 0);
});

test('הצעות זהות', () => {
  const r = run(20000, 300000, 1.5, 0.15, 1.5, 0.15);
  assert.equal(r.winner, null);
  assert.equal(r.saving, 0);
  assert.equal(r.breakEven, null);
  assert.match(C.insight(r, names), /אותם שיעורי/);
});

test('בנקודת האיזון העלויות זהות, ומעליה/מתחתיה הכיוון נכון', () => {
  const fees = [1, 0.22, 2, 0.15];
  const { breakEven: be } = run(20000, 0, ...fees);
  assert.ok(be.value > 0);
  assert.equal(run(20000, be.value, ...fees).winner, null);
  assert.equal(run(20000, be.value + 1000, ...fees).winner, be.above);
  assert.equal(run(20000, be.value - 1000, ...fees).winner, be.below);
  // החלפת הסדר הופכת את הכיוון
  const swapped = run(20000, 0, 2, 0.15, 1, 0.22).breakEven;
  near(swapped.value, be.value);
  assert.equal(swapped.above, 'a');
});

test('פענוח קלט', () => {
  assert.equal(C.parseNumber('', {}), null);
  assert.equal(C.parseNumber('12,500', { thousands: true }), 12500);
  assert.equal(C.parseNumber('0,15'), 0.15);
  assert.equal(C.parseNumber('.5'), 0.5);
  assert.equal(C.parseNumber('-3'), -3);
  assert.ok(Number.isNaN(C.parseNumber('abc')));
  assert.ok(Number.isNaN(C.parseNumber('1.2.3')));
});
