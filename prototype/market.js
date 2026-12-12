(function (root) {
  'use strict';
  const proximity = typeof module !== 'undefined' ? require('./proximity.js') : root.BuildingProximity;
  const fee = 18, radius = 10;
  const roles = {
    advertising: { name: 'Advertising executive', wage: 12, bonus: 12 },
    sales: { name: 'Sales executive', wage: 16, bonus: 15 }
  };
  const trades = [
    ['Couriers', 'status'], ['Bookkeeping', 'backup'], ['Wholesale', 'reports'],
    ['Dispatch', 'status'], ['Archives', 'backup'], ['Imports', 'reports']
  ];
  const streets = ['Linden', 'Redfern', 'Juniper', 'Millpond', 'Elm', 'Copper', 'Willow', 'Birch'];
  const lots = [[45,33],[39,36],[46,36],[35,33],[51,33],[32,36],[54,36],[29,33],[57,33],
    [25,36],[63,33],[22,33],[67,36],[58,24],[62,20],[58,42],[62,46],[59,16],[70,33],[26,33]];
  const geography = typeof module !== 'undefined' ? require('./geography.js') : root.SoftwareGeography;
  const districtLots = geography.districts.map(d =>
    [[-6, -1], [-3, -2], [4, 1], [7, -2], [-1, -3], [6, -4]].map(([dx, dy]) => [d.x + dx, d.y + dy]));
  const shocks = ['Credit squeeze', 'Retail recession', 'Trade slowdown'];

  function roll(m) {
    m.seed = (Math.imul(m.seed, 1664525) + 1013904223) >>> 0;
    return m.seed / 4294967296;
  }
  function create(seed, cycle) {
    const m = { seed: seed ^ 0x57f14e, businesses: [], serial: 0, nextOpening: cycle, nextDownturn: 0,
      advertising: 0, sales: 0, campaign: null, lastCampaign: null, lastDownturn: null, lost: {}, prepaid: 0 };
    m.nextDownturn = cycle + 20 + Math.floor(roll(m) * 13);
    return m;
  }
  function spawn(s, vacant) {
    const m = s.market;
    if (s.cycle < m.nextOpening) return;
    m.nextOpening = s.cycle + 2 + Math.floor(roll(m) * 3);
    m.businesses = m.businesses.filter(b => !b.closedAt || s.cycle - b.closedAt < 8);
    // Keep early pitches close to the office. Every fourth opening builds an outlying market.
    const outlying = m.serial >= 3 && m.serial % 4 === 3;
    const district = districtLots[Math.floor(m.serial / 4) % districtLots.length];
    let available = (outlying ? district : lots).filter(([x,y]) => vacant(x,y));
    if (!available.length) available = [...lots, ...districtLots.flat()].filter(([x,y]) => vacant(x,y));
    if (!available.length) return;
    const [x,y] = available[Math.floor(roll(m) * Math.min(available.length, m.serial < 3 ? 3 : 6))];
    const remote = !lots.some(([lx, ly]) => lx === x && ly === y);
    const serial = m.serial++, trade = trades[serial % trades.length];
    const block = Math.floor(serial / (streets.length * trades.length));
    const name = streets[(Math.floor(serial / trades.length) + serial) % streets.length] + ' ' + trade[0] + (block ? ' ' + (block + 1) : '');
    m.businesses.push({ id: 'shop-' + serial, type: 'business', x, y, name, interest: trade[1],
      seats: (remote ? 8 : 4) + Math.floor(roll(m) * 5), product: null, closedAt: null });
  }
  function prospects(s, center) {
    return s.market.businesses.filter(b => !b.product && !b.closedAt && !(b.retryAt > s.cycle) && Math.hypot(b.x - center.x, b.y - center.y) <= radius);
  }
  function odds(m, b, product) {
    return { response: (b.interest === product ? 72 : 36) + roles.advertising.bonus * m.advertising,
      close: 62 + roles.sales.bonus * m.sales };
  }
  function advertise(s, shopId, product) {
    const m = s.market, shop = m.businesses.find(b => b.id === shopId);
    if (!shop || shop.closedAt || shop.product || s.products[product]?.status !== 'live') return { ok:false, message:'Select a prospect and a live product.' };
    if (!proximity.withinReach(s.player, shop)) return { ok:false, message:'Walk closer to this storefront to advertise.' };
    if (m.campaign || s.bank < fee) return { ok:false, message:'Finish the current campaign and keep $' + fee + ' for the next one.' };
    const targets = prospects(s, shop).map(b => b.id);
    if (!targets.length) return { ok:false, message:'No eligible prospects in this neighborhood yet.' };
    s.bank -= fee;
    m.prepaid += fee;
    m.campaign = { product, center:shop.id, targets, leads:null, start:s.cycle };
    return { ok:true, message:'Campaign booked for ' + targets.length + ' local businesses.' };
  }
  function pendingLeads(m) {
    const ad = m.campaign;
    if (!ad?.leads) return [];
    return m.businesses.filter(b => ad.leads.includes(b.id) && !b.closedAt && !b.product && !Object.hasOwn(ad.outcomes || {}, b.id));
  }

  function finishCampaign(s, log) {
    const m = s.market, ad = m.campaign;
    const won = Object.values(ad.outcomes || {}).filter(Boolean);
    m.lastCampaign = { cycle:s.cycle, product:ad.product, reached:ad.targets.length, leads:ad.leads.length, won };
    m.campaign = null;
    log(s, 'Campaign finished: ' + (won.length ? won.join(', ') + ' subscribed.' : 'No new subscriptions.'));
  }

  function recordPitch(s, shop, product, chance, ad) {
    const won = roll(s.market) * 100 < chance;
    if (won) shop.product = product;
    else shop.retryAt = s.cycle + 3;
    if (ad) {
      ad.outcomes ??= {};
      ad.outcomes[shop.id] = won ? shop.name : null;
    }
    return won;
  }

  function pitchOffer(s, shop, product) {
    const m = s.market, ad = m.campaign;
    if (!shop || shop.closedAt || shop.product || s.products[product]?.status !== 'live') return {reason:'Choose an open prospect and a live product.'};
    if (shop.retryAt > s.cycle) return {reason:'Pitch again in cycle ' + shop.retryAt + '.'};
    const targeted = ad?.targets.includes(shop.id);
    if (targeted && !ad.leads) return {reason:'Wait for the advertising response next cycle.'};
    const interested = pendingLeads(m).some(b => b.id === shop.id);
    if (interested && product !== ad.product) return {reason:'Pitch the product this business responded to.'};
    const { response, close } = odds(m, shop, product);
    // A cold visit uses product fit to establish interest; ad executives only affect advertising.
    const chance = interested ? close : (response - roles.advertising.bonus * m.advertising) * close / 100;
    const nearby = proximity.withinReach(s.player, shop);
    return {chance, interested, reason: nearby ? '' : 'Walk beside the storefront with WASD, then click it to pitch.'};
  }

  function pitch(s, id, product, log) {
    const m = s.market, shop = m.businesses.find(b => b.id === id);
    const offer = pitchOffer(s, shop, product);
    if (offer.reason) return { ok:false, message:offer.reason };
    const ad = offer.interested ? m.campaign : null;
    const won = recordPitch(s, shop, product, offer.chance, ad);
    const message = won ? shop.name + ' accepted your pitch for ' + shop.seats + ' seats.' :
      shop.name + ' declined. You can pitch again in cycle ' + shop.retryAt + '.';
    log(s, message);
    if (ad && !pendingLeads(m).length) finishCampaign(s, log);
    return {ok:true, message, newCustomers:won ? [shop] : []};
  }

  function advanceAds(s, log) {
    const m = s.market, ad = m.campaign;
    const newCustomers = [];
    if (!ad) return newCustomers;
    if (ad.leads === null) {
      const audience = m.businesses.filter(b => !b.closedAt && !b.product && ad.targets.includes(b.id));
      ad.leads = audience.filter(b => roll(m) * 100 < odds(m,b,ad.product).response).map(b => b.id);
      log(s, ad.leads.length + ' of ' + ad.targets.length + ' businesses responded.' +
        (ad.leads.length ? (m.sales ? ' Sales will follow up next cycle.' : ' Visit each lead to pitch in person.') : ''));
    } else if (m.sales > 0) {
      for (const b of pendingLeads(m)) {
        if (recordPitch(s, b, ad.product, odds(m,b,ad.product).close, ad)) newCustomers.push(b);
      }
    }
    if (!pendingLeads(m).length) finishCampaign(s, log);
    return newCustomers;
  }
  function seats(m, product) {
    return m.businesses.reduce((sum,b) => sum + (b.product === product && !b.closedAt ? b.seats : 0), 0);
  }
  function economy(s, organic, log) {
    const m = s.market;
    if (s.cycle < m.nextDownturn) {
      // New organic subscribers gradually replace failed businesses.
      if (s.cycle % 3 === 0) for (const id of Object.keys(m.lost)) m.lost[id] = Math.max(0, m.lost[id] - 1);
      return;
    }
    const customers = m.businesses.filter(b => (b.product || b.fiber) && !b.closedAt);
    for (const [id, count] of Object.entries(organic)) {
      for (let i = m.lost[id] || 0; i < count; i++) customers.push(id);
    }
    // Below four accounts, even one closure exceeds the 25% limit.
    if (customers.length < 4) return;
    const before = customers.length;
    const rate = 10 + Math.floor(roll(m) * 16);
    const count = Math.min(Math.floor(before * .25), Math.max(Math.ceil(before * .10), Math.round(before * rate / 100)));
    const closed = [];
    for (let i = 0; i < count; i++) {
      const index = Math.floor(roll(m) * customers.length);
      const customer = customers[index];
      customers[index] = customers[customers.length - 1];
      customers.pop();
      if (typeof customer === 'string') m.lost[customer] = (m.lost[customer] || 0) + 1;
      else { customer.closedAt = s.cycle; closed.push(customer.name); }
    }
    const cause = shocks[Math.floor(roll(m) * shocks.length)];
    m.lastDownturn = { cycle:s.cycle, cause, before, count, rate, closed };
    m.nextDownturn = s.cycle + 20 + Math.floor(roll(m) * 13);
    log(s, cause + ': ' + count + ' of ' + before + ' product customers stopped trading.');
  }
  const api = { create, spawn, roles, fee, radius, prospects, odds, advertise, pitchOffer, pitch, pendingLeads, advanceAds, seats, economy };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SoftwareMarket = api;
})(globalThis);
