const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../prototype/simulation.js');

test('valuation multiplies total five-cycle profit by the consistency of earnings', () => {
  const s = S.create();
  for (let wins = 1; wins <= 5; wins++) {
    s.profitHistory = Array(wins).fill(30).concat(Array(5 - wins).fill(-5));
    const profit = wins * 30 - (5 - wins) * 5;
    const multiple = [5, 7.5, 10, 12.5, 15][wins - 1];
    assert.deepEqual(S.valuation(s), { profit, multiple, preMoney: profit * multiple, missing: 0 });
  }
});

test('only five settled results enter the window, including losses and break-even cycles', () => {
  const s = S.create();
  assert.ok(S.commission(s).ok);
  S.closeCycle(s);
  const first = s.last.profit;
  assert.ok(S.build(s, 'relay', 43, 30).ok);
  for (let i = 0; i < 4; i++) S.closeCycle(s);
  assert.deepEqual(s.profitHistory, [first, 0, -1, -1, -1]);
  S.closeCycle(s);
  assert.deepEqual(s.profitHistory, [0, -1, -1, -1, -1]);
  s.stage = 2;
  s.last.productSales = 1;
  for (const history of [[1, 2, 3, 4], [1, 0, -1, 0, 0], s.profitHistory]) {
    s.profitHistory = history;
    assert.equal(S.makePitch(s).ok, false);
    assert.equal(s.pitch, null);
  }
});

test('both offers use the quoted pre-money valuation and dilute existing owners on acceptance', () => {
  const s = S.create();
  Object.assign(s, { stage: 3, founder: 80, profitHistory: [40, -20, 20, 30, 30], last: { productSales: 2, profit: 30 } });
  assert.ok(S.makePitch(s).ok);
  for (const o of s.pitch) {
    assert.equal(o.preMoney, 1250);
    assert.equal(o.share, 100 * o.cash / (1250 + o.cash));
  }
  assert.ok(s.pitch[1].share > s.pitch[0].share);
  S.closeCycle(s);
  const saved = S.restore(JSON.parse(JSON.stringify(s)));
  const offer = saved.pitch[1], bank = saved.bank;
  assert.notEqual(S.valuation(saved).preMoney, offer.preMoney);
  assert.ok(S.takePitch(saved, 1).ok);
  assert.equal(saved.bank, bank + offer.cash);
  assert.ok(Math.abs(saved.founder - 80 * 1250 / (1250 + offer.cash)) < 1e-10);
  assert.deepEqual(saved.profitHistory, s.profitHistory);
  assert.equal(S.takePitch(saved, 1).ok, false);
});

test('older saves recover consecutive settlement records and preserve outstanding terms', () => {
  const s = S.create();
  S.commission(s); S.closeCycle(s); S.build(s, 'relay', 43, 30);
  for (let i = 0; i < 5; i++) S.closeCycle(s);
  const expected = [...s.profitHistory];
  delete s.profitHistory;
  s.pitch = [{ name: 'Patient capital', cash: 300, share: 20 }];
  const restored = S.restore(structuredClone(s));
  assert.deepEqual(restored.profitHistory, expected);
  assert.ok(S.takePitch(restored, 0).ok);
  assert.equal(restored.founder, 80);
  s.logs = s.logs.filter(e => e.cycle !== s.cycle - 3);
  assert.deepEqual(S.restore(s).profitHistory, expected.slice(-2));
});
