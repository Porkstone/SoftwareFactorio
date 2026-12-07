const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../prototype/simulation');

const type = 'robotfactory';
function company() {
  return Object.assign(S.create(42), {bank: 100_000_000, stage: 2, nextEvent: 10_000});
}

test('factory access uses valuation, includes exactly $100M and survives a down round and reload', () => {
  let s = company();
  s.campaign.lastRoundValue = 99_999_999;
  s.pitch = [{cash: 1_000_000, preMoney: 99_000_000, share: 1}];
  assert.match(S.build(s, type, 36, 28).message, /\$100M/);
  assert.equal(s.bank, 100_000_000);
  assert.ok(S.takePitch(s, 0).ok);
  assert.equal(S.buildLock(s, type), '');
  s.campaign.lastRoundValue = 90_000_000;
  s = S.restore(JSON.parse(JSON.stringify(s)));
  assert.equal(S.buildLock(s, type), '');
  const old = company();
  old.campaign.lastRoundValue = 100_000_000;
  assert.equal(S.buildLock(S.restore(old), type), '');
});

test('an independently profitable company permanently unlocks manufacturing at the five-cycle threshold', () => {
  const s = company();
  s.profitHistory = [19_999_999, 0, 0, 0];
  S.closeCycle(s);
  assert.notEqual(S.buildLock(s, type), '');
  s.profitHistory = [20_000_000, 0, 0, 0];
  S.closeCycle(s);
  assert.equal(S.valuation(s).preMoney, 100_000_000);
  S.closeCycle(s);
  assert.equal(S.valuation(s).preMoney, null);
  assert.equal(S.buildLock(S.restore(s), type), '');
  assert.equal(S.Campaign.dealsOpen(s.campaign), false);
});

test('a factory pays once to build and ships one robot per online operating cycle', () => {
  let s = company();
  s.campaign.lastRoundValue = 100_000_000;
  const spec = S.TYPES[type];
  s.bank = spec.price - 1;
  assert.equal(S.build(s, type, 36, 28).ok, false);
  s.bank = spec.price;
  assert.ok(S.build(s, type, 36, 28).ok);
  assert.equal(s.bank, 0);
  for (let i = 0; i < 27; i++) S.closeCycle(s);
  assert.equal(s.buildings.at(-1).buildLeft, 0);
  assert.equal(s.bank, 0);
  S.closeCycle(s);
  assert.equal(s.income, spec.unitPrice);
  assert.equal(s.expense, spec.bill);
  assert.equal(s.bank, spec.unitPrice - spec.bill);
  s = S.restore(JSON.parse(JSON.stringify(s)));
  const factory = s.buildings.at(-1);
  factory.x = 72;
  S.closeCycle(s);
  assert.equal(factory.shipped, 1);
  assert.equal(s.income, 0);
  assert.equal(s.expense, spec.bill);
  factory.x = 36;
  S.closeCycle(s);
  assert.equal(factory.shipped, 2);
  assert.equal(s.last.rows.find(r => r.name === 'Humanoid robot sales').value, spec.unitPrice);
});
