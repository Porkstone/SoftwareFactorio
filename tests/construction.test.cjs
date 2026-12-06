const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../prototype/simulation.js');

function fundedYard() {
  const s = S.create(42);
  Object.assign(s, { bank: 5000, stage: 5, nextEvent: 100 });
  return s;
}

test('each facility reserves its footprint and opens only after its quoted lead time', () => {
  const schedule = { relay: 1, vps: 2, lab: 3, studio: 4, rack: 6, datacenter: 9 };
  for (const [type, cycles] of Object.entries(schedule)) {
    let s = fundedYard();
    const spec = S.TYPES[type];
    assert.equal(S.buildCycles(type), cycles);
    assert.ok(S.build(s, type, 43, 30).ok);
    assert.equal(s.bank, 5000 - spec.price);
    assert.equal(S.build(s, type, 43, 30).ok, false);
    for (let left = cycles; left > 0; left--) {
      s = S.restore(JSON.parse(JSON.stringify(s)));
      assert.equal(S.objectAt(s, 43, 30).buildLeft, left);
      assert.deepEqual(S.stats(s), S.stats(fundedYard()));
      if (type === 'datacenter') assert.equal(S.sign(s, 'hosting').ok, false);
      S.closeCycle(s);
      assert.equal(s.expense, 0);
    }
    assert.ok(S.network(s).online.has(1));
    if (type === 'datacenter') assert.ok(S.sign(s, 'hosting').ok);
    S.closeCycle(s);
    assert.equal(s.expense, spec.bill);
  }
});

test('software and multiple sites progress in parallel; dismantled sites stay cancelled', () => {
  const s = fundedYard();
  assert.ok(S.commission(s).ok);
  assert.ok(S.build(s, 'lab', 43, 30).ok);
  assert.ok(S.build(s, 'studio', 40, 26).ok);
  S.closeCycle(s);
  assert.ok(s.firstSale);
  assert.equal(s.buildings[1].buildLeft, 2);
  assert.equal(s.buildings[2].buildLeft, 3);
  assert.equal(S.rotate(s, 1, 1).ok, false);
  assert.equal(S.remove(s, 1).ok, false);
  s.player = { x: 42.5, y: 30.5 };
  assert.ok(S.rotate(s, 1, 1).ok);
  assert.equal(s.buildings[1].buildLeft, 2);
  assert.ok(S.remove(s, 1).ok);
  for (let i = 0; i < 3; i++) S.closeCycle(s);
  assert.equal(S.stats(s).studios, 1);
  assert.equal(S.stats(s).labs, 0);
  assert.equal(S.objectAt(s, 43, 30), undefined);
});

test('an unfinished relay cannot connect equipment from an older save', () => {
  const s = fundedYard();
  s.buildings.push({ id: s.nextId++, type: 'vps', x: 48, y: 29, rotation: 0 });
  S.restore(s);
  assert.ok(S.build(s, 'relay', 45, 29).ok);
  assert.equal(S.stats(s).vps, 0);
  assert.equal(S.stats(s).bills, S.TYPES.vps.bill);
  S.closeCycle(s);
  assert.equal(s.expense, S.TYPES.vps.bill);
  assert.equal(S.stats(s).vps, S.TYPES.vps.cpu);
});
