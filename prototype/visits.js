(function (root) {
  'use strict';
  const S = typeof module === 'undefined' ? root.SoftwareFactorio : require('./simulation');
  const { WIDTH, HEIGHT } = S;
  const tile = (x, y) => y * WIDTH + x;
  const offsets = [[0, 1], [1, 0], [-1, 0], [0, -1]];

  // Find paths from the office to a walkable tile beside each open storefront.
  function routes(s) {
    const blocked = new Uint8Array(WIDTH * HEIGHT);
    for (const b of [...s.buildings, ...s.market.businesses]) {
      const { w, h } = S.dimensions(b.type, b.rotation);
      for (let y = b.y; y < b.y + h; y++) blocked.fill(1, tile(b.x, y), tile(b.x + w, y));
    }
    const office = s.buildings[0], { w, h } = S.dimensions('office');
    const doors = [];
    for (let x = office.x; x < office.x + w; x++) doors.push([x, office.y + h], [x, office.y - 1]);
    for (let y = office.y; y < office.y + h; y++) doors.push([office.x - 1, y], [office.x + w, y]);
    const clear = (x, y) => !blocked[tile(x, y)] && S.Geography.walkable(x, y);
    const queue = doors.filter(([x,y]) => clear(x,y)).map(([x,y]) => tile(x,y));
    const paths = new Map();
    const door = queue[0] ?? tile(office.x + 1, office.y + h - 1);
    if (!queue.length) return { door, paths };
    const parent = new Int32Array(WIDTH * HEIGHT).fill(-1);
    for (const start of queue) parent[start] = start;
    const stops = new Map();
    const open = s.market.businesses.filter(b => !b.closedAt);
    for (const b of open) {
      for (const [dx,dy] of offsets) {
        if (!clear(b.x + dx, b.y + dy)) continue;
        const index = tile(b.x + dx, b.y + dy);
        if (!stops.has(index)) stops.set(index, []);
        stops.get(index).push(b);
      }
    }
    for (let i = 0; i < queue.length && paths.size < open.length; i++) {
      const index = queue[i], x = index % WIDTH, y = Math.floor(index / WIDTH);
      for (const shop of stops.get(index) || []) {
        if (paths.has(shop.id)) continue;
        const path = [index];
        while (parent[path.at(-1)] !== path.at(-1)) path.push(parent[path.at(-1)]);
        paths.set(shop.id, path.reverse());
      }
      for (const [dx,dy] of offsets) {
        const nx = x + dx, ny = y + dy, next = tile(nx, ny);
        if (parent[next] !== -1 || !clear(nx, ny)) continue;
        parent[next] = index;
        queue.push(next);
      }
    }
    return { door, paths };
  }

  function create() {
    let company, network, boardKey;
    const crew = [];
    const indoorTime = 3;
    function sync(s) {
      if (s !== company) { crew.length = 0; boardKey = null; company = s; }
      for (let i = crew.length - 1; i >= 0; i--) {
        if (crew[i].slot >= s.market[crew[i].role]) crew.splice(i, 1);
      }
      if (!s.market.sales && !s.market.advertising) return;
      // Paths only change when a footprint changes or a shop opens or closes.
      const key = s.buildings.map(b => [b.type,b.x,b.y,b.rotation].join(',')).join(';') + '|' +
        s.market.businesses.map(b => [b.id,b.x,b.y,!!b.closedAt].join(',')).join(';');
      if (key !== boardKey) {
        network = routes(s); boardKey = key;
        for (const worker of crew) {
          const path = network.paths.get(worker.shop?.id);
          if (!path || !worker.path || worker.path.some((n,i) => n !== path[i]) || path.length !== worker.path.length) {
            worker.shop = null; worker.path = null;
          }
        }
      }
      for (const role of Object.keys(S.Market.roles)) {
        for (let slot = 0; slot < s.market[role]; slot++) {
          if (!crew.some(w => w.role === role && w.slot === slot)) crew.push({ role, slot, visits: 0, shop: null, officeTime: 0 });
        }
      }
    }

    function assign(worker) {
      const m = company.market, ad = m.campaign;
      if (!network.paths.size) return;
      const shops = m.businesses.filter(b => network.paths.has(b.id));
      if (!shops.length) return;
      const assigned = new Set(crew.filter(w => w !== worker && w.role === worker.role).map(w => w.shop?.id));
      let priority;
      if (worker.role === 'advertising' && ad && !ad.leads) {
        priority = shops.filter(b => ad.targets.includes(b.id) && !b.product);
      } else if (worker.role === 'sales') {
        priority = S.Market.pendingLeads(m).filter(b => network.paths.has(b.id));
      }
      if (!priority?.length) {
        const visitCustomers = (worker.visits + worker.slot + Number(worker.role === 'advertising')) % 2 === 0;
        priority = shops.filter(b => Boolean(b.product) === visitCustomers);
      }
      if (!priority.length) priority = shops;
      const available = priority.filter(b => !assigned.has(b.id));
      const choices = available.length ? available : priority;
      worker.shop = choices[Math.floor(worker.visits / 2 + worker.slot) % choices.length];
      worker.path = network.paths.get(worker.shop.id);
      worker.age = 0;
      worker.visits++;
    }

    function update(dt) {
      for (const worker of crew) {
        if (worker.officeTime > 0) {
          worker.officeTime = Math.max(0, worker.officeTime - dt);
          if (worker.officeTime > 0) continue;
        }
        if (!worker.shop) assign(worker);
        const lane = (worker.role === 'sales' ? -.16 : .16) + (worker.slot ? .09 : -.09);
        const door = network.door;
        worker.distance = 0; worker.meeting = false; worker.facing = 'south';
        if (!worker.shop) {
          worker.x = door % WIDTH + .5 + lane; worker.y = Math.floor(door / WIDTH) + .5;
          continue;
        }
        worker.age += dt;
        const path = worker.path, length = path.length - 1, speed = 2.8;
        const travel = length / speed, stop = travel + indoorTime;
        const returning = worker.age >= stop;
        worker.meeting = worker.age >= travel && !returning;
        const progress = returning ? Math.max(0, length - (worker.age - stop) * speed) : Math.min(length, worker.age * speed);
        const i = Math.min(Math.floor(progress), Math.max(0, length - 1));
        const a = path[i], b = path[Math.min(i + 1, length)], fraction = progress - i;
        const dx = b % WIDTH - a % WIDTH, dy = Math.floor(b / WIDTH) - Math.floor(a / WIDTH);
        worker.x = a % WIDTH + .5 + dx * fraction + lane;
        worker.y = Math.floor(a / WIDTH) + .5 + dy * fraction;
        const fx = worker.meeting ? worker.shop.x - b % WIDTH : dx * (returning ? -1 : 1);
        const fy = worker.meeting ? worker.shop.y - Math.floor(b / WIDTH) : dy * (returning ? -1 : 1);
        worker.facing = fx ? (fx < 0 ? 'west' : 'east') : (fy < 0 ? 'north' : 'south');
        worker.distance = worker.meeting ? 0 : progress;
        worker.returning = returning;
        if (worker.age >= stop + travel) {
          worker.shop = null;
          worker.officeTime = indoorTime;
        }
      }
    }
    return {
      crew, sync, update,
      get traveling() { return crew.filter(worker => worker.shop && !worker.meeting); }
    };
  }
  if (typeof module === 'undefined') root.ExecutiveVisits = { create };
  else module.exports = { create };
})(globalThis);
