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

test('all four stations supply equal daylight power; their reputation impacts demand only while connected', () => {
  const penalties = { coal: 15, gas: 8, nuclear: 3, solar: 0 };
  for (const [type, penalty] of Object.entries(penalties)) {
    const s = yard();
    place(s, 'datacenter', 43, 28);
    const second = place(s, 'datacenter', 43, 31);
    const relay = place(s, 'relay', 37, 28);
    const plant = place(s, type, 34, 28);
    finish(s, plant); finish(s, second);
    if (s.cycle % 3 === 0) S.closeCycle(s);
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

test('solar expansions lose nighttime power until completed, connected storage charges in daylight', () => {
  let s = yard();
  for (const [type, x, y] of [['datacenter',43,28], ['datacenter',43,31], ['solar',40,26]]) {
    s.buildings.push({id:s.nextId++, type, x, y, rotation:0});
  }
  const expansion = s.buildings[2].id;
  s.cycle = 3;
  assert.ok(S.network(s).grid.needsStorage.has(expansion));
  assert.equal(S.stats(s).dc, 320);
  const storage = place(s, 'storage', 37, 28);
  assert.equal(S.network(s).grid.storage, 0);
  finish(s, storage);
  assert.equal(S.network(s).grid.charged, 0);
  while (!S.network(s).grid.night) S.closeCycle(s);
  const charged = S.network(s).grid.charged;
  assert.equal(charged, 1);
  s = S.restore(JSON.parse(JSON.stringify(s)));
  assert.equal(S.stats(s).dc, 640);
  const battery = s.buildings.at(-1);
  battery.x = 72;
  assert.equal(S.stats(s).dc, 320);
  battery.x = 37;
  assert.equal(S.network(s).grid.charged, 1);
  S.closeCycle(s);
  assert.equal(battery.charged, false);
  assert.equal(S.stats(s).dc, 640);
  S.closeCycle(s);
  assert.equal(battery.charged, true);
});

test('night service uses firm capacity first and spends one stored charge per remaining solar load', () => {
  const s = yard();
  for (const [type, x, y] of [['datacenter',43,28], ['datacenter',43,31], ['datacenter',37,28],
    ['gas',40,26], ['solar',43,26], ['storage',37,30]]) {
    s.buildings.push({id:s.nextId++, type, x, y, rotation:0});
  }
  s.cycle = 3;
  assert.deepEqual([...S.network(s).grid.needsStorage], [3]);
  s.buildings.at(-1).charged = true;
  assert.equal(S.stats(s).dc, 960);
  s.buildings[3].x = 78;
  S.closeCycle(s);
  assert.ok(s.buildings.at(-1).charged);
  assert.equal(S.TYPES.solar.price, 5200);
});
