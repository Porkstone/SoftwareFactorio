(function () {
  'use strict';
  const S = window.SoftwareFactorio, W = window.SoftwareWorld;
  const $ = id => document.getElementById(id);
  const canvas = $('world'), panel = $('panel'), mini = $('mini');
  const SAVE_KEY = 'software-factorio-prototype-v1';
  const SYMBOLS = { relay: '✛', studio: '⌘', vps: '▤', rack: '▥', datacenter: '▦', lab: '◇', coal: '▰', gas: '♨', nuclear: '☢', solar: '☀' };
  const DURATION = 28;
  let s = load() || S.create(), net = S.network(s);
  let view = { x: s.player.x, y: s.player.y, zoom: 36 };
  let map = null, opened = 'ops', tool = null, picked = null, rotation = 0, labels = true;
  let running = s.clock?.running ?? true, speed = s.clock?.speed ?? 1, elapsed = s.clock?.elapsed ?? 0;
  let lastTime = performance.now(), lastClock = lastTime, nextMini = 0;
  let keys = new Set(), pointer = null, mapDrag = null, mining = null, facing = 1;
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

  function commit(result, notify = true) {
    if (notify) toast(result.message, result.ok);
    if (result.ok) { refresh(); save(); }
  }

  const cycles = n => n + (n === 1 ? ' cycle' : ' cycles');
  const underway = type => s.buildings.some(b => b.type === type && b.buildLeft > 0);
  const facilityStatus = b => b.buildLeft ? 'Building · ' + cycles(b.buildLeft) + ' left' :
    (net.grid.unpowered.has(b.id) ? 'Awaiting power station' : net.online.has(b.id) ? 'Connected' : 'Offline');

  function buildButton(type, label) {
    return button('equip:' + type, (label || 'Select ' + S.TYPES[type].name) + ' · ' + cycles(S.buildCycles(type)), 'primary');
  }

  function powerCard() {
    const grid = net.grid;
    if (s.stage < 5 || !grid.centers) return '';
    const shortage = grid.centers - 1 - grid.stations;
    const building = s.buildings.filter(b => b.buildLeft && S.STATIONS.includes(b.type)).length;
    const detail = paragraph('Utility grid: 1 center · connected stations: ' + grid.stations + (building ? ' · stations under construction: ' + building : '') + ' · planned and built centers: ' + grid.centers) +
      paragraph('Business reputation: ' + grid.reputation + '/100. Reputation determines the share of normal subscription and regional usage demand.');
    return card(shortage > 0 ? 'Power shortfall · ' + shortage + (shortage === 1 ? ' center' : ' centers') : 'Electric grid', detail +
      paragraph('The utility powers your first data center. Each additional center needs one completed station on the office network, anywhere in the yard.') +
      button('tab:build', 'Compare power stations'), shortage > 0 ? 'alert' : '');
  }

  function equipmentDetail(type) {
    const spec = S.TYPES[type];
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

  function orbitalConsole() {
    const C = S.Campaign, c = s.campaign;
    const research = Object.entries(C.research).map(([id, spec]) => {
      if (c.tech.includes(id)) return paragraph('✓ ' + spec.name);
      if (s.job?.kind === 'research' && s.job.id === id) return paragraph(spec.name + ' · ' + s.job.left + ' work remaining');
      return button('campaign:research:' + id, spec.name + ' · ' + dollars(spec.cost) + ' · ' + spec.work + ' work', '', !!s.job || s.bank < spec.cost);
    }).join('');
    let control = '';
    if (c.mission) control = paragraph(C.missions[c.mission.id].name + ' · ' + cycles(c.mission.left) + ' remaining');
    else {
      const choices = !c.tested ? ['test'] : c.hangar ? ['launch', 'survey'] : ['build'];
      control = choices.map(id => button('campaign:mission:' + id, C.missions[id].name + ' · ' + dollars(C.missions[id].cost) + ' · ' + cycles(C.missions[id].cycles),
        '', s.bank < C.missions[id].cost || c.tech.length < 4)).join('');
    }
    let operations = paragraph('Complete four research projects in the development slot, test a restart through eclipse, then fabricate and launch a module.') +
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

  function goalAction(st) {
    if (s.stage === 8) return paragraph(s.complete ? 'Campaign complete. Expand the fleet or pursue a public listing in Business.' : 'Manage research, launch and contracts in the orbital program below.');
    if (s.stage === 7) return paragraph('Connect West, Central and East. Keep the premium reservation supplied while all three regions serve usage customers.');
    if (s.stage === 6) return paragraph(s.campaign.achievements.includes('Second Region') ? 'Enable standby routing, sign the premium reservation and schedule a failover drill.' : 'Connect data centers in two different regions and let both serve usage customers for one billing cycle.');
    if (s.stage === 1) {
      if (!s.firstSale) {
        return s.job ? paragraph('The commission is queued. One billing cycle completes it.') :
          paragraph('Your office can deliver the job without renting a server.') + button('commission', 'Accept $120 commission', 'primary');
      }
      if (!st.vps && !underway('vps')) return paragraph('Place a VPS terminal on an empty tile within four tiles of the office. Green sockets indicate a live connection.') + buildButton('vps', 'Select first VPS · $45');
      const status = s.products.status?.status;
      if (status === 'ready' && !st.vps) return paragraph('Status Board is ready. Deploy once your VPS is connected.');
      if (status === 'ready') return button('deploy:status', 'Deploy Status Board', 'primary');
      if (status === 'building') return paragraph('Status Board is in development. Build work advances automatically. Deploy it when ready.');
      return button('project:status', 'Build Status Board', 'primary');
    }
    if (s.stage === 2) {
      return paragraph('Serving customers. A renewal arrives after two consecutive paying cycles. Manage the next release in Business.') + button('tab:business', 'Manage releases');
    }
    if (s.stage === 3) {
      if (st.cpu < 104 && !underway('vps')) return paragraph('A second VPS gives your products and reliability contract room to run together.') + buildButton('vps', 'Select second VPS · $45');
      const backup = s.products.backup?.status;
      const report = s.products.reports?.status;
      if (backup !== 'live' && report !== 'live') {
        if (backup === 'ready' || report === 'ready') return button('deploy:' + (backup === 'ready' ? 'backup' : 'reports'), 'Deploy second product', 'primary');
        if (s.job) return paragraph('The development slot is busy. Work advances each billing cycle.');
        return button('project:backup', 'Build Backup Vault', 'primary');
      }
      if (!s.contract && !s.fulfilled.includes('reliability')) return paragraph('Keep enough compute for the contract and at least some customers from each product.') + button('contract:reliability', 'Sign reliability contract', 'primary');
      return paragraph('Serving both products. Keep the contract supplied for two consecutive cycles.');
    }
    if (s.stage === 4) {
      if (!st.rack && underway('rack')) return paragraph('The rack is under construction. Rented capacity can serve customers during the build.');
      if (!st.rack) return paragraph('A connected rack costs $320. Raise investment in Business or save product profits.') + actions(buildButton('rack', 'Select rack · $320'), button('tab:business', 'Open Business'));
      if (s.preferred !== 'owned') return button('priority:owned', 'Route traffic to owned racks', 'primary');
      return paragraph('Keep enough capacity for at least 90% availability. A cycle must serve more than 52 compute from the rack.');
    }
    if (!st.dc && underway('datacenter')) return paragraph('The data center is under construction. Sign your first hosting customer once it is connected.');
    if (!st.dc) return paragraph('A connected data center costs $1,150 and needs a clear 3 × 2 footprint. Use relays to reach larger yards.') + actions(buildButton('datacenter', 'Select data center · $1,150'), button('tab:business', 'Open Business'));
    if (!s.contract && !s.fulfilled.includes('hosting')) return button('contract:hosting', 'Sign first hosting customer', 'primary');
    return paragraph('Profitable data center cycles: ' + Math.min(s.dcRun, 2) + '/2. Keep customer capacity available.');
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
    const e = S.EVENTS[s.incident.id];
    return '<section class="card alert"><span class="tag">OPEN INCIDENT · THIS CYCLE</span><h3>' + escape(e.title) +
      '</h3>' + paragraph(e.detail + ' ' + e.impact + ' Respond before the next settlement or absorb the disruption.') + (s.incident.resolution ?
        paragraph(s.incident.resolution === 'mitigated' ? 'Mitigation approved.' : 'Proceeding without extra spending.') :
        actions(button('mitigate', e.fix + ' · ' + dollars(e.cost)), button('absorb', 'Ride it out'))) + '</section>';
  }

  function operations(st) {
    const bars = S.STAGES.map((_, i) => '<span class="' + (s.completed.includes(i + 1) ? 'done' : s.stage === i + 1 ? 'active' : '') + '"></span>').join('');
    const stage = S.STAGES[s.stage - 1];
    const goal = '<section class="card goal"><span class="tag">' + (s.complete ? 'MILESTONE COMPLETE' : 'STAGE ' + String(s.stage).padStart(2, '0') + ' / ' + String(S.STAGES.length).padStart(2, '0')) +
      '</span><h2>' + escape(stage.name) + '</h2><div class="milestones" aria-hidden="true">' + bars + '</div>' + paragraph(stage.task) +
      goalAction(st) + '</section>';
    const sites = s.buildings.filter(b => b.buildLeft);
    const construction = sites.length ? card('Under construction', sites.map(b =>
      paragraph(S.TYPES[b.type].name + ' (' + b.x + ', ' + b.y + ') · ' + cycles(b.buildLeft) + ' left')
    ).join('')) : '';
    const b = s.buildings.find(item => item.id === picked);
    const inspected = b ? card(S.TYPES[b.type].name, paragraph(facilityStatus(b) +
      ' · tile ' + b.x + ', ' + b.y + (b.id ? ' · ' + dollars(S.TYPES[b.type].bill) + (b.buildLeft ? '/cycle after completion' : '/cycle') : '')) +
      (b.id ? paragraph('Hold right mouse on this building to dismantle.') : paragraph('This office anchors your network.'))) : '';
    const c = s.campaign;
    const cloudBills = s.stage < 6 ? 0 : S.Campaign.sites(s, st.online).length * 95 * c.fleet + 600 * c.modules;
    const fixedBills = st.bills + cloudBills + (c.listed ? 100000 : 0);
    const cycle = card('Cycle ' + String(s.cycle).padStart(2, '0'),
      '<div class="split"><span class="metric">' + st.cpu + ' compute online</span><span class="tag">' + dollars(fixedBills) + ' UPCOMING BILLS</span></div>' +
      (s.last ? paragraph('Last settlement: ' + dollars(s.income) + ' income · ' + dollars(s.expense) + ' costs') : paragraph('Builds, customer payments and bills settle automatically.')));
    const entries = s.logs.slice(0, 6).map(event => '<li><span class="tag">C' + event.cycle + '</span><span>' + escape(event.text) + '</span></li>').join('');
    const lateGame = (s.stage === 8 ? orbitalConsole() : '') + (s.stage >= 6 ? cloudConsole(st) : '');
    const honors = s.campaign.achievements;
    return incident() + powerCard() + goal + lateGame + (honors.length ? card('Achievements', paragraph(honors.join(' · '))) : '') + construction + jobCard() + inspected + cycle + card('Activity', '<ul class="ledger">' + entries + '</ul>');
  }

  function inventory() {
    return '<div class="selections"><h2>Inventory</h2>' + paragraph('Select an item, then left-click a clear tile within eight tiles of the player.') +
      '</div>' + S.BUILD.map(type => {
        const spec = S.TYPES[type], locked = s.stage < spec.stage;
        return '<button class="inventory-item type-' + type + (tool === type ? ' active' : '') + '" data-action="equip:' + type + '"' + (locked ? ' disabled' : '') +
          '><span class="symbol" aria-hidden="true">' + SYMBOLS[type] + '</span><span><strong>' + escape(spec.name) + '</strong>' + paragraph(cycles(S.buildCycles(type)) + ' to build. ' + (locked ?
            'Unlocks at ' + S.STAGES[spec.stage - 1].name + '.' : equipmentDetail(type) + ' ' + dollars(spec.bill) + '/cycle.')) +
          '</span><span class="metric">' + dollars(spec.price) + '</span></button>';
      }).join('');
  }

  function releaseControls(id, p, st) {
    const access = S.releaseAccess(s, st);
    const next = 'v' + (p.release + 1);
    const building = s.job?.kind === 'update' && s.job.id === id;
    const current = 'v' + p.release + ' live · ' + (S.supported(s, p) ?
      '+10% revenue for ' + (S.SUPPORT_WINDOW - s.cycle + p.shippedAt) + ' more billing cycles.' :
      'Ship an update for +10% revenue for ' + S.SUPPORT_WINDOW + ' cycles.');
    let release = button('update:' + id, 'Develop ' + next, '', Boolean(s.job));
    if (p.updateReady) release = button('deploy:' + id, 'Deploy ' + next, 'primary');
    else if (building) release = paragraph(next + ' in development · ' + s.job.left + ' work remaining');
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
    return paragraph(current) + release + '<div class="card-actions" aria-label="Release mode">' + setting + '</div>' + (note ? paragraph(note) : '');
  }

  function products(st) {
    return Object.entries(S.PRODUCTS).map(([id, spec]) => {
      const p = s.products[id];
      let body = paragraph(spec.detail);
      if (p?.status === 'live') {
        body += releaseControls(id, p, st);
        body += paragraph(S.demand(s, id) + ' projected customers · ' + spec.cpu + ' compute each');
        body += actions(...['Budget', 'Standard', 'Premium'].map((name, i) =>
          button('price:' + id + ':' + (i + 1), name, p.tier === i + 1 ? 'active-filter' : '')));
      } else if (p?.status === 'ready') body += button('deploy:' + id, 'Deploy', 'primary');
      else if (p?.status === 'building') body += paragraph('In development.');
      else if (!s.firstSale || (id !== 'status' && s.stage < 3)) body += paragraph(id === 'status' ? 'Deliver the starter commission first.' : 'Unlocks at Software portfolio.');
      else body += button('project:' + id, 'Develop · ' + spec.work + ' work', '', Boolean(s.job));
      return card(spec.name, body);
    }).join('');
  }

  function fundraising() {
    if (s.stage < 2) return '';
    if (s.campaign.listed) return card('Public company', paragraph('Founder ownership ' + s.founder.toFixed(1) + '% · public reporting costs $100,000 per cycle.'));
    const value = S.valuation(s);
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
      }).join('') + actions(button('decline', 'Decline both'));
    }
    return card('Fundraising', paragraph('Founder ownership: ' + s.founder.toFixed(1) + '% · ' + s.rounds + ' rounds closed') +
      paragraph(summary) + paragraph('One profitable cycle earns 5×. Each additional profitable cycle adds 2.5×, up to 15×.') +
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
        ' revenue and ' + dollars(target.costs) + ' costs per cycle' + (target.dev ? ' · +' + target.dev + ' development work per cycle' : '') + '.') + terms + '</div>';
    });
    return card('Mergers and acquisitions', paragraph('Buy a company with cash or merge by issuing shares at your last round’s market cap of ' +
      dollars(Math.round(c.lastRoundValue)) + '. Each company brings its own customers and infrastructure after integration.') + offers.join(''));
  }

  function business(st) {
    const route = card('Capacity routing', paragraph('Online: ' + st.vps + ' rented · ' + st.rack + ' rack · ' + st.dc + ' data center') +
      actions(button('priority:vps', 'VPS first', s.preferred === 'vps' ? 'active-filter' : ''),
        button('priority:owned', 'Owned first', s.preferred === 'owned' ? 'active-filter' : '')));
    const contracts = Object.entries(S.CONTRACTS).filter(([, c]) => s.stage >= c.stage).map(([id, c]) =>
      card(c.name, paragraph(c.cpu + ' compute · ' + pct(c.target) + ' target · ' + dollars(c.pay) + ' per qualifying cycle') +
        (s.fulfilled.includes(id) ? paragraph(id === 'hosting' ? 'Fulfilled · customer renews while capacity is available.' : 'Fulfilled.') :
          s.contract?.id === id ? paragraph(s.contract.successes + ' / ' + c.cycles + ' consecutive cycles completed.') :
            button('contract:' + id, 'Sign contract', '', Boolean(s.contract))))).join('');
    const staff = s.stage >= 2 ? card('Team and AI', paragraph(s.staff + ' developers · ' + s.credits + ' AI credits · ' + st.dev + ' base work/cycle') +
      paragraph('AI spends one prepaid credit per extra work unit, up to ' + S.AI_WORK_LIMIT + ' per cycle.') +
      (s.last?.aiCreditsUsed ? paragraph('Last cycle · ' + s.last.aiCreditsUsed + ' AI work · ' + s.last.aiCreditsUsed + (s.last.aiCreditsUsed === 1 ? ' credit spent' : ' credits spent')) : '') +
      (s.ai && !s.credits ? paragraph('Out of AI credits. Your team continues at its own pace.') : '') +
      actions(button('hire', 'Hire · $48/cycle', '', s.staff >= 3), button('reduce', 'Release developer', '', !s.staff),
        button('credits', 'Buy 3 AI credits · $30'), button('ai', s.ai ? 'AI enabled' : 'AI paused', s.ai ? 'active-filter' : ''))) : '';
    const entries = s.last?.rows.map(row => '<li><span class="tag">' + dollars(row.value) + '</span><span>' + escape(row.name + ' · ' + row.detail) + '</span></li>').join('');
    const ledger = entries ? card('Last settlement', '<ul class="ledger">' + entries + '</ul>') : '';
    return '<div class="selections"><h2>Business</h2>' + paragraph('Manage products, funding, and infrastructure.') + '</div>' +
      (s.deployments ? card('Release skills', paragraph(s.deployments + ' versions shipped across your products.') +
        paragraph('Auto-deploy · ' + S.AUTO_SHIP + ' deployments and a connected test lab.') +
        paragraph('Continuous delivery · ' + S.AUTO_BUILD + ' deployments, a connected lab and a dev studio.')) : '') +
      products(st) + route + contracts + staff + fundraising() + dealRoom() + (s.firstSale ? card('Commission work', paragraph('Earn $68 from a small local commission, useful when cash runs low.') +
      button('commission', 'Accept commission', '', Boolean(s.job))) : '') + ledger;
  }

  function refresh() {
    net = S.network(s);
    const st = S.stats(s);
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
    $('hotbar').innerHTML = S.BUILD.filter(type => !S.STATIONS.includes(type) || s.stage >= S.TYPES[type].stage).map(type => {
      const spec = S.TYPES[type], locked = s.stage < spec.stage;
      return '<button class="slot type-' + type + (locked ? ' locked' : '') + (tool === type ? ' active' : '') +
        '" data-action="equip:' + type + '" aria-pressed="' + (tool === type) + '" aria-label="' + escape(spec.name) +
        '" title="' + escape(spec.key + ' ' + spec.name + (locked ? ' · locked' : ' · ' + dollars(spec.price))) +
        '"><kbd>' + spec.key + '</kbd><span class="symbol" aria-hidden="true">' + SYMBOLS[type] + '</span></button>';
    }).join('');
    $('selection-hint').textContent = tool ? S.TYPES[tool].name + ' · ' + dollars(S.TYPES[tool].price) + (S.STATIONS.includes(tool) ? ' · ' + (S.TYPES[tool].reputationCost ? '−' + S.TYPES[tool].reputationCost + ' reputation' : 'Reputation neutral') : '') + ' · ' + cycles(S.buildCycles(tool)) + ' · Left click place · Q clear' : 'Select equipment to build';
    const pos = panel.scrollTop;
    panel.innerHTML = opened === 'build' ? inventory() : opened === 'business' ? business(st) : operations(st);
    for (const progress of panel.querySelectorAll('[data-width]')) progress.style.width = progress.dataset.width + '%';
    panel.scrollTop = pos;
    nextMini = 0;
  }

  function tab(name) { opened = name; panel.scrollTop = 0; refresh(); }
  function equip(type, fresh = false) {
    const spec = S.TYPES[type];
    if (!S.BUILD.includes(type)) return;
    if (s.stage < spec.stage) return toast('Unlocks at ' + S.STAGES[spec.stage - 1].name + '.', false);
    if (map) toggleMap();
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
        const { launchedPayload } = S.closeCycle(s);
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
        if (s.incident) toast(S.EVENTS[s.incident.id].title + ' · respond in Operations before settlement.', false);
      }
    }
    clockState();
  }

  function toggleMap() {
    if (map) map = null;
    else map = { x: S.WIDTH / 2, y: S.HEIGHT / 2, zoom: W.fit(canvas.clientWidth, canvas.clientHeight) };
    $('map-tools').hidden = !map; $('toolbar').hidden = Boolean(map);
    $('cursor-info').hidden = true;
    $('field-label').children[1].textContent = map ? 'WORLD MAP' : 'FOUNDERS YARD';
    canvas.classList.toggle('mapping', Boolean(map));
    mapDrag = null; mining = null; lastHover = '';
    nextMini = 0;
  }

  function home() {
    focusPlayer = true;
    view = { ...s.player, zoom: 36 };
    if (map) toggleMap();
  }

  function handle(raw) {
    const [action, arg, n] = raw.split(':');
    switch (action) {
      case 'pause': advanceClock(); running = !running; save(); refresh(); return clockState();
      case 'speed': advanceClock(); speed = speed === 4 ? 1 : speed * 2; save(); refresh(); return clockState();
      case 'tab': return tab(arg);
      case 'equip': return equip(arg);
      case 'map': return toggleMap();
      case 'home': return home();
      case 'help': advanceClock(); $('help-dialog').showModal(); return clockState();
      case 'save': return toast(save() ? 'Game saved.' : 'Could not save this game.');
      case 'reset': return $('reset-dialog').showModal();
      case 'confirm-reset':
        $('reset-dialog').close(); $('help-dialog').close();
        s = S.create(); lastClock = performance.now(); running = true; elapsed = 0; speed = 1; tool = null; picked = null;
        home(); tab('ops'); requestCompanyName(); return save();
      case 'campaign': return commit(S.campaignOrder(s, arg, n));
      case 'commission': return commit(S.commission(s));
      case 'project': return commit(S.startProduct(s, arg));
      case 'update': return commit(S.startUpdate(s, arg));
      case 'policy': return commit(S.setPolicy(s, arg, n));
      case 'deploy': return commit(S.deploy(s, arg));
      case 'contract': return commit(S.sign(s, arg));
      case 'price': return commit(S.price(s, arg, Number(n)));
      case 'priority':
        s.preferred = arg;
        return commit({ ok: true, message: arg === 'owned' ? 'Owned infrastructure gets first priority.' : 'Rented capacity gets first priority.' });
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
    if (event.button === 0 && tool) commit(S.build(s, tool, x, y, rotation));
    else if (event.button === 0) { picked = b?.id ?? null; tab('ops'); }
    else if (event.button === 2 && b && b.type !== 'office') mining = { id: b.id, end: performance.now() + 400 };
  });
  window.addEventListener('pointerup', event => {
    mining = null;
    if (!map || !mapDrag || event.button !== 0) return;
    const { moved: dragged } = mapDrag;
    mapDrag = null;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    if (!dragged && pointer) {
      const cell = cursor(map);
      if (S.terrain(cell.x, cell.y) === 'edge') return;
      focusPlayer = false;
      view.x = cell.x + 0.5; view.y = cell.y + 0.5;
      toggleMap();
    }
  });
  canvas.addEventListener('pointercancel', () => { mining = null; mapDrag = null; });
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    rememberPointer(event);
    const camera = map || view;
    const before = W.at(camera, canvas.clientWidth, canvas.clientHeight, pointer.x, pointer.y);
    camera.zoom = S.clamp(camera.zoom * (event.deltaY < 0 ? 1.18 : 1 / 1.18),
      map ? 2 : 16, map ? 28 : 100);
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
      event.preventDefault();
      keys.add(event.code);
      return;
    }
    if (event.repeat) return;
    if (event.code.startsWith('Digit')) {
      const type = S.BUILD.find(id => S.TYPES[id].key === Number(event.code.slice(5)));
      if (type) { event.preventDefault(); equip(type); }
      return;
    }
    if (event.code === 'KeyM' || (event.code === 'Tab' && !event.shiftKey)) { event.preventDefault(); toggleMap(); }
    if (event.code === 'KeyE') { event.preventDefault(); if (map) toggleMap(); tab(opened === 'build' ? 'ops' : 'build'); }
    if (event.code === 'Pause') { event.preventDefault(); handle('pause'); }
    if (event.code === 'F9') { event.preventDefault(); home(); }
    if (event.code === 'AltLeft' || event.code === 'AltRight') { event.preventDefault(); labels = !labels; }
    if (event.code === 'Escape') {
      event.preventDefault();
      if (map) toggleMap();
      else if (tool) { tool = null; refresh(); }
      else if (opened !== 'ops') tab('ops');
      else handle('help');
    }
    if ((event.code === 'KeyQ' || event.code === 'KeyR') && !map) {
      event.preventDefault();
      const cell = cursor();
      const b = cell && S.objectAt(s, cell.x, cell.y);
      if (event.code === 'KeyQ') {
        if (tool) { tool = null; refresh(); }
        else if (b && b.type !== 'office') { equip(b.type, true); rotation = b.rotation; }
      } else {
        const direction = event.shiftKey ? -1 : 1;
        if (tool) rotation = (rotation + direction + 4) % 4;
        else if (b) commit(S.rotate(s, b.id, direction));
      }
    }
  });
  window.addEventListener('keyup', event => { keys.delete(event.code); });
  window.addEventListener('blur', () => { keys.clear(); mining = null; mapDrag = null; if (moved) save(); });

  function walk(dt) {
    if (document.querySelector('dialog[open]')) { keys.clear(); return; }
    let dx = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
    let dy = Number(keys.has('KeyS')) - Number(keys.has('KeyW'));
    if (!dx && !dy) return;
    const magnitude = Math.hypot(dx, dy);
    const rate = dt * (map ? 16 : 7.2) / magnitude;
    dx *= rate; dy *= rate;
    if (map) {
      map.x = S.clamp(map.x + dx, 0, S.WIDTH);
      map.y = S.clamp(map.y + dy, 0, S.HEIGHT);
      return;
    }
    if (dx) facing = Math.sign(dx);
    function passable(x, y) {
      for (const [ox, oy] of [[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]]) {
        const tx = Math.floor(x + ox), ty = Math.floor(y + oy);
        if (['water', 'rock', 'edge'].includes(S.terrain(tx, ty)) || S.objectAt(s, tx, ty)) return false;
      }
      return true;
    }
    if (passable(s.player.x + dx, s.player.y)) s.player.x += dx;
    if (passable(s.player.x, s.player.y + dy)) s.player.y += dy;
    focusPlayer = true; moved = true;
  }

  function render(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    walk(dt);
    if (mining && now >= mining.end) {
      const cell = cursor(), id = mining.id;
      mining = null;
      if (cell && S.objectAt(s, cell.x, cell.y)?.id === id) commit(S.remove(s, id));
    }
    if (focusPlayer && !map) { view.x = s.player.x; view.y = s.player.y; }
    const cell = map ? null : cursor();
    let hover = '', validity = null;
    if (cell && S.terrain(cell.x, cell.y) !== 'edge') {
      const b = S.objectAt(s, cell.x, cell.y);
      if (tool) {
        validity = S.placement(s, tool, cell.x, cell.y, rotation);
        hover = (tool === 'datacenter' && s.stage >= 6 ? S.Campaign.regionOf(cell.x) + ' region · ' : '') + validity.message;
      } else if (b) {
        hover = mining?.id === b.id ? 'Dismantling…' : S.TYPES[b.type].name + ' · ' + facilityStatus(b);
      }
    }
    if (lastHover !== hover) {
      const info = $('cursor-info');
      info.hidden = !hover; info.textContent = hover;
      lastHover = hover;
    }
    W.draw(canvas, s, map || view, { map: Boolean(map), network: net, view, facing, labels, pointer: cell, tool, rotation, placement: validity });
    if (now > nextMini) {
      W.minimap(mini, s, canvas, view, net);
      $('coords').textContent = Math.floor(s.player.x) + ' / ' + Math.floor(s.player.y) + ' · C' + s.cycle;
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
