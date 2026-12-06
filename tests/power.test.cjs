const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../prototype/simulation.js');

function yard() {
  const s = S.create(42);
  return Object.assign(s, { stage: 6, bank: 100000, nextEvent: 10000 });
}

function place(s, type, x, y) {
  const result = S.build(s, type, x, y);
  assert.ok(result.ok, result.message);
  return s.buildings.at(-1);
}

function finish(s, site) {
  while (site.buildLeft) S.closeCycle(s);
}

test('grid warning and a persistent power gate for each expansion site', () => {
  const s = yard();
  const first = place(s, 'datacenter', 43, 28);
  assert.match(S.build(s, 'datacenter', 43, 31).message, /grid supports just one/);
  const second = s.buildings.at(-1);
  const third = place(s, 'datacenter', 33, 28);
  const relay = place(s, 'relay', 37, 28);
  finish(s, first);
  assert.deepEqual([...S.network(s).grid.unpowered], [second.id, third.id]);
  assert.equal(S.stats(s).dc, 320);
  const gas = place(s, 'gas', 40, 26);
  assert.equal(S.stats(s).dc, 320);
  finish(s, gas);
  assert.equal(S.stats(s).dc, 640);
  const nuclear = place(s, 'nuclear', 37, 31);
  finish(s, nuclear);
  assert.equal(S.stats(s).dc, 960);
  s.player = { x: gas.x - .5, y: gas.y + .5 };
  assert.ok(S.remove(s, gas.id).ok);
  const restored = S.restore(JSON.parse(JSON.stringify(s)));
  assert.deepEqual([...S.network(restored).grid.unpowered], [third.id]);
  assert.ok(!S.Campaign.sites(restored, S.stats(restored).online).includes('West'));
  assert.ok(S.network(restored).online.has(relay.id));
});

test('all four stations supply equal power; their reputation impacts demand only while connected', () => {
  const penalties = { coal: 15, gas: 8, nuclear: 3, solar: 0 };
  for (const [type, penalty] of Object.entries(penalties)) {
    const s = yard();
    place(s, 'datacenter', 43, 28);
    const second = place(s, 'datacenter', 43, 31);
    const relay = place(s, 'relay', 37, 28);
    const plant = place(s, type, 34, 28);
    finish(s, plant); finish(s, second);
    s.products.status = { status: 'live', launchedAt: 1, tier: 2 };
    const expectedDemand = Math.round(S.demand(s, 'status', 100) * (100 - penalty) / 100);
    assert.equal(S.stats(s).reputation, 100 - penalty);
    assert.equal(S.demand(s, 'status'), expectedDemand);
    assert.ok(S.network(s).online.has(second.id));
    s.player = { x: relay.x + .5, y: relay.y + 1.5 };
    assert.ok(S.remove(s, relay.id).ok);
    assert.equal(S.stats(s).reputation, 100);
    assert.ok(S.network(s).grid.unpowered.has(second.id));
  }
  assert.ok(S.STATIONS.every(t => t === 'solar' || S.TYPES[t].price < S.TYPES.solar.price));
});

test('loading a 0.5 yard keeps progress and identifies centers needing power', () => {
  const s = yard();
  place(s, 'datacenter', 43, 28);
  const second = place(s, 'datacenter', 43, 31);
  finish(s, second);
  s.version = 3;
  s.campaign.achievements.push('Second Region');
  const restored = S.restore(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(restored.campaign, s.campaign);
  assert.equal(restored.bank, s.bank);
  assert.ok(S.network(restored).grid.unpowered.has(second.id));
});
