const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const S = require('../prototype/simulation');
const Visits = require('../prototype/visits');

test('the expanded world preserves every terrain tile of a v0.15 factory', () => {
  const original = createHash('sha256');
  for (let y = 0; y < 62; y++) {
    for (let x = 0; x < 86; x++) original.update(S.terrain(x, y) + '\n');
  }
  assert.equal(original.digest('hex'), 'd83dfba9267ca650ef4bacb49460817145a6e10054deef41c82487ba773e5e16');
  assert.equal(S.terrain(159, 111), 'grass');
  assert.equal(S.terrain(160, 111), 'edge');
  assert.equal(S.terrain(159, 112), 'edge');
});

test('relays on the west bridge connect a facility on the opposite bank', () => {
  const s = Object.assign(S.create(6), {bank: 5000});
  for (const x of [36, 32, 28, 24, 20, 16, 12, 8]) {
    s.player = {x: x + 1.5, y: 30.5};
    const bridge = S.terrain(x, 29) === 'bridge';
    if (bridge) assert.equal(S.placement(s, 'vps', x, 29, 0).ok, false);
    assert.equal(S.build(s, 'relay', x, 29).ok, true);
    S.closeCycle(s);
    const relay = s.buildings.at(-1);
    assert.ok(S.network(s).online.has(relay.id));
    if (bridge) assert.ok(S.rotate(s, relay.id, 1).ok);
  }
  assert.ok(S.build(s, 'vps', 6, 28).ok);
  S.closeCycle(s); S.closeCycle(s);
  assert.ok(S.network(s).online.has(s.buildings.at(-1).id));
});

test('early prospects stay local and executives can reach all three outlying markets', () => {
  const s = S.create(42);
  for (let n = 0; n < 12; n++) {
    s.cycle += 5;
    S.Market.spawn(s, (x, y) => S.Geography.buildable('vps', x, y) && !S.objectAt(s, x, y));
  }
  assert.ok(s.market.businesses.slice(0, 3).every(b => Math.hypot(b.x - 41, b.y - 30) < 12));
  const remote = [3, 7, 11].map(i => s.market.businesses[i]);
  assert.deepEqual(remote.map(b => S.Geography.districtName(b.x, b.y)), S.Geography.districts.map(d => d.name));
  s.market.sales = 1;
  for (const b of remote) {
    assert.ok(b.seats >= 8 && b.seats <= 12);
    s.market.campaign = {targets: [b.id], leads: [b.id]};
    const visits = Visits.create();
    visits.sync(s); visits.update(0);
    const worker = visits.crew[0];
    assert.equal(worker.shop.id, b.id);
    for (const tile of worker.path) assert.ok(S.Geography.walkable(tile % S.WIDTH, Math.floor(tile / S.WIDTH)));
    visits.update((worker.path.length - 1) / 2.8 + 1);
    assert.ok(worker.meeting);
  }
});
