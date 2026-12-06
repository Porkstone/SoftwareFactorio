const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../prototype/simulation');

test('manual releases go through the selected online host even when another host is available', () => {
  const s = S.create(42);
  s.buildings.push(
    { id: 1, type: 'vps', x: 43, y: 30, rotation: 0 },
    { id: 2, type: 'rack', x: 40, y: 26, rotation: 0, buildLeft: 1 },
    { id: 3, type: 'vps', x: 68, y: 23, rotation: 0 },
    { id: 4, type: 'datacenter', x: 43, y: 28, rotation: 0 },
    { id: 5, type: 'datacenter', x: 43, y: 31, rotation: 0 }
  );
  s.products.status = {status:'ready', release:0};
  for (const invalid of [null, 0, 2, 3, 5, 99]) {
    assert.equal(S.deploy(s, 'status', invalid).ok, false);
    assert.equal(s.deployments, 0);
  }
  assert.equal(S.deploy(s, 'status', 1).ok, false);
  assert.equal(s.deployments, 0);
  s.player = { x: 42.5, y: 30.5 };
  assert.match(S.deploy(s, 'status', 1).message, /VPS terminal at 43 \/ 30/);
  assert.equal(s.products.status.release, 1);
  assert.equal(S.deploy(s, 'status', 1).ok, false);
});

test('interaction reach follows each rotated footprint and leaves automated releases running', () => {
  const s = S.create(17);
  for (const type of Object.keys(S.TYPES)) {
    for (const rotation of [0, 1]) {
      const site = {type, rotation, x: 50, y: 20};
      const {w, h} = S.dimensions(type, rotation);
      s.player = {x: site.x + w + S.interactionRange, y: site.y + h - .5};
      assert.ok(S.nearBuilding(s, site), type);
      s.player.x += .01;
      assert.equal(S.nearBuilding(s, site), false, type);
    }
  }
  s.buildings.push({id:1, type:'vps', x:43, y:30}, {id:2, type:'lab', x:38, y:29});
  s.products.status = {status:'live', launchedAt:1, shippedAt:1, release:2, policy:'ship', updateReady:true};
  s.deployments = S.AUTO_SHIP;
  assert.equal(S.deploy(s, 'status', 1).ok, false);
  S.closeCycle(s);
  assert.equal(s.products.status.release, 3);
});
