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
  assert.match(S.deploy(s, 'status', 1).message, /VPS terminal at 43 \/ 30/);
  assert.equal(s.products.status.release, 1);
  assert.equal(S.deploy(s, 'status', 1).ok, false);
});
