(function () {
  'use strict';
  const S = window.SoftwareFactorio, W = window.SoftwareWorld;
  const $ = id => document.getElementById(id);
  const canvas = $('world'), panel = $('panel'), mini = $('mini');
  const SAVE_KEY = 'software-factorio-prototype-v1';
  const DURATION = 28;
  const visits = window.ExecutiveVisits.create();
  let s = load() || S.create(), net = S.network(s);
  let view = { x: s.player.x, y: s.player.y, zoom: 36 };
  let map = null, opened = 'ops', tool = null, picked = null, rotation = 0, labels = true;
  let incidentInReach = false;
  let siteSection = '', palette = false, fieldTask = null, releaseInHand = null;
  let running = s.clock?.running ?? true, speed = s.clock?.speed ?? 1, elapsed = s.clock?.elapsed ?? 0;
  let lastTime = performance.now(), lastClock = lastTime, nextMini = 0;
  let keys = new Set(), pointer = null, mapDrag = null, mining = null;
  let facing = 'south', walkDistance = 0;
  let lastHover = '', toastTimer, moved = false, focusPlayer = true;

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY));
      return S.restore(raw);
    } catch { return null; }
  }
  function save() {
    try {
      s.clock = { running, speed, elapsed };
      localStorage.setItem(SAVE_KEY, JSON.stringify(s));
      $('saved').textContent = 'Saved · cycle ' + s.cycle;
      moved = false;
      return true;
    } catch {
      $('saved').textContent = 'Save unavailable';
      return false;
    }
  }
  const escape = value => String(value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
  const dollars = value => (value < 0 ? '−' : '') + '$' + Math.abs(value).toLocaleString('en-US');
  const pct = ratio => ratio === null ? '—' : Math.round(ratio * 100) + '%';
  const button = (action, label, css = '', disabled = false) =>
    '<button data-action="' + escape(action) + '" class="' + css + '"' + (disabled ? ' disabled' : '') + '>' + escape(label) + '</button>';
  const card = (title, contents, css = '') =>
    '<section class="card ' + css + '"><h3>' + escape(title) + '</h3>' + contents + '</section>';
  const paragraph = text => '<p>' + escape(text) + '</p>';
  const actions = (...buttons) => '<div class="card-actions">' + buttons.join('') + '</div>';

  function toast(message, good = true) {
    const node = $('toast');
    node.textContent = message; node.classList.toggle('bad', !good); node.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { node.hidden = true; }, 3300);
  }

  function commit(result, cue) {
    toast(result.message, result.ok);
    if (result.ok && cue) window.GameAudio.play(cue);
    if (result.ok) { refresh(); save(); }
  }

  const cycles = n => n + (n === 1 ? ' cycle' : ' cycles');
  const facilityStatus = b => b.buildLeft ? 'Building · ' + cycles(b.buildLeft) + ' left' :
    (net.grid.needsStorage.has(b.id) ? 'Awaiting stored solar energy' : net.grid.unpowered.has(b.id) ? 'Awaiting power station' : net.online.has(b.id) ? 'Connected' : 'Offline');

  const siteById = id => s.buildings.find(b => b.id === id) || s.market.businesses.find(b => b.id === id);
  const siteName = b => b.type === 'office' ? S.OFFICE_TIERS[b.level].name : b.name || S.TYPES[b.type].name;
  const shopStatus = b => b.closedAt ? 'Closed business' : b.product ? 'Customer' : S.Market.pendingLeads(s.market).some(lead => lead.id === b.id) ? 'Sales lead' : 'Prospective customer';

  function buildButton(type, label) {
    return button('equip:' + type, (label || 'Select ' + S.TYPES[type].name) + ' · ' + cycles(S.buildCycles(type)), 'primary');
  }

  function powerCard() {
    const grid = net.grid;
    if (s.stage < 5) return '';
    const shortage = grid.centers - 1 - grid.capacity;
    const building = s.buildings.filter(b => b.buildLeft && S.STATIONS.includes(b.type)).length;
    const detail = paragraph('Utility grid: 1 center · connected stations: ' + grid.stations + (building ? ' · stations under construction: ' + building : '') + ' · planned and built centers: ' + grid.centers) +
      paragraph('Business reputation: ' + grid.reputation + '/100. Reputation determines the share of normal subscription and regional usage demand.');
    return card(shortage > 0 ? 'Power shortfall · ' + shortage + (shortage === 1 ? ' center' : ' centers') : 'Electric grid', detail +
      paragraph('The utility powers your first data center. Each additional center needs one completed station on the office network, anywhere in the yard.') +
      paragraph((grid.night ? 'Night' : 'Daylight') + ' · ' + grid.capacity + ' expansion capacity · ' + grid.charged + '/' + grid.storage + ' storage units charged.') +
      paragraph('Two daylight cycles are followed by one night. Each solar station can charge one empty storage unit per daylight cycle. Each solar-powered expansion needs a charged unit at night.') +
      buildButton('storage', 'Place energy storage · ' + dollars(S.TYPES.storage.price)) + button('inventory', 'Compare power stations'), shortage > 0 ? 'alert' : '');
  }

  function equipmentDetail(type) {
    const spec = S.TYPES[type];
    if (type === 'robotfactory' && S.robotsPerCycle(s) === 2) return 'Superintelligence enables two robot shipments per connected billing cycle.';
    if (type === 'solar') return 'Powers one expansion by day. Build energy storage for night service. No reputation penalty.';
    if (!S.STATIONS.includes(type)) return spec.detail;
    return 'Powers one additional data center. ' + (spec.reputationCost ? '−' + spec.reputationCost + ' business reputation while online.' : 'No reputation penalty.');
  }

  function cloudConsole(st) {
    const C = S.Campaign, c = s.campaign, online = C.sites(s, st.online);
    const order = (action, label, disabled = false) => button('campaign:' + action, label, '', disabled);
    const regionStatus = C.regions.map(region => region + (online.includes(region) ? ' ●' : ' ○')).join('   ');
    let body = paragraph(regionStatus) + paragraph('Build a connected data center in each map region. West starts at x0, Central at x35, East at x51. Relays extend your network.') +
      actions(buildButton('datacenter'), buildButton('relay')) +
      paragraph(c.standby ? 'Standby routing sells up to 48 usage units per region and protects the premium contract on failover.' :
        'Local routing sells up to 72 usage units per region. A primary outage interrupts the premium contract.') +
      order('routing', c.standby ? 'Switch to local routing' : 'Enable standby routing');
    body += c.reserved ? actions(order('drill', c.drill ? 'Drill scheduled' : 'Run failover drill', c.drill || online.length < 2)) :
      actions(order('reserve', 'Sign premium reservation', online.length < 2));
    body += paragraph('The premium customer needs 64 spare units. Usage pays $12/unit and the reservation pays $900 per fleet block per cycle. A missed target costs $160 per block.');
    if (s.stage >= 7) {
      body += paragraph(c.fleet.toLocaleString() + ' fleet blocks per region · ' + Math.min(3, c.cloudRun) + '/3 qualifying cycles.') +
        (c.expansion ? paragraph('New fleet blocks arrive in ' + cycles(c.expansion) + '.') : c.fleet < 10000 ?
          order('fleet', 'Expand fleet 10× · ' + dollars(12000 * c.fleet), online.length < 3 || s.bank < 12000 * c.fleet) : paragraph('Global fleet at full scale.'));
    }
    return card('Regional operations', body);
  }

  function orbitalConsole(atPad) {
    const C = S.Campaign, c = s.campaign;
    const padReason = C.launchPadReason(s, net.online);
    let control = '';
    if (c.mission) control = paragraph(C.missions[c.mission.id].name + ' · ' + cycles(c.mission.left) + ' remaining');
    else if (atPad && !c.hangar) control = paragraph('Fabricate a flight module at a data center’s Orbit desk to prepare a payload.');
    else {
      const choices = !c.tested ? ['test'] : c.hangar ? ['launch', 'survey'] : ['build'];
      control = choices.map(id => button('campaign:mission:' + id, C.missions[id].name + ' · ' + dollars(C.missions[id].cost) + ' · ' + cycles(C.missions[id].cycles),
        '', s.bank < C.missions[id].cost || c.tech.length < 4 || ((id === 'launch' || id === 'survey') && !!padReason))).join('');
    }
    if (atPad) return card('Launch control', paragraph('Flight modules in hangar · ' + c.hangar) + actions(control));
    const research = Object.entries(C.research).map(([id, spec]) => {
      if (c.tech.includes(id)) return paragraph('✓ ' + spec.name);
      if (s.job?.kind === 'research' && s.job.id === id) return paragraph(spec.name + ' · ' + s.job.left + ' work remaining');
      return button('campaign:research:' + id, spec.name + ' · ' + dollars(spec.cost) + ' · ' + spec.work + ' work', '', !!s.job || s.bank < spec.cost);
    }).join('');
    let operations = paragraph('Complete four research projects in the development slot, test a restart through eclipse, then fabricate and launch a module.') +
      paragraph((padReason && ['launch', 'survey'].includes(c.mission?.id) ? 'Countdown paused. ' : '') + (padReason || 'Launch pad connected and ready.')) +
      (!s.buildings.some(b => b.type === 'launchpad') ? buildButton('launchpad', 'Place launch pad · ' + dollars(S.TYPES.launchpad.price)) : '') +
      actions(research) + actions(control);
    if (c.hangar || c.modules) operations += paragraph('The battery payload works through shadow every third cycle. An extra imagery rack earns $900 more in sunlight and carries no battery.');
    if (c.modules) operations += '<div class="orbital-readout' + (s.cycle % 3 === 0 ? ' shadow' : '') + '">' +
      '<i class="orbital-satellite" aria-hidden="true"></i><div><strong>' + (s.cycle % 3 === 0 ? 'Eclipse' : 'Sunlight') + '</strong><br>' +
      c.modules + ' commissioned · charge ' + c.battery + '/' + (2 * (c.modules - c.survey)) + '</div></div>' +
      paragraph('Replacement reserve ' + dollars(c.reserve) + '.') +
      paragraph('Each module costs $350 to operate and sets aside $250 per cycle. Replacement equipment ships every six operating cycles.') +
      (c.customer ? paragraph('Satellite imagery contract active · ' + Math.min(c.orbitRun, 3) + '/3 profitable orbital cycles.') :
        button('campaign:customer', c.pilot ? 'Sign satellite imagery contract' : 'Internal pilot awaiting first job', '', !c.pilot)) +
      button('campaign:fallback', c.fallback ? 'Disable Earth backup' : 'Enable Earth backup');
    return card('Orbital program', operations);
  }

  function yardHint() {
    if (s.incident && !s.incident.resolution) return S.EVENTS[s.incident.id].title + (incidentInReach ? ' · open Incident at the office before the next bill.' : ' · walk back to the office before the next bill.');
    if (s.stage === 1) {
      if (!s.firstSale) return s.job ? 'Commission underway. Delivery pays $120.' : 'Click the starter office to accept your first commission.';
      if (!s.buildings.some(b => b.type === 'vps')) return 'Press 3 and place a VPS near the office. Press Q to clear your cursor.';
      if (!s.products.status) return 'Click the office to build Status Board.';
      return s.products.status.status === 'ready' ? 'Click a connected VPS to deploy Status Board.' : 'Development is underway at the office.';
    }
    return [
      '', '', 'Earn revenue from returning customers in a profitable cycle to reach Software portfolio.',
      'Unlock the colocation rack: fulfill the reliability contract and earn revenue from two products in one profitable cycle. Press 4 for progress.',
      'Colocation rack unlocked. Press 4 to place it, then set Network routing to owned capacity first.',
      'Build a data center and sign its hosting contract.',
      'Open a data center to manage regional routing and failover.',
      'Manage the three-region fleet at a data center.',
      s.complete ? 'Campaign complete. Continue operating your fleet.' : 'Click a data center and open Orbit to manage flight missions.'
    ][s.stage];
  }

  function jobCard() {
    if (!s.job) return '';
    const name = s.job.kind === 'commission' ? 'Software commission' : s.job.kind === 'research' ? S.Campaign.research[s.job.id].name : S.PRODUCTS[s.job.id].name;
    const work = S.jobWork(s);
    const forecast = 'Next cycle · ' + work.team + ' team work' + (work.ai ? ' + ' + work.ai + ' AI work (' + work.ai + (work.ai === 1 ? ' credit)' : ' credits)') : '');
    return card(name, paragraph(s.job.left + ' work remaining') + paragraph(forecast) +
      '<div class="progress" aria-hidden="true"><div data-width="' + Math.round(100 * (1 - s.job.left / s.job.total)) + '"></div></div>');
  }

  function incident() {
    if (!s.incident) return '';
    const e = S.EVENTS[s.incident.id], fee = S.incidentFee(s);
    return '<section class="card alert"><span class="tag">OPEN INCIDENT · THIS CYCLE</span><h3>' + escape(e.title) +
      '</h3>' + paragraph(e.detail + ' ' + e.impact + ' Respond before the next settlement or absorb the disruption.') + (s.incident.resolution ?
        paragraph(s.incident.resolution === 'mitigated' ? 'Mitigation approved · ' + dollars(fee) + ' paid.' : 'Proceeding without extra spending.') :
        (incidentInReach ? '' : paragraph('Walk within ' + S.interactionRange + ' tiles of any side of the office to respond.')) +
        paragraph('Mitigation fees scale with company value when the incident is reported.') +
        actions(button('mitigate', e.fix + ' · ' + dollars(fee), '', !incidentInReach), button('absorb', 'Ride it out', '', !incidentInReach))) + '</section>';
  }

  function operations(st) {
    const bars = S.STAGES.map((_, i) => '<span class="' + (s.completed.includes(i + 1) ? 'done' : s.stage === i + 1 ? 'active' : '') + '"></span>').join('');
    const stage = S.STAGES[s.stage - 1];
    const goal = '<section class="card goal"><span class="tag">' + (s.complete ? 'MILESTONE COMPLETE' : 'STAGE ' + String(s.stage).padStart(2, '0') + ' / ' + String(S.STAGES.length).padStart(2, '0')) +
      '</span><h2>' + escape(stage.name) + '</h2><div class="milestones" aria-hidden="true">' + bars + '</div>' + paragraph(stage.task) + '</section>';
    const sites = s.buildings.filter(b => b.buildLeft);
    const construction = sites.length ? card('Under construction', sites.map(b =>
      paragraph(S.TYPES[b.type].name + ' (' + b.x + ', ' + b.y + ') · ' + cycles(b.buildLeft) + ' left')
    ).join('')) : '';
    const c = s.campaign;
    const cloudBills = s.stage < 6 ? 0 : S.Campaign.sites(s, st.online).length * 95 * c.fleet + 600 * c.modules;
    const fixedBills = st.bills + cloudBills + (c.listed ? 100000 : 0);
    const cycle = card('Cycle ' + String(s.cycle).padStart(2, '0'),
      '<div class="split"><span class="metric">' + st.cpu + ' compute online</span><span class="tag">' + dollars(fixedBills) + ' UPCOMING BILLS</span></div>' +
      (s.last ? paragraph('Last settlement: ' + dollars(s.income) + ' income · ' + dollars(s.expense) + ' costs') : paragraph('Builds, customer payments and bills settle automatically.')));
    const entries = s.logs.slice(0, 6).map(event => '<li><span class="tag">C' + event.cycle + '</span><span>' + escape(event.text) + '</span></li>').join('');
    const honors = c.achievements;
    return goal + construction + jobCard() + cycle + card('Activity', '<ul class="ledger">' + entries + '</ul>') +
      (honors.length ? card('Achievements', paragraph(honors.join(' · '))) : '');
  }

  function rackGuide() {
    const requiredStage = S.TYPES.rack.stage;
    if (s.stage >= requiredStage) return '';
    const contract = S.CONTRACTS.reliability;
    const fulfilled = s.fulfilled.includes('reliability');
    const progress = fulfilled ? contract.cycles : (s.contract?.id === 'reliability' ? s.contract.successes : 0);
    const paid = s.last?.productSales ?? 0;
    const profit = s.last?.profit;
    const check = (done, text) => '<li><b>' + (done ? '✓' : '○') + '</b> ' + escape(text) + '</li>';
    let next;
    if (s.stage === 1) next = 'First deploy Status Board on a connected VPS. Then serve returning customers in a profitable cycle to reach Software portfolio.';
    else if (s.stage === 2) next = 'First reach Software portfolio: serve returning customers in a profitable cycle.';
    else if (!fulfilled && !s.contract) next = 'Click a connected VPS → Network → Sign reliability contract. Have ' + contract.cpu + ' compute online to sign.';
    else if (Object.values(s.products).filter(p => p.status === 'live').length < 2) next = 'Build Backup Vault or Report Runner at the office, then deploy it to a connected host.';
    else if (paid < 2) next = 'Leave enough connected compute after the contract and first product for the second product to serve customers. Add a VPS if needed.';
    else if (!fulfilled) next = 'Keep at least ' + pct(contract.target) + ' of the contract’s ' + contract.cpu + ' compute supplied for ' + cycles(contract.cycles) + ' in a row.';
    else next = 'Keep both products serving and bring income above operating costs at the next settlement.';
    return card('Unlock the colocation rack', paragraph('Stage ' + requiredStage + ' · ' + S.STAGES[requiredStage - 1].name +
      '. Complete the contract once. Product sales and profit must qualify in the same billing cycle.') +
      '<ul class="rack-requirements">' +
      check(fulfilled, contract.name + ' · ' + progress + '/' + contract.cycles + ' consecutive cycles at ' + pct(contract.target) + ' or better') +
      check(paid >= 2, 'Different products earning revenue last cycle · ' + paid + ' of 2 needed') +
      check(profit > 0, 'Positive profit last cycle · ' + (profit == null ? 'Awaiting first settlement' : dollars(profit))) +
      '</ul>' + paragraph(next), 'goal');
  }

  function inventory() {
    return rackGuide() + '<div class="selections">' + paragraph('Select an item, then left-click a clear tile within eight tiles of the player.') +
      '</div>' + S.BUILD.map(type => {
        const spec = S.TYPES[type], locked = S.buildLock(s, type);
        return '<button class="inventory-item type-' + type + (tool === type ? ' active' : '') + '" data-action="equip:' + type + '"' + (locked && type !== 'rack' ? ' disabled' : '') +
          '><img alt="" class="equipment-icon" src="' + W.equipmentIcon(type) + '"><span><strong>' + escape(spec.name) + '</strong>' + paragraph(cycles(S.buildCycles(type)) + ' to build. ' + (locked ?
            locked + (type === 'rack' ? ' Click for requirements.' : '') : equipmentDetail(type) + ' ' + dollars(spec.bill) + '/cycle.')) +
          '</span><span class="metric">' + dollars(spec.price) + '</span></button>';
      }).join('');
  }

  function releaseControls(id, p, st) {
    const access = S.releaseAccess(s, st);
    const current = 'v' + p.release + ' live · ' + (S.supported(s, p) ?
      '+10% revenue for ' + (S.SUPPORT_WINDOW - s.cycle + p.shippedAt) + ' more billing cycles.' :
      'Ship an update for +10% revenue for ' + S.SUPPORT_WINDOW + ' cycles.');
    const modes = [['manual', 'Manual'], ['ship', 'Auto-deploy'], ['full', 'Continuous']];
    const setting = modes.map(([mode, label]) =>
      button('policy:' + id + ':' + mode, label, p.policy === mode ? 'active-filter' : '', mode !== 'manual' && !access[mode])).join('');
    let note = '';
    if (p.policy !== 'manual') {
      if (!access.ship || st.cpu < S.PRODUCTS[id].cpu) note = 'Delivery waiting for a connected lab and hosting.';
      else if (p.policy === 'ship') note = 'Start an update by hand. The lab deploys the finished build.';
      else if (!access.full) note = 'Reconnect a studio to schedule builds. The lab can still deploy finished updates.';
      else note = 'New build due every ' + S.RELEASE_INTERVAL + ' cycles. Oldest due product gets the next free slot.';
    }
    return paragraph(current) + '<div class="card-actions" aria-label="Release mode">' + setting + '</div>' + (note ? paragraph(note) : '');
  }

  function products(st, role) {
    return Object.entries(S.PRODUCTS).map(([id, spec]) => {
      const p = s.products[id], live = p?.status === 'live';
      const ready = p?.status === 'ready' || p?.updateReady;
      if (role === 'develop') {
        if (!p && (!s.firstSale || (id !== 'status' && s.stage < 3))) return '';
        const next = live ? 'v' + (p.release + 1) : 'v1';
        if (ready) return card(spec.name, paragraph(next + ' ready for deployment.') + button('carry:' + id, 'Select host for ' + next, 'primary'));
        if (s.job?.id === id) return '';
        return card(spec.name, paragraph(spec.detail) + button((live ? 'update:' : 'project:') + id,
          'Build ' + spec.name + ' ' + next, '', !!s.job));
      }
      if (role === 'automation') return live ? card(spec.name, releaseControls(id, p, st)) : '';
      if (!p) return '';
      let body = live ? paragraph('v' + p.release + ' live · ' + S.demand(s, id) + ' projected customers') :
        paragraph(ready ? 'Build ready for deployment.' : 'In development.');
      if (ready) body += button('deploy:' + id, 'Deploy ' + spec.name + ' v' + (p.release + 1), 'primary');
      if (live) body += actions(...['Budget', 'Standard', 'Premium'].map((name, i) =>
        button('price:' + id + ':' + (i + 1), name, p.tier === i + 1 ? 'active-filter' : '')));
      return card(spec.name, body);
    }).join('');
  }

  function officeTerms(tier) {
    return 'Adds ' + tier.bonus + ' to the profit multiple for new pitches, up to 15×. A growth syndicate can invest ' +
      tier.syndicatePremium + '% more cash than the expansion fund at the same price per share.';
  }

  function officeUpgrades() {
    const office = s.buildings[0], current = S.OFFICE_TIERS[office.level], next = S.OFFICE_TIERS[office.level + 1];
    const lock = S.sportsCarLock(s), cost = S.SPORTS_CAR.price;
    const car = card('Sports car', paragraph('Travel 2.5× faster with WASD.') + (s.sportsCar ?
      paragraph('Owned. Press V to switch between driving and walking.') :
      paragraph(lock || (s.bank < cost ? 'Save ' + dollars(cost) + ' in the Bank to purchase.' : 'Available to purchase.')) +
      button('buy-sports-car', 'Buy sports car · ' + dollars(cost), 'primary', !!lock || s.bank < cost)));
    let body = card(current.name, paragraph(current.bonus ? officeTerms(current) : 'Investors use your five-cycle profit record to price a round.'));
    if (!next) return body + paragraph('All office upgrades are complete.') + car;
    body += card(next.name, paragraph(officeTerms(next)) + (office.renovationLeft ?
      paragraph('Renovation underway · ' + cycles(office.renovationLeft) + ' remaining') :
      actions(button('upgrade-office', 'Renovate · ' + dollars(next.cost) + ' · ' + cycles(next.cycles), 'primary', s.bank < next.cost))));
    return body + car;
  }

  function fundraising() {
    if (s.stage < 2) return '';
    if (s.campaign.listed) return card('Public company', paragraph('Founder ownership ' + s.founder.toFixed(1) + '% · public reporting costs $100,000 per cycle.'));
    const value = S.valuation(s), tier = S.OFFICE_TIERS[s.buildings[0].level];
    let summary;
    if (value.missing) summary = 'Valuation pending · ' + s.profitHistory.length + '/5 completed cycles recorded.';
    else if (value.preMoney === null) summary = 'Five-cycle operating profit: ' + dollars(value.profit) + '. Investors need a positive total before making an offer.';
    else summary = 'Current pre-money valuation: ' + dollars(value.preMoney) + ' (' + dollars(value.profit) + ' five-cycle profit × ' + value.multiple + ').';
    let offers = paragraph('Reach a new milestone and show paying customers to seek another round.') +
      button('pitch', 'Pitch investors', '', value.preMoney === null);
    if (s.pitch) {
      offers = s.pitch.map((o, i) => {
        const preMoney = o.preMoney ?? o.cash * (100 / o.share - 1);
        return '<div class="offer">' + paragraph(o.name + ' · ' + dollars(o.cash) + ' for ' + o.share.toFixed(1) +
          '% equity at a quoted pre-money value of ' + dollars(Math.round(preMoney * 100) / 100) + '. Founder keeps ' +
          (s.founder * (100 - o.share) / 100).toFixed(1) + '%.') + button('offer:' + i, 'Accept ' + o.name) + '</div>';
      }).join('') + actions(button('decline', 'Decline offers'));
    }
    return card('Fundraising', paragraph('Founder ownership: ' + s.founder.toFixed(1) + '% · ' + s.rounds + ' rounds closed') +
      paragraph(summary) + paragraph('One profitable cycle earns 5×. Each additional profitable cycle adds 2.5×, up to 15×.') +
      paragraph(tier.bonus ? tier.name + ' · ' + officeTerms(tier) : 'Renovate the office to improve future investor offers.') +
      button('section:Upgrades', 'View office upgrades') +
      (s.profitHistory.length ? paragraph('Recent profits, oldest first: ' + s.profitHistory.map(dollars).join(' · ')) : '') +
      offers + (s.stage >= 6 ? paragraph((s.campaign.lastRoundValue ? 'Last round market cap ' + dollars(Math.round(s.campaign.lastRoundValue)) + '.' : 'Close a round to record a market cap.') + ' At hyperscale, doubling the last round valuation opens another pitch.') +
        paragraph(S.Campaign.ipoReason(s) || 'IPO available. Listing costs $1 million plus $100,000 per cycle for public reporting.') +
        actions(...['10', '20'].map(share => button('campaign:ipo:' + share, 'IPO · sell ' + share + '%', '', !!S.Campaign.ipoReason(s)))) : '') + (s.founder <= 50 ? paragraph('Shareholder consent: two profitable cycles are required before a data center purchase.') : ''));
  }

  function dealRoom() {
    const c = s.campaign, C = S.Campaign;
    if (!C.dealsOpen(c)) return s.stage < 2 ? '' : card('Mergers and acquisitions',
      paragraph('Unlock at a $100 million market cap. Last funding round: ' + dollars(Math.round(c.lastRoundValue)) + '.'));
    const offers = C.targets.map(target => {
      let terms;
      if (c.acquired.includes(target.id)) terms = paragraph('Integrated subsidiary');
      else if (c.integration?.id === target.id) terms = paragraph('Integrating · ' + cycles(c.integration.left) + ' remaining');
      else {
        const share = C.mergerShare(c, target);
        terms = paragraph('Integration takes ' + cycles(target.cycles) + '. A stock merger leaves the founder with ' + (s.founder * (1 - share)).toFixed(2) + '%.') +
          actions(button('campaign:acquire:' + target.id, 'Acquire · ' + dollars(target.price), '', !!c.integration || s.bank < target.price),
            button('campaign:merge:' + target.id, 'Merge · issue ' + (share * 100).toFixed(2) + '% equity', '', !!c.integration));
      }
      return '<div class="offer"><strong>' + escape(target.name) + '</strong>' + paragraph(target.business + ' · ' + dollars(target.revenue) +
        ' revenue and ' + dollars(target.costs) + ' costs per cycle' + (target.dev ? ' · +' + target.dev + ' development work per cycle' : '') + '.') + terms + button('locate-deal:' + target.id, 'Locate on map') + '</div>';
    });
    return card('Mergers and acquisitions', paragraph('Buy a company with cash or merge by issuing shares at your last round’s market cap of ' +
      dollars(Math.round(c.lastRoundValue)) + '. Each company brings its own customers and infrastructure after integration.') + offers.join(''));
  }

  function hosting(st) {
    const route = card('Capacity routing', paragraph('Online: ' + st.vps + ' rented · ' + st.rack + ' rack · ' + st.dc + ' data center') +
      actions(button('priority:vps', 'VPS first', s.preferred === 'vps' ? 'active-filter' : ''),
        button('priority:owned', 'Owned first', s.preferred === 'owned' ? 'active-filter' : '')));
    const contracts = Object.entries(S.CONTRACTS).filter(([, c]) => s.stage >= c.stage).map(([id, c]) =>
      card(c.name, paragraph(c.cpu + ' compute · ' + pct(c.target) + ' target · ' + dollars(c.pay) + ' per qualifying cycle') +
        (s.fulfilled.includes(id) ? paragraph(id === 'hosting' ? 'Fulfilled · customer renews while capacity is available.' : 'Fulfilled.') :
          s.contract?.id === id ? paragraph(s.contract.successes + ' / ' + c.cycles + ' consecutive cycles completed.') :
            button('contract:' + id, 'Sign contract', '', Boolean(s.contract))))).join('');
    return route + contracts;
  }

  function team(st) {
    const executives = Object.entries(S.Market.roles).map(([role, spec]) => card(spec.name,
      paragraph(s.market[role] + '/2 hired · $' + spec.wage + '/cycle each · +' + spec.bonus + ' percentage points to ' +
        (role === 'advertising' ? 'ad response' : 'sales closing') + ' per executive.' + (role === 'sales' ? ' Visits customers and follows up campaign leads.' : ' Visits prospects to promote your products.')) + actions(
        button('recruit:' + role, 'Hire · $' + spec.wage + '/cycle', '', s.market[role] >= 2 || s.bank < st.bills + spec.wage),
        button('release-exec:' + role, 'Release', '', !s.market[role])))).join('');
    return s.stage >= 2 ? card('Team and AI', paragraph(s.staff + ' developers · ' + s.credits + ' AI credits · ' + st.dev + ' base work/cycle') +
      paragraph('AI spends one prepaid credit per extra work unit, up to ' + S.AI_WORK_LIMIT + ' per cycle.') +
      (s.last?.aiCreditsUsed ? paragraph('Last cycle · ' + s.last.aiCreditsUsed + ' AI work · ' + s.last.aiCreditsUsed + (s.last.aiCreditsUsed === 1 ? ' credit spent' : ' credits spent')) : '') +
      (s.ai && !s.credits ? paragraph('Out of AI credits. Your team continues at its own pace.') : '') +
      actions(button('hire', 'Hire · $48/cycle', '', s.staff >= 3), button('reduce', 'Release developer', '', !s.staff),
        button('credits', 'Buy 3 AI credits · $30'), button('ai', s.ai ? 'AI enabled' : 'AI paused', s.ai ? 'active-filter' : ''))) + executives : '';
  }

  function researchDesk(b, st) {
    const points = s.campaign.aiResearch, next = S.AI_MILESTONES.find(m => points < m.points);
    if (!next) return card('Superintelligence achieved', paragraph('Research contracts are complete. Each connected humanoid robot factory now ships two robots per cycle.'));
    const connected = st.online.has(b.id);
    const progress = paragraph('Next milestone · ' + next.name + ' at ' + next.points + ' points.') +
      paragraph(points + ' / ' + S.RESEARCH_GOAL + ' research points · +' + st.activeResearchers + ' per cycle company-wide.') +
      '<progress aria-label="Superintelligence research" value="' + points + '" max="' + S.RESEARCH_GOAL + '"></progress>';
    const payrollReserve = st.bills + S.RESEARCHER_WAGE;
    const hiring = paragraph(b.researchers + ' / ' + S.RESEARCHER_LIMIT + ' researchers here · ' + dollars(S.RESEARCHER_WAGE) + ' per researcher per cycle.') +
      paragraph(connected ? 'Each researcher contributes one point per cycle. Contracts end when the project is complete.' :
        'Reconnect the office network to resume research. Staff remain on payroll while offline.') +
      (connected && b.researchers < S.RESEARCHER_LIMIT && s.bank < payrollReserve ? paragraph('Keep ' + dollars(payrollReserve) + ' in the bank to cover the next bills and hire.') : '') +
      actions(button('hire-researcher', 'Hire researcher', '', !connected || b.researchers >= S.RESEARCHER_LIMIT || s.bank < payrollReserve),
        button('release-researcher', 'Release researcher', '', !b.researchers));
    return card('Superintelligence program', progress + paragraph('At completion, humanoid factories double their output.')) + card('Research team', hiring);
  }

  function accounts() {
    const entries = s.last?.rows.map(row => '<li><span class="tag">' + dollars(row.value) + '</span><span>' + escape(row.name + ' · ' + row.detail) + '</span></li>').join('');
    return card('Company accounts', paragraph('Founder ownership ' + s.founder.toFixed(1) + '% · ' + s.rounds + ' funding rounds') +
      paragraph('Income ' + dollars(s.income) + ' · Costs ' + dollars(s.expense))) +
      marketNews() + (entries ? card('Last settlement', '<ul class="ledger">' + entries + '</ul>') : '');
  }

  function sections(b) {
    if (b.type === 'office') return ['Work', 'Upgrades', ...(s.stage >= 2 ? ['Team', 'Finance', 'Market'] : []), ...(s.incident ? ['Incident'] : [])];
    if (b.type === 'studio') return ['Work', 'Team'];
    if (b.type === 'lab') return ['Automation'];
    if (b.type === 'launchpad') return ['Orbit'];
    if (b.type === 'robotfactory') return ['Production'];
    if (b.type === 'aicenter') return ['Research'];
    if (S.TYPES[b.type].cpu) return ['Deploy', 'Network', ...(b.type === 'datacenter' ? ['Power', ...(s.stage >= 6 ? ['Regions'] : []), ...(s.stage === 8 ? ['Orbit'] : [])] : [])];
    if (b.type === 'relay') return ['Network', ...(s.incident ? ['Incident'] : [])];
    return ['Power'];
  }

  function marketNews() {
    const m = s.market, shock = m.lastDownturn, result = m.lastCampaign;
    const campaign = m.campaign;
    let body = campaign ? paragraph(S.PRODUCTS[campaign.product].name + ' campaign · started cycle ' + campaign.start + ' · ' + (campaign.leads === null
      ? 'Advertising to ' + campaign.targets.length + ' businesses this cycle.'
      : (m.sales ? 'Sales will follow up next cycle. ' : 'Walk to the marked leads and pitch in person. ') + S.Market.pendingLeads(m).length + ' pitches remaining.')) : '';
    if (result) body += paragraph('Last campaign · ' + result.reached + ' reached, ' + result.leads + ' interested, ' + result.won.length + ' converted.' +
      (result.won.length ? ' New customers: ' + result.won.join(', ') + '.' : ''));
    if (shock) body += paragraph(shock.cause + ' · cycle ' + shock.cycle + '. ' + shock.count + ' of ' + shock.before + ' customers stopped trading (' + Math.round(100 * shock.count / shock.before) + '%).' +
      (shock.closed.length ? ' Closed storefronts: ' + shock.closed.join(', ') + '.' : ''));
    return body;
  }

  function marketDesk() {
    const shops = s.market.businesses;
    return card('Local businesses', paragraph('Walk beside a prospect and click it to pitch a live product. Advertising can generate interested leads nearby. Check the world map for Switchyard, Slate Works and Tidewater Port, where businesses can buy 8–12 seats.') + marketNews() +
      actions(...shops.filter(b => !b.closedAt).map(b => button('visit:' + b.id, b.name + ' · ' + shopStatus(b)))));
  }

  function shopDesk(b) {
    if (b.closedAt) return paragraph('Stopped trading in cycle ' + b.closedAt + '. Its subscription has ended.');
    let fiber = '';
    if (s.firstSale) {
      const relay = net.drops.get(b.id);
      const route = relay ? 'Connected relay at ' + relay.x + ', ' + relay.y + '.' : 'Press 1 to place an office-connected relay within two tiles of this shop.';
      fiber = card('Fiber delivery', paragraph(b.seats + ' packets × $' + S.PACKET_PRICE + ' · up to ' + dollars(b.seats * S.PACKET_PRICE) + ' per cycle.') +
        paragraph(route + ' Each packet uses one spare VPS or rack compute after subscriptions and hosting contracts.') +
        (b.fiber ? paragraph('Order signed · Last delivery ' + b.fiber.delivered + '/' + b.seats + ' packets.') +
          (relay ? '' : buildButton('relay', 'Place a relay · $12')) : button('sign-fiber:' + b.id, 'Take fiber order', 'primary')));
    }
    if (b.product) return fiber + card('Business subscription', paragraph(b.seats + ' seats on ' + S.PRODUCTS[b.product].name + '. Each seat uses hosting capacity and earns the current product price when served.'));
    const m = s.market;
    const audience = S.Market.prospects(s, b);
    let body = paragraph(b.name + ' needs ' + S.PRODUCTS[b.interest].name + ' and could subscribe for ' + b.seats + ' seats.') +
      paragraph('Local campaign · $' + S.Market.fee + ' to reach ' + audience.length + ' prospects within ' + S.Market.radius + ' tiles. Ads run this cycle. ' + (m.sales ? 'Sales follows up next cycle.' : 'Visit interested businesses to close each sale.'));
    const live = Object.keys(s.products).filter(id => s.products[id].status === 'live');
    for (const id of live) {
      const chance = S.Market.odds(m, b, id);
      const offer = S.Market.pitchOffer(s, b, id);
      const pitchLabel = 'Give sales pitch' + (offer.chance == null ? '' : ' · ' + Math.round(offer.chance) + '%');
      body += card(S.PRODUCTS[id].name, button('sales-pitch:' + b.id + ':' + id, pitchLabel, 'primary', !!offer.reason) +
        (offer.reason ? paragraph(offer.reason) : '') + paragraph('Advertising: ' + chance.response + '% response × ' + chance.close +
        '% close = ' + Math.round(chance.response * chance.close / 100) + '% conversion.') +
        button('advertise:' + b.id + ':' + id, 'Advertise · $' + S.Market.fee, '', !!m.campaign || !audience.length || s.bank < S.Market.fee));
    }
    return fiber + body + (!live.length ? paragraph('Deploy your first product to advertise here.') : '') + marketNews();
  }

  function facilityBody(b, st) {
    if (b.type === 'business') return shopDesk(b);
    if (b.buildLeft) return paragraph('Construction finishes in ' + cycles(b.buildLeft) + '.');
    if (b.type === 'aicenter') return researchDesk(b, st);
    if (!net.online.has(b.id)) return paragraph(net.grid.needsStorage.has(b.id) ? 'Nighttime solar shortfall. Connect energy storage and let it charge during daylight.' : net.grid.unpowered.has(b.id) ?
      'Build and connect a power station to bring this data center online.' : 'Connect this facility to the office using network relays.') + (b.type === 'datacenter' ? powerCard() : '');
    switch (siteSection) {
      case 'Work': return jobCard() + (b.type === 'office' ? button('commission', 'Accept $' + (s.firstSale ? 68 : 120) + ' commission', '', !!s.job) : '') + products(st, 'develop');
      case 'Team': return team(st);
      case 'Market': return marketDesk();
      case 'Upgrades': return officeUpgrades();
      case 'Finance': return fundraising() + dealRoom();
      case 'Incident': return incident();
      case 'Automation': return paragraph(s.deployments + ' releases shipped. Auto-deploy needs two releases and a test lab. Continuous delivery needs four releases and a studio.') + products(st, 'automation');
      case 'Deploy': return products(st, 'deploy') || paragraph('Start a product at the office. Its builds will appear here for deployment.');
      case 'Network': return hosting(st);
      case 'Power': return powerCard();
      case 'Regions': return cloudConsole(st);
      case 'Production': return card('Assembly line', paragraph('Ships ' + S.robotsPerCycle(s) + ' humanoid ' + (S.robotsPerCycle(s) === 1 ? 'robot' : 'robots') + ' each connected billing cycle.') +
        paragraph('Sale price ' + dollars(S.TYPES.robotfactory.unitPrice) + ' · Factory upkeep ' + dollars(S.TYPES.robotfactory.bill) + '/cycle.') +
        paragraph('Robots shipped from this factory · ' + (b.shipped || 0)) + buildButton('aicenter', 'Place AI research center · ' + dollars(S.TYPES.aicenter.price)));
      case 'Orbit': return orbitalConsole(b.type === 'launchpad');
    }
  }

  function requireNearby(b) {
    if (S.nearBuilding(s, b)) return true;
    toast('Walk within ' + S.interactionRange + ' tiles of ' + siteName(b) + ' to interact.', false);
    return false;
  }

  function chooseSite(b, section = '') {
    if (b && !requireNearby(b)) {
      picked = null;
      palette = false;
      refresh();
      return false;
    }
    picked = b?.id ?? null;
    siteSection = section;
    palette = false; releaseInHand = null;
    $('reports').hidden = true;
    $('site-body').scrollTop = 0;
    refresh();
    return true;
  }

  function openPalette(showRequirements = false) {
    if (map) toggleMap();
    picked = null; releaseInHand = null; tool = null;
    palette = showRequirements || !palette;
    $('reports').hidden = true;
    $('site-body').scrollTop = 0;
    refresh();
  }

  function nextFieldTask() {
    const office = s.buildings[0];
    if (s.incident && !s.incident.resolution) return { b: office, label: incidentInReach ? 'Respond to incident' : 'Walk to office to respond', section: 'Incident' };
    const ready = Object.entries(s.products).find(([,p]) => p.status === 'ready' || p.updateReady);
    const hosts = ready ? s.buildings.filter(b => S.isDeploymentHost(b, net.online)) : [];
    const host = hosts.find(b => S.nearBuilding(s, b)) || hosts[0];
    if (host) return { b: host, label: 'Deploy ' + S.PRODUCTS[ready[0]].name, section: 'Deploy', action: 'deploy:' + ready[0] };
    if (!s.firstSale && !s.job) return { b: office, label: 'Accept $120 commission', section: 'Work', action: 'commission' };
    if (s.firstSale && !s.products.status && !s.job) return { b: office, label: 'Build Status Board', section: 'Work', action: 'project:status' };
    if (s.stage === 1 && s.firstSale && !s.market.businesses.some(b => b.fiber) && !s.campaign.achievements.includes('First Fiber Delivery')) {
      const shop = s.market.businesses.find(b => !b.closedAt);
      if (shop) return { b: shop, label: 'Inspect fiber order' };
    }
    const lead = !s.market.sales && S.Market.pendingLeads(s.market)[0];
    if (lead) return { b: lead, label: 'Visit to give sales pitch' };
    if (s.stage >= 2 && !s.market.lastCampaign && !s.market.campaign && s.market.businesses.length) {
      const prospect = s.market.businesses.find(b => !b.product && !b.closedAt && !(b.retryAt > s.cycle));
      if (prospect) return { b: prospect, label: s.market.sales ? 'Advertise a product' : 'Visit to pitch a product' };
    }
    if (s.job) return { b: office, label: 'Work remaining · ' + s.job.left, section: 'Work' };
    return null;
  }

  function refreshField(st) {
    incidentInReach = !!s.incident && S.nearOffice(s);
    const b = siteById(picked);
    if (!b) picked = null;
    const bench = $('workbench');
    bench.hidden = !!map || (!b && !palette);
    $('world').classList.toggle('deploying', !!releaseInHand);
    $('reports-button').setAttribute('aria-expanded', String(!$('reports').hidden));
    $('yard-goal').innerHTML = '<strong>' + escape(S.STAGES[s.stage - 1].name) + '</strong>' + escape(yardHint());
    fieldTask = nextFieldTask();
    if (!bench.hidden) {
      const options = b && !b.buildLeft && net.online.has(b.id) ? sections(b) : [];
      if (!options.includes(siteSection)) siteSection = options[0] || '';
      $('site-title').textContent = palette ? 'Build equipment' : siteName(b);
      $('site-status').textContent = palette ? 'Construction' : (b.type === 'business' ? shopStatus(b) : facilityStatus(b)) + ' · ' + b.x + ' / ' + b.y;
      $('site-sections').innerHTML = options.length < 2 ? '' : options.map(name =>
        '<button data-action="section:' + name + '" aria-pressed="' + (name === siteSection) + '">' + name + '</button>').join('');
      const body = $('site-body'), pos = body.scrollTop;
      body.innerHTML = palette ? inventory() : facilityBody(b, st);
      body.scrollTop = pos;
    }
    positionField();
  }

  function positionField() {
    const w = canvas.clientWidth, h = canvas.clientHeight, z = view.zoom;
    const px = x => w / 2 + (x - view.x) * z;
    const py = y => h / 2 + (y - view.y) * z;
    const badge = $('field-task'), outline = $('site-outline'), bench = $('workbench');
    badge.hidden = !fieldTask || !!map || !!tool || !!releaseInHand || palette || picked !== null || !$('reports').hidden;
    if (!badge.hidden) {
      const b = fieldTask.b, size = S.dimensions(b.type, b.rotation);
      const label = S.nearBuilding(s, b) ? fieldTask.label : 'Walk to ' + siteName(b);
      if (badge.textContent !== label) badge.textContent = label;
      badge.style.left = px(b.x + size.w / 2) + 'px'; badge.style.top = (py(b.y) - 18) + 'px';
    }
    const b = picked === null ? null : siteById(picked);
    outline.hidden = !b || !!map;
    if (bench.hidden) return;
    let x = 12, y = 85;
    if (b) {
      const size = S.dimensions(b.type, b.rotation);
      outline.style.left = px(b.x) + 'px'; outline.style.top = py(b.y) + 'px';
      outline.style.width = size.w * z + 'px'; outline.style.height = size.h * z + 'px';
      const right = px(b.x + size.w) + 12;
      x = right + bench.offsetWidth < w ? right : px(b.x) - bench.offsetWidth - 12;
      y = py(b.y) - 12;
    }
    bench.style.left = S.clamp(x, 8, w - bench.offsetWidth - 8) + 'px';
    bench.style.top = S.clamp(y, 47, h - bench.offsetHeight - 8) + 'px';
  }

  function refresh() {
    const travelMode = $('travel-mode');
    travelMode.hidden = !s.sportsCar;
    $('travel-mode-label').textContent = s.sportsCar === 'driving' ? 'Drive' : 'Walk';
    travelMode.setAttribute('aria-pressed', String(s.sportsCar === 'driving'));
    visits.sync(s);
    net = S.network(s);
    const st = S.stats(s, net);
    const release = s.products[releaseInHand];
    if (!release || (release.status !== 'ready' && !release.updateReady)) releaseInHand = null;
    $('company-label').textContent = s.companyName;
    $('company-label').title = s.companyName;
    $('bank').textContent = dollars(s.bank); $('bank').classList.toggle('bad', s.bank < 0);
    $('profit').textContent = s.last ? (s.last.profit >= 0 ? '+' : '') + dollars(s.last.profit) : '—';
    $('profit').classList.toggle('bad', Boolean(s.last && s.last.profit < 0));
    $('availability').textContent = pct(s.reliability);
    $('pause').textContent = running ? 'Ⅱ' : '▶';
    $('pause').setAttribute('aria-label', running ? 'Pause billing clock' : 'Start billing clock');
    $('speed').textContent = speed + '×';
    for (const tab of $('tabs').querySelectorAll('button')) tab.setAttribute('aria-selected', tab.dataset.action === 'tab:' + opened);
    $('hotbar').innerHTML = S.BUILD.filter(type => (!S.STATIONS.includes(type) && !['storage', 'launchpad', 'robotfactory', 'aicenter'].includes(type)) || !S.buildLock(s, type)).map(type => {
      const spec = S.TYPES[type], locked = S.buildLock(s, type);
      return '<button class="slot type-' + type + (locked ? ' locked' : '') + (tool === type ? ' active' : '') +
        '" data-action="equip:' + type + '" aria-pressed="' + (tool === type) + '" aria-label="' + escape(spec.name) +
        '" title="' + escape(spec.key + ' ' + spec.name + (locked ? (type === 'rack' ? ' · Show unlock requirements' : ' · locked') : ' · ' + dollars(spec.price))) +
        '"><kbd>' + spec.key + '</kbd><img alt="" class="equipment-icon" src="' + W.equipmentIcon(type) + '"></button>';
    }).join('');
    $('selection-hint').textContent = releaseInHand ? S.PRODUCTS[releaseInHand].name + ' · Click a connected host to deploy · Q clear' : tool ? S.TYPES[tool].name + ' · ' + dollars(S.TYPES[tool].price) + (S.STATIONS.includes(tool) ? ' · ' + (S.TYPES[tool].reputationCost ? '−' + S.TYPES[tool].reputationCost + ' reputation' : 'Reputation neutral') : '') + ' · ' + cycles(S.buildCycles(tool)) + ' · Left click place · Q clear' : 'Walk up to a facility and click to work · E to build';
    const pos = panel.scrollTop;
    refreshField(st);
    panel.innerHTML = opened === 'business' ? accounts() : operations(st);
    for (const progress of document.querySelectorAll('[data-width]')) progress.style.width = progress.dataset.width + '%';
    panel.scrollTop = pos;
    nextMini = 0;
  }

  function tab(name) { opened = name; panel.scrollTop = 0; refresh(); }
  function equip(type, fresh = false) {
    const spec = S.TYPES[type];
    if (!S.BUILD.includes(type)) return;
    if (type === 'rack' && s.stage < spec.stage) return openPalette(true);
    const locked = S.buildLock(s, type);
    if (locked) return toast(locked, false);
    if (map) toggleMap();
    palette = false; releaseInHand = null; picked = null; $('reports').hidden = true;
    tool = !fresh && tool === type ? null : type;
    rotation = 0;
    refresh();
  }

  function clockState() {
    const active = running && !document.querySelector('dialog[open]');
    $('countdown').textContent = active ? 'Next bill in ' + Math.ceil((DURATION - elapsed) / speed) + 's' : 'Clock paused';
    $('cycle-progress').value = elapsed;
    $('pause').title = running ? 'Pause the billing clock' : 'Resume the billing clock';
  }

  function advanceClock() {
    const now = performance.now();
    // Count time while the game is open, without replaying an entire system sleep.
    const seconds = Math.min(60, (now - lastClock) / 1000);
    lastClock = now;
    if (running && !document.querySelector('dialog[open]')) {
      elapsed += seconds * speed;
      while (elapsed >= DURATION) {
        elapsed -= DURATION;
        const wasComplete = s.complete;
        const previousDeployments = s.deployments, previousIncident = s.incident;
        const researchBefore = s.campaign.aiResearch;
        const honorsBefore = s.campaign.achievements.length;
        const researchLocked = !!S.buildLock(s, 'aicenter');
        const { launchedPayload, newCustomers } = S.closeCycle(s);
        if (launchedPayload) window.GameAudio.play('launch');
        else if (s.incident && s.incident !== previousIncident) window.GameAudio.play('incident');
        else if (newCustomers.length) window.GameAudio.play('sale');
        else if (s.deployments > previousDeployments) window.GameAudio.play('deploy');
        W.showSales(newCustomers);
        refresh();
        const won = !wasComplete && s.complete;
        if (won || launchedPayload) {
          elapsed %= DURATION;
          save();
          if (won) $('win-dialog').showModal();
          if (launchedPayload) {
            mining = null;
            window.OrbitalLaunch.play(launchedPayload, s.campaign.modules, s.companyName);
          }
          break;
        }
        save();
        if (s.market.lastDownturn?.cycle === s.cycle - 1) {
          const event = s.market.lastDownturn;
          toast(event.cause + ' · ' + event.count + ' of ' + event.before + ' customers stopped trading.', false);
        } else if (s.market.lastCampaign?.cycle === s.cycle - 1) {
          const won = s.market.lastCampaign.won.length;
          toast('Campaign complete · ' + won + (won === 1 ? ' new business customer.' : ' new business customers.'));
        } else if (researchBefore < S.RESEARCH_GOAL && s.campaign.aiResearch === S.RESEARCH_GOAL) {
          toast('Superintelligence achieved. Humanoid factories now ship two robots per cycle.');
        } else if (researchLocked && !S.buildLock(s, 'aicenter')) {
          toast('Humanoid factory complete. Build an AI research center with T.');
        } else if (s.incident) toast(S.EVENTS[s.incident.id].title + ' · respond near the office before the next bill.', false);
        else if (s.campaign.achievements.length > honorsBefore) toast('Achievement earned · ' + s.campaign.achievements.slice(honorsBefore).join(' · '));
      }
    }
    clockState();
  }

  function updateLocation() {
    const district = S.Geography.districtName(view.x, view.y);
    $('field-label').children[1].textContent = map ? 'WORLD MAP' : district.toUpperCase();
    const pin = s.waypoint;
    $('clear-waypoint').hidden = !pin;
    $('waypoint-bearing').hidden = !pin;
    if (pin) {
      const dx = pin.x + .5 - s.player.x, dy = pin.y + .5 - s.player.y;
      const bearing = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'][(Math.round(Math.atan2(dy, dx) * 4 / Math.PI) + 8) % 8];
      const distance = Math.round(Math.hypot(dx, dy));
      $('waypoint-bearing').textContent = distance <= 1 ? '⚑ At waypoint' : '⚑ ' + bearing + ' · ' + distance + ' tiles';
    }
  }

  function toggleMap() {
    if (map) map = null;
    else map = { x: S.WIDTH / 2, y: S.HEIGHT / 2, zoom: W.fit(canvas.clientWidth, canvas.clientHeight) };
    $('map-tools').hidden = !map; $('toolbar').hidden = Boolean(map);
    $('cursor-info').hidden = true;
    updateLocation();
    canvas.classList.toggle('mapping', Boolean(map));
    mapDrag = null; mining = null; lastHover = '';
    $('yard-goal').hidden = !!map;
    chooseSite(null);
    nextMini = 0;
  }

  function home() {
    focusPlayer = true;
    view = { ...s.player, zoom: 36 };
    chooseSite(null);
    if (map) toggleMap();
  }

  function handle(raw) {
    const [action, arg, n] = raw.split(':');
    switch (action) {
      case 'pause': advanceClock(); running = !running; save(); refresh(); return clockState();
      case 'speed': advanceClock(); speed = speed === 4 ? 1 : speed * 2; save(); refresh(); return clockState();
      case 'close-site': return chooseSite(null);
      case 'inventory': return openPalette();
      case 'section': siteSection = arg; $('site-body').scrollTop = 0; return refresh();
      case 'reports': {
        const show = $('reports').hidden;
        chooseSite(null);
        $('reports').hidden = !show;
        return refresh();
      }
      case 'field-task': {
        if (!fieldTask) return;
        const { b, section, action } = fieldTask;
        if (chooseSite(b, section) && action) handle(action);
        return;
      }
      case 'tab': return tab(arg);
      case 'equip': return equip(arg);
      case 'locate-deal': {
        const target = S.Campaign.targets.find(t => t.id === arg);
        if (!target || !S.Campaign.dealsOpen(s.campaign)) return;
        if (!map) toggleMap();
        map.x = target.x + .5; map.y = target.y + .5;
        map.zoom = Math.max(map.zoom, 10);
        return;
      }
      case 'map': return toggleMap();
      case 'clear-waypoint': s.waypoint = null; updateLocation(); return save();
      case 'home': return home();
      case 'help': advanceClock(); $('help-dialog').showModal(); return clockState();
      case 'save': return toast(save() ? 'Game saved.' : 'Could not save this game.');
      case 'reset': advanceClock(); $('reset-dialog').showModal(); return clockState();
      case 'confirm-reset':
        $('reset-dialog').close(); $('help-dialog').close();
        W.clearSales();
        keys.clear(); facing = 'south'; walkDistance = 0; mining = null; pointer = null; rotation = 0; labels = true; moved = false;
        clearTimeout(toastTimer); $('toast').hidden = true;
        s = S.create(); lastClock = performance.now(); running = true; elapsed = 0; speed = 1; tool = null; picked = null;
        home(); chooseSite(null); tab('ops'); requestCompanyName(); return save();
      case 'campaign': return commit(S.campaignOrder(s, arg, n));
      case 'visit': {
        const b = siteById(arg);
        if (!b) return;
        focusPlayer = false; view.x = b.x + .5; view.y = b.y + .5;
        return chooseSite(b);
      }
      case 'sales-pitch': {
        const result = S.Market.pitch(s, arg, n, S.log);
        if (result.ok) W.showSales(result.newCustomers);
        return commit(result, result.newCustomers?.length ? 'sale' : null);
      }
      case 'sign-fiber': return commit(S.signFiber(s, arg), 'work');
      case 'advertise': return commit(S.Market.advertise(s, arg, n));
      case 'recruit': return commit(S.staffExecutive(s, arg, 1));
      case 'release-exec': return commit(S.staffExecutive(s, arg, -1));
      case 'upgrade-office': return commit(S.upgradeOffice(s), 'build');
      case 'buy-sports-car': return commit(S.buySportsCar(s));
      case 'travel-mode':
        if (s.sportsCar && !map) {
          s.sportsCar = s.sportsCar === 'driving' ? 'walking' : 'driving';
          return commit({ ok: true, message: s.sportsCar === 'driving' ? 'Driving the sports car.' : 'Traveling on foot.' });
        }
        return;
      case 'commission': return commit(S.commission(s), 'work');
      case 'project': return commit(S.startProduct(s, arg), 'work');
      case 'update': return commit(S.startUpdate(s, arg), 'work');
      case 'policy': return commit(S.setPolicy(s, arg, n));
      case 'carry': {
        chooseSite(null);
        releaseInHand = arg;
        tool = null;
        return refresh();
      }
      case 'deploy': return commit(S.deploy(s, arg, picked), 'deploy');
      case 'contract': return commit(S.sign(s, arg));
      case 'price': return commit(S.price(s, arg, Number(n)));
      case 'priority':
        s.preferred = arg;
        return commit({ ok: true, message: arg === 'owned' ? 'Owned infrastructure gets first priority.' : 'Rented capacity gets first priority.' });
      case 'hire-researcher': return commit(S.staffResearchCenter(s, picked, 1));
      case 'release-researcher': return commit(S.staffResearchCenter(s, picked, -1));
      case 'hire': return commit(S.hire(s));
      case 'reduce':
        if (s.staff > 0) { s.staff--; return commit({ ok: true, message: 'Developer released before the next cycle.' }); }
        return;
      case 'credits': return commit(S.buyCredits(s));
      case 'ai':
        s.ai = !s.ai;
        return commit({ ok: true, message: s.ai ? 'AI assistance enabled for development jobs.' : 'AI assistance paused.' });
      case 'pitch': return commit(S.makePitch(s));
      case 'offer': return commit(S.takePitch(s, Number(arg)));
      case 'decline':
        s.pitch = null;
        return commit({ ok: true, message: 'Offers declined.' });
      case 'mitigate': return commit(S.resolve(s, true));
      case 'absorb': return commit(S.resolve(s, false));
    }
  }

  document.addEventListener('click', event => {
    const node = event.target.closest('[data-action]');
    if (!node || node.disabled) return;
    if (picked !== null && node.closest('#workbench') && node.dataset.action !== 'close-site') {
      const site = siteById(picked);
      if (!site || !requireNearby(site)) return chooseSite(null);
    }
    handle(node.dataset.action);
  });

  function cursor(camera = view) {
    if (!pointer) return null;
    const pt = W.at(camera, canvas.clientWidth, canvas.clientHeight, pointer.x, pointer.y);
    return { x: Math.floor(pt.x), y: Math.floor(pt.y) };
  }

  function rememberPointer(event) {
    const rect = canvas.getBoundingClientRect();
    pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  canvas.addEventListener('contextmenu', event => event.preventDefault());
  canvas.addEventListener('pointerleave', () => { if (!mapDrag) { pointer = null; mining = null; } });
  canvas.addEventListener('pointermove', event => {
    rememberPointer(event);
    if (!map || !mapDrag) return;
    const dx = pointer.x - mapDrag.x, dy = pointer.y - mapDrag.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) mapDrag.moved = true;
    if (mapDrag.moved) {
      map.x = S.clamp(mapDrag.cx - dx / map.zoom, 0, S.WIDTH);
      map.y = S.clamp(mapDrag.cy - dy / map.zoom, 0, S.HEIGHT);
    }
  });
  canvas.addEventListener('pointerdown', event => {
    rememberPointer(event);
    if (map) {
      if (event.button === 0) {
        mapDrag = { x: pointer.x, y: pointer.y, cx: map.x, cy: map.y, moved: false };
        canvas.setPointerCapture(event.pointerId);
      }
      return;
    }
    const { x, y } = cursor();
    const b = S.objectAt(s, x, y);
    if (event.button === 0 && releaseInHand) {
      if (!S.isDeploymentHost(b, net.online)) return toast('Choose a completed, connected VPS, rack or powered data center.', false);
      const id = releaseInHand;
      if (chooseSite(b, 'Deploy')) handle('deploy:' + id);
    } else if (event.button === 0 && tool) commit(S.build(s, tool, x, y, rotation), 'build');
    else if (event.button === 0) chooseSite(b);
    else if (event.button === 2 && b && S.BUILD.includes(b.type) && requireNearby(b)) mining = { id: b.id, end: performance.now() + 400 };
  });
  window.addEventListener('pointerup', event => {
    mining = null;
    if (!map || !mapDrag || event.button !== 0) return;
    const { moved: dragged } = mapDrag;
    mapDrag = null;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    if (!dragged && pointer) {
      const target = W.targetAtPointer(pointer.x, pointer.y);
      const cell = target || cursor(map);
      if (S.terrain(cell.x, cell.y) === 'edge') return;
      if (event.shiftKey) {
        s.waypoint = {x: cell.x, y: cell.y};
        updateLocation(); save();
        return;
      }
      focusPlayer = false;
      view.x = cell.x + 0.5; view.y = cell.y + 0.5;
      toggleMap();
      chooseSite(S.objectAt(s, cell.x, cell.y));
      if (target) toast(target.name + ' · Manage deals at your office Finance desk.');
    }
  });
  canvas.addEventListener('pointercancel', () => { mining = null; mapDrag = null; });
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    rememberPointer(event);
    const camera = map || view;
    const before = W.at(camera, canvas.clientWidth, canvas.clientHeight, pointer.x, pointer.y);
    camera.zoom = S.clamp(camera.zoom * (event.deltaY < 0 ? 1.18 : 1 / 1.18),
      map ? Math.min(2, W.fit(canvas.clientWidth, canvas.clientHeight)) : 16, map ? 28 : 100);
    const after = W.at(camera, canvas.clientWidth, canvas.clientHeight, pointer.x, pointer.y);
    camera.x = S.clamp(camera.x + before.x - after.x, 0, S.WIDTH);
    camera.y = S.clamp(camera.y + before.y - after.y, 0, S.HEIGHT);
    if (!map) focusPlayer = false;
    nextMini = 0;
  }, { passive: false });

  const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);
  window.addEventListener('keydown', event => {
    if (document.querySelector('dialog[open]') || event.ctrlKey || event.metaKey) return;
    if (movement.has(event.code)) {
      if (picked !== null || palette) chooseSite(null);
      event.preventDefault();
      keys.add(event.code);
      return;
    }
    if (event.repeat) return;
    if (event.code.startsWith('Digit') || ['KeyB', 'KeyP', 'KeyH', 'KeyT'].includes(event.code)) {
      const key = event.code.startsWith('Key') ? event.code.slice(3) : Number(event.code.slice(5));
      const type = S.BUILD.find(id => S.TYPES[id].key === key);
      if (type) { event.preventDefault(); equip(type); }
      return;
    }
    if (event.code === 'KeyM' || (event.code === 'Tab' && !event.shiftKey)) { event.preventDefault(); toggleMap(); }
    if (event.code === 'KeyE') { event.preventDefault(); openPalette(); }
    if (event.code === 'KeyV' && s.sportsCar && !map) { event.preventDefault(); handle('travel-mode'); }
    if (event.code === 'Pause') { event.preventDefault(); handle('pause'); }
    if (event.code === 'F9') { event.preventDefault(); home(); }
    if (event.code === 'AltLeft' || event.code === 'AltRight') { event.preventDefault(); labels = !labels; }
    if (event.code === 'Escape') {
      event.preventDefault();
      if (map) toggleMap();
      else if (picked !== null || palette || !$('reports').hidden) chooseSite(null);
      else if (tool || releaseInHand) { tool = null; releaseInHand = null; refresh(); }
      else handle('help');
    }
    if ((event.code === 'KeyQ' || event.code === 'KeyR') && !map) {
      event.preventDefault();
      const cell = cursor();
      const b = cell && S.objectAt(s, cell.x, cell.y);
      if (event.code === 'KeyQ') {
        if (tool || releaseInHand) { tool = null; releaseInHand = null; refresh(); }
        else if (b && S.BUILD.includes(b.type) && requireNearby(b)) { equip(b.type, true); rotation = b.rotation; }
      } else {
        const direction = event.shiftKey ? -1 : 1;
        if (tool) rotation = (rotation + direction + 4) % 4;
        else if (b && S.BUILD.includes(b.type)) commit(S.rotate(s, b.id, direction));
      }
    }
  });
  window.addEventListener('keyup', event => { keys.delete(event.code); });
  window.addEventListener('blur', () => { keys.clear(); mining = null; mapDrag = null; if (moved) save(); });

  function walk(dt) {
    if (document.querySelector('dialog[open]')) { keys.clear(); return 0; }
    let dx = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    let dy = Number(keys.has('KeyS')) - Number(keys.has('KeyW'));
    if (!dx && !dy) return 0;
    const magnitude = Math.hypot(dx, dy);
    const driving = s.sportsCar === 'driving';
    const speed = map ? 16 : driving ? S.SPORTS_CAR.speed : 7.2;
    const rate = dt * speed / magnitude;
    dx *= rate; dy *= rate;
    if (map) {
      map.x = S.clamp(map.x + dx, 0, S.WIDTH);
      map.y = S.clamp(map.y + dy, 0, S.HEIGHT);
      return 0;
    }
    function passable(x, y) {
      for (const [ox, oy] of [[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]]) {
        const tx = Math.floor(x + ox), ty = Math.floor(y + oy);
        if (!S.Geography.walkable(tx, ty) || S.objectAt(s, tx, ty)) return false;
      }
      return true;
    }
    const { x, y } = s.player;
    // Keep collision checks spaced as closely as they are at walking speed.
    const steps = driving ? Math.max(1, Math.ceil(dt * speed / .36)) : 1;
    dx /= steps; dy /= steps;
    for (let step = 0; step < steps; step++) {
      if (passable(s.player.x + dx, s.player.y)) s.player.x += dx;
      if (passable(s.player.x, s.player.y + dy)) s.player.y += dy;
    }
    focusPlayer = true;
    const actualX = s.player.x - x, actualY = s.player.y - y;
    if (!actualX && !actualY) return 0;
    if (actualX) facing = actualX < 0 ? 'west' : 'east';
    else facing = actualY < 0 ? 'north' : 'south';
    moved = true;
    return Math.hypot(actualX, actualY);
  }

  function render(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    visits.update(running && !document.querySelector('dialog[open]') ? dt * speed : 0);
    const distance = walk(dt);
    if (distance && picked !== null && !S.nearBuilding(s, siteById(picked))) chooseSite(null);
    if (distance && s.incident && !s.incident.resolution && incidentInReach !== S.nearOffice(s)) refreshField(S.stats(s));
    walkDistance = distance ? walkDistance + distance : 0;
    if (mining && now >= mining.end) {
      const cell = cursor(), id = mining.id;
      mining = null;
      if (cell && S.objectAt(s, cell.x, cell.y)?.id === id) commit(S.remove(s, id), 'salvage');
    }
    if (focusPlayer && !map) { view.x = s.player.x; view.y = s.player.y; }
    const executives = visits.traveling;
    const cell = map ? null : cursor();
    let hover = '', validity = null;
    if (cell && S.terrain(cell.x, cell.y) !== 'edge') {
      const b = S.objectAt(s, cell.x, cell.y);
      if (releaseInHand) {
        const canDeploy = S.isDeploymentHost(b, net.online);
        validity = { ok: canDeploy && S.nearBuilding(s, b) };
        hover = canDeploy && !validity.ok ? 'Walk closer to this host to deploy' : canDeploy ? 'Deploy ' + S.PRODUCTS[releaseInHand].name + ' via ' + S.TYPES[b.type].name : 'Choose a connected host';
      } else if (tool) {
        validity = S.placement(s, tool, cell.x, cell.y, rotation, net);
        hover = (tool === 'datacenter' && s.stage >= 6 ? S.Campaign.regionOf(cell.x) + ' region · ' : '') + validity.message;
        if (tool === 'relay' && validity.source) {
          const count = s.market.businesses.filter(b => !b.closedAt && S.distance({ ...cell, type: tool }, b) <= S.FIBER_REACH).length;
          if (count) hover += ' Reaches ' + count + (count === 1 ? ' storefront.' : ' storefronts.');
        }
      } else if (b?.type === 'business') {
        hover = b.name + ' · ' + shopStatus(b) + (S.nearBuilding(s, b) ? ' · Click to inspect' : ' · Walk closer to inspect');
      } else if (b) {
        hover = mining?.id === b.id ? 'Dismantling…' : siteName(b) + ' · ' + facilityStatus(b) + (S.nearBuilding(s, b) ? ' · Click to manage' : ' · Walk closer to manage');
      }
    }
    if (pointer && !tool && !releaseInHand) {
      const point = W.at(map || view, canvas.clientWidth, canvas.clientHeight, pointer.x, pointer.y);
      const worker = executives.find(w => Math.abs(w.x - point.x) < .34 && Math.abs(w.y - .16 - point.y) < .48);
      if (worker) {
        const destination = worker.returning ? 'Office' : worker.shop.name + (worker.shop.product ? ' · Customer' : ' · Prospect');
        hover = S.Market.roles[worker.role].name + ' · ' + destination;
      }
    }
    if (lastHover !== hover) {
      const info = $('cursor-info');
      info.hidden = !hover; info.textContent = hover;
      lastHover = hover;
    }
    positionField();
    W.draw(canvas, s, map || view, { map: Boolean(map), network: net, executives, view, facing, walkDistance, labels, deploying: !!releaseInHand, pointer: cell, tool, rotation, placement: validity });
    if (now > nextMini) {
      W.minimap(mini, s, canvas, view, net);
      updateLocation();
      const location = map ? s.player : view;
      $('coords').textContent = Math.floor(location.x) + ' / ' + Math.floor(location.y) + ' · C' + s.cycle + (s.stage >= 5 ? (net.grid.night ? ' · NIGHT' : ' · DAY') : '');
      nextMini = now + 180;
    }
    requestAnimationFrame(render);
  }

  const companyInput = $('company-name');
  function requestCompanyName() {
    companyInput.value = '';
    companyInput.setCustomValidity('');
    $('company-dialog').showModal();
    clockState();
  }
  $('company-dialog').addEventListener('cancel', event => event.preventDefault());
  companyInput.addEventListener('input', () => companyInput.setCustomValidity(''));
  $('name-suggestions').addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    companyInput.value = button.textContent;
    companyInput.setCustomValidity('');
    companyInput.focus();
  });
  $('company-form').addEventListener('submit', event => {
    event.preventDefault();
    const name = companyInput.value.trim();
    if (!name) {
      companyInput.setCustomValidity('Enter a company name or choose a suggestion.');
      companyInput.reportValidity();
      return;
    }
    s.companyName = name;
    save();
    refresh();
    lastClock = performance.now();
    $('company-dialog').close();
  });
  for (const dialog of document.querySelectorAll('dialog')) {
    dialog.addEventListener('close', () => { lastClock = performance.now(); clockState(); });
  }
  window.addEventListener('beforeunload', save);
  if (!s.companyName) requestCompanyName();
  setInterval(advanceClock, 250);
  clockState();
  setInterval(() => { if (moved) save(); }, 2500);
  refresh();
  requestAnimationFrame(render);
})();
