const $ = (id) => document.getElementById(id);

const appEl = $('app');
const keyDisplay = $('keyDisplay');
const progressionNameEl = $('progressionName');
const streakEl = $('streak');
const bestEl = $('best');
const startBtn = $('startBtn');
const resetBtn = $('resetBtn');
const slotPrev = $('slotPrev');
const slotCurrent = $('slotCurrent');
const slotNext = $('slotNext');
const slotNext2 = $('slotNext2');
const countdown = $('countdown');
const meterBar = $('meterBar');
const meterFill = $('meterFill');
const statusMessage = $('statusMessage');
const pianoEl = $('piano');
const tempoInput = $('tempo');
const tempoValue = $('tempoValue');
const metronomeToggle = $('metronomeToggle');
const midiStatus = $('midiStatus');

const KEYS = [
  { name: 'C',  pc: 0,  prefer: '#' },
  { name: 'C#', pc: 1,  prefer: '#' },
  { name: 'D',  pc: 2,  prefer: '#' },
  { name: 'Eb', pc: 3,  prefer: 'b' },
  { name: 'E',  pc: 4,  prefer: '#' },
  { name: 'F',  pc: 5,  prefer: 'b' },
  { name: 'F#', pc: 6,  prefer: '#' },
  { name: 'G',  pc: 7,  prefer: '#' },
  { name: 'Ab', pc: 8,  prefer: 'b' },
  { name: 'A',  pc: 9,  prefer: '#' },
  { name: 'Bb', pc: 10, prefer: 'b' },
  { name: 'B',  pc: 11, prefer: '#' },
];

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NAMES  = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

const ROMAN = {
  'Ⅰ': 1, 'Ⅱ': 2, 'Ⅲ': 3, 'Ⅳ': 4, 'Ⅴ': 5, 'Ⅵ': 6, 'Ⅶ': 7,
};

const QUALITY_MAP = {
  '':            { intervals: [0, 4, 7],       label: '' },
  'm':           { intervals: [0, 3, 7],       label: 'm' },
  '7':           { intervals: [0, 4, 7, 10],   label: '7' },
  'm7':          { intervals: [0, 3, 7, 10],   label: 'm7' },
  '△7':          { intervals: [0, 4, 7, 11],   label: 'maj7' },
  'Maj7':        { intervals: [0, 4, 7, 11],   label: 'maj7' },
  'm7(♭5)':      { intervals: [0, 3, 6, 10],   label: 'm7(♭5)' },
  'm(♭5)':       { intervals: [0, 3, 6],       label: 'm(♭5)' },
  'm7(#5)':      { intervals: [0, 3, 8, 10],   label: 'm7(#5)' },
  'dim7':        { intervals: [0, 3, 6, 9],    label: 'dim7' },
  'dim':         { intervals: [0, 3, 6],       label: 'dim' },
  'aug':         { intervals: [0, 4, 8],       label: 'aug' },
  'sus4':        { intervals: [0, 5, 7],       label: 'sus4' },
  '7sus4':       { intervals: [0, 5, 7, 10],   label: '7sus4' },
  'sus4add♭9':   { intervals: [0, 5, 7, 1],    label: 'sus4add♭9' },
  'add9':        { intervals: [0, 4, 7, 2],    label: 'add9' },
  'm9':          { intervals: [0, 3, 7, 10, 2], label: 'm9' },
  '5add9':       { intervals: [0, 7, 2],       label: '5add9' },
  '6':           { intervals: [0, 4, 7, 9],    label: '6' },
  'm6':          { intervals: [0, 3, 7, 9],    label: 'm6' },
  '7(♭5)':       { intervals: [0, 4, 6, 10],   label: '7(♭5)' },
  'm△7':         { intervals: [0, 3, 7, 11],   label: 'mMaj7' },
};

const KEY_MAP = {
  KeyA: 0,
  KeyW: 1,
  KeyS: 2,
  KeyE: 3,
  KeyD: 4,
  KeyF: 5,
  KeyT: 6,
  KeyG: 7,
  KeyY: 8,
  KeyH: 9,
  KeyU: 10,
  KeyJ: 11,
  KeyK: 12,
};

let rawProgressions = [];
let lastProgIndex = -1;

let bpm = 50;
let phase = 'idle';
let countInStart = 0;
let chordStart = 0;
let chordDuration = 0;
let lastBeat = -1;

let audioCtx = null;
let midiAccess = null;
const keyEls = [];

let game = {
  running: false,
  key: null,
  progression: null,
  chordIndex: 0,
  progressionMistake: false,
  played: new Set(),
  chordMistake: false,
  chordComplete: false,
  streak: 0,
  best: 0,
};

/* ---- 画面回転まわり ---- */

let orientationLocked = false;
let lastRotationMode = 'portrait';

async function tryLockPortrait() {
  if (!screen.orientation || typeof screen.orientation.lock !== 'function') {
    return false;
  }
  try {
    await screen.orientation.lock('portrait');
    return true;
  } catch (e) {
    console.warn('画面回転ロック失敗:', e);
    return false;
  }
}

function applyRotationMode(mode) {
  if (mode === lastRotationMode) return;
  lastRotationMode = mode;
  appEl.classList.remove('rot-ccw', 'rot-cw');
  if (mode === 'ccw') appEl.classList.add('rot-ccw');
  else if (mode === 'cw') appEl.classList.add('rot-cw');
}

function onDeviceOrientation(e) {
  if (!orientationLocked) return;

  const gamma = e.gamma || 0;
  let mode = 'portrait';

  if (gamma > 45) {
    // 端末を時計回りに90°回した（右側が下）→ 中身は反時計回りに回す
    mode = 'ccw';
  } else if (gamma < -45) {
    // 端末を反時計回りに90°回した（左側が下）→ 中身は時計回りに回す
    mode = 'cw';
  }

  applyRotationMode(mode);
}

async function setupOrientation() {
  orientationLocked = await tryLockPortrait();

  if (!orientationLocked) return;

  if (typeof DeviceOrientationEvent === 'undefined') return;

  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    try {
      const result = await DeviceOrientationEvent.requestPermission();
      if (result !== 'granted') return;
    } catch (e) {
      console.warn('DeviceOrientation 権限取得失敗:', e);
      return;
    }
  }

  window.addEventListener('deviceorientation', onDeviceOrientation);
}

/* ---- コード進行パース ---- */

function pcToName(pc, prefer) {
  return (prefer === 'b' ? FLAT_NAMES : SHARP_NAMES)[pc];
}

function parseChordToken(token, key) {
  const slash = token.indexOf('/');
  const main = slash >= 0 ? token.slice(0, slash) : token;

  let i = 0;
  let acc = 0;

  if (main[i] === '#') {
    acc = 1;
    i++;
  } else if (main[i] === '♭') {
    acc = -1;
    i++;
  }

  const roman = main[i];
  i++;

  const degree = ROMAN[roman];
  if (!degree) throw new Error('Unknown roman: ' + roman + ' in ' + token);

  const suffix = main.slice(i);
  const quality = QUALITY_MAP[suffix];
  if (!quality) throw new Error('Unknown quality: ' + suffix + ' in ' + token);

  const degreeSemis = [0, 2, 4, 5, 7, 9, 11][degree - 1];
  const rootPc = (key.pc + degreeSemis + acc + 120) % 12;

  const notes = [...new Set(quality.intervals.map((iv) => (rootPc + iv + 120) % 12))];

  const prefer = acc < 0 ? 'b' : acc > 0 ? '#' : key.prefer;
  const actualName = pcToName(rootPc, prefer) + quality.label;

  return {
    token,
    main,
    degree,
    acc,
    rootPc,
    quality,
    notes,
    notesSet: new Set(notes),
    actualName,
  };
}

function parseChordTokenSafe(token, key) {
  try {
    return parseChordToken(token, key);
  } catch (e) {
    console.warn('Chord parse failed:', token, e);
    return {
      token,
      actualName: '?',
      notes: [0, 4, 7],
      notesSet: new Set([0, 4, 7]),
    };
  }
}

function parseProgression(raw, key) {
  const tokens = raw['コード進行']
    .split(/\s*-\s*/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chords = tokens.map((t) => parseChordTokenSafe(t, key));

  return {
    name: raw['名前'],
    classification: raw['分類'],
    tokens,
    chords,
  };
}

/* ---- 描画・状態表示 ---- */

function updateScore() {
  streakEl.textContent = game.streak;
  bestEl.textContent = game.best;
}

function updateKeyDisplay() {
  keyDisplay.textContent = game.key ? `Key: ${game.key.name}` : 'Key: -';
}

function renderSlot(el, chord, label, cls) {
  el.className = 'chord-slot ' + cls;

  if (!chord) {
    el.innerHTML = `<div class="slot-label">${label}</div><div class="roman">-</div><div class="actual">&nbsp;</div>`;
    return;
  }

  el.innerHTML = `<div class="slot-label">${label}</div><div class="roman">${chord.token}</div><div class="actual">${chord.actualName}</div>`;
}

function updateChordStrip() {
  const chords = game.progression ? game.progression.chords : [];
  const idx = game.chordIndex;

  renderSlot(slotPrev, chords[idx - 1], '前', 'prev');
  renderSlot(slotCurrent, chords[idx], '今', 'current');
  renderSlot(slotNext, chords[idx + 1], '次', 'next');
  renderSlot(slotNext2, chords[idx + 2], '次々', 'next2');
}

function getCurrentChord() {
  if (!game.progression) return null;
  return game.progression.chords[game.chordIndex] || null;
}

/* ---- 進行の進行 ---- */

function chooseNextProgression() {
  if (!rawProgressions.length) return;

  let idx;
  do {
    idx = Math.floor(Math.random() * rawProgressions.length);
  } while (idx === lastProgIndex && rawProgressions.length > 1);

  lastProgIndex = idx;
  const prog = parseProgression(rawProgressions[idx], game.key);
  startProgression(prog);
}

function startProgression(prog) {
  game.progression = prog;
  game.chordIndex = 0;
  game.progressionMistake = false;
  game.played = new Set();
  game.chordMistake = false;
  game.chordComplete = false;

  phase = 'countin';
  countInStart = performance.now();
  lastBeat = -1;

  meterFill.style.width = '0%';
  meterBar.classList.remove('ok', 'bad');

  progressionNameEl.textContent = prog.name;
  updateChordStrip();
  countdown.textContent = '4';
}

function startChord() {
  const chord = getCurrentChord();
  if (!chord) return;

  game.played = new Set();
  game.chordMistake = false;
  game.chordComplete = false;

  chordStart = performance.now();
  chordDuration = (60000 / bpm) * 4;
  lastBeat = -1;

  meterFill.style.width = '0%';
  meterBar.classList.remove('ok', 'bad');
  statusMessage.textContent = '';

  updateChordStrip();
}

function finishChord() {
  const chord = getCurrentChord();
  if (!chord) return;

  const complete = [...chord.notesSet].every((pc) => game.played.has(pc));
  const success = complete && !game.chordMistake;

  if (success) {
    game.streak++;
    if (game.streak > game.best) game.best = game.streak;
    updateScore();
    meterBar.classList.add('ok');
    statusMessage.textContent = 'OK';
  } else {
    if (!game.chordMistake) {
      game.progressionMistake = true;
      game.streak = 0;
      updateScore();
    }
    meterBar.classList.add('bad');
    statusMessage.textContent = 'ミス';
  }

  game.chordIndex++;

  if (game.chordIndex >= game.progression.chords.length) {
    if (game.progressionMistake) {
      statusMessage.textContent = 'ミスあり：同じ進行をもう一度';
      startProgression(game.progression);
    } else {
      statusMessage.textContent = 'クリア！次の進行へ';
      chooseNextProgression();
    }
  } else {
    startChord();
  }
}

function onWrongPress(keyIndex) {
  if (phase !== 'playing') return;

  game.chordMistake = true;
  game.progressionMistake = true;

  if (game.streak !== 0) {
    game.streak = 0;
    updateScore();
  }

  flashKey(keyIndex, 'miss');
  meterBar.classList.add('bad');
}

/* ---- 鍵盤・音 ---- */

function flashKey(index, cls) {
  const el = keyEls[index];
  if (!el) return;

  if (!el._timeouts) el._timeouts = {};
  el.classList.add(cls);
  clearTimeout(el._timeouts[cls]);
  el._timeouts[cls] = setTimeout(() => {
    el.classList.remove(cls);
  }, cls === 'active' ? 120 : 200);
}

function pressKey(keyIndex, source = 'ui') {
  if (!audioCtx) initAudio();

  const pc = keyIndex % 12;
  playPianoNote(pc, keyIndex === 12 ? 1 : 0);
  flashKey(keyIndex, 'active');

  if (phase !== 'playing') return;

  const chord = getCurrentChord();
  if (!chord) return;

  if (chord.notesSet.has(pc)) {
    game.played.add(pc);
    flashKey(keyIndex, 'hit');

    const complete = [...chord.notesSet].every((n) => game.played.has(n));
    if (complete && !game.chordMistake) {
      game.chordComplete = true;
      statusMessage.textContent = 'OK! メーター待ち';
      meterBar.classList.add('ok');
    }
  } else {
    onWrongPress(keyIndex);
  }
}

function initAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function playPianoNote(pc, octave = 0) {
  if (!audioCtx) return;

  const freq = 261.625565 * Math.pow(2, (pc + octave * 12) / 12);
  const now = audioCtx.currentTime;

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.22, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start(now);
  osc.stop(now + 0.6);
}

function playClick(accent = false) {
  if (!metronomeToggle.checked) return;
  if (!audioCtx) return;

  const now = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = 'square';
  osc.frequency.setValueAtTime(accent ? 1400 : 900, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(accent ? 0.12 : 0.07, now + 0.001);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);

  osc.connect(gain);
  gain.connect(audioCtx.destination);

  osc.start(now);
  osc.stop(now + 0.05);
}

function buildPiano() {
  pianoEl.innerHTML = '';

  const WHITE_KEYS = [
    { index: 0,  note: 'C', kbd: 'A' },
    { index: 2,  note: 'D', kbd: 'S' },
    { index: 4,  note: 'E', kbd: 'D' },
    { index: 5,  note: 'F', kbd: 'F' },
    { index: 7,  note: 'G', kbd: 'G' },
    { index: 9,  note: 'A', kbd: 'H' },
    { index: 11, note: 'B', kbd: 'J' },
    { index: 12, note: 'C', kbd: 'K' },
  ];

  const BLACK_KEYS = [
    { index: 1,  note: 'C#', kbd: 'W', leftWhite: 0 },
    { index: 3,  note: 'D#', kbd: 'E', leftWhite: 1 },
    { index: 6,  note: 'F#', kbd: 'T', leftWhite: 3 },
    { index: 8,  note: 'G#', kbd: 'Y', leftWhite: 4 },
    { index: 10, note: 'A#', kbd: 'U', leftWhite: 5 },
  ];

  WHITE_KEYS.forEach((k, i) => {
    const el = document.createElement('div');
    el.className = 'key white';
    el.dataset.index = k.index;
    el.style.left = i * 12.5 + '%';
    el.style.width = '12.5%';
    el.innerHTML = `<span class="note">${k.note}</span><span class="kbd">${k.kbd}</span>`;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      pressKey(k.index, 'ui');
    });
    pianoEl.appendChild(el);
    keyEls[k.index] = el;
  });

  BLACK_KEYS.forEach((k) => {
    const el = document.createElement('div');
    el.className = 'key black';
    el.dataset.index = k.index;
    el.style.left = (k.leftWhite + 1) * 12.5 - 4 + '%';
    el.style.width = '8%';
    el.innerHTML = `<span class="note">${k.note}</span><span class="kbd">${k.kbd}</span>`;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      pressKey(k.index, 'ui');
    });
    pianoEl.appendChild(el);
    keyEls[k.index] = el;
  });
}

/* ---- ゲーム制御 ---- */

function startNewGame() {
  if (!rawProgressions.length) {
    statusMessage.textContent = '進行データがありません';
    return;
  }

  initAudio();
  requestMidi();
  setupOrientation();

  phase = 'idle';

  game = {
    running: true,
    key: KEYS[Math.floor(Math.random() * KEYS.length)],
    progression: null,
    chordIndex: 0,
    progressionMistake: false,
    played: new Set(),
    chordMistake: false,
    chordComplete: false,
    streak: 0,
    best: 0,
  };

  lastProgIndex = -1;

  updateScore();
  updateKeyDisplay();

  statusMessage.textContent = '';
  startBtn.textContent = 'リスタート';

  chooseNextProgression();
}

function resetGame() {
  phase = 'idle';

  game.running = false;
  game.progression = null;
  game.chordIndex = 0;
  game.progressionMistake = false;
  game.played = new Set();
  game.chordMistake = false;
  game.chordComplete = false;
  game.streak = 0;
  game.best = 0;

  meterFill.style.width = '0%';
  meterBar.classList.remove('ok', 'bad');
  countdown.textContent = '';
  statusMessage.textContent = '';
  progressionNameEl.textContent = '-';
  keyDisplay.textContent = 'Key: -';

  updateScore();
  updateChordStrip();

  startBtn.textContent = '開始';
}

function loop(now) {
  requestAnimationFrame(loop);

  if (phase === 'countin') {
    const beatDur = 60000 / bpm;
    const elapsed = now - countInStart;
    const beat = Math.floor(elapsed / beatDur);

    if (beat !== lastBeat) {
      lastBeat = beat;
      if (beat < 4) {
        playClick(beat === 0);
        countdown.textContent = String(4 - beat);
      }
    }

    if (elapsed >= beatDur * 4) {
      phase = 'playing';
      countdown.textContent = '';
      startChord();
    }
  } else if (phase === 'playing') {
    const elapsed = now - chordStart;
    let progress = elapsed / chordDuration;
    if (progress > 1) progress = 1;

    meterFill.style.width = progress * 100 + '%';

    const beatDur = 60000 / bpm;
    const beat = Math.floor(elapsed / beatDur);

    if (beat !== lastBeat && beat < 4) {
      lastBeat = beat;
      playClick(beat === 0);
    }

    if (progress >= 1) {
      finishChord();
    }
  }
}

async function loadProgressions() {
  try {
    const res = await fetch('chord_progressions.json');
    if (!res.ok) throw new Error(res.statusText);
    rawProgressions = await res.json();
    statusMessage.textContent = `進行データ ${rawProgressions.length} 件読み込み`;
    setTimeout(() => {
      if (phase === 'idle') statusMessage.textContent = '';
    }, 2000);
  } catch (e) {
    console.error(e);
    statusMessage.textContent = 'chord_progressions.json の読み込みに失敗しました';
  }
}

async function requestMidi() {
  if (!navigator.requestMIDIAccess) {
    midiStatus.textContent = 'MIDI: 非対応';
    return;
  }

  try {
    midiAccess = await navigator.requestMIDIAccess();

    const attach = () => {
      let count = 0;
      midiAccess.inputs.forEach((input) => {
        count++;
        input.onmidimessage = onMidiMessage;
      });
      midiStatus.textContent = count ? `MIDI: ${count}台接続` : 'MIDI: 未接続';
    };

    attach();
    midiAccess.onstatechange = attach;
  } catch (e) {
    console.error(e);
    midiStatus.textContent = 'MIDI: 使用不可';
  }
}

function onMidiMessage(e) {
  const [status, note, velocity] = e.data;
  const cmd = status & 0xf0;

  if (cmd === 0x90 && velocity > 0) {
    const pc = note % 12;
    pressKey(pc, 'midi');
  }
}

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;

  const idx = KEY_MAP[e.code];
  if (idx !== undefined) {
    e.preventDefault();
    pressKey(idx, 'keyboard');
  }
});

document.addEventListener('contextmenu', (e) => e.preventDefault());

tempoInput.addEventListener('input', () => {
  const newBpm = Number(tempoInput.value);
  tempoValue.textContent = newBpm;

  const oldBpm = bpm;
  if (newBpm === oldBpm) return;

  const now = performance.now();

  if (phase === 'playing') {
    const oldBeatDur = 60000 / oldBpm;
    const oldDur = oldBeatDur * 4;
    const elapsed = now - chordStart;
    const progress = Math.min(1, elapsed / oldDur);

    bpm = newBpm;
    chordDuration = (60000 / bpm) * 4;
    chordStart = now - progress * chordDuration;
    lastBeat = -1;
  } else if (phase === 'countin') {
    const oldBeatDur = 60000 / oldBpm;
    const elapsed = now - countInStart;
    const beatFloat = elapsed / oldBeatDur;

    bpm = newBpm;
    const newBeatDur = 60000 / bpm;
    countInStart = now - beatFloat * newBeatDur;
    lastBeat = -1;
  } else {
    bpm = newBpm;
  }
});

startBtn.addEventListener('click', startNewGame);
resetBtn.addEventListener('click', resetGame);

buildPiano();
updateChordStrip();
updateScore();
loadProgressions();
requestAnimationFrame(loop);
