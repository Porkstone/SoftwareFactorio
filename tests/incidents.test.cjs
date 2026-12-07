const assert = require('node:assert/strict');
const test = require('node:test');
const S = require('../prototype/simulation');

function incident() {
  const s = S.create(42);
  s.incident = { id: 'flood', resolution: null };
  s.bank = 100;
  return s;
}

test('incident access uses the distance from the avatar to the nearest office edge', () => {
  const s = incident(), office = s.buildings[0], { w, h } = S.dimensions('office'), r = S.officeResponseRange;
  for (const [dx, dy] of [[-r, 1], [w+r, 1], [1, -r], [1, h+r], [-1, -1]]) {
    s.player = { x: office.x + dx, y: office.y + dy };
    assert.equal(S.nearOffice(s), true);
  }
  s.player = { x: office.x - r, y: office.y - r };
  assert.equal(S.nearOffice(s), false);
});

test('both responses require the avatar at the office, including after reload', () => {
  for (const mitigate of [true, false]) {
    const s = incident(), { x, y } = s.buildings[0];
    s.player = { x: x + 8, y };
    const loaded = S.restore(JSON.parse(JSON.stringify(s)));
    assert.equal(S.resolve(loaded, mitigate).ok, false);
    assert.equal(loaded.bank, 100);
    assert.deepEqual(loaded.incident, s.incident);
    assert.deepEqual(loaded.logs, s.logs);
    loaded.player = { x: x - .5, y };
    assert.equal(S.resolve(loaded, mitigate).ok, true);
    assert.equal(loaded.incident.resolution, mitigate ? 'mitigated' : 'accepted');
    assert.equal(S.resolve(loaded, mitigate).ok, false);
    assert.equal(loaded.bank, mitigate ? 100 - S.EVENTS.flood.cost : 100);
  }
});

test('an unattended incident still settles when the avatar is away', () => {
  const s = incident();
  s.player = { x: 60, y: 40 };
  S.closeCycle(s);
  assert.equal(s.incident, null);
  assert.equal(s.bank, 100);
});

test('new incident fees scale with the higher of the last market cap and the five-cycle valuation', () => {
  const floodFee = S.EVENTS.flood.cost;
  const reports = [
    { marketCap: 90_000, profit: 0, fee: floodFee },
    { marketCap: 1_000_000, profit: 0, fee: 10 * floodFee },
    { marketCap: 100_000_000, profit: 0, fee: 1000 * floodFee },
    { marketCap: 50_000, profit: 20_000, fee: 10 * floodFee },
  ];
  for (const { marketCap, profit, fee } of reports) {
    const s = S.create(42);
    Object.assign(s, { stage: 2, nextEvent: 2, profitHistory: Array(4).fill(profit) });
    s.campaign.lastRoundValue = marketCap;
    S.closeCycle(s);
    assert.equal(s.incident.id, 'flood');
    assert.equal(S.incidentFee(s), fee);
  }
});

test('the quoted fee survives valuation changes and reload and is prepaid once', () => {
  let s = S.create(42);
  Object.assign(s, { stage: 2, nextEvent: 2 });
  s.campaign.lastRoundValue = 1_000_000;
  S.closeCycle(s);
  const fee = S.incidentFee(s);
  s.campaign.lastRoundValue = 10_000_000;
  s.bank = fee - 1;
  assert.equal(S.resolve(s, true).ok, false);
  assert.equal(s.bank, fee - 1);
  assert.equal(s.incident.resolution, null);
  s.bank++;
  assert.equal(S.incidentFee(s), fee);
  assert.ok(S.resolve(s, true).ok);
  s = S.restore(JSON.parse(JSON.stringify(s)));
  assert.equal(S.resolve(s, true).ok, false);
  assert.equal(S.incidentFee(s), fee);
  S.closeCycle(s);
  assert.equal(s.bank, 0);
  assert.equal(s.last.profit, -fee);
  assert.equal(s.last.rows.find(r => r.detail === 'Prepaid mitigation').value, -fee);
});
