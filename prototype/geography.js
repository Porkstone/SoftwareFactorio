(function (root) {
  'use strict';

  const WIDTH = 160, HEIGHT = 112;
  const districts = [
    { name: 'Switchyard', x: 101, y: 29 },
    { name: 'Slate Works', x: 39, y: 80 },
    { name: 'Tidewater Port', x: 141, y: 80 }
  ];
  const landmarks = [
    { name: 'Founders Yard', x: 41, y: 24 }, ...districts,
    { name: 'Alder Reservoir', x: 85, y: 90 },
    { name: 'North Pines', x: 143, y: 16 },
    { name: 'East Industrial Park', x: 66, y: 40 },
    { name: 'West River', x: 14, y: 21 }
  ];
  const cranes = [{x: 132, y: 76}, {x: 132, y: 87}];
  // Gravel service tracks join the legacy roads to the extensions over existing buildable ground.
  function serviceTrack(x, y) {
    if (x >= 71 && x < 86 && (y === 34 || y === 35)) return 'east';
    if (y >= 51 && y < 62 && (x === 60 || x === 61)) return 'south';
  }
  const terrainNames = ['grass', 'yard', 'road', 'bridge', 'water', 'rock', 'pines', 'shale', 'dock', 'freight', 'siding', 'crane'];
  const grid = new Uint8Array(WIDTH * HEIGHT);
  function tileAt(x, y) {
    const westBank = 13 + Math.round(2.5 * Math.sin(y / 7) + 1.5 * Math.cos(y / 4));
    const westRiver = x >= westBank && x < westBank + 5;
    if (westRiver) return (y >= 27 && y <= 30) || y === 82 || y === 83 ? 'bridge' : 'water';

    // Keep the original 86 × 62 tiles identical for established factories and tenants.
    if (x < 86 && y < 62) {
      if ((y >= 34 && y <= 35 && x >= 17 && x <= 70) || (x >= 60 && x <= 61 && y >= 13 && y <= 50)) return 'road';
      if ((x >= 35 && x <= 47 && y >= 25 && y <= 33) || (x >= 51 && x <= 58 && y >= 25 && y <= 33) || (x >= 62 && x <= 73 && y >= 36 && y <= 44)) return 'yard';
      if ((x * 53 + y * 89 + x * y * 13) % 47 === 3 && (x < 31 || x > 70 || y < 21 || y > 46)) return 'rock';
      return 'grass';
    }

    const estuary = 120 + Math.round(4 * Math.sin(y / 12) + 2 * Math.cos(y / 6));
    if (x >= estuary && x < estuary + 5 + Math.floor(y / 32)) {
      if (y === 34 || y === 35 || y === 82 || y === 83) return 'bridge';
      if ((y === 77 || y === 88) && x >= estuary + 4) return 'dock';
      return 'water';
    }
    const crossRoad = (y === 34 || y === 35) && x >= 86 && x <= 148;
    const southRoad = (y === 82 || y === 83) && x >= 3 && x <= 150;
    const northSouth = ((x === 60 || x === 61) && y >= 62 && y <= 83) ||
      ((x === 102 || x === 103) && y >= 22 && y <= 83) ||
      ((x === 143 || x === 144) && y >= 32 && y <= 94);
    if (crossRoad || southRoad || northSouth) return 'road';
    if (cranes.some(c => x >= c.x && x < c.x + 2 && y >= c.y && y < c.y + 2)) return 'crane';
    if ((x === 115 && y >= 8 && y <= 33) || (x === 117 && y >= 13 && y <= 30)) return 'siding';
    if (x >= 109 && x <= 114 && y >= 19 && y <= 30 && x % 3 !== 0 && y % 4 !== 0) return 'freight';
    if (x >= 131 && x <= 137 && y >= 84 && y <= 92 && x % 3 !== 0 && y % 4 !== 0) return 'freight';
    if (districts.some(d => Math.abs(x - d.x) <= 10 && Math.abs(y - d.y) <= 8)) return 'yard';
    const lake = ((x - 83) / 13) ** 2 + ((y - 95) / 9) ** 2;
    if (lake < 1 + .13 * Math.sin(x / 3)) return 'water';
    const pit = ((x - 33) / 14) ** 2 + ((y - 96) / 9) ** 2;
    if (pit < 1 && !(x >= 34 && x <= 36)) return Math.floor(pit * 6) % 2 ? 'rock' : 'shale';
    const grove = ((x - 139) / 18) ** 2 + ((y - 15) / 11) ** 2;
    const southernGrove = ((x - 61) / 9) ** 2 + ((y - 105) / 13) ** 2;
    const eastGrove = ((x - 145) / 6) ** 2 + ((y - 57) / 9) ** 2;
    if (Math.min(grove, southernGrove, eastGrove) < 1 + .18 * Math.sin(x / 2)) return 'pines';
    return 'grass';
  }
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) grid[y * WIDTH + x] = terrainNames.indexOf(tileAt(x, y));
  }
  function terrain(x, y) {
    return x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT ? terrainNames[grid[y * WIDTH + x]] : 'edge';
  }
  function walkable(x, y) {
    return !['water', 'rock', 'freight', 'crane', 'edge'].includes(terrain(x, y));
  }
  function buildable(type, x, y) {
    const t = terrain(x, y);
    return t === 'grass' || t === 'yard' || (type === 'relay' && t === 'bridge');
  }
  function districtName(x, y) {
    if (x < 86 && y < 62) return x < 21 ? 'West River' : x >= 60 && y >= 34 ? 'East Industrial Park' : 'Founders Yard';
    let nearest, distance = Infinity;
    for (const mark of landmarks) {
      const d = Math.hypot(x - mark.x, y - mark.y);
      if (d < distance) { nearest = mark; distance = d; }
    }
    return nearest.name;
  }
  const api = { WIDTH, HEIGHT, terrain, walkable, buildable, serviceTrack, cranes, districts, landmarks, districtName };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SoftwareGeography = api;
})(globalThis);
