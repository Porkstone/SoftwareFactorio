(function (root) {
  "use strict";
  const S = root.SoftwareFactorio;
  const TILE = 36, MAP_TILE = 6;
  const floor = Math.floor;
  const terrainColors = {
    grass: ['#405b42', '#435f45', '#3d573e', '#3f5b43'],
    yard: ['#687268', '#69766a', '#626d64', '#657368'],
    road: ['#394743', '#3b4944', '#384642', '#3a4844'],
    bridge: ['#535752', '#585d56', '#515650', '#565c55'],
    rock: ['#4c6150', '#536754', '#4e6250', '#506653'],
    water: ['#284952', '#2a4d55', '#2b4d57', '#294952']
  };
  const sketchColors = { grass: '#49664f', yard: '#778479', road: '#4c5854', bridge: '#8c8b73', rock: '#7a8170', water: '#335b67' };

  function hash(x, y) {
    return ((Math.imul(x + 29, 73856093) ^ Math.imul(y + 49, 19349663)) >>> 0);
  }

  function raster(scale, detail) {
    const c = document.createElement('canvas');
    c.width = S.WIDTH * scale; c.height = S.HEIGHT * scale;
    const g = c.getContext('2d');
    for (let y = 0; y < S.HEIGHT; y++) {
      for (let x = 0; x < S.WIDTH; x++) {
        const t = S.terrain(x, y), n = hash(x, y);
        const px = x * scale, py = y * scale;
        g.fillStyle = detail ? terrainColors[t][n % 4] : sketchColors[t];
        g.fillRect(px, py, scale, scale);
        if (!detail) continue;
        g.fillStyle = '#182c2322';
        g.fillRect(px, py, scale, 1);
        g.fillRect(px, py, 1, scale);
        if (t === 'grass' && n % 5 <= 2) {
          g.fillStyle = n % 2 ? '#a7ad6f48' : '#273e2c70';
          for (let j = 0; j < 3; j++) {
            const dx = 5 + ((n >>> (j * 4)) % 24), dy = 5 + ((n >>> (j * 5 + 3)) % 25);
            g.fillRect(px + dx, py + dy, 2 + j % 2, 1 + j);
          }
          if (n % 37 === 0) {
            g.fillStyle = '#253e30'; g.fillRect(px + 10, py + 17, 14, 11);
            g.fillStyle = '#587456'; g.fillRect(px + 9, py + 12, 14, 11);
            g.fillStyle = '#6d8863'; g.fillRect(px + 12, py + 12, 5, 3);
          }
        }
        if (t === 'yard' || t === 'road' || t === 'bridge') {
          g.fillStyle = '#adbb9c24';
          g.fillRect(px + 4 + n % 8, py + 5, 3, 1);
          g.fillRect(px + 25, py + 26, 3, 1);
        }
        if ((t === 'road' || t === 'bridge') && y === 35 && x % 2 === 0) {
          g.fillStyle = '#d0bf795e'; g.fillRect(px + 8, py + 3, 20, 2);
        }
        if (t === 'road' && x === 61 && y % 2 === 0 && (y < 34 || y > 35)) {
          g.fillStyle = '#d0bf795e'; g.fillRect(px + 3, py + 8, 2, 20);
        }
        if (t === 'water') {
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

  let scene, overview;
  function ensureRasters() {
    if (!scene) { scene = raster(TILE, true); overview = raster(MAP_TILE, false); }
  }
  function projection(camera, width, height) {
    return { scale: camera.zoom, ox: width / 2 - camera.x * camera.zoom, oy: height / 2 - camera.y * camera.zoom };
  }
  function at(camera, width, height, x, y) {
    const { scale, ox, oy } = projection(camera, width, height);
    return { x: (x - ox) / scale, y: (y - oy) / scale };
  }
  function fit(width, height) { return Math.max(1, Math.min((width - 46) / S.WIDTH, (height - 72) / S.HEIGHT)); }
  function center(b) {
    const { w, h } = S.dimensions(b.type, b.rotation);
    return [b.x + w / 2, b.y + h / 2];
  }

  function facility(g, b, online) {
    const { w, h } = S.dimensions(b.type, b.rotation);
    const x = b.x * TILE, y = b.y * TILE, width = w * TILE, height = h * TILE;
    const edge = S.TYPES[b.type].color;
    g.save();
    g.translate(x, y);
    g.fillStyle = '#14251ac0'; g.fillRect(5, 7, width - 5, height - 4);
    g.fillStyle = '#919e86'; g.fillRect(2, 2, width - 4, height - 4);
    g.fillStyle = '#283a36'; g.fillRect(4, 4, width - 8, height - 8);
    g.fillStyle = '#4a5c55'; g.fillRect(5, 5, width - 10, height - 14);
    g.fillStyle = edge; g.fillRect(7, 7, width - 14, 3);
    g.fillStyle = '#152828'; g.fillRect(7, height - 11, width - 14, 5);

    if (b.type === 'relay') {
      g.fillStyle = '#1b2927'; g.fillRect(11, 11, 14, 14);
      g.fillStyle = edge; g.fillRect(15, 14, 6, 9); g.fillRect(12, 16, 12, 3);
    } else if (['vps', 'rack', 'datacenter'].includes(b.type)) {
      const columns = Math.max(1, Math.floor((width - 20) / 16));
      const rows = Math.max(1, Math.floor((height - 15) / 16));
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < columns; col++) {
          const cx = 10 + col * 16, cy = 12 + row * 15;
          g.fillStyle = '#1a292b'; g.fillRect(cx, cy, 12, 12);
          g.fillStyle = '#566e69'; g.fillRect(cx + 1, cy + 1, 10, 2);
          g.fillStyle = online ? edge : '#779087'; g.fillRect(cx + 2, cy + 6, 2, 2);
          g.fillStyle = '#91a19a'; g.fillRect(cx + 5, cy + 6, 5, 1); g.fillRect(cx + 5, cy + 8, 5, 1);
        }
      }
    } else {
      const columns = Math.max(1, Math.floor((width - 21) / 19));
      for (let col = 0; col < columns; col++) {
        g.fillStyle = '#263937'; g.fillRect(10 + col * 19, 14, 15, height - 30);
        g.fillStyle = '#72877c'; g.fillRect(12 + col * 19, 16, 11, 4);
        g.fillStyle = edge; g.fillRect(14 + col * 19, 23, 7, 3);
      }
      if (b.type === 'office') {
        g.fillStyle = edge; g.fillRect(width / 2 - 9, height - 17, 18, 8);
        g.fillStyle = '#22302a'; g.fillRect(width / 2 - 5, height - 15, 10, 6);
      }
    }
    const socket = [[width - 10, height / 2], [width / 2, height - 9], [6, height / 2], [width / 2, 13]][b.rotation];
    g.fillStyle = online ? '#bff595' : '#ffa690';
    g.fillRect(socket[0] - 2, socket[1] - 2, 4, 4);
    g.restore();
  }

  function dot(g, x, y, r, color) {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fillStyle = color; g.fill();
  }

  function draw(canvas, s, camera, options) {
    ensureRasters();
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
    g.drawImage(options.map ? overview : scene, 0, 0, S.WIDTH, S.HEIGHT);
    const net = options.network;
    g.lineWidth = options.map ? Math.max(0.14, 0.8 / scale) : 0.05;
    for (const [a, b] of net.edges) {
      const [ax, ay] = center(a), [bx, by] = center(b);
      g.strokeStyle = options.map ? '#bdeaa5a0' : '#b6e4a584';
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, ay); g.lineTo(bx, by); g.stroke();
    }

    if (options.map) {
      for (const b of s.buildings) {
        const { w: bw, h: bh } = S.dimensions(b.type, b.rotation);
        g.fillStyle = net.online.has(b.id) ? S.TYPES[b.type].color : '#d48579';
        g.fillRect(b.x, b.y, bw, bh);
      }
      const view = options.view;
      g.strokeStyle = '#ecf3d3a0'; g.lineWidth = 1 / scale;
      g.strokeRect(view.x - w / (2 * view.zoom), view.y - h / (2 * view.zoom), w / view.zoom, h / view.zoom);
      dot(g, s.player.x, s.player.y, Math.max(3.5 / scale, .28), '#f0ffe2');
    } else {
      g.scale(1 / TILE, 1 / TILE);
      for (const b of s.buildings) facility(g, b, net.online.has(b.id));
      const px = s.player.x * TILE, py = s.player.y * TILE;
      g.fillStyle = '#1b2521a0'; g.fillRect(px - 7, py + 3, 14, 7);
      g.fillStyle = '#25362d'; g.fillRect(px - 5, py + 3, 10, 6);
      g.fillStyle = '#9fcfaa'; g.fillRect(px - 7, py - 5, 14, 10);
      g.fillStyle = '#e5d391'; g.fillRect(px - 4, py - 11, 8, 8);
      g.fillStyle = '#d9ecba'; g.fillRect(px - 6, py - 13, 12, 4);
      g.fillStyle = '#36483a'; g.fillRect(px + (options.facing < 0 ? -5 : 1), py - 6, 4, 2);

      if (options.pointer) {
        const { x, y } = options.pointer;
        const tool = options.tool;
        const { w: bw, h: bh } = tool ? S.dimensions(tool, options.rotation) : { w: 1, h: 1 };
        const color = options.placement?.ok === false ? '#ffac95' : '#d7f3ae';
        g.fillStyle = options.placement?.ok === false ? '#e76d5838' : '#bee39933';
        g.fillRect(x * TILE + 1, y * TILE + 1, bw * TILE - 2, bh * TILE - 2);
        g.strokeStyle = color; g.lineWidth = 1.8;
        g.strokeRect(x * TILE + 1, y * TILE + 1, bw * TILE - 2, bh * TILE - 2);
      }
    }
    g.restore();

    if (options.map) {
      g.font = '600 11px monospace'; g.textBaseline = 'middle';
      for (const [x, y, name] of [[41, 24, 'FOUNDERS YARD'], [65, 39, 'EAST INDUSTRIAL PARK'], [15, 21, 'WEST RIVER']]) {
        if (scale < 4 && x !== 41) continue;
        const dx = x * scale + ox, dy = y * scale + oy;
        const textWidth = g.measureText(name).width;
        g.fillStyle = '#152522ea'; g.fillRect(dx - textWidth / 2 - 4, dy - 7, textWidth + 8, 14);
        g.fillStyle = '#ecf0da'; g.textAlign = 'center'; g.fillText(name, dx, dy + 1);
      }
    } else if (options.labels && scale >= 21) {
      g.font = '600 10px monospace'; g.textAlign = 'center';
      for (const b of s.buildings) {
        const [bx] = center(b), screenX = bx * scale + ox, screenY = b.y * scale + oy - 4;
        if (screenX < 0 || screenX > w || screenY < 0 || screenY > h) continue;
        const label = b.type === 'office' ? 'OFFICE' : S.TYPES[b.type].name.toUpperCase();
        const labelWidth = g.measureText(label).width;
        g.fillStyle = '#172520df'; g.fillRect(screenX - labelWidth / 2 - 3, screenY - 10, labelWidth + 6, 13);
        g.fillStyle = net.online.has(b.id) ? '#e9f4dd' : '#ffac95'; g.fillText(label, screenX, screenY);
      }
    }
  }

  function minimap(canvas, s, field, view, net) {
    ensureRasters();
    const g = canvas.getContext('2d');
    const w = canvas.clientWidth * 2, h = canvas.clientHeight * 2;
    if (!w || !h) return;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const scale = Math.min(w / S.WIDTH, h / S.HEIGHT);
    const ox = (w - scale * S.WIDTH) / 2, oy = (h - scale * S.HEIGHT) / 2;
    g.fillStyle = '#1c2a29'; g.fillRect(0, 0, w, h);
    g.imageSmoothingEnabled = false;
    g.drawImage(overview, ox, oy, S.WIDTH * scale, S.HEIGHT * scale);
    for (const b of s.buildings) {
      const [x, y] = center(b);
      dot(g, x * scale + ox, y * scale + oy, 2.5, net.online.has(b.id) ? S.TYPES[b.type].color : '#d48579');
    }
    const vw = field.clientWidth / view.zoom * scale, vh = field.clientHeight / view.zoom * scale;
    g.strokeStyle = '#edf5d4b0';
    g.strokeRect(view.x * scale + ox - vw / 2, view.y * scale + oy - vh / 2, vw, vh);
    dot(g, s.player.x * scale + ox, s.player.y * scale + oy, 3, '#f5ffe4');
  }

  root.SoftwareWorld = { TILE, at, fit, draw, minimap };
})(globalThis);
