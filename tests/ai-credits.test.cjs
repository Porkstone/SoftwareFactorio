const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../prototype/simulation.js');

function yard() {
  const s = Object.assign(S.create(42), { bank: 1000, firstSale: true, stage: 3, nextEvent: 100 });
  assert.ok(S.buyCredits(s).ok);
  return s;
}

test('one credit buys one extra work unit, limited by balance, remaining work and cycle cap', () => {
  for (const [product, balance, used] of [['reports', 1, 1], ['reports', 6, 3], ['status', 3, 1]]) {
    const s = yard();
    s.credits = balance;
    assert.ok(S.startProduct(s, product).ok);
    const work = s.job.left;
    assert.deepEqual(S.jobWork(s), { team: 4, ai: used });
    S.closeCycle(s);
    assert.equal(s.last.aiCreditsUsed, used);
    assert.equal(s.credits, balance - used);
    assert.equal(s.job?.left ?? 0, work - 4 - used);
    const loaded = S.restore(JSON.parse(JSON.stringify(s)));
    assert.equal(loaded.credits, s.credits);
    assert.equal(loaded.last.aiCreditsUsed, used);
    if (loaded.credits === 0) {
      S.closeCycle(loaded);
      assert.equal(loaded.last.aiCreditsUsed, 0);
      assert.equal(loaded.job.left, 1);
    }
  }
});

test('idle cycles, paused assistance and jobs covered by the team preserve prepaid credits', () => {
  const s = yard();
  S.closeCycle(s);
  assert.equal(s.credits, 3);
  s.ai = false;
  assert.ok(S.startProduct(s, 'backup').ok);
  S.closeCycle(s);
  assert.equal(s.job.left, 4);
  s.ai = true;
  S.closeCycle(s);
  assert.equal(s.job, null);
  assert.equal(s.credits, 3);
  assert.equal(s.last.aiCreditsUsed, 0);
});

test('the forecast and charge use the team capacity remaining after an incident', () => {
  const s = yard();
  assert.ok(S.commission(s).ok);
  s.incident = { id: 'illness' };
  assert.deepEqual(S.jobWork(s), { team: 0, ai: 3 });
  S.closeCycle(s);
  assert.equal(s.job.left, 2);
  assert.equal(s.credits, 0);
  assert.ok(S.buyCredits(s).ok);
  S.closeCycle(s);
  assert.equal(s.job, null);
  assert.equal(s.credits, 3);
});
