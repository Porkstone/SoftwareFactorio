const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../prototype/simulation');

function buyer() {
  const s = Object.assign(S.create(42), { stage: 7, bank: 8_000_000, founder: 74, nextEvent: 1000 });
  s.campaign.lastRoundValue = S.Campaign.dealThreshold;
  return s;
}

test('only a closed round at or above $100 million unlocks deals, including in older saves', () => {
  const s = buyer();
  s.campaign.lastRoundValue--;
  s.profitHistory = Array(5).fill(1e7);
  assert.equal(S.campaignOrder(s, 'merge', 'harbor').ok, false);
  s.pitch = [{cash: 1_000_000, preMoney: 99_000_000, share: 1}];
  assert.ok(S.takePitch(s, 0).ok);
  assert.ok(S.Campaign.dealsOpen(s.campaign));
  assert.ok(s.campaign.achievements.includes('Deal Room Open'));
  const older = buyer();
  delete older.campaign.acquired;
  delete older.campaign.integration;
  S.restore(older);
  assert.ok(S.campaignOrder(older, 'merge', 'kiln').ok);
});

test('acquisition charges once, integrates across a reload and settles operating profit', () => {
  let s = buyer();
  const { price, cycles, revenue, costs } = S.Campaign.targets[0];
  s.bank = price - 1;
  assert.equal(S.campaignOrder(s, 'acquire', 'harbor').ok, false);
  s.bank = price;
  assert.ok(S.campaignOrder(s, 'acquire', 'harbor').ok);
  assert.equal(s.bank, 0);
  assert.equal(s.founder, 74);
  assert.equal(S.campaignOrder(s, 'merge', 'kiln').ok, false);
  for (let i = 0; i < cycles; i++) {
    S.closeCycle(s);
    s = S.restore(JSON.parse(JSON.stringify(s)));
    assert.equal(s.bank, 0);
  }
  assert.equal(s.campaign.integration, null);
  assert.equal(S.campaignOrder(s, 'merge', 'harbor').ok, false);
  S.closeCycle(s);
  assert.equal(s.income, revenue);
  assert.equal(s.expense, costs);
  assert.equal(s.profitHistory.at(-1), revenue - costs);
  assert.equal(s.bank, revenue - costs);
});

test('stock merger dilutes once, retains cash and adds engineering capacity after integration, including after IPO', () => {
  const s = buyer();
  s.campaign.listed = true;
  const target = S.Campaign.targets[1];
  const dev = S.stats(s).dev;
  assert.ok(S.campaignOrder(s, 'merge', 'kiln').ok);
  assert.equal(s.bank, 8_000_000);
  const expected = 74 * (1 - target.price / (100_000_000 + target.price));
  assert.equal(s.founder, expected);
  assert.equal(S.stats(s).dev, dev);
  for(let i=0;i<target.cycles;i++) S.closeCycle(s);
  assert.equal(S.stats(s).dev, dev + target.dev);
  assert.equal(s.founder, expected);
});
