const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../prototype/simulation.js');

function regionalSave() {
  const s = S.create(4);
  Object.assign(s, { version: 2, complete: true, stage: 5, completed: [1, 2, 3, 4, 5], bank: 15000,
    fulfilled: ['reliability', 'hosting'], nextEvent: 1e6, firstSale: true });
  delete s.campaign;
  s.products.status = { status: 'live', tier: 2, release: 1, policy: 'manual', launchedAt: 1 };
  // Connected sites on opposite sides of the starter office, as in an existing yard.
  for (const [type, x] of [['relay', 37], ['datacenter', 33], ['datacenter', 43], ['relay', 46], ['relay', 50], ['datacenter', 52]]) {
    s.buildings.push({ id: s.nextId++, type, x, y: 28, rotation: 0 });
  }
  for (const x of [40, 44]) s.buildings.push({ id: s.nextId++, type: 'solar', x, y: 26, rotation: 0 });
  for (const x of [40, 44]) s.buildings.push({ id: s.nextId++, type: 'storage', x, y: 30, rotation: 0 });
  return S.restore(s);
}

function order(s, action, arg) {
  const result = S.campaignOrder(s, action, arg);
  assert.ok(result.ok, result.message);
}

function tick(s, times = 1) {
  for (let i = 0; i < times; i++) {
    const bank = s.bank;
    const prepaid = s.incident?.resolution === 'mitigated' ? S.EVENTS[s.incident.id].cost : 0;
    S.closeCycle(s);
    assert.equal(s.bank - bank, s.last.profit + prepaid);
  }
}

function orbitalSave() {
  const s = regionalSave();
  S.closeCycle(s);
  order(s, 'reserve'); order(s, 'routing'); order(s, 'drill');
  tick(s, 4);
  assert.equal(s.stage, 8);
  return s;
}

test('v0.4 completion opens Regional Cloud; two sites in one region cannot satisfy a drill', () => {
  const s = regionalSave();
  assert.equal(s.complete, false);
  assert.equal(s.stage, 6);
  assert.equal(s.bank, 15000);
  for (const b of s.buildings.filter(b => b.type === 'datacenter')) b.x = 43;
  tick(s);
  assert.equal(S.campaignOrder(s, 'reserve').ok, false);
  assert.ok(!s.campaign.achievements.includes('Second Region'));
});

test('regional drill needs standby and the hyperscale streak breaks when a third region goes offline', () => {
  const s = regionalSave();
  tick(s);
  order(s, 'reserve'); order(s, 'drill'); tick(s);
  assert.equal(s.stage, 6);
  order(s, 'routing'); order(s, 'drill'); tick(s);
  assert.equal(s.stage, 7);
  tick(s, 2);
  assert.equal(s.campaign.cloudRun, 2);
  const relay = s.buildings.find(b => b.x === 50);
  relay.y = 50; tick(s);
  assert.equal(s.campaign.cloudRun, 0);
  relay.y = 28; tick(s, 3);
  assert.equal(s.stage, 8);
});

test('research, flight hardware, launch windows and orbital-only profit gate campaign completion', () => {
  let s = orbitalSave();
  assert.equal(S.campaignOrder(s, 'mission', 'launch').ok, false);
  for (const id of Object.keys(S.Campaign.research)) {
    order(s, 'research', id);
    assert.equal(S.campaignOrder(s, 'research', id).ok, false);
    while (s.job) tick(s);
  }
  assert.ok(S.build(s, 'launchpad', 37, 24).ok);
  order(s, 'mission', 'test'); tick(s, 2);
  order(s, 'mission', 'build'); tick(s, 4);
  while (s.buildings.at(-1).buildLeft) tick(s);
  order(s, 'mission', 'launch');
  s.incident = { id: 'window', resolution: 'accepted' };
  tick(s);
  assert.equal(s.campaign.mission.left, 3);
  s = S.restore(JSON.parse(JSON.stringify(s)));
  tick(s, 4);
  assert.equal(s.campaign.pilot, true);
  assert.equal(s.campaign.orbitRun, 0);
  order(s, 'customer'); order(s, 'fallback'); tick(s, 2);
  s.incident = { id: 'link', resolution: null };
  tick(s);
  assert.ok(s.campaign.achievements.includes('Ground Control'));
  assert.equal(s.campaign.orbitRun, 0);
  assert.equal(s.complete, false);
  tick(s, 3);
  assert.equal(s.complete, true);
  assert.ok(s.campaign.reserve > 0);
  assert.ok(s.campaign.achievements.includes('Through the Shadow'));
  assert.deepEqual(s.completed, [1, 2, 3, 4, 5, 6, 7, 8]);
  order(s, 'mission', 'build'); tick(s, 4); order(s, 'mission', 'survey'); tick(s, 3);
  assert.equal(s.campaign.modules, 2);
  assert.equal(s.campaign.survey, 1);
});

test('a bootstrapped fleet can earn a billion-dollar valuation, close three rounds and IPO', () => {
  const s = orbitalSave();
  tick(s, 5);
  for (let tier = 0; tier < 4; tier++) {
    for (let i = 0; i < 20 && s.bank < 12000 * s.campaign.fleet; i++) tick(s);
    order(s, 'fleet');
    while (s.campaign.expansion) tick(s);
    tick(s, 5);
    assert.ok(S.makePitch(s).ok);
    assert.ok(S.takePitch(s, 0).ok);
  }
  assert.ok(s.campaign.lastRoundValue > 1e9);
  const cap = s.campaign.lastRoundValue;
  s.campaign.lastRoundValue = 1e9;
  assert.equal(S.campaignOrder(s, 'ipo', '10').ok, false);
  s.campaign.lastRoundValue = cap;
  const bank = s.bank, founder = s.founder, history = [...s.profitHistory];
  order(s, 'ipo', '10');
  assert.equal(s.bank, bank + Math.round(cap / 9) - 1e6);
  assert.equal(s.founder, founder * .9);
  assert.deepEqual(s.profitHistory, history);
  assert.equal(S.campaignOrder(s, 'ipo', '20').ok, false);
  assert.equal(S.makePitch(s).ok, false);
  tick(s);
  assert.ok(s.expense >= 100000);
});

test('a launch cue occurs once when the module reaches orbit after any missed window', () => {
  const s = orbitalSave();
  s.campaign.tested = true;
  assert.ok(S.build(s, 'launchpad', 37, 24).ok);
  tick(s, S.buildCycles('launchpad'));
  for (const payload of ['launch', 'survey']) {
    order(s, 'mission', 'build');
    for (let i=0;i<4;i++) assert.equal(S.closeCycle(s).launchedPayload, undefined);
    order(s, 'mission', payload);
    tick(s, 2);
    s.incident = {id:'window', resolution:null};
    assert.equal(S.closeCycle(s).launchedPayload, undefined);
    assert.equal(s.campaign.mission.left, 1);
    assert.equal(S.closeCycle(s).launchedPayload, payload);
    assert.equal(S.closeCycle(s).launchedPayload, undefined);
  }
});

test('both payloads require a completed connected pad; booked flights resume without spending twice', () => {
  for (const payload of ['launch', 'survey']) {
    let s = orbitalSave();
    s.campaign.hangar = 1;
    function blocked(reason) {
      const bank = s.bank;
      const result = S.campaignOrder(s, 'mission', payload);
      assert.equal(result.ok, false);
      assert.match(result.message, reason);
      assert.equal(s.bank, bank);
      assert.equal(s.campaign.hangar, 1);
      assert.equal(s.campaign.mission, null);
    }
    blocked(/Build a launch pad/);
    assert.ok(S.build(s, 'launchpad', 37, 24).ok);
    blocked(/under construction/);
    tick(s, S.buildCycles('launchpad'));
    const pad = s.buildings.at(-1);
    pad.x = 70;
    blocked(/Connect a completed/);
    pad.x = 37;
    const bank = s.bank;
    order(s, 'mission', payload);
    assert.equal(s.bank, bank - S.Campaign.missions[payload].cost);
    assert.equal(s.campaign.hangar, 0);
    tick(s);
    s.buildings.pop();
    s = S.restore(JSON.parse(JSON.stringify(s)));
    const remaining = s.campaign.mission.left;
    assert.equal(S.closeCycle(s).launchedPayload, undefined);
    assert.equal(s.campaign.mission.left, remaining);
    assert.equal(s.campaign.modules, 0);
    assert.ok(S.build(s, 'launchpad', 37, 24).ok);
    tick(s, S.buildCycles('launchpad'));
    assert.equal(s.campaign.mission.left, remaining);
    tick(s, remaining - 1);
    assert.equal(S.closeCycle(s).launchedPayload, payload);
    assert.equal(s.campaign.modules, 1);
  }
});
