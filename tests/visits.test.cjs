const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../prototype/simulation');
const Visits = require('../prototype/visits');

function yard() {
  const s = Object.assign(S.create(2), { stage: 2, bank: 3000 });
  s.market.businesses = [
    { id: 'client', type: 'business', x: 42, y: 35, product: 'status' },
    { id: 'prospect', type: 'business', x: 45, y: 33, product: null }
  ];
  return s;
}

test('hired staff walk clear tiles, meet customers and prospects, and leave the yard when released', () => {
  const s = yard(), visits = Visits.create(), arrived = new Set();
  s.buildings.push({ id: 1, type: 'rack', x: 41, y: 31, rotation: 1 });
  for (const role of ['advertising', 'sales']) assert.ok(S.staffExecutive(s, role, 1).ok);
  visits.sync(s);
  for (let i = 0; i < 600; i++) {
    visits.update(.05);
    for (const w of visits.crew) {
      const x = Math.floor(w.x), y = Math.floor(w.y);
      assert.ok(!S.objectAt(s, x, y));
      assert.ok(!['rock','water','edge'].includes(S.terrain(x,y)));
      if (w.meeting) {
        assert.equal(Math.abs(w.shop.x - x) + Math.abs(w.shop.y - y), 1);
        arrived.add(w.role + '/' + w.shop.id);
      }
    }
  }
  assert.equal(arrived.size, 4);
  assert.ok(S.staffExecutive(s, 'sales', -1).ok);
  visits.sync(s); assert.deepEqual(visits.crew.map(w => w.role), ['advertising']);
  visits.sync(S.create()); assert.equal(visits.crew.length, 0);
});

test('campaign visits prioritize targets and leads, and closed or enclosed shops are skipped', () => {
  const s = yard(), visits = Visits.create();
  s.market.businesses.push({ id: 'other', type: 'business', x: 49, y: 36, product: null });
  s.market.sales = s.market.advertising = 1;
  s.market.campaign = { targets: ['other'], leads: null };
  visits.sync(s); visits.update(0);
  assert.equal(visits.crew.find(w => w.role === 'advertising').shop.id, 'other');
  s.market.campaign.leads = ['other'];
  const loaded = Visits.create(); loaded.sync(s); loaded.update(0);
  assert.equal(loaded.crew.find(w => w.role === 'sales').shop.id, 'other');
  s.market.businesses[2].closedAt = 2;
  for (const [x,y] of [[45,32],[45,34],[44,33],[46,33]]) s.buildings.push({ type:'relay', x, y });
  loaded.sync(s); loaded.update(.1);
  assert.ok(loaded.crew.every(w => w.shop.id === 'client'));
});

test('executives are visible on the way to and from a visit and disappear indoors', () => {
  const s = yard(), visits = Visits.create();
  s.market.businesses = s.market.businesses.slice(0, 1);
  s.market.sales = 1;
  visits.sync(s);
  assert.equal(visits.traveling.length, 0);
  visits.update(0);
  const [worker] = visits.traveling;
  assert.equal(worker.shop.id, 'client');
  const travel = (worker.path.length - 1) / 2.8;

  visits.update(travel);
  assert.ok(worker.meeting);
  assert.equal(visits.traveling.length, 0);
  visits.update(2);
  assert.equal(visits.traveling.length, 0);
  visits.update(1.1);
  assert.ok(worker.returning);
  assert.deepEqual(visits.traveling, [worker]);

  visits.update(travel);
  assert.equal(worker.shop, null);
  assert.equal(visits.traveling.length, 0);
  visits.update(2);
  assert.equal(visits.traveling.length, 0);
  visits.update(1.1);
  assert.deepEqual(visits.traveling, [worker]);
  assert.equal(worker.returning, false);

  s.market.businesses[0].closedAt = s.cycle;
  visits.sync(s);
  visits.update(0);
  assert.equal(visits.traveling.length, 0);
});
