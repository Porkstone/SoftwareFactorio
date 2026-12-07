const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../prototype/simulation');

test('sports car purchase requires an office visit, sufficient cash and a valuation over $100M', () => {
  const s = S.create(7), price = S.SPORTS_CAR.price;
  s.bank = price * 2;
  s.campaign.lastRoundValue = 100_000_000;
  assert.equal(S.buySportsCar(s).ok, false);
  assert.equal(s.bank, price * 2);
  s.campaign.lastRoundValue++;
  s.player = {x: 60, y: 33};
  assert.equal(S.buySportsCar(s).ok, false);
  s.player = {x: 40.5, y: 31.5};
  s.bank = price - 1;
  assert.equal(S.buySportsCar(s).ok, false);
  s.bank = price * 2;
  assert.ok(S.buySportsCar(s).ok);
  assert.equal(s.bank, price);
  assert.equal(s.sportsCar, 'driving');
  assert.equal(S.buySportsCar(s).ok, false);
  assert.equal(s.bank, price);
});

test('the five-cycle valuation also qualifies and the purchased car survives a reload', () => {
  const s = S.create(12);
  s.bank = S.SPORTS_CAR.price;
  s.profitHistory = Array(5).fill(1_400_000);
  assert.equal(S.valuation(s).preMoney, 105_000_000);
  assert.ok(S.buySportsCar(s).ok);
  s.sportsCar = 'walking';
  s.profitHistory = [];
  const restored = S.restore(JSON.parse(JSON.stringify(s)));
  assert.equal(restored.sportsCar, 'walking');
  assert.equal(S.create().sportsCar, undefined);
});
