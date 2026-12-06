(function (root) {
  'use strict';

  // Each cell is one sprite pixel. Dots leave the layer beneath visible.
  const palette = {
    k: '#202d32', d: '#32444a', t: '#29626a', j: '#40868a', l: '#72afb0',
    o: '#c57935', y: '#f2b951', h: '#ffe59a', s: '#d7a07e', f: '#f3c19a',
    b: '#895d4e', g: '#bad1cc', w: '#eef2d9'
  };
  const helmet = [
    '..kkkkkkk...', '.koyyyhyok..', 'koyyhhhyook.', 'koyyyhhyoook',
    'koyyyyyyoook', 'khhhyyyyyyyk', '.kkkkkkkkkk.'
  ];
  const faces = {
    south: ['kbsffffssk', 'kbkffsfksk', '.ksfffsbk.', '..kbssbk..'],
    north: ['kdbbbbbbdk', 'kdbbddbbdk', '.kbbbbbdk.', '..kbbbdk..'],
    east:  ['kbbssfffk.', 'kbbssfkssk', 'kdbbsffsk.', '.kkbssbk..']
  };
  const jackets = {
    south: ['.kkkddkkk.', 'klytddtyjk', 'kjyjdjtytk', 'kjhjjjthtk', 'kghgggghtk',
            'kjyjjdtytk', 'ktjttddttk', 'kdddgddodk', '.kkkddkkk.'],
    north: ['.kkkkkkkk.', 'kljddddjlk', 'kjkdggdkjk', 'ktktjjdkjk', 'kgktttdkgk',
            'kjkdggdkjk', 'ktkddodktk', 'kddkkkkddk', '.kkkkkkkk.'],
    east:  ['.kkkkkkk.', 'kddkjyjjk', 'kdgkjyjtk', 'kdtkjhjtk', 'kdtkgghgk',
            'kdgkjyjtk', 'kddkttttk', '.kkddgodk', '..kkkkkk.']
  };
  const sleeve = ['.kk.', 'kljk', 'kjtk', 'kgwk', 'ktdk', 'kdsk', '.kk.'];
  const boot = ['kddk', 'kdtk', 'kjtk', 'kddk', 'kggk', 'kkkk'];
  const sideBoot = ['kddk..', 'kdtk..', 'kjtk..', 'kddkk.', 'kdggdk', 'kkkkkk'];
  const frames = new Map();

  function pixels(g, rows, x, y) {
    for (const [dy, row] of rows.entries()) {
      for (let dx = 0; dx < row.length; dx++) {
        if (row[dx] === '.') continue;
        g.fillStyle = palette[row[dx]];
        g.fillRect(x + dx, y + dy, 1, 1);
      }
    }
  }

  // Two resting poses followed by eight walking poses. West mirrors the east artwork.
  const stride = [0, 1, 2, 1, 0, -1, -2, -1];
  function makeFrame(direction, frame) {
    const sprite = document.createElement('canvas');
    sprite.width = 24; sprite.height = 30;
    const g = sprite.getContext('2d');
    const step = frame < 2 ? 0 : stride[frame - 2];
    const lift = frame === 1 || (frame >= 2 && Math.abs(step) < 2) ? -1 : 0;
    const side = direction === 'east';

    g.fillStyle = palette.d;
    g.fillRect(side ? 9 : 7, 18, side ? 5 : 10, 5);
    if (side) {
      const reach = Math.round(step * 1.5);
      pixels(g, sideBoot, 10 - reach, 21 - Number(step > 0));
      pixels(g, sideBoot, 9 + reach, 21 - Number(step < 0));
      pixels(g, sleeve, 12 + step, 13 + lift);
    } else {
      pixels(g, boot, 7, 21 + step);
      pixels(g, boot, 13, 21 - step);
    }
    pixels(g, jackets[direction], 7, 12 + lift);
    if (side) {
      pixels(g, sleeve, 8 - step, 13 + lift);
    } else {
      pixels(g, sleeve, 4, 13 + lift - step);
      pixels(g, sleeve, 16, 13 + lift + step);
    }
    pixels(g, faces[direction], 7, 9 + lift);
    pixels(g, helmet, 6, 3 + lift);
    return sprite;
  }

  for (const direction of Object.keys(faces)) {
    frames.set(direction, Array.from({ length: 10 }, (_, i) => makeFrame(direction, i)));
  }

  function draw(g, x, y, facing, walkDistance, time, reducedMotion) {
    let frame = 0;
    if (!reducedMotion) {
      frame = walkDistance > 0 ? 2 + Math.floor(walkDistance * 4) % 8 : Math.floor(time / 1.6) % 2;
    }
    g.save();
    g.translate(Math.round(x), Math.round(y));
    g.fillStyle = '#17252680';
    g.beginPath(); g.ellipse(1, 7, 10, 3, 0, 0, 2 * Math.PI); g.fill();
    if (facing === 'west') g.scale(-1, 1);
    g.drawImage(frames.get(facing === 'west' ? 'east' : facing)[frame], -12, -20);
    g.restore();
  }

  root.SoftwareAvatar = { draw };
})(globalThis);
