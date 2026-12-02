(function () {
  'use strict';
  const S = window.SoftwareFactorio, W = window.SoftwareWorld;
  const $ = id => document.getElementById(id);
  const canvas = $('world'), panel = $('panel'), mini = $('mini');
  const SAVE_KEY = 'software-factorio-prototype-v1';
  const SYMBOLS = { relay: '✛', studio: '⌘', vps: '▤', rack: '▥', datacenter: '▦', lab: '◇' };
  const DURATION = 28;
  let s = load() || S.create(), net = S.network(s);
  let view = { x: s.player.x, y: s.player.y, zoom: 36 };
  let map = null, opened = 'ops', tool = null, picked = null, rotation = 0, labels = true;
  let running = false, speed = 1, elapsed = 0, lastTime = performance.now(), nextMini = 0;
  let keys = new Set(), pointer = null, mapDrag = null, mining = null, facing = 1;
  let lastHover = '', toastTimer, moved = false, focusPlayer = true;

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(SAVE_KEY));
      return raw?.version === S.SAVE && raw.buildings?.[0]?.type === 'office' && raw.player ? raw : null;
    } catch { return null; }
  }
  function save() {
    try {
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
    if (result.ok) { net = S.network(s); refresh(); save(); }
  }

  function buildButton(type, label) {
    return button('equip:' + type, label || 'Select ' + S.TYPES[type].name, 'primary');
  }

  function goalAction(st) {
    if (s.complete) return paragraph('Keep expanding the yard at your own pace.');
    if (s.stage === 1) {
      if (!s.firstSale) {
        return s.job ? paragraph('The commission is queued. One billing cycle completes it.') + button('tick', 'Work a cycle', 'primary') :
          paragraph('Your office can deliver the job without renting a server.') + button('commission', 'Accept $120 commission', 'primary');
      }
      if (!st.vps) return paragraph('Place a VPS terminal on an empty tile within four tiles of the office. Green sockets indicate a live connection.') + buildButton('vps', 'Select first VPS · $45');
      const status = s.products.status?.status;
      if (status === 'ready') return button('deploy:status', 'Deploy Status Board', 'primary');
      if (status === 'building') return paragraph('Status Board is in development. Close cycles until it is ready to deploy.') + button('tick', 'Work a cycle', 'primary');
      return button('project:status', 'Build Status Board', 'primary');
    }
    if (s.stage === 2) {
      return paragraph('Close billing cycles to serve customers. A renewal arrives when you serve paying customers in back-to-back cycles.') +
        button('tick', 'Serve a billing cycle', 'primary');
    }
    if (s.stage === 3) {
      if (st.cpu < 104) return paragraph('A second VPS gives your products and reliability contract room to run together.') + buildButton('vps', 'Select second VPS · $45');
      const backup = s.products.backup?.status;
      const report = s.products.reports?.status;
      if (backup !== 'live' && report !== 'live') {
        if (backup === 'ready' || report === 'ready') return button('deploy:' + (backup === 'ready' ? 'backup' : 'reports'), 'Deploy second product', 'primary');
        if (s.job) return paragraph('Close cycles to complete the next product.') + button('tick', 'Work a cycle', 'primary');
        return button('project:backup', 'Build Backup Vault', 'primary');
      }
      if (!s.contract && !s.fulfilled.includes('reliability')) return paragraph('Keep enough compute for the contract and at least some customers from each product.') + button('contract:reliability', 'Sign reliability contract', 'primary');
      return paragraph('Close cycles to serve both products and meet the contract target.') + button('tick', 'Serve a billing cycle', 'primary');
    }
    if (s.stage === 4) {
      if (!st.rack) return paragraph('A connected rack costs $320. Raise investment in Business or save product profits.') + actions(buildButton('rack', 'Select rack · $320'), button('tab:business', 'Open Business'));
      if (s.preferred !== 'owned') return button('priority:owned', 'Route traffic to owned racks', 'primary');
      return paragraph('Keep enough capacity for at least 90% availability. A cycle must serve more than 52 compute from the rack.') + button('tick', 'Settle migration cycle', 'primary');
    }
    if (!st.dc) return paragraph('A connected data center costs $1,150 and needs a clear 3 × 2 footprint. Use relays to reach larger yards.') + actions(buildButton('datacenter', 'Select data center · $1,150'), button('tab:business', 'Open Business'));
    if (!s.contract && !s.fulfilled.includes('hosting')) return button('contract:hosting', 'Sign first hosting customer', 'primary');
    return paragraph('Profitable data center cycles: ' + Math.min(s.dcRun, 2) + '/2. Keep customer capacity available.') + button('tick', 'Settle a data center cycle', 'primary');
  }

  function jobCard() {
    if (!s.job) return '';
    const name = s.job.kind === 'commission' ? 'Software commission' : S.PRODUCTS[s.job.id].name;
    return card(name, paragraph(s.job.left + ' build work remaining · ' + S.stats(s).dev + ' work per cycle') +
      '<div class="progress" aria-hidden="true"><div data-width="' + Math.round(100 * (1 - s.job.left / s.job.total)) + '"></div></div>');
  }

  function incident() {
    if (!s.incident) return '';
    const e = S.EVENTS[s.incident.id];
    return '<section class="card alert"><span class="tag">OPEN INCIDENT · THIS CYCLE</span><h3>' + escape(e.title) +
      '</h3>' + paragraph(e.detail + ' ' + e.impact) + (s.incident.resolution ?
        paragraph(s.incident.resolution === 'mitigated' ? 'Mitigation approved.' : 'Proceeding without extra spending.') :
        actions(button('mitigate', e.fix + ' · ' + dollars(e.cost)), button('absorb', 'Ride it out'))) + '</section>';
  }

  function operations(st) {
    const bars = S.STAGES.map((_, i) => '<span class="' + (s.completed.includes(i + 1) ? 'done' : s.stage === i + 1 ? 'active' : '') + '"></span>').join('');
    const stage = S.STAGES[s.stage - 1];
    const goal = '<section class="card goal"><span class="tag">' + (s.complete ? 'MILESTONE COMPLETE' : 'STAGE ' + String(s.stage).padStart(2, '0') + ' / 05') +
      '</span><h2>' + escape(stage.name) + '</h2><div class="milestones" aria-hidden="true">' + bars + '</div>' + paragraph(stage.task) +
      goalAction(st) + '</section>';
    const b = s.buildings.find(item => item.id === picked);
    const inspected = b ? card(S.TYPES[b.type].name, paragraph((net.online.has(b.id) ? 'Connected' : 'Offline') +
      ' · tile ' + b.x + ', ' + b.y + (b.id ? ' · ' + dollars(S.TYPES[b.type].bill) + '/cycle' : '')) +
      (b.id ? paragraph('Hold right mouse on this building to dismantle.') : paragraph('This office anchors your network.'))) : '';
    const cycle = card('Cycle ' + String(s.cycle).padStart(2, '0'),
      '<div class="split"><span class="metric">' + st.cpu + ' compute online</span><span class="tag">' + dollars(st.bills) + ' UPCOMING BILLS</span></div>' +
      (s.last ? paragraph('Last settlement: ' + dollars(s.income) + ' income · ' + dollars(s.expense) + ' costs') : paragraph('The clock starts paused. Close cycles by hand or start the clock above.')));
    const entries = s.logs.slice(0, 6).map(event => '<li><span class="tag">C' + event.cycle + '</span><span>' + escape(event.text) + '</span></li>').join('');
    return incident() + goal + jobCard() + inspected + cycle + card('Activity', '<ul class="ledger">' + entries + '</ul>');
  }

  function inventory() {
    return '<div class="selections"><h2>Inventory</h2>' + paragraph('Select an item, then left-click a clear tile within eight tiles of the player.') +
      '</div>' + S.BUILD.map(type => {
        const spec = S.TYPES[type], locked = s.stage < spec.stage;
        return '<button class="inventory-item type-' + type + (tool === type ? ' active' : '') + '" data-action="equip:' + type + '"' + (locked ? ' disabled' : '') +
          '><span class="symbol" aria-hidden="true">' + SYMBOLS[type] + '</span><span><strong>' + escape(spec.name) + '</strong>' + paragraph(locked ?
            'Unlocks at ' + S.STAGES[spec.stage - 1].name + '.' : spec.detail + ' ' + dollars(spec.bill) + '/cycle.') +
          '</span><span class="metric">' + dollars(spec.price) + '</span></button>';
      }).join('');
  }

  function products() {
    return Object.entries(S.PRODUCTS).map(([id, spec]) => {
      const p = s.products[id];
      let body = paragraph(spec.detail);
      if (p?.status === 'live') {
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
      actions(button('hire', 'Hire · $48/cycle', '', s.staff >= 3), button('reduce', 'Release developer', '', !s.staff),
        button('credits', 'Buy AI credits · $30'), button('ai', s.ai ? 'AI enabled' : 'AI paused', s.ai ? 'active-filter' : ''))) : '';
    const pitch = s.stage >= 2 ? card('Fundraising', paragraph('Founder ownership: ' + s.founder.toFixed(1) + '% · ' + s.rounds + ' rounds closed') +
      (s.pitch ? s.pitch.map((o, i) => '<div class="offer">' + paragraph(o.name + ' · ' + dollars(o.cash) + ' for ' + o.share + '% equity. Founder keeps ' +
        (s.founder * (100 - o.share) / 100).toFixed(1) + '%.') + button('offer:' + i, 'Accept ' + o.name) + '</div>').join('') +
        actions(button('decline', 'Decline both')) :
        paragraph('Reach a new milestone and show paying customers to seek another round.') + button('pitch', 'Pitch investors')) +
      (s.founder <= 50 ? paragraph('Shareholder consent: two profitable cycles are required before a data center purchase.') : '')) : '';
    const entries = s.last?.rows.map(row => '<li><span class="tag">' + dollars(row.value) + '</span><span>' + escape(row.name + ' · ' + row.detail) + '</span></li>').join('');
    const ledger = entries ? card('Last settlement', '<ul class="ledger">' + entries + '</ul>') : '';
    return '<div class="selections"><h2>Business</h2>' + paragraph('Manage products, funding, and infrastructure.') + '</div>' +
      route + products() + contracts + staff + pitch + (s.firstSale ? card('Commission work', paragraph('Earn $68 from a small local commission, useful when cash runs low.') +
      button('commission', 'Accept commission', '', Boolean(s.job))) : '') + ledger;
  }

  function refresh() {
    const st = S.stats(s);
    $('bank').textContent = dollars(s.bank); $('bank').classList.toggle('bad', s.bank < 0);
    $('profit').textContent = s.last ? (s.last.profit >= 0 ? '+' : '') + dollars(s.last.profit) : '—';
    $('profit').classList.toggle('bad', Boolean(s.last && s.last.profit < 0));
    $('availability').textContent = pct(s.reliability);
    $('pause').textContent = running ? 'Ⅱ' : '▶';
    $('pause').setAttribute('aria-label', running ? 'Pause billing clock' : 'Start billing clock');
    $('speed').textContent = speed + '×';
    for (const tab of $('tabs').querySelectorAll('button')) tab.setAttribute('aria-selected', tab.dataset.action === 'tab:' + opened);
    $('hotbar').innerHTML = S.BUILD.map(type => {
      const spec = S.TYPES[type], locked = s.stage < spec.stage;
      return '<button class="slot type-' + type + (locked ? ' locked' : '') + (tool === type ? ' active' : '') +
        '" data-action="equip:' + type + '" aria-pressed="' + (tool === type) + '" aria-label="' + escape(spec.name) +
        '" title="' + escape(spec.key + ' ' + spec.name + (locked ? ' · locked' : ' · ' + dollars(spec.price))) +
        '"><kbd>' + spec.key + '</kbd><span class="symbol" aria-hidden="true">' + SYMBOLS[type] + '</span></button>';
    }).join('');
    $('selection-hint').textContent = tool ? S.TYPES[tool].name + ' · ' + dollars(S.TYPES[tool].price) + ' · Left click place · Q clear' : 'Select equipment to build';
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
    if (running) $('pause').title = Math.max(0, Math.ceil((DURATION - elapsed) / speed)) + ' seconds to the next settlement';
    else $('pause').title = 'Start the billing clock';
  }

  function tick() {
    const wasComplete = s.complete;
    elapsed = 0;
    commit(S.closeCycle(s), false);
    clockState();
    if (!wasComplete && s.complete) {
      running = false;
      refresh();
      $('win-dialog').showModal();
    } else if (s.incident && running) {
      running = false;
      tab('ops');
      toast('Clock paused for an incident. Review Operations.');
    }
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
      case 'tick': return tick();
      case 'pause': running = !running; refresh(); return clockState();
      case 'speed': speed = speed === 4 ? 1 : speed * 2; refresh(); return clockState();
      case 'tab': return tab(arg);
      case 'equip': return equip(arg);
      case 'map': return toggleMap();
      case 'home': return home();
      case 'help': running = false; refresh(); return $('help-dialog').showModal();
      case 'save': return toast(save() ? 'Game saved.' : 'Could not save this game.');
      case 'reset': return $('reset-dialog').showModal();
      case 'confirm-reset':
        $('reset-dialog').close(); $('help-dialog').close();
        s = S.create(); running = false; elapsed = 0; speed = 1; tool = null; picked = null;
        home(); tab('ops'); return commit({ ok: true, message: 'New yard started.' });
      case 'commission': return commit(S.commission(s));
      case 'project': return commit(S.startProduct(s, arg));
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
      const type = S.BUILD[Number(event.code.slice(5)) - 1];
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
    if (running) {
      elapsed += dt * speed;
      if (elapsed >= DURATION) tick();
    }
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
        hover = validity.message;
      } else if (b) {
        hover = mining?.id === b.id ? 'Dismantling…' : S.TYPES[b.type].name + (net.online.has(b.id) ? ' · connected' : ' · offline');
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
      clockState();
      nextMini = now + 180;
    }
    requestAnimationFrame(render);
  }

  window.addEventListener('beforeunload', () => { if (moved) save(); });
  setInterval(() => { if (moved) save(); }, 2500);
  refresh();
  requestAnimationFrame(render);
})();
