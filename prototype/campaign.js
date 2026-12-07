(function (root) {
  'use strict';

  const regions = ['West', 'Central', 'East'];
  const regionOf = x => x < 35 ? 'West' : x < 51 ? 'Central' : 'East';
  const research = {
    solar: { name: 'Solar arrays and storage', cost: 1800, work: 8 },
    cooling: { name: 'Vacuum radiators and modular racks', cost: 2400, work: 10 },
    comms: { name: 'Ground stations and downlinks', cost: 3000, work: 12 },
    recovery: { name: 'Remote restart and checkpoints', cost: 3600, work: 14 }
  };
  const missions = {
    test: { name: 'Shadow and restart ground test', cost: 1200, cycles: 2 },
    build: { name: 'Fabricate flight module', cost: 8000, cycles: 4 },
    launch: { name: 'Launch with eclipse battery', cost: 6000, cycles: 3 },
    survey: { name: 'Launch with extra imagery rack', cost: 4800, cycles: 3 }
  };
  const ok = message => ({ ok: true, message });
  const fail = message => ({ ok: false, message });
  const dealThreshold = 100_000_000;
  const targets = [
    { id: 'harbor', name: 'Harbor Backup', x: 133, y: 89, business: 'Enterprise backup subscriptions', price: 6_000_000, cycles: 3, revenue: 440_000, costs: 180_000, dev: 0 },
    { id: 'kiln', name: 'Kiln Build Systems', x: 113, y: 21, business: 'Build tools and an engineering team', price: 10_000_000, cycles: 4, revenue: 650_000, costs: 310_000, dev: 4 }
  ];

  function dealsOpen(c) {
    return c.lastRoundValue >= dealThreshold || c.achievements.includes('Deal Room Open');
  }

  function mergerShare(c, target) {
    return target.price / (c.lastRoundValue + target.price);
  }

  function signDeal(s, mode, id) {
    const c = s.campaign, target = targets.find(item => item.id === id);
    if (!dealsOpen(c)) return fail('Reach a $100 million market cap to open the deal room.');
    if (!target || c.integration || c.acquired.includes(id)) return fail('Choose an available company after the current integration finishes.');
    if (mode === 'acquire') {
      if (s.bank < target.price) return fail('The Bank cannot cover the acquisition price.');
      s.bank -= target.price;
    } else {
      s.founder *= 1 - mergerShare(c, target);
    }
    c.integration = { id, left: target.cycles };
    return ok(target.name + ' deal signed. Integration starts this cycle.');
  }

  function create() {
    return { standby: false, reserved: false, drill: false, fleet: 1, expansion: 0, cloudRun: 0,
      tech: [], tested: false, hangar: 0, mission: null, modules: 0, survey: 0, serviceAge: 0, battery: 0, pilot: false,
      customer: false, fallback: false, reserve: 0, orbitRun: 0, paidRun: 0, achievements: [],
      aiResearch: 0, lastRoundValue: 0, listed: false, acquired: [], integration: null };
  }

  function award(c, name) {
    if (!c.achievements.includes(name)) c.achievements.push(name);
  }

  function sites(s, online) {
    const active = s.buildings.filter(b => b.type === 'datacenter' && online.has(b.id));
    return regions.filter(region => active.some(b => regionOf(b.x) === region));
  }

  function ipoReason(s) {
    const c = s.campaign;
    if (c.listed) return 'Listed on the public market.';
    if (s.rounds < 3) return 'Close at least three private rounds.';
    if (c.lastRoundValue <= 1e9) return 'Close a private round at a post-money market cap above $1 billion.';
    if (s.profitRun < 3) return 'Report three consecutive profitable cycles.';
    if (s.founder <= 50 && s.profitRun < 5) return 'Outside shareholders require five profitable cycles to approve listing.';
    if (s.bank < 1e6) return 'Keep $1 million in the Bank for listing fees.';
    return '';
  }

  function launchPadReason(s, online) {
    const pads = s.buildings.filter(b => b.type === 'launchpad');
    if (pads.some(b => !b.buildLeft && online.has(b.id))) return '';
    if (!pads.length) return 'Build a launch pad and connect it to the office network before liftoff.';
    if (pads.some(b => !b.buildLeft)) return 'Connect a completed launch pad to the office network.';
    const left = Math.min(...pads.map(b => b.buildLeft));
    return 'Launch pad under construction · ' + left + (left === 1 ? ' cycle' : ' cycles') + ' remaining.';
  }

  function order(s, action, arg, st) {
    const c = s.campaign;
    if (action === 'acquire' || action === 'merge') return signDeal(s, action, arg);
    if (action === 'ipo') {
      const reason = ipoReason(s);
      if (reason || !['10', '20'].includes(arg)) return fail(reason || 'Choose the public equity share.');
      const share = Number(arg) / 100;
      const cash = Math.round(c.lastRoundValue * share / (1 - share));
      s.bank += cash - 1e6; s.founder *= 1 - share; s.pitch = null; c.listed = true;
      award(c, 'Opening Bell');
      if (s.founder > 50) award(c, 'Still in Charge');
      return ok('Public offering closed. Proceeds deposited after listing fees.');
    }
    if (s.stage < 6) return fail('Complete the first data center milestone.');
    const count = sites(s, st.online).length;
    switch (action) {
      case 'routing':
        c.standby = !c.standby;
        return ok(c.standby ? 'Standby routing enabled.' : 'Local routing enabled.');
      case 'reserve':
        if (c.reserved || count < 2) return fail('Connect two regions before signing the premium reservation.');
        c.reserved = true;
        return ok('Premium reservation signed. Supply 64 units every cycle.');
      case 'drill':
        if (c.drill || count < 2 || !c.reserved) return fail('A drill needs two online regions and a premium contract.');
        c.drill = true; return ok('Primary regional ingress will be unavailable for the next settlement.');
      case 'fleet': {
        if (s.stage < 7 || count < 3 || c.expansion || c.fleet >= 10000) return fail('Connect three regions and finish the current fleet expansion.');
        const cost = 12000 * c.fleet;
        if (s.bank < cost) return fail('Insufficient funds for the regional equipment order.');
        s.bank -= cost; c.expansion = 4 + Math.log10(c.fleet);
        return ok('Regional fleet expansion funded.');
      }
    }
    if (s.stage < 8) return fail('Reach Space data centers to open the orbital program.');
    if (action === 'research') {
      const spec = research[arg];
      if (!spec || c.tech.includes(arg) || s.job || s.bank < spec.cost) return fail('Research needs funding and a free development slot.');
      s.bank -= spec.cost; s.job = { kind: 'research', id: arg, total: spec.work, left: spec.work };
      return ok(spec.name + ' research started.');
    }
    if (action === 'mission') {
      const spec = missions[arg];
      if (!spec || c.mission || s.bank < spec.cost) return fail('Finish the current mission and fund the next one.');
      if (arg === 'test' && (c.tested || c.tech.length !== Object.keys(research).length)) return fail('Complete all four research projects before the ground test.');
      if (arg === 'build' && !c.tested) return fail('Pass the ground test before fabrication.');
      const flight = arg === 'launch' || arg === 'survey';
      if (flight && !c.hangar) return fail('Fabricate a module before booking launch.');
      if (flight) {
        const reason = launchPadReason(s, st.online);
        if (reason) return fail(reason);
        c.hangar--;
      }
      s.bank -= spec.cost; c.mission = { id: arg, left: spec.cycles };
      return ok(spec.name + ' started.');
    }
    if (action === 'customer' && c.pilot && !c.customer) {
      c.customer = true; return ok('Satellite imagery contract signed.');
    }
    if (action === 'fallback' && c.modules) {
      c.fallback = !c.fallback; return ok('Earth backup routing updated.');
    }
    return fail('Complete the internal orbital pilot first.');
  }

  // Customer products and the original hosting tenant have first claim on ground capacity.
  function settle(s, base, freeDC, rows) {
    const c = s.campaign, active = sites(s, base.online);
    let income = 0, bills = c.listed ? 100000 : 0;
    let servedRegions = 0, premium = false;
    if (active.length) {
      const failed = c.drill || (s.incident?.id === 'regional' && s.incident.resolution !== 'mitigated');
      const usable = failed ? active.slice(1) : active;
      const headroom = Math.floor(freeDC / active.length);
      const backup = failed && c.standby && usable.length > 0;
      premium = c.reserved && (!failed || backup) && usable.length > 0 && headroom >= 64;
      const reservedLoad = premium ? 64 : 0;
      let delivered = 0;
      const localDemand = Math.round((c.standby ? 48 : 72) * base.reputation / 100);
      for (const [i] of usable.entries()) {
        const local = Math.min(localDemand, Math.max(0, headroom - (i === 0 ? reservedLoad : 0)));
        if (local > 0) servedRegions++;
        delivered += local;
      }
      freeDC = Math.max(0, usable.length * headroom - reservedLoad - delivered);
      const usage = delivered * 12 * c.fleet;
      const reservation = c.reserved ? (premium ? 900 : -160) * c.fleet : 0;
      income += usage + Math.max(0, reservation);
      bills += active.length * 95 * c.fleet + Math.max(0, -reservation);
      rows.push({ name: 'Regional cloud', detail: servedRegions + ' paying regions · ' + delivered + ' usage units per fleet block', value: usage });
      if (c.reserved) rows.push({ name: 'Premium reservation', detail: premium ? 'Reliability target met' : 'Customer credit due', value: reservation });
      if (servedRegions >= 2) award(c, 'Second Region');
      if (premium && backup) {
        if (c.drill && c.achievements.includes('Second Region')) award(c, 'Practice Run');
        if (s.incident?.id === 'regional' && s.incident.resolution !== 'mitigated') award(c, 'Plan B');
      }
    } else if (c.reserved) {
      const credit = 160 * c.fleet;
      bills += credit;
      rows.push({ name: 'Premium reservation', detail: 'All regions offline · customer credit', value: -credit });
    }
    c.drill = false;

    const shadow = s.cycle % 3 === 0;
    let orbitalProfit = 0, paid = false;
    if (c.modules) {
      const power = shadow ? Math.min(c.modules, c.battery) : c.modules;
      c.battery = shadow ? c.battery - power : Math.min(2 * (c.modules - c.survey), c.battery + c.modules);
      const linkDown = s.incident?.id === 'link' && s.incident.resolution !== 'mitigated';
      const operating = 350 * c.modules, savings = 250 * c.modules;
      const jobs = linkDown ? 0 : power;
      if (jobs && !c.pilot) { c.pilot = true; award(c, 'First Light'); }
      if (jobs && shadow) award(c, 'Through the Shadow');
      let orbitalSales = 0;
      if (jobs && c.customer) {
        paid = true; orbitalSales = 1800 * jobs + (shadow ? 0 : 900 * c.survey);
        award(c, 'First Orbital Contract');
      } else if (linkDown && c.customer && c.fallback && freeDC >= 32) {
        income += 600;
        rows.push({ name: 'Earth backup', detail: 'Satellite delivery recovered using 32 spare ground units', value: 600 });
        award(c, 'Ground Control');
      }
      c.reserve += savings;
      if (++c.serviceAge === 6) {
        const replacement = 1200 * c.modules;
        const covered = Math.min(replacement, c.reserve);
        c.reserve -= covered; bills += replacement - covered; orbitalProfit -= replacement - covered;
        c.serviceAge = 0;
        rows.push({ name: 'Replacement shipment', detail: 'Paid from orbital reserve', value: -covered });
      }
      bills += operating + savings;
      income += orbitalSales; orbitalProfit += orbitalSales - operating - savings;
      rows.push({ name: 'Solar orbital fleet', detail: (shadow ? 'Eclipse' : 'Sunlight') + ' · operating costs and replacement savings deducted', value: orbitalProfit });
    }
    c.orbitRun = orbitalProfit > 0 ? c.orbitRun + 1 : 0;
    c.paidRun = c.orbitRun ? (paid ? c.orbitRun : c.paidRun) : 0;
    return { income, bills, threeRegions: servedRegions === 3 && premium };
  }

  function advance(s, online) {
    const c = s.campaign;
    if (c.expansion && --c.expansion === 0) c.fleet *= 10;
    const m = c.mission;
    if (!m) return;
    if (m.id === 'launch' || m.id === 'survey') {
      if (launchPadReason(s, online)) return;
      if (s.incident?.id === 'window' && s.incident.resolution !== 'mitigated') return;
    }
    if (--m.left > 0) return;
    if (m.id === 'test') { c.tested = true; award(c, 'Ready for Orbit'); }
    if (m.id === 'build') c.hangar++;
    if (m.id === 'launch') { c.modules++; c.battery++; }
    if (m.id === 'survey') { c.modules++; c.survey++; }
    c.mission = null;
    if (m.id === 'launch' || m.id === 'survey') return m.id;
  }

  const api = { regions, regionOf, research, missions, create, sites, launchPadReason, award, ipoReason, order, settle, advance,
    targets, dealThreshold, dealsOpen, mergerShare };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SoftwareCampaign = api;
})(globalThis);
