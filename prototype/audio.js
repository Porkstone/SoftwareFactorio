(function () {
  'use strict';

  const key = 'software-factorio-audio-v1';
  const levels = { music: 40, effects: 65 };
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    for (const channel of Object.keys(levels)) {
      if (Number.isFinite(saved?.[channel])) levels[channel] = Math.max(0, Math.min(100, saved[channel]));
    }
  } catch { /* Storage is optional for playback. */ }

  let ctx, noise, music, effects, timer, nextTime, step = 0;
  const eighth = 60 / 84 / 2;
  // Two bars per harmony. The second phrase answers the first an octave higher.
  const score = [
    [38, 53, 57, 60, 64], [34, 53, 57, 60, 62], [41, 52, 55, 57, 60], [36, 52, 55, 59, 62],
    [38, 53, 57, 60, 64], [43, 53, 57, 59, 62], [34, 53, 57, 60, 62], [36, 52, 55, 57, 62]
  ];
  const melody = [0, 0, 3, 0, 0, 2, 0, 0, 4, 0, 0, 0, 2, 0, 1, 0];
  const frequency = midi => 440 * 2 ** ((midi - 69) / 12);

  function bus(level) {
    const gain = ctx.createGain();
    gain.gain.value = level / 100;
    gain.connect(ctx.destination);
    return gain;
  }

  function voice(source, output, time, length, volume, attack, pan = 0) {
    const envelope = ctx.createGain();
    envelope.gain.setValueAtTime(.0001, time);
    envelope.gain.linearRampToValueAtTime(volume, time + attack);
    envelope.gain.exponentialRampToValueAtTime(.0001, time + length);
    const stereo = ctx.createStereoPanner();
    stereo.pan.value = pan;
    source.connect(envelope).connect(stereo).connect(output);
    source.onended = () => { source.disconnect(); envelope.disconnect(); stereo.disconnect(); };
    source.start(time);
    source.stop(time + length);
  }

  function tone(output, time, hz, length, volume, type = 'sine', attack = .008, pan = 0, endHz = hz) {
    const oscillator = ctx.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(hz, time);
    if (endHz !== hz) oscillator.frequency.exponentialRampToValueAtTime(endHz, time + length);
    voice(oscillator, output, time, length, volume, attack, pan);
  }

  function brush(output, time, length, volume, pan = 0) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    voice(source, output, time, length, volume, .008, pan);
  }

  function playStep() {
    const phrase = Math.floor(step / 16), beat = step % 16, chord = score[phrase];
    if (beat === 0 || beat === 8) {
      for (let i = 1; i < chord.length; i++) {
        tone(music, nextTime, frequency(chord[i]), eighth * 8, .054, 'triangle', .42, (i - 2.5) * .32);
      }
      tone(music, nextTime, frequency(chord[0]), eighth * 5, .18, 'sine', .035);
    }
    const degree = melody[beat];
    if (degree && (phrase % 2 === 0 || beat < 12)) {
      const hz = frequency(chord[degree] + (phrase < 4 ? 12 : 24));
      tone(music, nextTime, hz, .82, .085, 'sine', .014, -.22);
      tone(music, nextTime + eighth * .75, hz, .75, .023, 'sine', .018, .45);
    }
    if (phrase > 0 && phrase < 7) {
      if (beat % 8 === 0 || beat === 11) tone(music, nextTime, 102, .22, .14, 'sine', .005, 0, 48);
      if (beat % 4 === 2) brush(music, nextTime, .095, .065, .3);
    }
    step = (step + 1) % (score.length * 16);
    nextTime += eighth;
  }

  function schedule() {
    if (ctx.state !== 'running' || document.hidden || !levels.music) return;
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + .02;
    while (nextTime < ctx.currentTime + .18) playStep();
  }

  function sync() {
    if (!ctx) return;
    clearInterval(timer);
    if (document.hidden || (!levels.music && !levels.effects)) {
      ctx.suspend().catch(() => {});
      return;
    }
    ctx.resume().catch(() => {});
    if (levels.music) {
      schedule();
      timer = setInterval(schedule, 90);
    }
  }

  function activate() {
    if (!window.AudioContext || document.hidden || (!levels.music && !levels.effects)) return;
    if (!ctx) {
      try { ctx = new AudioContext(); } catch { return; }
      music = bus(levels.music); effects = bus(levels.effects);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      let previous = 0;
      for (let i = 0; i < data.length; i++) {
        const sample = Math.random() * 2 - 1;
        data[i] = (sample - previous) * .5;
        previous = sample;
      }
      nextTime = ctx.currentTime + .04;
      sync();
    } else if (ctx.state !== 'running') sync();
  }

  function play(cue) {
    if (!ctx || !levels.effects || document.hidden) return;
    const t = ctx.currentTime + .01;
    switch (cue) {
      case 'build':
        brush(effects, t, .09, .28);
        tone(effects, t + .055, 245, .16, .28, 'triangle', .004, 0, 95);
        break;
      case 'salvage':
        brush(effects, t, .16, .2);
        tone(effects, t + .04, 380, .2, .21, 'triangle', .008, 0, 85);
        break;
      case 'work':
        tone(effects, t, 294, .09, .14, 'triangle');
        tone(effects, t + .08, 392, .14, .15, 'triangle');
        break;
      case 'deploy':
        [62, 69, 74].forEach((n, i) => tone(effects, t + i * .075, frequency(n), .28, .24, 'triangle'));
        break;
      case 'sale':
        [988, 1319].forEach((hz, i) => {
          tone(effects, t + i * .11, hz, .44, .22);
          tone(effects, t + i * .11, hz * 2.4, .1, .065);
        });
        break;
      case 'incident':
        tone(effects, t, 330, .22, .19, 'triangle');
        tone(effects, t + .28, 247, .36, .21, 'triangle');
        break;
      case 'launch':
        tone(effects, t, 48, 1.6, .33, 'triangle', .26, 0, 130);
        brush(effects, t + .1, 1.15, .21);
        break;
    }
  }

  for (const channel of Object.keys(levels)) {
    const slider = document.getElementById(channel + '-volume');
    const label = document.getElementById(channel + '-level');
    function display() {
      slider.value = levels[channel];
      label.value = levels[channel] + '%';
    }
    display();
    slider.addEventListener('input', () => {
      levels[channel] = slider.valueAsNumber;
      display();
      try { localStorage.setItem(key, JSON.stringify(levels)); } catch { /* Session setting still applies. */ }
      if (!ctx) activate();
      if (ctx) {
        const output = channel === 'music' ? music : effects;
        output.gain.setTargetAtTime(levels[channel] / 100, ctx.currentTime, .015);
        sync();
      }
    });
    if (channel === 'effects') slider.addEventListener('change', () => play('work'));
  }
  window.addEventListener('pointerdown', activate, true);
  window.addEventListener('keydown', activate, true);
  document.addEventListener('visibilitychange', sync);
  window.GameAudio = { play };
})();
