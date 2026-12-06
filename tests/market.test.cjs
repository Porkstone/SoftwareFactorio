const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../prototype/simulation');

function yard() {
  const s = Object.assign(S.create(5), { stage: 2, bank: 2000, nextEvent: 1e6 });
  s.products.status = { status:'live', launchedAt:1, release:1, tier:2, policy:'manual' };
  s.buildings.push({id:s.nextId++, type:'rack', x:43, y:30, rotation:0});
  S.closeCycle(s);
  s.market.nextOpening = 1e6;
  return s;
}

test('prospects spawn on distinct buildable tiles and survive reloads', () => {
  const s = yard();
  s.market.nextOpening = s.cycle;
  for (let i = 0; i < 10; i++) S.closeCycle(s);
  assert.ok(s.market.businesses.length >= 3);
  for (const b of s.market.businesses) {
    assert.equal(S.objectAt(s,b.x,b.y),b);
    assert.ok(['grass','yard'].includes(S.terrain(b.x,b.y)));
    assert.equal(S.placement(s,'vps',b.x,b.y,0).ok,false);
    assert.equal(S.rotate(s,b.id,1).ok,false);
  }
  const legacy = structuredClone(s);
  delete legacy.market;
  S.restore(legacy);
  assert.equal(legacy.bank,s.bank);
  S.closeCycle(legacy);
  assert.equal(legacy.market.businesses.length,1);
});

test('a paid campaign targets nearby prospects, resolves once across reload, and sells metered seats', () => {
  let s = yard();
  assert.ok(S.staffExecutive(s, 'sales', 1).ok);
  const first = s.market.businesses[0];
  s.market.businesses.push({...first,id:'far',x:70,y:33});
  const cash = s.bank;
  assert.equal(S.Market.advertise(s,first.id,'backup').ok,false);
  s.market.seed = 1;
  assert.equal(S.Market.advertise(s,first.id,'status').ok, false);
  s.player = {x:first.x+.5,y:first.y+1.5};
  assert.ok(S.Market.advertise(s,first.id,'status').ok);
  assert.equal(S.Market.advertise(s,first.id,'status').ok,false);
  assert.equal(s.bank,cash-S.Market.fee);
  S.closeCycle(s);
  assert.deepEqual(s.market.campaign.leads,[first.id]);
  assert.equal(s.expense,S.stats(s).bills + S.Market.fee);
  assert.equal(s.bank-cash,s.last.profit);
  s=S.restore(JSON.parse(JSON.stringify(s)));
  const organic = structuredClone(s);
  organic.market.campaign=null;
  S.closeCycle(organic);
  assert.deepEqual(S.closeCycle(s).newCustomers.map(b => b.id), [first.id]);
  assert.equal(s.market.businesses[0].product,'status');
  assert.equal(s.market.businesses[1].product,null);
  assert.equal(s.income-organic.income,2*first.seats);
  assert.equal(s.expense,S.stats(s).bills);
  assert.equal(s.market.campaign,null);
  assert.equal(S.Market.advertise(s,first.id,'status').ok,false);
  assert.deepEqual(s.market.lastCampaign.won,[first.name]);
  assert.deepEqual(S.closeCycle(s).newCustomers, []);
});

test('executives improve their own stage, incur recurring payroll and obey staffing limits', () => {
  const s=yard(), b=s.market.businesses[0], base=S.stats(s).bills;
  assert.deepEqual(S.Market.odds(s.market,b,'status'),{response:72,close:62});
  assert.ok(S.staffExecutive(s,'advertising',1).ok);
  assert.deepEqual(S.Market.odds(s.market,b,'status'),{response:84,close:62});
  assert.ok(S.staffExecutive(s,'sales',1).ok);
  assert.deepEqual(S.Market.odds(s.market,b,'status'),{response:84,close:77});
  assert.equal(S.Market.odds(s.market,b,'reports').response,48);
  S.closeCycle(s); assert.equal(s.expense,base+28);
  assert.ok(S.staffExecutive(s,'sales',1).ok);
  assert.equal(S.staffExecutive(s,'sales',1).ok,false);
  assert.ok(S.staffExecutive(s,'advertising',-1).ok);
  assert.equal(S.stats(s).bills,base+32);
  s.bank=0;
  assert.equal(S.staffExecutive(s,'advertising',1).ok,false);
});

test('macro shocks close distinct paying businesses and organic subscriptions before billing', () => {
  const observed = new Set();
  for(let seed=1;seed<=40;seed++) {
    const s=yard(), m=s.market, template=m.businesses[0];
    m.businesses=Array.from({length:40},(_,i)=>({...template,id:'test-'+i,name:'Business '+i,product:'status',seats:1}));
    const before=S.demand(s,'status');
    m.nextDownturn=s.cycle;
    m.seed=seed*4444;
    S.closeCycle(s);
    const shock=m.lastDownturn;
    observed.add(shock.rate);
    assert.equal(shock.before,before);
    assert.ok(shock.count/before>=.10 && shock.count/before<=.25);
    assert.equal(shock.count,(m.lost.status || 0)+shock.closed.length);
    assert.equal(s.products.status.lastServed,before-shock.count);
    for(const b of m.businesses.filter(b=>b.closedAt)) {
      assert.ok(shock.closed.includes(b.name));
      assert.equal(S.Market.advertise(s,b.id,'status').ok,false);
    }
    assert.equal(new Set(shock.closed).size,shock.closed.length);
  }
  assert.ok(observed.size>5);
});


test('an unstaffed campaign waits for actual visits, survives reload, and delegates remaining leads on hire', () => {
  let s = yard();
  const first = s.market.businesses[0];
  s.market.businesses.push({...first, id:'near', name:'Near Dispatch', x:first.x + 2});
  assert.ok(S.staffExecutive(s,'advertising',1).ok);
  s.market.seed = 1;
  assert.equal(S.Market.advertise(s,first.id,'status').ok, false);
  s.player = {x:first.x+.5,y:first.y+1.5};
  assert.ok(S.Market.advertise(s,first.id,'status').ok);
  S.closeCycle(s);
  assert.equal(S.Market.pendingLeads(s.market).length,2);
  S.closeCycle(s);
  s = S.restore(JSON.parse(JSON.stringify(s)));
  assert.equal(S.Market.pendingLeads(s.market).length,2);
  s.player = {x:first.x+4,y:first.y+1.5};
  assert.equal(S.Market.pitch(s,first.id,'status',S.log).ok,false);
  s.player = {x:first.x+.5,y:first.y+1.5};
  s.market.seed = 1;
  assert.deepEqual(S.Market.pitch(s,first.id,'status',S.log).newCustomers.map(b => b.id), [first.id]);
  assert.equal(S.Market.pitch(s,first.id,'status',S.log).ok,false);
  assert.equal(S.Market.pendingLeads(s.market).length,1);
  assert.ok(S.staffExecutive(s,'sales',1).ok);
  assert.ok(S.staffExecutive(s,'sales',-1).ok);
  S.closeCycle(s);
  assert.equal(S.Market.pendingLeads(s.market).length,1);
  assert.ok(S.staffExecutive(s,'sales',1).ok);
  assert.deepEqual(S.closeCycle(s).newCustomers.map(b => b.id), ['near']);
  assert.equal(s.market.campaign,null);
  assert.equal(s.market.lastCampaign.leads,2);
  assert.deepEqual(s.market.lastCampaign.won,[first.name,'Near Dispatch']);
});

test('founders can pitch without buying ads, and a declined visit cannot be rerolled on reload', () => {
  let s = yard();
  const shop = s.market.businesses[0], bank = s.bank;
  s.player = {x:shop.x+.5,y:shop.y+1.5};
  s.market.seed = 1000;
  assert.deepEqual(S.Market.pitch(s,shop.id,'status',S.log).newCustomers, []);
  assert.equal(shop.product,null);
  assert.equal(shop.retryAt,s.cycle+3);
  s=S.restore(JSON.parse(JSON.stringify(s)));
  assert.equal(S.Market.pitch(s,shop.id,'status',S.log).ok,false);
  assert.equal(s.bank,bank);
  for(let i=0;i<3;i++) S.closeCycle(s);
  s.market.seed=1;
  assert.ok(S.Market.pitch(s,shop.id,'status',S.log).ok);
  assert.equal(S.Market.seats(s.market,'status'),shop.seats);
});
