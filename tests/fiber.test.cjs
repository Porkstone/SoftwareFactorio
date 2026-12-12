const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../prototype/simulation');

function yard() {
  const s = S.create(42);
  s.market.nextDownturn = s.market.nextOpening = s.nextEvent = 500;
  s.market.businesses = [[43, 32], [45, 32], [44, 33]].map(([x, y], i) => ({
    type: 'business', id: 'shop-' + i, name: 'Shop ' + i, x, y, seats: 8, interest: 'status'
  }));
  s.buildings.push({ id: 1, type: 'vps', x: 40, y: 30 }, { id: 2, type: 'relay', x: 44, y: 31, buildLeft: 1 });
  return s;
}

function visit(s, shop) {
  s.player = { x: shop.x + .5, y: shop.y + 1.5 };
  return S.signFiber(s, shop.id);
}

test('contract stays with the storefront through construction, a lost uplink and save/load', () => {
  let s = yard();
  const shop = s.market.businesses[0];
  assert.ok(!visit(s, shop).ok);
  s.firstSale = true;
  s.player = { x: 32, y: 32 };
  assert.ok(!S.signFiber(s, shop.id).ok);
  assert.ok(visit(s, shop).ok);
  assert.ok(!visit(s, shop).ok);
  assert.equal(s.bank, 0);
  S.closeCycle(s);
  assert.equal(shop.fiber.delivered, 0);
  // Two horizontal plus two vertical hops reach the office. The shop is two steps from the relay.
  assert.equal(S.network(s).drops.get(shop.id).id, 2);
  S.closeCycle(s);
  assert.equal(shop.fiber.delivered, 8);
  assert.equal(s.income, 24);
  assert.equal(s.last.rows.find(r => r.name === 'Shop 0 fiber').value, 24);
  s = S.restore(JSON.parse(JSON.stringify(s)));
  const relay = s.buildings.pop();
  S.closeCycle(s);
  assert.equal(s.income, 0);
  s.buildings.push(relay);
  S.closeCycle(s);
  assert.equal(s.income, 24);
  s.market.businesses[0].closedAt = s.cycle;
  S.closeCycle(s);
  assert.equal(s.income, 0);
});

test('subscriptions take priority, spare compute is shared, and achievements only count real deliveries', () => {
  const s = yard();
  s.firstSale = true;
  for (const shop of s.market.businesses) assert.ok(visit(s, shop).ok);
  delete s.buildings[2].buildLeft;
  S.closeCycle(s);
  assert.equal(s.income, 72);
  assert.ok(s.campaign.achievements.includes('Neighborhood Network'));
  s.products.status = { status: 'live', launchedAt: s.cycle, shippedAt: 0, release: 1, policy: 'manual', tier: 2 };
  // Reserve 24 of 52 VPS compute before serving the live product and then fiber.
  s.contract = { id: 'reliability', successes: 0 };
  S.closeCycle(s);
  const batches = s.market.businesses.map(b => b.fiber.delivered);
  const spare = 52 - 24 - s.products.status.lastServed;
  assert.ok(spare > 0 && spare < 24);
  assert.equal(batches.reduce((sum, n) => sum + n, 0), spare);
  assert.ok(Math.max(...batches) - Math.min(...batches) <= 1);
  assert.equal(s.campaign.achievements.filter(n => n === 'First Fiber Delivery').length, 1);
});
