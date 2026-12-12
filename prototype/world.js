(function (root) {
  "use strict";
  const S = root.SoftwareFactorio;
  const TILE = 36, MAP_TILE = 6;
  const floor = Math.floor;
  const reducedMotion = root.matchMedia('(prefers-reduced-motion: reduce)');
  const terrainColors = {
    grass: ['#405b42', '#435f45', '#3d573e', '#3f5b43'],
    yard: ['#687268', '#69766a', '#626d64', '#657368'],
    road: ['#394743', '#3b4944', '#384642', '#3a4844'],
    bridge: ['#535752', '#585d56', '#515650', '#565c55'],
    rock: ['#4c6150', '#536754', '#4e6250', '#506653'],
    pines: ['#334f40', '#3d5948', '#385342', '#405b46'],
    crane: ['#74776c', '#7d8074', '#75776d', '#7d7f73'],
    siding: ['#666057', '#6b6359', '#685f56', '#6c675e'],
    shale: ['#a29480', '#b0a18a', '#a49781', '#9e917c'],
    freight: ['#9d674f', '#66878a', '#b09660', '#6e8490'],
    dock: ['#8f795c', '#997f60', '#91785b', '#957b5f'],
    water: ['#284952', '#2a4d55', '#2b4d57', '#294952']
  };
  const sketchColors = { grass: '#49664f', yard: '#778479', road: '#4c5854', bridge: '#8c8b73', rock: '#7a8170', water: '#335b67', pines: '#2e4b3b', shale: '#b6a58b', freight: '#b28163', dock: '#bd9e71', crane: '#efc96d', siding: '#928a7d' };

  function hash(x, y) {
    return ((Math.imul(x + 29, 73856093) ^ Math.imul(y + 49, 19349663)) >>> 0);
  }

  function raster(scale, detail, left, top, width, height) {
    const c = document.createElement('canvas');
    c.width = width * scale; c.height = height * scale;
    const g = c.getContext('2d');
    for (let y = top; y < top + height; y++) {
      for (let x = left; x < left + width; x++) {
        const t = S.terrain(x, y), n = hash(x, y);
        const px = (x - left) * scale, py = (y - top) * scale;
        const shade = t === 'grass' ? Math.floor(1.9 + .85 * Math.sin(x * .37 + y * .18) + .8 * Math.cos(y * .47)) : (n >>> 9) % 4;
        g.fillStyle = detail ? terrainColors[t][shade] : sketchColors[t];
        g.fillRect(px, py, scale, scale);
        const track = S.Geography.serviceTrack(x, y);
        if (track && t === 'grass') {
          g.fillStyle = detail ? '#847c645c' : '#70785e';
          const along = track === 'east';
          for (const offset of [.12, .58]) {
            g.fillRect(px + (along ? 0 : scale * offset), py + (along ? scale * offset : 0),
              scale * (along ? 1 : .27), scale * (along ? .27 : 1));
          }
        }
        if (!detail) continue;
        if (t === 'siding') {
          g.fillStyle = '#393732';
          for (let i = 0; i < scale; i += 7) g.fillRect(px + 5, py + i, 26, 4);
          for (const i of [9, 24]) {
            g.fillStyle = '#393d3b'; g.fillRect(px + i, py, 4, scale);
            g.fillStyle = '#b4b2a2'; g.fillRect(px + i, py, 2, scale);
          }
        }
        if (t === 'yard') {
          g.fillStyle = '#35423b77'; g.fillRect(px, py, scale, 1);
          if ((x + (y & 1)) % 2 === 0) g.fillRect(px, py, 1, scale);
          g.fillStyle = '#bec5a64a'; g.fillRect(px + 2, py + 1, scale - 4, 1);
          if (n % 11 === 0) {
            g.fillStyle = '#424f4d'; g.fillRect(px + 12, py + 2, 13, 5);
            g.fillStyle = '#859087';
            for (let i = 0; i < 4; i++) g.fillRect(px + 13 + i * 3, py + 3, 1, 3);
          }
          if (S.terrain(x, y + 1) === 'road') {
            g.fillStyle = '#454b43'; g.fillRect(px, py + 30, scale, 6);
            g.fillStyle = '#c4ac69';
            for (let i = 2; i < scale; i += 9) {
              g.fillRect(px + i, py + 31, 4, 2); g.fillRect(px + i - 2, py + 33, 4, 2);
            }
          }
        }
        if (t === 'grass') {
          for (let i = 0; i < 6; i++) {
            const bits = hash(x * 7 + i, y * 3 + i);
            const dx = px + (bits >>> 15) % 32, dy = py + (bits >>> 7) % 32;
            g.fillStyle = '#29463163'; g.fillRect(dx, dy + 2, 4, 1);
            g.fillStyle = i & 1 ? '#8b9a6557' : '#75915a73';
            g.fillRect(dx + 1, dy, 1, 3); g.fillRect(dx + 3, dy + 1, 1, 2);
          }
        }
        if (t === 'grass' && n % 5 <= 2) {
          g.fillStyle = n % 2 ? '#a7ad6f48' : '#273e2c70';
          for (let j = 0; j < 3; j++) {
            const dx = 5 + ((n >>> (j * 4)) % 24), dy = 5 + ((n >>> (j * 5 + 3)) % 25);
            g.fillRect(px + dx, py + dy, 2 + j % 2, 1 + j);
          }
          if (n % 37 === 0) {
            g.fillStyle = '#294331'; g.fillRect(px + 9, py + 23, 21, 4);
            for (const [dx, dy, radius] of [[15, 18, 6], [21, 21, 5], [25, 18, 3]]) {
              dot(g, px + dx, py + dy + 2, radius, '#314b38');
              dot(g, px + dx - 1, py + dy, radius, '#5b7751');
              g.fillStyle = '#809261'; g.fillRect(px + dx - 3, py + dy - 3, 4, 2);
            }
          }
        }
        if (t === 'pines') {
          const dx = px + 17 + n % 7, dy = py + 2 + n % 4;
          g.fillStyle = '#233d33'; g.fillRect(dx - 8, dy + 24, 20, 5);
          g.fillStyle = '#786d54'; g.fillRect(dx - 2, dy + 20, 4, 10);
          for (let tier = 2; tier >= 0; tier--) {
            const base = dy + 13 + tier * 5, half = 6 + tier * 2;
            g.fillStyle = ['#658569', '#4c7159', '#395e4c'][tier];
            g.beginPath(); g.moveTo(dx, base - 13); g.lineTo(dx + half, base);
            g.lineTo(dx - half, base); g.closePath(); g.fill();
          }
        }
        if (t === 'freight') {
          g.fillStyle = '#333e3a'; g.fillRect(px + 2, py + 2, 32, 32);
          g.fillStyle = terrainColors.freight[(Math.floor(x / 3) + Math.floor(y / 4)) % 4];
          g.fillRect(px + 3, py + 2, 28, 30);
          g.fillStyle = '#f4e2c451';
          for (let i = 5; i < 30; i += 5) g.fillRect(px + i, py + 4, 2, 25);
          g.fillStyle = '#e4d3ab'; g.fillRect(px + 6, py + 5, 7, 3);
        }
        if (t === 'dock') {
          g.fillStyle = '#534d43';
          for (let i = 0; i < scale; i += 7) g.fillRect(px + i, py, 2, scale);
          g.fillStyle = '#d5bb8e'; g.fillRect(px + 3, py + 2, 4, 4); g.fillRect(px + 3, py + 29, 4, 4);
        }
        if (t === 'shale') {
          g.fillStyle = '#716a59'; g.fillRect(px + n % 19, py + n % 17 + 9, 12, 2);
          g.fillStyle = '#c8baa4'; g.fillRect(px + 8, py + 24, 16, 2);
        }
        if (t === 'yard' || t === 'road' || t === 'bridge') {
          g.fillStyle = '#adbb9c24';
          g.fillRect(px + 4 + n % 8, py + 5, 3, 1);
          g.fillRect(px + 25, py + 26, 3, 1);
        }
        if ((t === 'road' || t === 'bridge') && (y === 35 || y === 83) && x % 2 === 0) {
          g.fillStyle = '#d0bf795e'; g.fillRect(px + 8, py + 3, 20, 2);
        }
        if (t === 'road' && [61, 103, 144].includes(x) && y % 2 === 0 && (y < 34 || y > 35)) {
          g.fillStyle = '#d0bf795e'; g.fillRect(px + 3, py + 8, 2, 20);
        }
        if (t === 'bridge') {
          g.fillStyle = '#5c5749'; g.fillRect(px, py, 2, scale);
          if (S.terrain(x, y - 1) !== 'bridge' || S.terrain(x, y + 1) !== 'bridge') {
            const rail = py + (S.terrain(x, y - 1) !== 'bridge' ? 2 : scale - 4);
            g.fillStyle = '#cec9a8'; g.fillRect(px, rail, scale, 2); g.fillRect(px + 4, rail - 1, 3, 5);
          }
        }
        if (t === 'water') {
          for (const dir of [-1, 1]) {
            if (S.terrain(x + dir, y) !== 'water') {
              const bank = px + (dir === 1 ? scale - 5 : 0);
              g.fillStyle = '#86a78b'; g.fillRect(bank, py, 5, scale);
              g.fillStyle = '#b4b88f'; g.fillRect(bank + 1, py + n % 10, 2, 12);
            }
          }
          g.fillStyle = '#75a7a52d'; g.fillRect(px + 7 + n % 14, py + n % 23, 8, 1);
        }
        if (t === 'rock') {
          g.fillStyle = '#323d35'; g.fillRect(px + 7, py + 14, 23, 15);
          g.fillStyle = '#66756a'; g.fillRect(px + 5, py + 10, 22, 14);
          g.fillStyle = '#88948a'; g.fillRect(px + 9, py + 10, 12, 4);
        }
      }
    }
    return c;
  }

  const chunkSize = 16, chunks = new Map();
  let overview;
  function overviewRaster() {
    return overview ??= raster(MAP_TILE, false, 0, 0, S.WIDTH, S.HEIGHT);
  }
  function drawTerrain(g, camera, w, h) {
    const halfW = w / (2 * camera.zoom), halfH = h / (2 * camera.zoom);
    const left = Math.max(0, Math.floor((camera.x - halfW) / chunkSize));
    const top = Math.max(0, Math.floor((camera.y - halfH) / chunkSize));
    const right = Math.min(Math.ceil(S.WIDTH / chunkSize), Math.ceil((camera.x + halfW) / chunkSize));
    const bottom = Math.min(Math.ceil(S.HEIGHT / chunkSize), Math.ceil((camera.y + halfH) / chunkSize));
    const visible = new Set();
    for (let cy = top; cy < bottom; cy++) for (let cx = left; cx < right; cx++) {
      const x = cx * chunkSize, y = cy * chunkSize, id = y * S.WIDTH + x;
      const width = Math.min(chunkSize, S.WIDTH - x), height = Math.min(chunkSize, S.HEIGHT - y);
      if (!chunks.has(id)) chunks.set(id, raster(TILE, true, x, y, width, height));
      visible.add(id);
      g.drawImage(chunks.get(id), x, y, width, height);
    }
    for (const id of chunks.keys()) if (!visible.has(id)) chunks.delete(id);
  }
  function projection(camera, width, height) {
    return { scale: camera.zoom, ox: width / 2 - camera.x * camera.zoom, oy: height / 2 - camera.y * camera.zoom };
  }
  function at(camera, width, height, x, y) {
    const { scale, ox, oy } = projection(camera, width, height);
    return { x: (x - ox) / scale, y: (y - oy) / scale };
  }
  function fit(width, height) { return Math.max(1, Math.min((width - 46) / S.WIDTH, (height - 120) / S.HEIGHT)); }
  function center(b) {
    const { w, h } = S.dimensions(b.type, b.rotation);
    return [b.x + w / 2, b.y + h / 2];
  }

  function coolingFan(g, x, y, online, phase) {
    g.fillStyle = '#283734'; g.fillRect(x - 8, y - 8, 17, 17);
    g.fillStyle = '#a3aba0'; g.fillRect(x - 7, y - 7, 15, 15);
    dot(g, x, y, 6.5, '#1b3032');
    g.save(); g.translate(x, y); g.rotate(online ? phase : 0);
    for (let blade = 0; blade < 4; blade++) {
      g.rotate(Math.PI / 2); g.fillStyle = '#7d9590'; g.fillRect(1, -2, 4, 2.5);
    }
    g.restore(); dot(g, x, y, 1.8, '#c6d2b7');
  }

  const officeTrim = ['#d9b66f', '#a7d2ba', '#97cfdf', '#eaca87'];

  function glassWing(g, x, y, width, floors, trim) {
    // A shallow roof and a shaded return give each glazed floor depth at yard zoom.
    const height = floors * 10;
    g.fillStyle = '#182e33'; g.fillRect(x + 3, y + 4, width, height + 6);
    g.fillStyle = '#a8b8ae'; g.fillRect(x, y, width, 6);
    g.fillStyle = '#5c7778'; g.fillRect(x + 2, y + 1, width - 5, 3);
    for (let row = 0; row < floors; row++) {
      const top = y + 6 + row * 10;
      g.fillStyle = '#23444c'; g.fillRect(x, top, width, 10);
      for (let col = 2; col < width - 4; col += 8) {
        const pane = Math.min(6, width - 3 - col);
        g.fillStyle = (col + row) % 3 ? '#6099aa' : '#7eb4b9';
        g.fillRect(x + col, top + 1, pane, 7);
        g.fillStyle = '#a9d9cf'; g.fillRect(x + col, top + 1, 2, 5);
      }
      g.fillStyle = trim; g.fillRect(x, top + 9, width, 1);
    }
    g.fillStyle = '#33525a'; g.fillRect(x + width - 3, y + 5, 3, height + 1);
  }

  function renovatedOffice(g, level) {
    const trim = officeTrim[level];
    g.fillStyle = '#223736'; g.fillRect(2, 2, 104, 68);
    g.fillStyle = '#89968a'; g.fillRect(4, 4, 100, 64);
    g.fillStyle = '#b6b9a6'; g.fillRect(44, 45, 21, 24);
    if (level === 1) {
      glassWing(g, 9, 19, 89, 2, trim);
      // The demo room has a lit projection wall and a table visible through the glass.
      g.fillStyle = '#173f46'; g.fillRect(16, 29, 24, 13);
      g.fillStyle = '#cef1cb'; g.fillRect(19, 30, 17, 5);
      g.fillStyle = '#c8a574'; g.fillRect(21, 38, 13, 2);
    } else if (level === 2) {
      glassWing(g, 8, 18, 92, 3, trim);
      glassWing(g, 24, 6, 59, 2, trim);
    } else {
      glassWing(g, 10, 8, 32, 4, trim);
      glassWing(g, 66, 8, 32, 4, trim);
      glassWing(g, 37, 21, 35, 2, trim);
      for (const x of [13, 69]) {
        g.fillStyle = '#e9ca83'; g.fillRect(x, 5, 26, 3);
        g.fillStyle = '#414f54'; g.fillRect(x + 5, 2, 16, 3);
      }
    }
    const entrance = level === 1 ? 46 : 51;
    g.fillStyle = '#233d40'; g.fillRect(47, entrance - 5, 15, 13);
    g.fillStyle = trim; g.fillRect(41, entrance - 6, 27, 4);
    g.fillStyle = '#a7d6cd'; g.fillRect(50, entrance, 4, 7); g.fillRect(56, entrance, 4, 7);
    for (const x of [12, 75]) {
      g.fillStyle = '#4a5550'; g.fillRect(x, 57, 21, 7);
      g.fillStyle = '#476849'; g.fillRect(x + 1, 55, 19, 7);
      g.fillStyle = '#88a871'; g.fillRect(x + 3, 55, 15, 2);
    }
  }

  function robotAssembly(g, width, height, online, time) {
    g.save();
    if (height > width) { g.translate(width, 0); g.rotate(Math.PI / 2); }
    const motion = online && !reducedMotion.matches ? time : 0;
    g.fillStyle = '#26383c'; g.fillRect(8, 14, 128, 77);
    g.fillStyle = '#637773'; g.fillRect(11, 17, 122, 13);
    g.fillStyle = '#aed4c5';
    for (let x = 15; x < 125; x += 12) g.fillRect(x, 20, 8, 3);
    g.fillStyle = '#15272c'; g.fillRect(16, 51, 111, 31);
    g.fillStyle = '#466366'; g.fillRect(18, 54, 107, 24);
    for (let x = 20 + (motion * 9) % 9; x < 123; x += 9) {
      g.fillStyle = '#678181'; g.fillRect(x, 55, 2, 22);
    }
    // Three fixtures on the line show the chassis, torso and completed humanoid.
    for (let station = 0; station < 3; station++) {
      const x = 34 + station * 36;
      g.fillStyle = '#aec6c4'; g.fillRect(x - 6, 60, 4, 10); g.fillRect(x + 2, 60, 4, 10);
      g.fillStyle = '#22383c'; g.fillRect(x - 8, 69, 7, 3); g.fillRect(x + 1, 69, 7, 3);
      g.fillStyle = '#667f82'; g.fillRect(x - 6, 55, 12, 7);
      if (!station) continue;
      g.fillStyle = '#d4ded6'; g.fillRect(x - 7, 46, 14, 10);
      g.fillStyle = '#86b0b0'; g.fillRect(x - 11, 48, 3, 12); g.fillRect(x + 8, 48, 3, 12);
      if (station === 2) {
        g.fillStyle = '#cddbd5'; g.fillRect(x - 4, 35, 8, 9);
        g.fillStyle = online ? '#77dec7' : '#587573'; g.fillRect(x - 3, 38, 6, 2);
      }
    }
    for (const x of [19, 57]) {
      const reach = 9 + 4 * Math.sin(motion * 2 + x);
      g.strokeStyle = '#e0aa64'; g.lineWidth = 4;
      g.beginPath(); g.moveTo(x, 38); g.lineTo(x + 5, 31); g.lineTo(x + reach, 46); g.stroke();
      dot(g, x, 38, 4, '#677c7b'); dot(g, x + 5, 31, 3, '#9a7657');
    }
    g.restore();
  }

  function starterWorkshop(g, time) {
    // A corrugated machine shed with north-facing skylights, a lit loading bay and an HVAC plant.
    g.fillStyle = '#263634'; g.fillRect(6, 8, 96, 56);
    g.fillStyle = '#ab7954'; g.fillRect(6, 35, 90, 25);
    g.fillStyle = '#785840'; g.fillRect(96, 17, 5, 43);
    for (let y = 39; y < 59; y += 5) {
      g.fillStyle = '#8b654b'; g.fillRect(7, y, 87, 1);
      for (let x = 10 + y % 2 * 5; x < 94; x += 12) g.fillRect(x, y - 3, 1, 3);
    }
    g.fillStyle = '#717e79'; g.fillRect(4, 5, 96, 31);
    for (let x = 6; x < 99; x += 5) {
      g.fillStyle = '#8c9690'; g.fillRect(x, 6, 1, 29);
    }
    for (const x of [12, 36]) {
      g.fillStyle = '#465551'; g.fillRect(x + 2, 12, 20, 17);
      g.fillStyle = '#c1c7aa'; g.fillRect(x, 10, 20, 14);
      g.fillStyle = '#598395'; g.fillRect(x + 2, 12, 16, 10);
      g.fillStyle = '#a3cdd0'; g.fillRect(x + 3, 12, 2, 9); g.fillRect(x + 9, 12, 1, 9);
    }
    coolingFan(g, 85, 19, true, time * 1.6);
    g.fillStyle = '#35413d'; g.fillRect(3, 34, 97, 4);
    for (const x of [12, 30, 73]) {
      g.fillStyle = '#323c36'; g.fillRect(x, 42, 13, 11);
      g.fillStyle = '#f0c47d'; g.fillRect(x + 2, 44, 4, 7);
      g.fillStyle = '#bc935f'; g.fillRect(x + 7, 44, 4, 7);
    }
    g.fillStyle = '#283739'; g.fillRect(47, 41, 18, 20);
    g.fillStyle = '#627175'; g.fillRect(49, 43, 14, 12);
    for (let y = 45; y < 55; y += 3) { g.fillStyle = '#44545a'; g.fillRect(49, y, 14, 1); }
    g.fillStyle = '#e8b86c'; g.fillRect(45, 39, 22, 3);
    g.fillStyle = '#a9ab99'; g.fillRect(46, 61, 21, 3);
  }

  function facility(g, b, online, time) {
    const { w, h } = S.dimensions(b.type, b.rotation);
    const x = b.x * TILE, y = b.y * TILE, width = w * TILE, height = h * TILE;
    const edge = S.TYPES[b.type].color;
    g.save();
    g.translate(x, y);
    if (b.buildLeft) {
      const fraction = 1 - b.buildLeft / S.buildCycles(b.type);
      g.fillStyle = '#433d32'; g.fillRect(2, 3, width - 4, height - 5);
      g.strokeStyle = '#b19767'; g.lineWidth = 2;
      g.strokeRect(5, 6, width - 10, height - 13);
      g.beginPath(); g.moveTo(6, 7); g.lineTo(width - 6, height - 8);
      g.moveTo(width - 6, 7); g.lineTo(6, height - 8); g.stroke();
      // The crane trolley runs along the frame; the scaffold fills as the structure rises.
      g.fillStyle = '#75817a'; g.fillRect(7, height - 13 - fraction * (height - 23), width - 14, fraction * (height - 23));
      g.fillStyle = '#252f2c'; g.fillRect(6, 5, 5, height - 16);
      g.fillStyle = '#d9a955'; g.fillRect(7, 4, 3, height - 17); g.fillRect(5, 5, width - 10, 3);
      const hook = 12 + (width - 25) * (.5 + .45 * Math.sin(time + b.id));
      g.fillStyle = '#c8c8ab'; g.fillRect(hook, 8, 1, height * .27);
      g.fillStyle = '#e7ba70'; g.fillRect(hook - 2, 8 + height * .27, 5, 3);
      g.fillStyle = '#2d302a'; g.fillRect(5, height - 9, width - 10, 5);
      g.fillStyle = '#f3c476'; g.fillRect(5, height - 9, (width - 10) * fraction, 5);
      g.restore();
      return;
    }
    g.fillStyle = '#14251ac0'; g.fillRect(5, 7, width - 5, height - 4);
    g.fillStyle = '#919e86'; g.fillRect(2, 2, width - 4, height - 4);
    g.fillStyle = '#283a36'; g.fillRect(4, 4, width - 8, height - 8);
    g.fillStyle = '#4a5c55'; g.fillRect(5, 5, width - 10, height - 14);
    g.fillStyle = edge; g.fillRect(7, 7, width - 14, 3);
    g.fillStyle = '#152828'; g.fillRect(7, height - 11, width - 14, 5);

    if (b.type === 'office') {
      if (b.level > 0) renovatedOffice(g, b.level);
      else starterWorkshop(g, time);
    } else if (b.type === 'relay') {
      // A guyed radio mast casts a narrow shadow over its concrete plinth.
      g.strokeStyle = '#263b35'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(9, 25); g.lineTo(18, 7); g.lineTo(27, 25); g.stroke();
      g.fillStyle = '#b5c9bc'; g.fillRect(17, 5, 2, 19); g.fillRect(12, 10, 12, 2);
      dot(g, 18, 6, 2, online ? '#aef1d5' : '#b08376');
    } else if (b.type === 'aicenter') {
      // Two compute wings flank a glass atrium and its illuminated model display.
      for (const x of [9, 77]) {
        g.fillStyle = '#23353d'; g.fillRect(x, 16, 22, 72);
        for (let y = 21; y < 82; y += 14) {
          g.fillStyle = '#5a6979'; g.fillRect(x + 3, y, 16, 10);
          g.fillStyle = online ? '#a6cbd5' : '#727b83'; g.fillRect(x + 5, y + 2, 9, 2);
        }
      }
      dot(g, 54, 48, 25, '#acacc0'); dot(g, 54, 48, 22, '#263c4c');
      const active = online && b.researchers > 0;
      const phase = active && !reducedMotion.matches ? time : 0;
      const nodes = [[44, 39], [62, 34], [69, 51], [54, 62], [40, 53]];
      g.strokeStyle = online ? '#779ba8' : '#586675'; g.lineWidth = 1;
      g.beginPath();
      for (const [x, y] of nodes) { g.moveTo(54, 47); g.lineTo(x, y); }
      g.stroke();
      for (const [x, y] of nodes) dot(g, x, y, 2.5, online ? '#abbdde' : '#70808b');
      dot(g, 54, 47, 3.5 + Math.sin(phase * 2), active ? '#d7b8ff' : '#8497a8');
      g.fillStyle = '#786a94'; g.fillRect(39, 78, 30, 7);
      g.fillStyle = '#344957'; g.fillRect(43, 85, 22, 10);
    } else if (b.type === 'robotfactory') {
      robotAssembly(g, width, height, online, time);
    } else if (b.type === 'launchpad') {
      // Concrete apron, flame trench and the service gantry beside the launch mount.
      g.fillStyle = '#818783'; g.fillRect(6, 6, width - 12, height - 12);
      g.fillStyle = '#424c50'; g.fillRect(53, 48, 16, 54);
      for (let y = 55; y < 100; y += 6) {
        g.fillStyle = '#242f35'; g.fillRect(54, y, 14, 3);
      }
      dot(g, 61, 45, 29, '#d8bd85'); dot(g, 61, 45, 26, '#414d51');
      dot(g, 61, 45, 15, '#788386'); dot(g, 61, 45, 11, '#263035');
      g.fillStyle = '#27363a'; g.fillRect(17, 14, 12, 74);
      g.strokeStyle = '#e28e68'; g.lineWidth = 3;
      g.beginPath();
      for (let y = 17; y < 78; y += 12) {
        g.moveTo(17, y); g.lineTo(29, y + 12); g.moveTo(29, y); g.lineTo(17, y + 12);
      }
      g.stroke();
      g.fillStyle = '#e6c7a8'; g.fillRect(15, 12, 3, 78); g.fillRect(29, 12, 3, 78);
      g.fillStyle = '#b46a51'; g.fillRect(17, 23, 37, 5); g.fillRect(17, 47, 29, 4);
      for (let x = 13; x < 98; x += 13) {
        g.fillStyle = online ? '#ffe0a4' : '#67665b'; g.fillRect(x, 95, 4, 3);
      }
    } else if (b.type === 'storage') {
      for (const x of [10, 37]) {
        g.fillStyle = '#a5b8b0'; g.fillRect(x + 6, 12, 10, 5);
        g.fillStyle = '#293a3b'; g.fillRect(x, 17, 23, 38);
        for (let y = 23; y < 50; y += 9) {
          g.fillStyle = b.charged ? '#8ed9b4' : '#687675'; g.fillRect(x + 4, y, 15, 5);
        }
      }
    } else if (b.type === 'solar') {
      for (const px of [11, 36]) for (const py of [15, 36]) {
        g.fillStyle = '#b6bcc2'; g.fillRect(px, py, 23, 18);
        g.fillStyle = online ? '#437fa2' : '#52676e'; g.fillRect(px + 1, py + 1, 21, 16);
        g.fillStyle = '#95b9ca'; g.fillRect(px + 11, py + 1, 1, 16); g.fillRect(px + 1, py + 8, 21, 1);
      }
    } else if (b.type === 'nuclear') {
      for (const px of [24, 47]) {
        dot(g, px, 37, 12, '#b5b7a7'); dot(g, px, 33, 8, '#77897e'); dot(g, px, 33, 5, '#344642');
      }
    } else if (b.type === 'gas' || b.type === 'coal') {
      g.fillStyle = '#2e3634'; g.fillRect(10, 34, 35, 16);
      if (b.type === 'gas') coolingFan(g, 24, 42, online, time);
      else { dot(g, 20, 43, 6, '#181f22'); dot(g, 28, 40, 6, '#282e30'); }
      for (const px of [40, 51]) {
        g.fillStyle = edge; g.fillRect(px, 17, 7, 29);
        g.fillStyle = '#435350'; g.fillRect(px, 17, 7, 4); g.fillRect(px, 25, 7, 3);
      }
    } else if (['vps', 'rack', 'datacenter'].includes(b.type)) {
      const columns = Math.max(1, Math.floor((width - 20) / 16));
      const rows = Math.max(1, Math.floor((height - 15) / 16));
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < columns; col++) {
          const cx = 10 + col * 16, cy = 12 + row * 15;
          if (b.type === 'datacenter' && row === 0 && col % 2 === 0) {
            coolingFan(g, cx + 6, cy + 7, online, time * 1.7 + col);
            continue;
          }
          g.fillStyle = '#1a292b'; g.fillRect(cx, cy, 12, 12);
          g.fillStyle = '#566e69'; g.fillRect(cx + 1, cy + 1, 10, 2);
          g.fillStyle = online && Math.sin(time * 2 + row + col) > -0.7 ? edge : '#657970'; g.fillRect(cx + 2, cy + 6, 2, 2);
          g.fillStyle = '#91a19a'; g.fillRect(cx + 5, cy + 6, 5, 1); g.fillRect(cx + 5, cy + 8, 5, 1);
        }
      }
    } else {
      if (b.type === 'lab') {
        const vertical = height > width;
        g.save();
        if (vertical) { g.translate(width, 0); g.rotate(Math.PI / 2); }
        g.fillStyle = '#a7ada0'; g.fillRect(12, 18, 45, 3);
        for (const x of [15, 32, 49]) {
          g.fillStyle = '#273c3b'; g.fillRect(x, 11, 9, 14);
          g.fillStyle = online ? '#80c8c0' : '#71837a'; g.fillRect(x + 1, 13, 6, 8);
          g.fillStyle = '#d9e1c8'; g.fillRect(x + 1, 12, 5, 2);
        }
        g.restore();
      } else {
        const panes = 2;
        for (let i = 0; i < panes; i++) {
          const x = 12 + i * 15;
          g.fillStyle = '#263b3c'; g.fillRect(x, 15, 14, 27);
          g.fillStyle = '#8985a8'; g.fillRect(x + 1, 16, 11, 23);
          g.fillStyle = '#afccc24f'; g.fillRect(x + 2, 16, 3, 22);
          g.fillStyle = '#354e4e'; g.fillRect(x + 1, 26, 11, 2);
        }
        coolingFan(g, width - 19, 25, online, time * 1.7);
        g.fillStyle = '#38443c'; g.fillRect(width - 20, 35, 4, 11);
        g.fillStyle = '#9da48a'; g.fillRect(width - 19, 35, 2, 9);
        for (let x = 12; x < width - 12; x += 10) {
          g.fillStyle = online ? '#e1c888' : '#57635b'; g.fillRect(x, height - 10, 6, 3);
        }
      }
    }
    if (b.type === 'office' && b.renovationLeft) {
      const total = S.OFFICE_TIERS[b.level + 1].cycles;
      g.fillStyle = '#30342e'; g.fillRect(5, 57, 27, 7);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = '#e4b56a'; g.fillRect(6 + i * 7, 58, 3, 5);
      }
      g.fillStyle = '#c1e89e'; g.fillRect(5, 65, 27 * (1 - b.renovationLeft / total), 2);
    }
    const socket = [[width - 10, height / 2], [width / 2, height - 9], [6, height / 2], [width / 2, 13]][b.rotation];
    g.fillStyle = online ? '#bff595' : '#ffa690';
    g.fillRect(socket[0] - 2, socket[1] - 2, 4, 4);
    g.restore();
  }

  function dockCrane(g, crane) {
    g.save(); g.translate(crane.x * TILE, crane.y * TILE);
    g.fillStyle = '#343d3b'; g.fillRect(6, 46, 59, 17);
    for (const x of [12, 51]) {
      g.fillStyle = '#be8346'; g.fillRect(x, 20, 6, 33);
      g.fillStyle = '#f5c36e'; g.fillRect(x + 1, 20, 2, 32);
      dot(g, x + 3, 55, 6, '#263031');
    }
    g.fillStyle = '#594939'; g.fillRect(2, 12, 64, 12);
    g.strokeStyle = '#f4bd65'; g.lineWidth = 2;
    g.beginPath();
    for (let x = 2; x < 62; x += 10) {
      g.moveTo(x, 22); g.lineTo(x + 5, 14); g.lineTo(x + 10, 22);
    }
    g.stroke();
    g.fillStyle = '#ffce77'; g.fillRect(2, 12, 64, 2);
    g.fillStyle = '#d1d9c8'; g.fillRect(45, 5, 15, 10);
    g.fillStyle = '#446c73'; g.fillRect(47, 7, 9, 5);
    g.fillStyle = '#303b39'; g.fillRect(5, 24, 2, 14); g.fillRect(4, 37, 5, 3);
    g.restore();
  }

  function storefront(g, b) {
    g.save(); g.translate(b.x * TILE, b.y * TILE);
    const trim = b.closedAt ? '#858781' : b.product ? '#79ce9e' : '#ffc282';
    g.fillStyle = '#233333'; g.fillRect(2, 5, 32, 29);
    g.fillStyle = '#c3b39c'; g.fillRect(4, 9, 28, 22);
    g.fillStyle = '#47565e'; g.fillRect(4, 4, 28, 10);
    g.fillStyle = '#819191'; g.fillRect(5, 4, 26, 2);
    g.fillStyle = b.closedAt ? '#58615d' : '#406978'; g.fillRect(7, 18, 12, 9); g.fillRect(22, 17, 7, 14);
    g.fillStyle = trim; g.fillRect(3, 13, 30, 6);
    if (b.interest === 'reports') {
      // Wholesale depot with a roller door and pallets.
      g.fillStyle = '#9da5a3'; g.fillRect(6, 17, 15, 13);
      for (let y = 18; y < 29; y += 3) { g.fillStyle = '#566568'; g.fillRect(7, y, 13, 1); }
      g.fillStyle = '#846348'; g.fillRect(22, 25, 10, 6);
      g.fillStyle = '#c9aa79'; g.fillRect(23, 25, 8, 2); g.fillRect(26, 26, 2, 5);
    } else if (b.interest === 'backup') {
      // Archive offices have a slate mansard and a brass-framed bay window.
      g.fillStyle = '#596875'; g.fillRect(5, 7, 26, 6);
      for (const x of [8, 21]) { g.fillStyle = '#96afae'; g.fillRect(x, 5, 6, 5); }
      g.fillStyle = '#d4c5a2'; g.fillRect(8, 18, 1, 9); g.fillRect(14, 18, 1, 9);
    } else {
      for (let x = 4; x < 31; x += 8) { g.fillStyle = '#ece0c8'; g.fillRect(x, 13, 4, 5); }
    }
    if (b.closedAt) { g.fillStyle = '#695b4c'; g.fillRect(5, 21, 25, 4); }
    g.restore();
  }

  function dot(g, x, y, r, color) {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = color; g.fill();
  }

  const sales = [];
  const noteSpread = [0, -1, 1, -.5, .5];
  const saleDuration = 1.8; // Seconds from the first note to the last.
  function showSales(customers) {
    const start = performance.now() / 1000;
    for (const shop of customers) sales.push({ x: shop.x + .5, y: shop.y + .45, start });
  }
  function clearSales() { sales.length = 0; }

  function banknote(g) {
    g.fillStyle = '#193f32'; g.fillRect(-8, -5, 16, 10);
    g.fillStyle = '#d8f3aa'; g.fillRect(-7, -4, 14, 8);
    g.fillStyle = '#6fb880'; g.fillRect(-6, -3, 12, 6);
    g.fillStyle = '#285c44'; g.fillRect(-2, -3, 4, 6);
    g.fillStyle = '#f0ffbb'; g.fillRect(-1, -2, 2, 4);
    g.fillRect(-5, -1, 1, 2); g.fillRect(4, -1, 1, 2);
  }

  function drawSales(g, scale, ox, oy, time) {
    const size = S.clamp(scale / TILE, .7, 1.6);
    for (let i = sales.length - 1; i >= 0; i--) {
      const sale = sales[i], age = (time - sale.start) / saleDuration;
      if (age >= 1) { sales.splice(i, 1); continue; }
      const x = sale.x * scale + ox, y = sale.y * scale + oy;
      g.save();
      g.translate(x, y);
      g.scale(size, size);
      if (reducedMotion.matches) {
        g.translate(0, -19);
        banknote(g);
      } else {
        for (let note = 0; note < noteSpread.length; note++) {
          const t = (age - note * .075) / .7;
          if (t < 0 || t >= 1) continue;
          const spread = noteSpread[note];
          const flutter = Math.sin(t * 8 + note);
          g.save();
          g.translate(spread * 29 * t + flutter * 3 * t, -72 * t + 25 * t * t);
          g.rotate(spread * .3 + flutter * .15);
          g.scale(1, .75 + .25 * Math.cos(t * 9 + note));
          g.globalAlpha = Math.min(1, (1 - t) * 4);
          banknote(g);
          g.restore();
        }
      }
      g.restore();
    }
  }

  const carColor = '#ff9a73';
  const carHeading = { east: 0, south: Math.PI / 2, west: Math.PI, north: -Math.PI / 2 };

  function sportsCar(g, x, y, facing) {
    g.save();
    g.translate(x, y);
    g.rotate(carHeading[facing]);
    g.fillStyle = '#182320';
    g.fillRect(-15, -8, 30, 17);
    for (const axle of [-10, 7]) {
      g.fillRect(axle, -10, 6, 3);
      g.fillRect(axle, 8, 6, 3);
    }
    g.fillStyle = '#a94e49';
    g.fillRect(-15, -7, 30, 14);
    g.fillRect(-13, -8, 25, 16);
    g.fillStyle = carColor;
    g.fillRect(-12, -7, 25, 3);
    g.fillRect(6, -4, 7, 8);
    g.fillStyle = '#243e48'; g.fillRect(-8, -5, 14, 10);
    g.fillStyle = '#789cab'; g.fillRect(2, -4, 3, 8); g.fillRect(-7, -3, 2, 6);
    g.fillStyle = '#e77863'; g.fillRect(-4, -5, 5, 10);
    g.fillStyle = '#ffeeac'; g.fillRect(13, -6, 2, 3); g.fillRect(13, 3, 2, 3);
    g.fillStyle = '#ff7d7c'; g.fillRect(-15, -6, 2, 3); g.fillRect(-15, 3, 2, 3);
    g.restore();
  }

  function powerWarning(g, x, y, radius, brightness) {
    g.save();
    g.translate(x, y);
    g.scale(radius, radius);
    dot(g, 0, 0, 1, '#272316');
    g.globalAlpha = brightness;
    g.fillStyle = '#ffdf38';
    g.beginPath();
    g.moveTo(.4, -.84); g.lineTo(-.57, .13); g.lineTo(-.08, .13);
    g.lineTo(-.36, .84); g.lineTo(.58, -.16); g.lineTo(.1, -.16);
    g.closePath(); g.fill();
    g.restore();
  }

  const staffColors = { sales: '#a8d9ff', advertising: '#ffb592' };
  function drawStaffLabels(g, crew, scale, ox, oy) {
    g.font = 'bold 9px monospace';
    for (const worker of crew) {
      const sales = worker.role === 'sales';
      g.textAlign = sales ? 'right' : 'left';
      const x = worker.x * scale + ox + (sales ? -3 : 3), y = worker.y * scale + oy - .56 * scale;
      const label = sales ? 'SALES' : 'ADS';
      const width = g.measureText(label).width + 4;
      g.fillStyle = '#172520ed'; g.fillRect(sales ? x - width : x, y - 10, width, 12);
      g.fillStyle = staffColors[worker.role]; g.fillText(label, x + (sales ? -2 : 2), y - 1);
    }
  }

  const mapTargetHits = [];
  function targetAtPointer(x, y) {
    return mapTargetHits.find(box => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom)?.target;
  }

  function dealMarker(c, target) {
    if (c.acquired.includes(target.id)) return { label: 'Subsidiary', color: '#a5dbb4' };
    if (c.integration?.id === target.id) {
      const left = c.integration.left;
      return { label: 'Integrating · ' + left + (left === 1 ? ' cycle' : ' cycles'), color: '#ffcd86' };
    }
    return { label: 'Acquisition target', color: '#dab7ff' };
  }

  function dealDiamond(g, x, y, radius, color) {
    g.beginPath();
    g.moveTo(x, y - radius); g.lineTo(x + radius, y);
    g.lineTo(x, y + radius); g.lineTo(x - radius, y); g.closePath();
    g.fillStyle = color; g.fill();
    g.strokeStyle = '#263339'; g.lineWidth = 1.5; g.stroke();
  }

  function drawDealMarkers(g, c, scale, ox, oy, w, h, map, showNames) {
    if (!S.Campaign.dealsOpen(c)) return;
    g.save();
    g.font = '600 11px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const target of S.Campaign.targets) {
      const x = (target.x + .5) * scale + ox, y = (target.y + .5) * scale + oy;
      if (x < 0 || x > w || y < 0 || y > h) continue;
      const { label, color } = dealMarker(c, target);
      dealDiamond(g, x, y, 6, color);
      if (!map && !showNames) continue;
      const half = Math.ceil(Math.max(g.measureText(target.name).width, g.measureText(label).width) / 2) + 6;
      const cx = S.clamp(x, half, w - half), top = y < 38 ? y + 6 : y - 36;
      g.fillStyle = '#172426f5'; g.fillRect(cx - half, top, half * 2, 30);
      g.fillStyle = color; g.fillRect(cx - half, top, 2, 30);
      g.fillStyle = '#f6f1fb'; g.fillText(target.name, cx, top + 9);
      g.fillStyle = color; g.fillText(label, cx, top + 22);
      if (map) mapTargetHits.push({ target, left: Math.min(cx - half, x - 6), right: Math.max(cx + half, x + 6),
        top: Math.min(top, y - 6), bottom: Math.max(top + 30, y + 6) });
    }
    g.restore();
  }

  const icons = new Map();
  function equipmentIcon(type) {
    if (!icons.has(type)) {
      const { w, h } = S.dimensions(type);
      const icon = document.createElement('canvas');
      icon.width = w * TILE; icon.height = h * TILE;
      facility(icon.getContext('2d'), { type, x: 0, y: 0, rotation: 0 }, true, 0);
      icons.set(type, icon.toDataURL());
    }
    return icons.get(type);
  }

  function cable(g, source, end, color, time, flow, map) {
    const [ax, ay] = center(source), [bx, by] = center(end);
    const dx = bx - ax, dy = by - ay, length = Math.abs(dx) + Math.abs(dy);
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, ay); g.lineTo(bx, by);
    if (!map) {
      g.strokeStyle = '#20332fd9'; g.lineWidth = .18; g.stroke();
    }
    g.strokeStyle = color; g.lineWidth = map ? .16 : .075; g.stroke();
    if (map || !flow || !length) return;
    for (let t = (time * 1.7 + bx * .7) % 2; t < length; t += 2) {
      const px = ax + Math.sign(dx) * Math.min(t, Math.abs(dx));
      const py = ay + Math.sign(dy) * Math.max(0, t - Math.abs(dx));
      const across = t < Math.abs(dx);
      g.fillStyle = '#e0f9c9'; g.fillRect(px - .065, py - .065, across ? .23 : .13, across ? .13 : .23);
    }
  }

  function placementGuide(g, s, options) {
    const { pointer, tool, placement, rotation } = options;
    if (!pointer || !tool || !placement) return;
    const ghost = { ...pointer, type: tool, rotation };
    g.save();
    if (tool === 'relay') {
      const r = S.FIBER_REACH;
      g.fillStyle = '#74dde328';
      for (let dy = -r; dy <= r; dy++) {
        const span = r - Math.abs(dy);
        g.fillRect(pointer.x - span, pointer.y + dy, span * 2 + 1, 1);
      }
      if (placement.source) {
        g.setLineDash([.16, .14]);
        for (const shop of s.market.businesses) {
          if (!shop.closedAt && S.distance(ghost, shop) <= r) cable(g, ghost, shop, '#90f6f4', 0, false, true);
        }
      }
    }
    if (placement.source) {
      g.setLineDash([.2, .14]); cable(g, placement.source, ghost, '#e0f5ab', 0, false, true);
    }
    g.restore();
  }

  function draw(canvas, s, camera, options) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    const g = canvas.getContext('2d');
    const { scale, ox, oy } = projection(camera, w, h);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = options.map ? '#172523' : '#243a32'; g.fillRect(0, 0, w, h);
    g.save(); g.translate(ox, oy); g.scale(scale, scale);
    g.imageSmoothingEnabled = false;
    if (options.map) g.drawImage(overviewRaster(), 0, 0, S.WIDTH, S.HEIGHT);
    else {
      drawTerrain(g, camera, w, h);
      if (s.stage >= 5 && options.network.grid.night) {
        g.fillStyle = '#16234155'; g.fillRect(0, 0, S.WIDTH, S.HEIGHT);
      }
    }
    if (options.map && s.stage >= 6) {
      g.strokeStyle = '#ffce8999'; g.lineWidth = 1 / scale; g.setLineDash([.7, .6]);
      for (const x of [35, 51]) {
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x, S.HEIGHT); g.stroke();
      }
      g.setLineDash([]);
    }
    const net = options.network, time = performance.now() / 1000;
    const machineTime = reducedMotion.matches ? 0 : time;
    for (const [a, b] of net.edges) {
      cable(g, a, b, net.online.has(b.id) ? '#92bb83' : '#a78c67', machineTime, net.online.has(b.id), options.map);
    }
    for (const shop of s.market.businesses) {
      const relay = net.drops.get(shop.id);
      if (shop.fiber && relay) cable(g, relay, shop, shop.fiber.delivered ? '#5ed8dc' : '#b29870', machineTime, shop.fiber.delivered, options.map);
    }
    if (!options.map) placementGuide(g, s, options);

    if (options.map) {
      for (const b of s.buildings) {
        const { w: bw, h: bh } = S.dimensions(b.type, b.rotation);
        g.fillStyle = b.buildLeft ? '#f3c476' : b.type === 'office' ? officeTrim[b.level] : net.online.has(b.id) ? S.TYPES[b.type].color : '#d48579';
        g.fillRect(b.x, b.y, bw, bh);
      }
      for (const b of s.market.businesses) {
        g.fillStyle = b.closedAt ? '#898e89' : b.product ? '#80dfa4' : '#ffb86e';
        g.fillRect(b.x, b.y, 1, 1);
      }
      for (const worker of options.executives) {
        dot(g, worker.x, worker.y, Math.max(.21, 2.6 / scale), staffColors[worker.role]);
      }
      const view = options.view;
      g.strokeStyle = '#ecf3d3a0'; g.lineWidth = 1 / scale;
      g.strokeRect(view.x - w / (2 * view.zoom), view.y - h / (2 * view.zoom), w / view.zoom, h / view.zoom);
      dot(g, s.player.x, s.player.y, Math.max(3.5 / scale, .28), s.sportsCar === 'driving' ? carColor : '#f0ffe2');
    } else {
      g.scale(1 / TILE, 1 / TILE);
      for (const crane of S.Geography.cranes) dockCrane(g, crane);
      for (const b of s.buildings) {
        facility(g, b, net.online.has(b.id), machineTime);
        if (options.deploying && S.isDeploymentHost(b, net.online) && S.nearBuilding(s, b)) {
          const size = S.dimensions(b.type, b.rotation);
          g.strokeStyle = '#c9ff99'; g.lineWidth = 2.5;
          g.strokeRect(b.x * TILE + 1, b.y * TILE + 1, size.w * TILE - 2, size.h * TILE - 2);
        }
      }
      for (const b of s.market.businesses) storefront(g, b);
      for (const worker of options.executives) {
        root.SoftwareAvatar.draw(g, worker.x * TILE, worker.y * TILE, worker.facing,
          worker.distance, time, reducedMotion.matches, worker.role);
      }
      if (s.sportsCar === 'driving') sportsCar(g, s.player.x * TILE, s.player.y * TILE, options.facing);
      else root.SoftwareAvatar.draw(g, s.player.x * TILE, s.player.y * TILE, options.facing,
        options.walkDistance, time, reducedMotion.matches);

      if (options.pointer) {
        const { x, y } = options.pointer;
        const tool = options.tool;
        const { w: bw, h: bh } = tool ? S.dimensions(tool, options.rotation) : { w: 1, h: 1 };
        if (tool && options.placement?.ok) {
          g.save(); g.globalAlpha = .62;
          facility(g, { type: tool, x, y, rotation: options.rotation }, !!options.placement.source, 0);
          g.restore();
        }
        const color = options.placement?.ok === false ? '#ffac95' : '#d7f3ae';
        g.fillStyle = options.placement?.ok === false ? '#e76d5838' : '#bee39933';
        g.fillRect(x * TILE + 1, y * TILE + 1, bw * TILE - 2, bh * TILE - 2);
        g.strokeStyle = color; g.lineWidth = 1.8;
        g.strokeRect(x * TILE + 1, y * TILE + 1, bw * TILE - 2, bh * TILE - 2);
      }
    }
    g.restore();

    mapTargetHits.length = 0;
    drawDealMarkers(g, s.campaign, scale, ox, oy, w, h, options.map, options.labels);
    if (options.map) {
      g.font = '600 11px monospace'; g.textBaseline = 'middle';
      if (s.stage >= 6) {
        g.fillStyle = '#ffe2af'; g.textAlign = 'center';
        for (const x of [17, 43, 105]) g.fillText(S.Campaign.regionOf(x).toUpperCase(), x * scale + ox, 12 * scale + oy);
      }
      const labels = [];
      for (const mark of S.Geography.landmarks) {
        const name = mark.name.toUpperCase();
        const dx = mark.x * scale + ox, dy = mark.y * scale + oy;
        const half = g.measureText(name).width / 2 + 4;
        if (mapTargetHits.some(box => dx + half >= box.left && dx - half <= box.right && dy + 7 >= box.top && dy - 7 <= box.bottom)) continue;
        if (labels.some(label => Math.abs(dx - label.x) < half + label.half && Math.abs(dy - label.y) < 16)) continue;
        labels.push({x: dx, y: dy, half});
        g.fillStyle = '#152522ea'; g.fillRect(dx - half, dy - 7, half * 2, 14);
        g.fillStyle = '#ecf0da'; g.textAlign = 'center'; g.fillText(name, dx, dy + 1);
      }
    } else if (options.labels && scale >= 21) {
      g.font = '600 10px monospace'; g.textAlign = 'center';
      for (const b of s.buildings) {
        const [bx] = center(b), screenX = bx * scale + ox, screenY = b.y * scale + oy - 4;
        if (screenX < 0 || screenX > w || screenY < 0 || screenY > h) continue;
        const name = b.type === 'relay' ? 'RELAY' : S.TYPES[b.type].name.toUpperCase();
        const label = b.type === 'office' ? (b.level ? S.OFFICE_TIERS[b.level].name.toUpperCase() : 'OFFICE') + (b.renovationLeft ? ' · ' + b.renovationLeft + 'c' : '') : name + (b.buildLeft ? ' · ' + b.buildLeft + 'c' : net.grid.unpowered.has(b.id) ? ' · NO POWER' : '');
        const labelWidth = g.measureText(label).width;
        g.fillStyle = '#172520df'; g.fillRect(screenX - labelWidth / 2 - 3, screenY - 10, labelWidth + 6, 13);
        g.fillStyle = b.buildLeft ? '#f3c476' : net.online.has(b.id) ? '#e9f4dd' : '#ffac95'; g.fillText(label, screenX, screenY);
      }
    }
    if (!options.map && options.labels && scale >= 24) {
      g.font = '600 10px monospace'; g.textAlign = 'center';
      for (const b of s.market.businesses) {
        const ad = s.market.campaign;
        let label = b.closedAt ? 'CLOSED' : b.product ? 'CUSTOMER' : 'PROSPECT';
        if (!b.closedAt && !b.product && ad?.targets.includes(b.id)) {
          if (!ad.leads) label = 'AD RUNNING';
          else if (ad.leads.includes(b.id) && !Object.hasOwn(ad.outcomes || {}, b.id)) label = 'SALES LEAD';
        }
        if (!b.closedAt && b.fiber) {
          if (label === 'PROSPECT') label = 'FIBER';
          label += !net.drops.has(b.id) ? ' · NO LINK' : ' · ' + b.fiber.delivered + '/' + b.seats;
        } else if (s.firstSale && !b.closedAt && options.tool === 'relay') label = 'FIBER OFFER';
        const x = (b.x + .5) * scale + ox, y = b.y * scale + oy - 3;
        const width = g.measureText(label).width + 8;
        g.fillStyle = '#192522ed'; g.fillRect(x-width/2, y-10, width, 13);
        g.fillStyle = b.closedAt ? '#c1c2b7' : b.fiber && net.drops.has(b.id) ? '#98e7ea' : b.product ? '#a1e7b4' : '#ffd0a2';
        g.fillText(label, x, y);
      }
    }
    if (!options.map && options.labels && scale >= 21 && options.executives.length) {
      drawStaffLabels(g, options.executives, scale, ox, oy);
    }
    if (s.waypoint) {
      const x = (s.waypoint.x + .5) * scale + ox, y = (s.waypoint.y + .5) * scale + oy;
      g.fillStyle = '#182d35'; g.fillRect(x - 2, y - 20, 3, 21);
      g.fillStyle = '#79e2ef'; g.fillRect(x + 1, y - 20, 13, 8);
      g.fillStyle = '#368798'; g.fillRect(x + 1, y - 14, 10, 3);
    }
    if (sales.length) drawSales(g, scale, ox, oy, time);
    if (net.grid.unpowered.size) {
      const brightness = reducedMotion.matches ? 1 : .7 + .3 * Math.cos(time * 2 * Math.PI);
      const radius = Math.max(7, Math.min(15, scale * .48));
      for (const b of s.buildings) {
        if (!net.grid.unpowered.has(b.id)) continue;
        const [x, y] = center(b);
        powerWarning(g, x * scale + ox, y * scale + oy, radius, brightness);
      }
    }
  }

  function minimap(canvas, s, field, view, net) {
    const g = canvas.getContext('2d');
    const w = canvas.clientWidth * 2, h = canvas.clientHeight * 2;
    if (!w || !h) return;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const scale = Math.min(w / S.WIDTH, h / S.HEIGHT);
    const ox = (w - scale * S.WIDTH) / 2, oy = (h - scale * S.HEIGHT) / 2;
    g.fillStyle = '#1c2a29'; g.fillRect(0, 0, w, h);
    g.imageSmoothingEnabled = false;
    g.drawImage(overviewRaster(), ox, oy, S.WIDTH * scale, S.HEIGHT * scale);
    for (const b of s.buildings) {
      const [x, y] = center(b);
      dot(g, x * scale + ox, y * scale + oy, 2.5, b.buildLeft ? '#f3c476' : b.type === 'office' ? officeTrim[b.level] : net.online.has(b.id) ? S.TYPES[b.type].color : '#d48579');
    }
    for (const b of s.market.businesses) dot(g, (b.x+.5)*scale+ox, (b.y+.5)*scale+oy, 2.5, b.closedAt ? '#898e89' : b.product ? '#80dfa4' : '#ffb86e');
    if (S.Campaign.dealsOpen(s.campaign)) {
      for (const target of S.Campaign.targets) dealDiamond(g, (target.x + .5) * scale + ox, (target.y + .5) * scale + oy, 5, dealMarker(s.campaign, target).color);
    }
    const vw = field.clientWidth / view.zoom * scale, vh = field.clientHeight / view.zoom * scale;
    g.strokeStyle = '#edf5d4b0';
    g.strokeRect(view.x * scale + ox - vw / 2, view.y * scale + oy - vh / 2, vw, vh);
    dot(g, s.player.x * scale + ox, s.player.y * scale + oy, 3, s.sportsCar === 'driving' ? carColor : '#f5ffe4');
  }

  root.SoftwareWorld = { TILE, at, fit, draw, minimap, targetAtPointer, showSales, clearSales, equipmentIcon };
})(globalThis);
