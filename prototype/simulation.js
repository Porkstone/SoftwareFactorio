(function (root) {
  "use strict";
  const proximity = typeof module !== 'undefined' ? require('./proximity.js') : root.BuildingProximity;

  const Campaign = typeof module !== 'undefined' && module.exports ? require('./campaign.js') : root.SoftwareCampaign;
  const Market = typeof module !== 'undefined' && module.exports ? require('./market.js') : root.SoftwareMarket;
  const Geography = typeof module !== 'undefined' ? require('./geography.js') : root.SoftwareGeography;
  const { WIDTH, HEIGHT, terrain } = Geography;
  const REACH = 8, LINK = 4, FIBER_REACH = 2, PACKET_PRICE = 3;
  const OFFICE = { id: 0, type: 'office', x: 40, y: 28, rotation: 0, level: 0 };
  const OFFICE_TIERS = [
    { name: 'Starter office', cost: 0, cycles: 0, bonus: 0, syndicatePremium: 0 },
    { name: 'Presentation studio', cost: 180, cycles: 2, bonus: 1, syndicatePremium: 25 },
    { name: 'Executive suite', cost: 650, cycles: 4, bonus: 2, syndicatePremium: 50 },
    { name: 'Landmark headquarters', cost: 2400, cycles: 7, bonus: 3, syndicatePremium: 75 }
  ];
  const START = { x: 40.5, y: 31.5 };
  const TYPES = {
    business: { name: 'Local business', w: 1, h: 1 },
    office: { name: 'Starter office', w: 3, h: 2, color: '#d9b66f' },
    relay: { name: 'Network relay', key: 1, w: 1, h: 1, price: 12, bill: 1, stage: 1, color: '#70d5d1', detail: 'Extend the office network by four tiles. Build relays on bridges to cross rivers.' },
    studio: { name: 'Dev studio', key: 2, w: 2, h: 2, price: 90, bill: 8, stage: 2, dev: 2, color: '#c0a6f7', detail: '+2 build work each cycle while connected.' },
    vps: { name: 'VPS terminal', key: 3, w: 2, h: 1, price: 45, bill: 26, stage: 1, cpu: 52, color: '#71c2ef', detail: 'Rent 52 compute. The deposit is paid when placed.' },
    rack: { name: 'Colocation rack', key: 4, w: 2, h: 1, price: 320, bill: 32, stage: 4, cpu: 145, color: '#a5d180', detail: 'Own 145 compute in rented rack space.' },
    datacenter: { name: 'Data center', key: 5, w: 3, h: 2, price: 1150, bill: 110, stage: 5, cpu: 320, color: '#f4bc80', detail: '320 compute. Enables external hosting contracts.' },
    aicenter: { name: 'AI research center', key: 'T', w: 3, h: 3, price: 8_000_000, bill: 25_000, color: '#baacf4', detail: 'Hire researchers here to develop superintelligence. All connected centers share progress.' },
    robotfactory: { name: 'Humanoid robot factory', key: 'H', w: 4, h: 3, price: 5_000_000, bill: 50_000, unitPrice: 150_000, color: '#76d4c0', detail: 'Assembles and sells one humanoid robot per connected billing cycle.' },
    launchpad: { name: 'Launch pad', key: 'P', w: 3, h: 3, price: 12000, bill: 45, stage: 8, color: '#e5aa83', detail: 'A reusable pad for orbital flights. Connect it to the office network.' },
    lab: { name: 'Test lab', key: 6, w: 2, h: 1, price: 75, bill: 5, stage: 2, dev: 1, color: '#f4a39c', detail: '+1 build work and reduces losses from incidents.' },
    coal: { name: 'Coal power station', key: 7, w: 2, h: 2, price: 600, bill: 85, stage: 5, reputationCost: 15, color: '#cea080' },
    gas: { name: 'Gas power station', key: 8, w: 2, h: 2, price: 950, bill: 45, stage: 5, reputationCost: 8, color: '#a5d1e3' },
    nuclear: { name: 'Nuclear power station', key: 9, w: 2, h: 2, price: 1800, bill: 22, stage: 5, reputationCost: 3, color: '#bddb89' },
    storage: { name: 'Energy storage', key: 'B', w: 2, h: 2, price: 1500, bill: 8, stage: 5, color: '#85cebd', detail: 'Stores daylight solar energy for one expansion data center for one night.' },
    solar: { name: 'Solar power station', key: 0, w: 2, h: 2, price: 5200, bill: 10, stage: 5, reputationCost: 0, color: '#f2ca79' }
  };
  const STATIONS = ['coal', 'gas', 'nuclear', 'solar'];
  const BUILD = ['relay', 'studio', 'vps', 'rack', 'datacenter', 'lab', ...STATIONS, 'storage', 'launchpad', 'robotfactory', 'aicenter'];
  const RESEARCHER_WAGE = 12_500, RESEARCHER_LIMIT = 4;
  const AI_MILESTONES = [
    { name: 'Reasoning prototype', points: 30 },
    { name: 'General intelligence', points: 75 },
    { name: 'Superintelligence', points: 120 }
  ];
  const RESEARCH_GOAL = AI_MILESTONES.at(-1).points;
  const PRODUCTS = {
    status: { name: 'Status Board', work: 5, demand: 25, growth: 4, max: 57, price: 2, cpu: 1, detail: 'Lightweight monitoring with a steady stream of customers.' },
    backup: { name: 'Backup Vault', work: 8, demand: 20, growth: 5, max: 52, price: 3, cpu: 2, detail: 'Higher paying accounts that each need two compute.' },
    reports: { name: 'Report Runner', work: 10, demand: 17, growth: 6, max: 51, price: 4, cpu: 2, detail: 'Batch reports with higher prices and less predictable demand.' }
  };
  const CONTRACTS = {
    reliability: { name: 'Reliability contract', stage: 3, cpu: 24, pay: 88, cycles: 2, target: 0.90 },
    hosting: { name: 'First hosting customer', stage: 5, cpu: 72, pay: 242, cycles: 2, target: 0.92 }
  };
  const STAGES = [
    { name: 'First sale', task: 'Complete the starter commission, rent a VPS, and deploy your first product.' },
    { name: 'Hosted product', task: 'Have customers renew and close a profitable billing cycle.' },
    { name: 'Software portfolio', task: 'Serve two paying products in a profitable cycle and complete a reliability contract.' },
    { name: 'Owned servers', task: 'Put owned capacity first and serve more than 52 compute from racks with at least 90% availability.' },
    { name: 'Data center', task: 'Finish a first hosting contract and run a connected data center profitably for two consecutive cycles.' },
    { name: 'Regional cloud', task: 'Serve two regions, then meet the premium reservation during a planned failover drill.' },
    { name: 'Hyperscaler', task: 'Serve usage customers in three owned regions and fulfill the premium reservation profitably for three consecutive cycles.' },
    { name: 'Space data centers', task: 'Deliver a paid orbital contract during three consecutive cycles of positive orbital earnings after costs and replacement savings.' }
  ];
  const EVENTS = {
    regional: { title: 'Regional ingress outage', detail: 'The primary cloud region cannot receive external traffic.', impact: 'Standby routes can protect the reservation.', fix: 'Restore regional ingress', cost: 140, loss: 0, reduced: 0 },
    window: { title: 'Missed launch window', detail: 'The launch provider has deferred this cycle’s flight work.', impact: 'Wait one cycle or buy a priority window.', fix: 'Book priority slot', cost: 900, loss: 0, reduced: 0 },
    link: { title: 'Orbital downlink outage', detail: 'Orbital results cannot reach the ground station this cycle.', impact: 'Earth backup can cover the customer with 32 spare ground units.', fix: 'Lease alternate downlink', cost: 650, loss: 0, reduced: 0 },
    flood: { title: 'Traffic flood', detail: 'Abnormal traffic is consuming available compute.', impact: 'Contract and product capacity may fall.', fix: 'Deploy traffic filters', cost: 24, loss: 27, reduced: 4 },
    outage: { title: 'VPS provider outage', detail: 'Some rented capacity has gone offline for this cycle.', impact: 'Rental capacity may be cut.', fix: 'Use temporary capacity', cost: 22, loss: 29, reduced: 5, pool: 'vps' },
    illness: { title: 'Developer on sick leave', detail: 'A teammate is unavailable, with wages still due.', impact: 'Build work may be delayed.', fix: 'Pay for a handoff', cost: 16, loss: 4, reduced: 1, work: true },
    resignation: { title: 'Developer resignation', detail: 'A teammate will leave at the end of the cycle.', impact: 'Their handoff may interrupt development.', fix: 'Fund a handoff', cost: 18, loss: 5, reduced: 1, work: true },
    cooling: { title: 'Cooling fault', detail: 'Owned equipment needs a short maintenance window.', impact: 'Some owned capacity may be unavailable.', fix: 'Approve emergency repairs', cost: 36, loss: 54, reduced: 7, pool: 'owned' }
  };
  const WAGE = 48, CREDIT_COST = 30, SAVE = 4;
  const SPORTS_CAR = { price: 250_000, speed: 18 };
  const AI_WORK_LIMIT = 3;
  const VALUATION_CYCLES = 5;
  const AUTO_SHIP = 2, AUTO_BUILD = 4, RELEASE_INTERVAL = 4, SUPPORT_WINDOW = 5;
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));

  function dimensions(type, rotation = 0) {
    const { w, h } = TYPES[type];
    return rotation % 2 ? { w: h, h: w } : { w, h };
  }

  function buildCycles(type) {
    // Add 1.5 cycles per doubling of the purchase price above $20.
    return Math.max(1, Math.ceil(1.5 * Math.log2(TYPES[type].price / 20)));
  }

  function overlapsPlayer(s, x, y, w, h) {
    const radius = 0.18;
    return s.player.x + radius > x && s.player.y + radius > y && s.player.x - radius < x + w && s.player.y - radius < y + h;
  }

  function objectAt(s, x, y) {
    return s.buildings.find(b => {
      const { w, h } = dimensions(b.type, b.rotation);
      return x >= b.x && y >= b.y && x < b.x + w && y < b.y + h;
    }) || s.market.businesses.find(b => b.x === x && b.y === y);
  }

  function distance(a, b) {
    const ad = dimensions(a.type, a.rotation), bd = dimensions(b.type, b.rotation);
    return Math.max(0, a.x - b.x - bd.w + 1, b.x - a.x - ad.w + 1) +
      Math.max(0, a.y - b.y - bd.h + 1, b.y - a.y - ad.h + 1);
  }

  function network(s) {
    const online = new Set([0]), edges = [], sources = [s.buildings[0]];
    const queued = s.buildings.filter(b => b.type === 'relay' && !b.buildLeft);
    for (let i = 0; i < sources.length; i++) {
      for (const b of queued) {
        if (online.has(b.id) || distance(sources[i], b) > LINK) continue;
        online.add(b.id);
        edges.push([sources[i], b]);
        sources.push(b);
      }
    }
    for (const b of s.buildings) {
      if (b.buildLeft || online.has(b.id) || b.type === 'relay') continue;
      const nearest = nearestSource(sources, b);
      if (!nearest) continue;
      online.add(b.id);
      edges.push([nearest, b]);
    }
    const centers = s.buildings.filter(b => b.type === 'datacenter');
    const stations = s.buildings.filter(b => online.has(b.id) && STATIONS.includes(b.type));
    const solar = stations.filter(b => b.type === 'solar').length;
    const firm = stations.length - solar;
    const storage = s.buildings.filter(b => b.type === 'storage' && online.has(b.id));
    const charged = storage.filter(b => b.charged);
    const night = s.cycle % 3 === 0;
    const capacity = firm + (night ? Math.min(solar, charged.length) : solar);
    // The oldest center has utility service. Station capacity goes to the oldest connected expansions.
    const expansions = centers.slice(1).filter(b => online.has(b.id));
    const unpowered = new Set(), needsStorage = new Set();
    for (let i = capacity; i < expansions.length; i++) {
      const id = expansions[i].id;
      online.delete(id); unpowered.add(id);
      if (i < stations.length) needsStorage.add(id);
    }
    const solarLoad = Math.min(solar, Math.max(0, expansions.length - firm));
    const storageChanges = night ? charged.slice(0, solarLoad) : storage.filter(b => !b.charged).slice(0, solar);
    const reputation = Math.max(0, 100 - stations.reduce((sum, b) => sum + TYPES[b.type].reputationCost, 0));
    const drops = new Map();
    const relays = sources.slice(1);
    for (const shop of s.market.businesses) {
      if (shop.closedAt) continue;
      const relay = nearestSource(relays, shop, FIBER_REACH);
      if (relay) drops.set(shop.id, relay);
    }
    return { online, edges, sources, drops, grid: { centers: centers.length, stations: stations.length, unpowered, needsStorage, reputation, solar, night, capacity, storage: storage.length, charged: charged.length, storageChanges } };
  }

  function nearestSource(sources, endpoint, reach = LINK) {
    let nearest = null, best = reach + 1;
    for (const source of sources) {
      const steps = distance(source, endpoint);
      if (steps < best) { best = steps; nearest = source; }
    }
    return nearest;
  }

  function signFiber(s, id) {
    const shop = s.market.businesses.find(b => b.id === id);
    if (!s.firstSale || !shop || shop.closedAt || shop.fiber) return fail('This fiber order is unavailable.');
    if (!nearBuilding(s, shop)) return fail('Visit the storefront to sign its fiber order.');
    shop.fiber = { delivered: 0 };
    const message = shop.name + ' ordered ' + shop.seats + ' packets per cycle. Link a relay within two tiles.';
    log(s, message);
    return ok(message);
  }

  function settleFiber(s, net, cap, pools, allocate, rows) {
    const orders = s.market.businesses.filter(b => b.fiber && !b.closedAt);
    const linked = orders.filter(b => net.drops.has(b.id));
    for (const b of orders) b.fiber.delivered = 0;
    const local = pools.filter(type => type !== 'dc');
    let spare = cap.vps + cap.rack;
    // Share spare compute one packet at a time. Rotate first place when capacity is tight.
    let shipped = 0;
    const maxOrder = linked.reduce((max, b) => Math.max(max, b.seats), 0);
    for (let round = 0; spare && round < maxOrder; round++) {
      for (let i = 0; spare && i < linked.length; i++) {
        const b = linked[(i + s.cycle) % linked.length];
        if (b.fiber.delivered >= b.seats) continue;
        b.fiber.delivered++; shipped++; spare--;
      }
    }
    allocate(shipped, local);
    for (const b of orders) rows.push({ name: b.name + ' fiber', detail: net.drops.has(b.id) ?
      b.fiber.delivered + '/' + b.seats + ' packets delivered' : 'Relay disconnected', value: b.fiber.delivered * PACKET_PRICE });
    if (shipped) Campaign.award(s.campaign, 'First Fiber Delivery');
    if (linked.filter(b => b.fiber.delivered === b.seats).length >= 3) Campaign.award(s.campaign, 'Neighborhood Network');
    return shipped * PACKET_PRICE;
  }

  function create(seed = Date.now() >>> 0) {
    return { version: SAVE, companyName: '', market: Market.create(seed, 1), campaign: Campaign.create(), bank: 0, cycle: 1, stage: 1, complete: false, completed: [],
      player: { ...START }, buildings: [{ ...OFFICE }], nextId: 1, products: {}, job: null,
      deployments: 0, firstSale: false, staff: 0, credits: 0, ai: false, preferred: 'vps', contract: null,
      fulfilled: [], founder: 100, rounds: 0, lastPitch: 0, raiseStage: 0, pitch: null, profitRun: 0,
      dcRun: 0, income: 0, expense: 0, profitHistory: [], reliability: null, last: null, incident: null,
      strikes: 0, nextEvent: 7, seed, logs: [{ cycle: 1, text: 'The office is ready. Accept a software commission to earn your first cash.' }]
    };
  }

  function restore(s) {
    if (!s || ![1, 2, 3, SAVE].includes(s.version) || s.buildings?.[0]?.type !== 'office' || !s.player) return null;
    if (s.version === 1) {
      s.deployments = 0;
      for (const p of Object.values(s.products)) {
        const live = p.status === 'live';
        Object.assign(p, { release: live ? 1 : 0, shippedAt: p.launchedAt ?? 0, updateReady: false, policy: 'manual' });
        if (live) s.deployments++;
      }
    }
    if (s.version < 3) {
      s.campaign = Campaign.create();
      if (s.complete && s.stage === 5) { s.complete = false; s.stage = 6; }
    }
    s.version = SAVE;
    s.buildings[0].level ??= 0;
    s.market ??= Market.create(s.seed, s.cycle);
    s.campaign.aiResearch ??= 0;
    if (s.buildings.some(b => b.type === 'robotfactory' && !b.buildLeft)) Campaign.award(s.campaign, 'First robot factory');
    s.campaign.acquired ??= [];
    s.campaign.integration ??= null;
    if (s.campaign.lastRoundValue >= Campaign.dealThreshold) Campaign.award(s.campaign, 'Deal Room Open');
    s.companyName = typeof s.companyName === 'string' ? s.companyName.trim() : '';
    if (!Array.isArray(s.profitHistory)) {
      // Older saves kept the last settlement and a bounded activity log.
      // Recover only consecutive, known results: missing entries are not zero-profit cycles.
      s.profitHistory = [];
      if (s.last) {
        s.profitHistory.push(s.last.profit);
        for (let cycle = s.cycle - 2; cycle >= Math.max(1, s.cycle - VALUATION_CYCLES); cycle--) {
          const entry = s.logs.find(e => e.cycle === cycle && e.text.startsWith('Cycle settled: '));
          const match = entry?.text.match(/^Cycle settled: ([+−-])\$(\d+) operating balance\.$/);
          if (!match) break;
          s.profitHistory.unshift(Number(match[2]) * (match[1] === '+' ? 1 : -1));
        }
      }
    }
    unlockRobotics(s);
    return s;
  }

  function log(s, text) {
    s.logs.unshift({ cycle: s.cycle, text });
    if (s.logs.length > 22) s.logs.pop();
  }
  function ok(message) { return { ok: true, message }; }
  function fail(message) { return { ok: false, message }; }
  function random(s) {
    s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
    return s.seed / 4294967296;
  }

  function stageCheck(s) {
    let unlocked = false;
    if (s.stage === 1 && Object.values(s.products).some(p => p.status === 'live')) unlocked = true;
    if (s.stage === 2 && s.last?.renewal && s.last.profit > 0) unlocked = true;
    if (s.stage === 3 && s.last?.productSales >= 2 && s.last.profit > 0 && s.fulfilled.includes('reliability')) unlocked = true;
    if (s.stage === 4 && s.preferred === 'owned' && s.last?.rackService > TYPES.vps.cpu && s.last.reliability >= 0.9) unlocked = true;
    const c = s.campaign;
    if (s.stage === 5 && s.dcRun >= 2 && s.fulfilled.includes('hosting')) unlocked = true;
    if (s.stage === 6 && c.achievements.includes('Practice Run')) unlocked = true;
    if (s.stage === 7 && c.cloudRun >= 3) {
      unlocked = true; Campaign.award(c, 'Hyperscaler');
    }
    if (s.stage === 8 && !s.complete && c.orbitRun >= 3 && c.paidRun >= c.orbitRun - 2) {
      s.complete = true; s.completed.push(8);
      Campaign.award(c, 'Orbital Operator');
      log(s, 'Campaign complete. The orbital fleet covers operations and replacement savings.');
    }
    if (unlocked) {
      s.completed.push(s.stage++);
      log(s, 'Milestone reached: ' + STAGES[s.stage - 1].name + '.');
    }
  }

  function roboticsAvailable(s) {
    return s.campaign.achievements.includes('Humanoid manufacturing') ||
      Campaign.dealsOpen(s.campaign) || valuation(s).preMoney >= 100_000_000;
  }

  function unlockRobotics(s) {
    if (s.campaign.achievements.includes('Humanoid manufacturing') || !roboticsAvailable(s)) return false;
    Campaign.award(s.campaign, 'Humanoid manufacturing');
    log(s, 'Company valuation reached $100M. Humanoid robot factories are now available in Build (H).');
    return true;
  }

  function buildLock(s, type) {
    if (type === 'aicenter') return s.campaign.achievements.includes('First robot factory') ? '' : 'Finish construction of a humanoid robot factory to unlock AI research.';
    if (type === 'robotfactory') return roboticsAvailable(s) ? '' : 'Reach a $100M valuation through five cycles of profit or a closed funding round.';
    const stage = TYPES[type].stage;
    return s.stage < stage ? 'Unlocks at ' + STAGES[stage - 1].name + '.' : '';
  }

  function placement(s, type, x, y, rotation, net) {
    const spec = TYPES[type];
    if (!BUILD.includes(type) || !Number.isInteger(x) || !Number.isInteger(y)) return fail('Choose a valid building and tile.');
    const locked = buildLock(s, type);
    if (locked) return fail(locked);
    const { w, h } = dimensions(type, rotation);
    if (Math.hypot(x + w / 2 - s.player.x, y + h / 2 - s.player.y) > REACH) return fail('Walk closer to build here.');
    if (overlapsPlayer(s, x, y, w, h)) return fail('Move off the building footprint.');
    for (let dy = y; dy < y + h; dy++) {
      for (let dx = x; dx < x + w; dx++) {
        if (!Geography.buildable(type, dx, dy) || objectAt(s, dx, dy)) return fail('This footprint needs clear ground.');
      }
    }
    if (s.bank < spec.price) return fail('Need $' + spec.price + ' in the Bank.');
    if (type === 'datacenter' && s.founder <= 50 && s.profitRun < 2) return fail('Shareholders require two consecutive profitable cycles for this build.');
    const source = nearestSource((net || network(s)).sources, { type, x, y, rotation });
    return { ...ok(source ? 'Within network range.' : 'Out of network range. Add a relay.'), source };
  }

  function build(s, type, x, y, rotation = 0) {
    rotation = ((rotation % 4) + 4) % 4;
    const check = placement(s, type, x, y, rotation);
    if (!check.ok) return check;
    const b = { id: s.nextId++, type, x, y, rotation, buildLeft: buildCycles(type) };
    if (type === 'aicenter') b.researchers = 0;
    s.buildings.push(b);
    s.bank -= TYPES[type].price;
    let message = TYPES[type].name + ' construction started. Ready at cycle ' + (s.cycle + b.buildLeft) + '.';
    if (type === 'datacenter') {
      const { grid } = network(s);
      if (grid.centers > 1) message += ' The electric grid supports just one data center. ' +
        (grid.stations < grid.centers - 1 ? 'Build and connect a power station for each additional center.' : (grid.solar ? 'Solar capacity needs charged energy storage at night.' : 'Station capacity covers this expansion.'));
    }
    log(s, message + ' ' + check.message);
    return ok(message);
  }

  function remove(s, id) {
    const b = s.buildings.find(item => item.id === id);
    if (!b || b.type === 'office') return fail('The starter office stays on site.');
    if (!nearBuilding(s, b)) return fail('Walk closer to dismantle this building.');
    const refund = Math.floor(TYPES[b.type].price * (b.type === 'vps' ? 0.25 : 0.5));
    s.buildings = s.buildings.filter(item => item.id !== id);
    s.bank += refund;
    log(s, TYPES[b.type].name + ' dismantled for $' + refund + ' salvage.');
    return ok('Dismantled · +$' + refund);
  }

  function rotate(s, id, direction) {
    const b = s.buildings.find(item => item.id === id);
    if (!b || b.type === 'office') return fail('Select equipment to rotate.');
    if (!nearBuilding(s, b)) return fail('Walk closer to rotate this equipment.');
    const rotation = ((b.rotation + direction) % 4 + 4) % 4;
    const { w, h } = dimensions(b.type, rotation);
    if (overlapsPlayer(s, b.x, b.y, w, h)) return fail('Move off the building footprint.');
    for (let y = b.y; y < b.y + h; y++) {
      for (let x = b.x; x < b.x + w; x++) {
        const other = objectAt(s, x, y);
        if (!Geography.buildable(b.type, x, y) || (other && other.id !== id)) return fail('Rotating requires a clear footprint.');
      }
    }
    b.rotation = rotation;
    return ok('Equipment rotated.');
  }

  function stats(s, { online, grid } = network(s)) {
    const result = { online, reputation: grid.reputation, vps: 0, rack: 0, dc: 0, dev: 4 + s.staff * 3, bills: s.staff * WAGE + s.market.advertising * Market.roles.advertising.wage + s.market.sales * Market.roles.sales.wage, labs: 0, studios: 0, activeResearchers: 0, researchBills: 0 };
    for (const target of Campaign.targets) {
      if (!s.campaign.acquired.includes(target.id)) continue;
      result.bills += target.costs;
      result.dev += target.dev;
    }
    for (const b of s.buildings) {
      if (b.buildLeft) continue;
      const t = TYPES[b.type];
      result.bills += t.bill || 0;
      if (b.type === 'aicenter') {
        const payroll = b.researchers * RESEARCHER_WAGE;
        result.bills += payroll;
        result.researchBills += t.bill + payroll;
        if (online.has(b.id)) result.activeResearchers += b.researchers;
      }
      if (!online.has(b.id)) continue;
      if (b.type === 'vps') result.vps += t.cpu;
      if (b.type === 'rack') result.rack += t.cpu;
      if (b.type === 'datacenter') result.dc += t.cpu;
      if (b.type === 'lab') result.labs++;
      if (b.type === 'studio') result.studios++;
      result.dev += t.dev || 0;
    }
    result.cpu = result.vps + result.rack + result.dc;
    return result;
  }

  function organicDemand(s, id, reputation) {
    const spec = PRODUCTS[id], p = s.products[id];
    const tier = p.tier || 1;
    const base = Math.min(spec.max, spec.demand + (s.cycle - p.launchedAt) * spec.growth);
    return Math.round(base * [1.25, 1, 0.78][tier - 1] * reputation / 100);
  }

  function demand(s, id, reputation = network(s).grid.reputation) {
    return Math.max(0, organicDemand(s, id, reputation) - (s.market.lost[id] || 0)) + Market.seats(s.market, id);
  }

  function staffExecutive(s, role, change) {
    const spec = Market.roles[role];
    if (!Object.hasOwn(Market.roles, role) || ![1, -1].includes(change) || s.stage < 2) return fail('Unlock the Team desk to manage executives.');
    const next = s.market[role] + change;
    if (next < 0 || next > 2) return fail('Hire up to two executives in each role.');
    if (change > 0 && s.bank < stats(s).bills + spec.wage) return fail('Keep enough cash for the next payroll.');
    s.market[role] = next;
    return ok(spec.name + (change > 0 ? ' hired.' : ' released.'));
  }

  function commission(s) {
    if (s.job) return fail('Finish the current development job first.');
    const first = !s.firstSale;
    s.job = { kind: 'commission', left: first ? 4 : 5, total: first ? 4 : 5, pay: first ? 120 : 68 };
    log(s, 'Commission accepted. It earns $' + s.job.pay + ' on delivery.');
    return ok('Commission accepted. Work progresses on the billing clock.');
  }

  function startProduct(s, id) {
    const spec = PRODUCTS[id];
    if (!spec || s.products[id] || s.job || !s.firstSale || (id !== 'status' && s.stage < 3)) return fail('This project is not available right now.');
    s.job = { kind: 'product', id, left: spec.work, total: spec.work };
    s.products[id] = { status: 'building', tier: 2, lastServed: 0, release: 0, shippedAt: 0, updateReady: false, policy: 'manual' };
    log(s, spec.name + ' entered development.');
    return ok('Development queued.');
  }

  function startUpdate(s, id) {
    const p = s.products[id];
    if (p?.status !== 'live' || p.updateReady || s.job) return fail('Finish the current build or deploy the waiting release first.');
    const work = PRODUCTS[id].work;
    s.job = { kind: 'update', id, left: work, total: work };
    log(s, PRODUCTS[id].name + ' v' + (p.release + 1) + ' entered development.');
    return ok('Update started. The live version keeps serving customers.');
  }

  function isDeploymentHost(b, online) {
    return Boolean(TYPES[b?.type]?.cpu && online.has(b.id));
  }

  function deploy(s, id, hostId) {
    const p = s.products[id];
    if (!p || (p.status !== 'ready' && !p.updateReady)) return fail('Finish development first.');
    const capacity = stats(s);
    const host = s.buildings.find(b => b.id === hostId);
    if (hostId !== undefined && !isDeploymentHost(host, capacity.online)) return fail('Choose a completed, connected VPS, rack or powered data center.');
    if (host && !nearBuilding(s, host)) return fail('Walk closer to this host to deploy.');
    if (capacity.cpu < PRODUCTS[id].cpu) return fail('Connect a VPS or owned server before deployment.');
    const first = p.status === 'ready';
    if (first) { p.status = 'live'; p.launchedAt = s.cycle; }
    p.updateReady = false;
    p.shippedAt = s.cycle;
    p.release++;
    s.deployments++;
    const message = PRODUCTS[id].name + ' v' + p.release + ' deployed' + (host ? ' via ' + TYPES[host.type].name + ' at ' + host.x + ' / ' + host.y : '') + '.';
    log(s, message);
    if (s.deployments === AUTO_SHIP) log(s, 'Release engineering learned. A connected test lab can deploy finished updates.');
    if (s.deployments === AUTO_BUILD) log(s, 'Continuous delivery learned. Connect a dev studio and test lab to schedule recurring releases.');
    if (first) stageCheck(s);
    return ok(message);
  }

  function releaseAccess(s, st = stats(s)) {
    const ship = s.deployments >= AUTO_SHIP && st.labs > 0;
    return { ship, full: ship && s.deployments >= AUTO_BUILD && st.studios > 0 };
  }

  function setPolicy(s, id, mode) {
    const p = s.products[id], access = releaseAccess(s);
    if (p?.status !== 'live' || !(mode === 'manual' || access[mode] === true)) return fail('Connect the required facilities and earn the release skill first.');
    p.policy = mode;
    return ok('Release settings saved.');
  }

  function supported(s, p) {
    return p.release >= 2 && s.cycle - p.shippedAt < SUPPORT_WINDOW;
  }

  function price(s, id, tier) {
    if (s.products[id]?.status !== 'live' || ![1, 2, 3].includes(tier)) return fail('This product is not live.');
    s.products[id].tier = tier;
    return ok('Price updated.');
  }

  function sign(s, id) {
    const c = CONTRACTS[id];
    if (!c || s.contract || s.stage < c.stage || s.fulfilled.includes(id)) return fail('This contract is not available.');
    if ((id === 'hosting' ? stats(s).dc : stats(s).cpu) < c.cpu) return fail('Connect enough eligible compute to take this contract.');
    s.contract = { id, successes: 0 };
    log(s, c.name + ' signed. Complete ' + c.cycles + ' consecutive qualifying cycles.');
    return ok('Contract signed.');
  }

  function hire(s) {
    if (s.stage < 2 || s.staff >= 3 || s.bank < stats(s).bills + WAGE) return fail('Keep enough cash to cover the next bills and this developer’s $48 wage.');
    s.staff++;
    log(s, 'Developer hired. +3 work and $48 payroll per cycle.');
    return ok('Developer hired.');
  }

  function staffResearchCenter(s, id, change) {
    const b = s.buildings.find(b => b.id === id);
    if (b?.type !== 'aicenter' || b.buildLeft || !nearBuilding(s, b)) return fail('Walk up to a completed AI research center to manage researchers.');
    if (change === -1 && b.researchers > 0) {
      b.researchers--;
      return ok('Researcher released. Company research progress is saved.');
    }
    if (change !== 1 || b.researchers >= RESEARCHER_LIMIT || s.campaign.aiResearch >= RESEARCH_GOAL) return fail('No research position is available.');
    const st = stats(s);
    if (!st.online.has(id)) return fail('Connect the center to the office network to hire.');
    if (s.bank < st.bills + RESEARCHER_WAGE) return fail('Keep enough cash to cover the next operating bills and the researcher’s wage.');
    b.researchers++;
    return ok('Researcher hired. Work begins on the next billing cycle.');
  }

  function advanceAIResearch(s, work) {
    const before = s.campaign.aiResearch;
    if (!work || before >= RESEARCH_GOAL) return;
    const points = s.campaign.aiResearch = Math.min(before + work, RESEARCH_GOAL);
    for (const milestone of AI_MILESTONES) {
      if (before < milestone.points && points >= milestone.points) {
        Campaign.award(s.campaign, milestone.name);
        log(s, milestone.name + ' achieved by the AI research team.');
      }
    }
    if (points === RESEARCH_GOAL) {
      for (const b of s.buildings) if (b.type === 'aicenter') b.researchers = 0;
      log(s, 'Research contracts fulfilled. Connected humanoid factories now ship two robots per cycle.');
    }
  }

  function robotsPerCycle(s) { return s.campaign.aiResearch >= RESEARCH_GOAL ? 2 : 1; }

  function buyCredits(s) {
    if (s.stage < 2 || s.bank < stats(s).bills + CREDIT_COST) return fail('Keep enough cash for current bills and the $30 AI credit pack.');
    s.bank -= CREDIT_COST; s.credits += 3; s.ai = true;
    return ok('Three AI credits loaded.');
  }

  function upgradeOffice(s) {
    const office = s.buildings[0], next = OFFICE_TIERS[office.level + 1];
    if (!nearOffice(s)) return fail('Walk closer to the office to order a renovation.');
    if (!next || office.renovationLeft) return fail('No office upgrade is available right now.');
    if (s.bank < next.cost) return fail('Save $' + next.cost + ' for this renovation.');
    s.bank -= next.cost;
    office.renovationLeft = next.cycles;
    log(s, next.name + ' renovation started for $' + next.cost + '.');
    return ok(next.name + ' will open in ' + next.cycles + ' cycles.');
  }

  function valuation(s) {
    const profits = s.profitHistory;
    const profit = profits.reduce((sum, amount) => sum + amount, 0);
    const missing = VALUATION_CYCLES - profits.length;
    if (missing || profit <= 0) return { profit, missing, multiple: null, preMoney: null };
    const profitableCycles = profits.filter(amount => amount > 0).length;
    const multiple = Math.min(15, 5 + (profitableCycles - 1) * 2.5 + OFFICE_TIERS[s.buildings[0].level].bonus);
    return { profit, missing, multiple, preMoney: profit * multiple };
  }

  function makePitch(s) {
    const { missing, preMoney } = valuation(s);
    if (missing) return fail('Investors need five completed billing cycles to value the company.');
    if (preMoney === null) return fail('Earn a positive total operating profit over the last five cycles to pitch.');
    const growthRound = s.stage >= 7 && preMoney >= 2 * Math.max(1, s.campaign.lastRoundValue);
    if (s.pitch || s.campaign.listed || s.stage < 2 || !s.last?.productSales || (s.stage <= s.raiseStage && !growthRound) ||
      (s.rounds && s.cycle - s.lastPitch < 2)) return fail('Show new customer traction and reach a later milestone since the last round.');
    const advance = (s.stage - 2) * 95 + Math.max(0, s.last.profit);
    const terms = [
      { name: 'Patient capital', cash: 220 + advance },
      { name: 'Expansion fund', cash: 390 + advance * 2 }
    ];
    const tier = OFFICE_TIERS[s.buildings[0].level];
    if (tier.syndicatePremium) {
      terms.push({ name: 'Growth syndicate', cash: Math.round(terms[1].cash * (1 + tier.syndicatePremium / 100)) });
    }
    s.pitch = terms.map(offer => ({ ...offer, preMoney, share: 100 * offer.cash / (preMoney + offer.cash) }));
    Campaign.award(s.campaign, 'First Pitch');
    return ok(terms.length + ' offers received. Compare the cash and remaining ownership.');
  }

  function takePitch(s, index) {
    const offer = s.pitch?.[index];
    if (!offer) return fail('Request an investment offer first.');
    s.bank += offer.cash; s.founder *= (100 - offer.share) / 100; s.pitch = null;
    s.campaign.lastRoundValue = offer.preMoney === undefined ? offer.cash * 100 / offer.share : offer.preMoney + offer.cash;
    if (s.campaign.lastRoundValue >= Campaign.dealThreshold && !s.campaign.achievements.includes('Deal Room Open')) {
      Campaign.award(s.campaign, 'Deal Room Open');
      log(s, 'The company reached a $100M market cap. Acquisition targets are marked on the world map. Open Finance at the office to make a deal.');
    }
    if (s.rounds === 2) Campaign.award(s.campaign, 'Three Rounds In');
    s.rounds++; s.lastPitch = s.cycle; s.raiseStage = s.stage;
    log(s, 'Raised $' + offer.cash + '. Founder owns ' + s.founder.toFixed(1) + '%.');
    const unlocked = unlockRobotics(s);
    return ok('Investment deposited in the Bank.' + (unlocked ? ' Humanoid robot factory unlocked (H).' : ''));
  }

  function nearBuilding(s, building) {
    const { w, h } = dimensions(building.type, building.rotation);
    return proximity.withinReach(s.player, building, w, h);
  }

  function nearOffice(s) { return nearBuilding(s, s.buildings[0]); }

  function companyValue(s) {
    return Math.max(s.campaign.lastRoundValue, valuation(s).preMoney ?? 0);
  }

  function sportsCarLock(s) {
    return companyValue(s) <= 100_000_000
      ? 'Your company must be worth more than $100 million.' : '';
  }

  function buySportsCar(s) {
    if (!nearOffice(s)) return fail('Walk up to the office to buy a sports car.');
    if (s.sportsCar) return fail('You already own a sports car.');
    const locked = sportsCarLock(s);
    if (locked) return fail(locked);
    if (s.bank < SPORTS_CAR.price) return fail('Keep $250,000 in the Bank to buy the sports car.');
    s.bank -= SPORTS_CAR.price;
    s.sportsCar = 'driving';
    log(s, 'Bought a sports car for $250,000.');
    return ok('Sports car purchased. Use WASD to drive or V to switch to walking.');
  }

  function incidentFee(s) {
    // Incidents carried over from older saves keep their original price.
    return s.incident?.fee ?? EVENTS[s.incident?.id]?.cost ?? 0;
  }

  function resolve(s, mitigate) {
    if (!s.incident || s.incident.resolution) return fail('There is no open incident.');
    if (!nearOffice(s)) return fail('Walk within ' + proximity.range + ' tiles of the office to respond.');
    const spec = EVENTS[s.incident.id];
    const fee = incidentFee(s);
    if (mitigate && s.bank < fee) return fail('The Bank cannot cover this response.');
    if (mitigate) s.bank -= fee;
    s.incident.resolution = mitigate ? 'mitigated' : 'accepted';
    log(s, spec.title + (mitigate ? ' · mitigation approved for $' + fee + '.' : ' · rode out the disruption.'));
    return ok('Response recorded for this billing cycle.');
  }

  function incidentEffects(s, cap) {
    const e = EVENTS[s.incident?.id];
    if (!e) return cap;
    const loss = Math.max(0, (s.incident.resolution === 'mitigated' ? e.reduced : e.loss) - cap.labs * 3);
    if (e.work) cap.dev = Math.max(0, cap.dev - loss);
    else {
      let remainder = loss;
      const pools = e.pool === 'vps' ? ['vps'] : e.pool === 'owned' ? ['rack', 'dc'] : ['vps', 'rack', 'dc'];
      for (const type of pools) {
        const cut = Math.min(cap[type], remainder);
        cap[type] -= cut; remainder -= cut;
      }
    }
    return cap;
  }

  function jobWork(s, capacity = incidentEffects(s, stats(s))) {
    const remaining = s.job?.left ?? 0;
    const team = Math.min(remaining, capacity.dev);
    const ai = s.ai ? Math.min(remaining - team, s.credits, AI_WORK_LIMIT) : 0;
    return { team, ai };
  }

  function closeCycle(s) {
    const net = network(s);
    const base = stats(s, net), cap = incidentEffects(s, { ...base });
    const access = releaseAccess(s, base);
    if (!s.job && access.full) {
      const due = Object.entries(s.products).filter(([id, p]) =>
        p.policy === 'full' && !p.updateReady && base.cpu >= PRODUCTS[id].cpu && s.cycle - p.shippedAt >= RELEASE_INTERVAL);
      due.sort(([, a], [, b]) => a.shippedAt - b.shippedAt);
      if (due.length) startUpdate(s, due[0][0]);
    }
    let income = 0, need = 0, servedTotal = 0, rackService = 0, productSales = 0, renewal = false;
    const rows = [];
    for (const target of Campaign.targets) {
      if (!s.campaign.acquired.includes(target.id)) continue;
      income += target.revenue;
      rows.push({ name: target.name, detail: 'Subsidiary earnings after operating costs', value: target.revenue - target.costs });
    }
    let aiCreditsUsed = 0;
    if (s.job) {
      const work = jobWork(s, cap);
      aiCreditsUsed = work.ai;
      s.credits -= aiCreditsUsed;
      s.job.left -= work.team + work.ai;
      if (s.job.left === 0) {
        if (s.job.kind === 'commission') {
          income += s.job.pay; s.firstSale = true;
          log(s, 'Commission delivered for $' + s.job.pay + '.');
        } else if (s.job.kind === 'research') {
          s.campaign.tech.push(s.job.id);
          log(s, Campaign.research[s.job.id].name + ' research completed.');
        } else {
          if (s.job.kind === 'update') s.products[s.job.id].updateReady = true;
          else s.products[s.job.id].status = 'ready';
          log(s, PRODUCTS[s.job.id].name + ' is ready to deploy.');
        }
        s.job = null;
      }
    }

    if (access.ship) {
      for (const [id, p] of Object.entries(s.products)) {
        if (p.updateReady && p.policy !== 'manual' && base.cpu >= PRODUCTS[id].cpu) deploy(s, id);
      }
    }

    const pools = s.preferred === 'owned' ? ['rack', 'dc', 'vps'] : ['vps', 'rack', 'dc'];
    function allocate(amount, order) {
      let left = amount;
      for (const type of order) {
        const count = Math.min(cap[type], left);
        cap[type] -= count;
        if (type === 'rack') rackService += count;
        left -= count;
      }
      return amount - left;
    }

    if (s.contract) {
      const { id } = s.contract, spec = CONTRACTS[id];
      const available = allocate(spec.cpu, id === 'hosting' ? ['dc'] : pools);
      if (available / spec.cpu >= spec.target) {
        income += spec.pay;
        s.contract.successes++;
        rows.push({ name: spec.name, detail: s.contract.successes + '/' + spec.cycles + ' cycles', value: spec.pay });
        if (s.contract.successes >= spec.cycles) {
          s.fulfilled.push(id); s.contract = null;
          log(s, spec.name + ' fulfilled.');
        }
      } else {
        s.contract.successes = 0;
        rows.push({ name: spec.name, detail: 'Target missed · streak reset', value: 0 });
        log(s, spec.name + ' missed its service target.');
      }
    } else if (s.fulfilled.includes('hosting')) {
      const spec = CONTRACTS.hosting;
      const available = allocate(spec.cpu, ['dc']);
      const pay = available / spec.cpu >= spec.target ? spec.pay : 0;
      income += pay;
      rows.push({ name: spec.name, detail: pay ? 'Customer renewed' : 'Target missed', value: pay });
    }

    Market.spawn(s, (x, y) => !objectAt(s, x, y) && !overlapsPlayer(s, x, y, 1, 1) && ['grass', 'yard'].includes(terrain(x, y)));
    const organic = {};
    for (const [id, p] of Object.entries(s.products)) {
      if (p.status === 'live') organic[id] = organicDemand(s, id, base.reputation);
    }
    Market.economy(s, organic, log);
    const newCustomers = Market.advanceAds(s, log);
    const adSpend = s.market.prepaid;
    s.market.prepaid = 0;
    if (adSpend) rows.push({ name: 'Local advertising', detail: 'Prepaid campaign', value: -adSpend });

    for (const [id, p] of Object.entries(s.products)) {
      if (p.status !== 'live') continue;
      const spec = PRODUCTS[id], requested = demand(s, id, base.reputation);
      const remaining = pools.reduce((sum, type) => sum + cap[type], 0);
      const served = Math.min(requested, Math.floor(remaining / spec.cpu));
      allocate(served * spec.cpu, pools);
      need += requested; servedTotal += served;
      if (served) productSales++;
      if (served && p.lastServed) renewal = true;
      const pay = Math.round(served * spec.price * [0.8, 1, 1.32][p.tier - 1] * (supported(s, p) ? 1.10 : 1));
      income += pay;
      p.lastServed = served;
      rows.push({ name: spec.name, detail: served + '/' + requested + ' served', value: pay });
    }

    income += settleFiber(s, net, cap, pools, allocate, rows);
    const factories = s.buildings.filter(b => b.type === 'robotfactory' && base.online.has(b.id));
    if (factories.length) {
      const perFactory = robotsPerCycle(s), units = factories.length * perFactory;
      const revenue = units * TYPES.robotfactory.unitPrice;
      for (const factory of factories) factory.shipped = (factory.shipped || 0) + perFactory;
      income += revenue;
      rows.push({ name: 'Humanoid robot sales', detail: units + ' shipped', value: revenue });
    }

    if (base.researchBills) rows.push({ name: 'AI research', detail: 'Center upkeep and researcher payroll', value: -base.researchBills });
    advanceAIResearch(s, base.activeResearchers);

    const expansion = s.stage >= 6 ? Campaign.settle(s, base, cap.dc, rows) : { income: 0, bills: 0, threeRegions: false };
    income += expansion.income;
    const incidentCost = s.incident?.resolution === 'mitigated' ? incidentFee(s) : 0;
    if (incidentCost) rows.push({ name: EVENTS[s.incident.id].title, detail: 'Prepaid mitigation', value: -incidentCost });
    const expense = base.bills + expansion.bills + incidentCost + adSpend, profit = income - expense;
    const reliability = need > 0 ? servedTotal / need : null;
    s.bank += income - base.bills - expansion.bills;
    s.income = income; s.expense = expense; s.reliability = reliability;
    s.profitHistory.push(profit);
    if (s.profitHistory.length > VALUATION_CYCLES) s.profitHistory.shift();
    s.profitRun = profit > 0 ? s.profitRun + 1 : 0;
    s.dcRun = profit > 0 && base.dc > 0 ? s.dcRun + 1 : 0;
    s.last = { profit, reliability, rackService, productSales, renewal, need, servedTotal, rows, aiCreditsUsed };
    log(s, 'Cycle settled: ' + (profit >= 0 ? '+' : '−') + '$' + Math.abs(profit) + ' operating balance.');
    let launchedPayload;
    if (s.stage >= 6) {
      if (productSales && expansion.threeRegions) Campaign.award(s.campaign, 'A Place for Everyone');
      s.campaign.cloudRun = expansion.threeRegions && profit > 0 ? s.campaign.cloudRun + 1 : 0;
      launchedPayload = Campaign.advance(s, base.online);
    }
    const integration = s.campaign.integration;
    if (integration && --integration.left === 0) {
      s.campaign.acquired.push(integration.id);
      s.campaign.integration = null;
      const target = Campaign.targets.find(item => item.id === integration.id);
      log(s, target.name + ' integration complete. Operations begin next cycle.');
    }
    if (s.incident) {
      if (s.incident.id === 'resignation' && s.staff > 0) {
        s.staff--;
        log(s, 'A developer left after the payroll cycle. Their project work was retained.');
      }
      s.incident = null; s.nextEvent = s.cycle + 4 + Math.floor(random(s) * 4);
    }
    stageCheck(s);
    for (const battery of net.grid.storageChanges) battery.charged = !net.grid.night;
    s.cycle++;
    const office = s.buildings[0];
    if (office.renovationLeft && --office.renovationLeft === 0) {
      office.level++;
      log(s, OFFICE_TIERS[office.level].name + ' is open. New investor pitches use the upgraded office.');
    }
    unlockRobotics(s);
    // Sites finish after settlement. Their first operating bill covers the next cycle.
    for (const b of s.buildings) {
      if (!b.buildLeft) continue;
      b.buildLeft--;
      if (b.buildLeft) continue;
      log(s, TYPES[b.type].name + ' construction finished at ' + b.x + ', ' + b.y + '.');
      if (b.type === 'robotfactory' && !s.campaign.achievements.includes('First robot factory')) {
        Campaign.award(s.campaign, 'First robot factory');
        log(s, 'AI research centers are now available in Build (T).');
      }
    }
    if (s.cycle >= s.nextEvent && s.stage >= 2) {
      const eligible = ['flood'];
      if (base.vps > 0) eligible.push('outage');
      if (s.staff) eligible.push('illness', 'resignation');
      if (base.rack || base.dc) eligible.push('cooling');
      if (s.stage >= 6 && Campaign.sites(s, base.online).length >= 2) eligible.push('regional');
      if (s.campaign.modules) eligible.push('link');
      if (['launch', 'survey'].includes(s.campaign.mission?.id)) eligible.push('window');
      const id = eligible[Math.floor(random(s) * eligible.length)];
      const fee = Math.round(EVENTS[id].cost * Math.max(1, companyValue(s) / 100_000));
      s.incident = { id, resolution: null, fee };
      s.strikes++;
      log(s, 'Incident reported: ' + EVENTS[id].title + '.');
    }
    return { ...ok('Billing cycle closed.'), launchedPayload, newCustomers };
  }

  function campaignOrder(s, action, arg) {
    const result = Campaign.order(s, action, arg, stats(s));
    if (result.ok) log(s, result.message);
    return result;
  }

  const api = { OFFICE_TIERS, upgradeOffice, Market, staffExecutive, Campaign, campaignOrder, WIDTH, HEIGHT, REACH, LINK, TYPES, BUILD, STATIONS, PRODUCTS, CONTRACTS, STAGES, EVENTS,
    Geography, WAGE, CREDIT_COST, SAVE, SPORTS_CAR, sportsCarLock, buySportsCar, clamp, terrain, dimensions, objectAt, network, create, stats, demand, buildLock, placement,
    signFiber, distance, FIBER_REACH, PACKET_PRICE,
    build, buildCycles, remove, rotate, commission, startProduct, deploy, isDeploymentHost, price, sign, hire, buyCredits, makePitch, takePitch,
    nearOffice, nearBuilding, interactionRange: proximity.range, officeResponseRange: proximity.range, incidentFee, resolve, closeCycle, log, restore, startUpdate, setPolicy, supported, releaseAccess, valuation, jobWork, AI_WORK_LIMIT,
    staffResearchCenter, AI_MILESTONES, RESEARCH_GOAL, RESEARCHER_WAGE, RESEARCHER_LIMIT, robotsPerCycle,
    AUTO_SHIP, AUTO_BUILD, RELEASE_INTERVAL, SUPPORT_WINDOW };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SoftwareFactorio = api;
})(globalThis);
