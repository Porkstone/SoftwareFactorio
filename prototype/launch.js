/* Orbital flight sequence, drawn at the same pixel scale as the construction field. */
(() => {
  'use strict';
  const dialog = document.getElementById('launch-dialog');
  const ctx = document.getElementById('launch-film').getContext('2d');
  const caption = document.getElementById('launch-caption');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const duration = 8500;
  let frame, timer;

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function polygon(points, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fill();
  }
  function disc(x, y, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, 2 * Math.PI);
    ctx.fill();
  }
  function sky(top, bottom) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 216);
    gradient.addColorStop(0, top);
    gradient.addColorStop(1, bottom);
    rect(0, 0, 480, 216, gradient);
    for (let i = 1; i < 90; i++) {
      rect(i * 157 % 479, (i * i * 19 + i * 37) % 208, i % 8 ? 1 : 2, 1, '#ccdaca');
    }
  }
  function liftoff(t) {
    sky('#10223c', '#c48e79');
    disc(385, 78, 15, '#efd6ab');
    polygon([[0,158],[58,134],[86,146],[138,112],[185,139],[230,119],[283,148],[342,124],[392,147],[438,128],[480,142],[480,216],[0,216]], '#475665');
    polygon([[0,180],[72,160],[132,173],[197,155],[240,169],[306,150],[374,171],[447,157],[480,167],[480,216],[0,216]], '#354a50');
    rect(0, 189, 480, 27, '#202f35');
    rect(168, 184, 128, 5, '#83918a');
    for (const x of [196, 208]) rect(x, 99, 3, 85, '#435059');
    for (let y = 101; y < 182; y += 12) {
      rect(195, y, 18, 2, '#a1a399');
      polygon([[198,y],[201,y],[211,y+12],[208,y+12]], '#596570');
    }
    rect(192, 97, 33, 4, '#bdafa1');
    const ascent = Math.max(0, t - .65);
    const y = 177 - ascent * ascent * 18;
    ctx.save();
    ctx.translate(240, Math.round(y));
    const plume = 9 + Math.min(25, t * 13) + Math.sin(t * 18) * 3;
    polygon([[-6,1],[7,1],[4,17],[0,plume],[-4,18]], '#fba059');
    polygon([[-3,0],[4,0],[0,plume * .68]], '#fff0ae');
    for (const side of [-1,1]) {
      rect(side * 10 - 2, -28, 5, 27, '#d0cec5');
      rect(side * 10 - 2, -11, 5, 7, '#c47c55');
    }
    polygon([[-8,0],[-8,-50],[-4,-62],[0,-68],[5,-60],[8,-50],[8,0]], '#e3e3d3');
    rect(4,-50,4,50,'#9eafb2'); rect(-8,-23,16,5,'#a56247');
    rect(-5,-45,9,8,'#354b60'); rect(-8,-2,16,4,'#677477');
    ctx.restore();
    for (let i=0; i<18; i++) {
      const spread = Math.min(1, t / 2);
      const x = 240 + (i % 2 ? 1 : -1) * (6 + (i * 11 % 78) * spread);
      disc(x, 186 + Math.sin(i * 5 + t) * 3, 2 + spread * (i % 7), i % 2 ? '#a9aba4' : '#8b9897');
    }
  }
  function orbit(t, survey) {
    sky('#071426', '#203851');
    ctx.save();
    ctx.translate(194, 457);
    disc(0,0,319,'#91c8c5'); disc(0,0,315,'#4a879a'); disc(0,0,303,'#386a80');
    ctx.beginPath(); ctx.arc(0,0,303,0,2*Math.PI); ctx.clip();
    polygon([[-225,-230],[-138,-294],[-65,-281],[-51,-265],[-88,-252],[-61,-230],[-131,-207]], '#678b77');
    polygon([[32,-294],[91,-310],[175,-259],[141,-246],[74,-259],[81,-275]], '#75937d');
    for (let i=0;i<9;i++) {
      const x = i*61-240, y = -252 + Math.sin(i)*24;
      polygon([[x,y],[x+23,y-5],[x+49,y-3],[x+14,y+2]], '#a4c8c2');
    }
    ctx.restore();
    ctx.save();
    ctx.translate(247 + Math.min(4,t)*3, 89 - Math.min(4,t)*2);
    ctx.rotate(-.13);
    const reach = 7 + Math.min(1, Math.max(0, (t - .35) / 2.3)) * 81;
    for (const side of [-1,1]) {
      ctx.save(); ctx.scale(side,1);
      rect(12,-2,reach+9,4,'#b6b8ac');
      rect(21,-14,reach,28,'#cca96e');
      rect(23,-12,reach-4,24,'#325b84');
      for (let x=31;x<19+reach;x+=10) rect(x,-12,1,24,'#7da4b9');
      rect(23,-1,reach-4,2,'#9ab4b9'); ctx.restore();
    }
    rect(-17,-17,34,35,'#b0bdb8'); rect(-14,-15,28,6,'#e1dec4');
    rect(-13,-7,26,19,'#354856');
    for (let y=-5; y<=8; y+=6) { rect(-10,y,18,2,'#749295'); rect(9,y,2,2,'#a6e6ac'); }
    if (survey) { disc(0,22,8,'#b3ada1'); disc(0,23,5,'#426883'); }
    else { rect(-11,18,22,6,'#b89a64'); rect(-8,20,11,2,'#dcd5a7'); }
    ctx.restore();
  }
  function play(payload, number, company) {
    const survey = payload === 'survey';
    document.getElementById('launch-mission').textContent = company + ' · Flight ' + number;
    const start = performance.now();
    function draw(now) {
      const t = motion.matches ? duration / 1000 : Math.max(0, (now - start) / 1000);
      const cut = 3.9;
      if (t < cut) liftoff(t); else orbit(t - cut, survey);
      const fade = Math.max(0, 1 - Math.abs(t - cut) / .35);
      if (fade > 0) rect(0,0,480,216,'rgba(8,18,30,' + fade + ')');
      const text = t < cut ? 'Liftoff from the launch pad.' : t < 6.6 ? 'Orbit reached. Deploying solar arrays.' :
        (survey ? 'Imagery rack' : 'Eclipse battery') + ' deployed. Solar arrays locked.';
      if (caption.textContent !== text) caption.textContent = text;
      frame = requestAnimationFrame(draw);
    }
    dialog.showModal();
    draw(start);
    timer = setTimeout(() => dialog.close(), duration);
  }
  dialog.addEventListener('close', () => { cancelAnimationFrame(frame); clearTimeout(timer); });
  window.OrbitalLaunch = { play };
})();
