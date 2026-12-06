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

test('office renovations are local, paid once, stay operational, and survive reload', () => {
  let s = S.create(42);
  delete s.buildings[0].level;
  s = S.restore(s);
  assert.equal(s.buildings[0].level, 0);
  assert.equal(S.upgradeOffice(s).ok, false);
  s.bank = 10000;
  s.player.x += 20;
  assert.equal(S.upgradeOffice(s).ok, false);
  assert.equal(s.bank, 10000);
  s.player.x -= 20;
  for (const [index, tier] of S.OFFICE_TIERS.entries()) {
    if (!index) continue;
    const bank = s.bank;
    assert.ok(S.upgradeOffice(s).ok);
    assert.equal(S.upgradeOffice(s).ok, false);
    assert.equal(s.bank, bank - tier.cost);
    for (let i = 0; i < tier.cycles; i++) {
      s = S.restore(JSON.parse(JSON.stringify(s)));
      assert.equal(s.buildings[0].level, index - 1);
      assert.equal(s.buildings[0].renovationLeft, tier.cycles - i);
      assert.ok(S.network(s).online.has(0));
      S.closeCycle(s);
    }
    assert.equal(s.buildings[0].level, index);
  }
  assert.equal(S.upgradeOffice(s).ok, false);
});

test('better offices improve new quotes, preserve signed terms and offer larger rounds even at 15×', () => {
  const s = Object.assign(S.create(41), { stage:3, bank:5000, profitHistory:[40,-20,20,30,30], last:{productSales:2, profit:30} });
  assert.ok(S.makePitch(s).ok);
  const initial = structuredClone(s.pitch);
  assert.equal(initial.length, 2);
  assert.ok(S.upgradeOffice(s).ok);
  S.closeCycle(s); S.closeCycle(s);
  assert.deepEqual(s.pitch, initial);
  s.pitch = null;
  s.profitHistory = [40,-20,20,30,30]; s.last = {productSales:2, profit:30};
  for (let level = 1; level < S.OFFICE_TIERS.length; level++) {
    s.buildings[0].level = level;
    assert.ok(S.makePitch(s).ok);
    const [patient, expansion, syndicate] = s.pitch;
    assert.equal(patient.cash, initial[0].cash);
    assert.equal(patient.preMoney, (12.5 + Math.min(level, 2.5)) * 100);
    assert.ok(patient.share < initial[0].share);
    assert.equal(syndicate.cash, Math.round(expansion.cash * (1 + level * .25)));
    assert.equal(syndicate.share, 100 * syndicate.cash / (syndicate.preMoney + syndicate.cash));
    s.pitch = null;
  }
  s.profitHistory = [20,20,20,20,20];
  assert.equal(S.valuation(s).multiple, 15);
  assert.ok(S.makePitch(s).ok);
  const offer = s.pitch[2], bank = s.bank;
  assert.ok(S.takePitch(s, 2).ok);
  assert.equal(s.bank, bank + offer.cash);
  assert.equal(s.campaign.lastRoundValue, offer.preMoney + offer.cash);
});
