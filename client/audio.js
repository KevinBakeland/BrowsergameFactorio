'use strict';

const FactoryAudio = (() => {
  const preference = 'fabriek_sound_muted';
  let muted = false;
  try { muted = localStorage.getItem(preference) === '1'; } catch { /* Private browsing. */ }

  let ctx, master, music, effects, noiseBuffer, scheduler;
  let nextBar = 0, bar = 0;
  const beat = 60 / 76;
  const chords = [
    [38, 57, 60, 64, 65], [38, 57, 60, 64, 67],
    [34, 57, 60, 62, 65], [34, 57, 60, 65, 69],
    [41, 57, 60, 64, 67], [36, 55, 59, 62, 67],
    [43, 58, 60, 62, 65], [45, 55, 61, 64, 67],
  ];
  const motifs = [
    [[.5, 69], [2, 72], [3.25, 76]], [[1, 74], [2.75, 67]],
    [[0, 65], [1.5, 69], [3.5, 72]], [[1.75, 77], [3, 74]],
    [[.5, 72], [2.5, 69]], [[1, 67], [2.5, 71], [3.5, 74]],
    [[.75, 70], [2.75, 77]], [[0, 76], [1.5, 73], [3.25, 67]],
  ];

  function envelope(source, bus, at, duration, volume, attack, filter) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    if (filter) source.connect(filter).connect(gain);
    else source.connect(gain);
    gain.connect(bus);
    source.start(at);
    source.stop(at + duration);
    source.onended = () => { source.disconnect(); filter?.disconnect(); gain.disconnect(); };
  }

  function tone(bus, at, hz, duration, volume, type = 'sine', attack = .015, endHz = hz) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(hz, at);
    osc.frequency.exponentialRampToValueAtTime(endHz, at + duration);
    envelope(osc, bus, at, duration, volume, attack);
  }

  function noise(bus, at, duration, volume, hz, type = 'bandpass') {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = hz;
    envelope(source, bus, at, duration, volume, .005, filter);
  }

  const hz = (note) => 440 * 2 ** ((note - 69) / 12);

  function schedule() {
    if (muted || document.hidden || ctx.state !== 'running') return;
    if (nextBar < ctx.currentTime) nextBar = ctx.currentTime + .06;
    if (nextBar > ctx.currentTime + .15) return;
    const phrase = bar % chords.length;
    const cycle = Math.floor(bar / chords.length) % 4;
    const [root, ...notes] = chords[phrase];
    const at = nextBar;
    for (const note of notes) tone(music, at, hz(note), beat * 5, .033, 'sine', .7);
    tone(music, at, hz(root), beat * 2.8, .075, 'sine', .25);
    tone(music, at + beat * 2.5, hz(root + 12), beat * 1.2, .029, 'triangle', .12);
    if (cycle !== 2) {
      for (const [offset, note] of motifs[phrase]) {
        const when = at + offset * beat;
        tone(music, when, hz(note), beat * 1.45, .043, 'triangle', .03);
        tone(music, when + beat * .75, hz(note), beat, .009, 'sine', .03);
      }
    }
    if (cycle === 1 || cycle === 3) {
      tone(music, at + beat, hz(notes[0] - 12), beat * 1.6, .032, 'sine', .18);
      noise(music, at + beat * 3, .15, .017, 510);
    }
    bar++;
    nextBar += 4 * beat;
  }

  async function activate() {
    if (muted || document.hidden) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    try {
      if (!ctx) {
        ctx = new Audio();
        master = ctx.createGain();
        music = ctx.createGain();
        effects = ctx.createGain();
        master.gain.value = .72;
        music.gain.value = .38;
        effects.gain.value = .56;
        music.connect(master);
        effects.connect(master);
        master.connect(ctx.destination);
        noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const samples = noiseBuffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      }
      await ctx.resume();
      if (muted || document.hidden) {
        await ctx.suspend();
        return;
      }
      if (!scheduler) scheduler = setInterval(schedule, 90);
      schedule();
    } catch { /* Audio may be blocked by browser playback settings. */ }
  }

  function pause() {
    clearInterval(scheduler);
    scheduler = null;
    if (ctx?.state === 'running') ctx.suspend().catch(() => {});
  }

  function setMuted(value) {
    muted = value;
    try { localStorage.setItem(preference, muted ? '1' : '0'); } catch { /* Private browsing. */ }
    if (muted) pause();
    else void activate();
  }

  const last = new Map();
  function play(kind, level = 1) {
    if (muted || document.hidden || ctx?.state !== 'running' || level < .05) return;
    const at = ctx.currentTime;
    if (at - (last.get(kind) ?? -1) < .085) return;
    last.set(kind, at);
    switch (kind) {
      case 'build':
        noise(effects, at, .11, .26 * level, 670);
        tone(effects, at, 124, .14, .16 * level, 'triangle', .006, 65);
        tone(effects, at + .05, 490, .11, .04 * level, 'sine', .008, 370);
        break;
      case 'remove':
        noise(effects, at, .18, .24 * level, 340, 'lowpass');
        tone(effects, at, 168, .18, .09 * level, 'triangle', .01, 58);
        break;
      case 'mine':
        noise(effects, at, .13, .22 * level, 2060);
        tone(effects, at, 780, .14, .06 * level, 'sine', .006, 510);
        break;
      case 'chop':
        noise(effects, at, .11, .28 * level, 570, 'lowpass');
        tone(effects, at, 170, .11, .12 * level, 'triangle', .006, 76);
        break;
      case 'craft':
        tone(effects, at, hz(62), .18, .10 * level, 'triangle');
        tone(effects, at + .085, hz(69), .21, .075 * level, 'sine');
        break;
      case 'research':
        for (const [i, note] of [62, 65, 69, 76].entries()) {
          tone(effects, at + i * .12, hz(note), .48, .11 * level, 'triangle');
        }
        break;
    }
  }

  const button = document.getElementById('soundBtn');
  function updateButton() {
    button.textContent = muted ? 'Geluid uit' : 'Geluid aan';
    button.setAttribute('aria-pressed', String(!muted));
  }
  button.addEventListener('click', () => { setMuted(!muted); updateButton(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause();
    else if (ctx) void activate();
  });
  updateButton();

  return { activate, play };
})();
