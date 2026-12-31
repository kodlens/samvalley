/** Every sound in SamValley is made in code as it plays: there are no audio files. */
import { barOf, barTime, type Mood, type Note } from './music';

/** Where sounds go: effects and music have their own volume, share a soft echo, and pass a limiter so nothing blares. */
export interface Rig { ctx: BaseAudioContext; fx: GainNode; music: GainNode; duck: GainNode; echo: GainNode; hiss: AudioBuffer }
export function makeRig(ctx: BaseAudioContext): Rig {
  const limit = ctx.createDynamicsCompressor(); limit.threshold.value = -10; limit.knee.value = 8; limit.ratio.value = 12; limit.attack.value = 0.003; limit.release.value = 0.2; limit.connect(ctx.destination);
  const gain = (v: number, to: AudioNode) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
  const fx = gain(1, limit), music = gain(1, limit), duck = gain(1, music);
  const rate = ctx.sampleRate, tail = ctx.createBuffer(2, rate * 1.8, rate), hiss = ctx.createBuffer(1, rate, rate);
  for (const c of [0, 1]) { const d = tail.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; }
  { const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const room = ctx.createConvolver(); room.buffer = tail; room.connect(duck);
  return { ctx, fx, music, duck, echo: gain(0.35, room), hiss };
}

/** The volume of one note: a quick rise, then a fade to silence. */
function shape(r: Rig, t: number, len: number, vol: number, rise: number, to: AudioNode) {
  const g = r.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(len, rise + 0.02)); g.connect(to); return g;
}
function tone(r: Rig, to: AudioNode, t: number, from: number, end: number, len: number, type: OscillatorType, vol: number, rise = 0.004) {
  const o = r.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, t); if (end !== from) o.frequency.exponentialRampToValueAtTime(end, t + len);
  o.connect(shape(r, t, len, vol, rise, to)); o.start(t); o.stop(t + len + 0.03); return o;
}
/** A breath of noise through a filter that slides from one pitch to another. */
function air(r: Rig, to: AudioNode, t: number, from: number, end: number, len: number, vol: number, kind: BiquadFilterType = 'bandpass', rise = 0.004, q = 0.9) {
  const s = r.ctx.createBufferSource(), f = r.ctx.createBiquadFilter(); s.buffer = r.hiss; s.loop = true; f.type = kind; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(end, t + len);
  s.connect(f).connect(shape(r, t, len, vol, rise, to)); s.start(t, Math.random() * 0.9); s.stop(t + len + 0.03);
}
/** Struck metal: several tones that do not quite line up, the high ones dying first. */
function metal(r: Rig, to: AudioNode, t: number, hz: number, len: number, vol: number, parts = [1, 2.01, 2.74, 4.1]) { parts.forEach((p, i) => tone(r, to, t, hz * p, hz * p, len / (1 + i * 0.9), 'sine', vol / (1 + i * 1.3))); }

type Fx = (r: Rig, o: AudioNode, t: number, p: number) => void;
/** Every effect. `p` nudges the pitch a little, so repeated hits do not sound like a machine. */
export const SOUNDS = {
  step: (r, o, t, p) => { air(r, o, t, 520 * p, 240, 0.08, 0.42, 'lowpass'); },
  swing: (r, o, t, p) => { air(r, o, t, 900 * p, 2600 * p, 0.14, 0.4, 'bandpass', 0.03); },
  bow: (r, o, t, p) => { tone(r, o, t, 330 * p, 150 * p, 0.11, 'triangle', 0.26); tone(r, o, t, 660 * p, 420 * p, 0.06, 'sine', 0.1); air(r, o, t + 0.015, 2800 * p, 900, 0.16, 0.3, 'bandpass', 0.01); },
  bash: (r, o, t, p) => { tone(r, o, t, 150 * p, 48, 0.22, 'triangle', 0.48); metal(r, o, t, 410 * p, 0.55, 0.17, [1, 1.47, 2.09, 2.9]); air(r, o, t, 1500, 400, 0.1, 0.4); },
  dash: (r, o, t, p) => { air(r, o, t, 260, 1900 * p, 0.34, 0.6, 'bandpass', 0.1); for (const w of [0, 0.09, 0.18]) { air(r, o, t + w, 480 * p, 200, 0.07, 0.5, 'lowpass'); metal(r, o, t + w, 700 * p, 0.09, 0.03); } },
  guard: (r, o, t) => { [196, 294, 392].forEach((f, i) => metal(r, o, t + i * 0.05, f, 1.2, 0.17)); tone(r, o, t, 98, 98, 0.8, 'triangle', 0.24, 0.05); air(r, o, t, 400, 2600, 0.5, 0.14, 'bandpass', 0.25); },
  power: (r, o, t, p) => { tone(r, o, t, 240 * p, 90 * p, 0.2, 'triangle', 0.36); air(r, o, t + 0.01, 700, 3600, 0.3, 0.5, 'bandpass', 0.05); metal(r, o, t, 940 * p, 0.4, 0.07); },
  triple: (r, o, t, p) => { for (const [w, f] of [[0, 300], [0.035, 350], [0.07, 400]]) { tone(r, o, t + w, f * p, f * 0.45, 0.11, 'triangle', 0.2); air(r, o, t + w, 2600, 900, 0.16, 0.2, 'bandpass', 0.01); } },
  roll: (r, o, t, p) => { air(r, o, t, 300, 1300 * p, 0.16, 0.45, 'bandpass', 0.05); air(r, o, t + 0.2, 420 * p, 180, 0.13, 0.5, 'lowpass'); tone(r, o, t + 0.22, 110 * p, 60, 0.1, 'sine', 0.22); },
  rain: (r, o, t, p) => { tone(r, o, t, 280 * p, 130, 0.14, 'triangle', 0.26); air(r, o, t, 700, 4200, 0.45, 0.35, 'bandpass', 0.1); },
  patter: (r, o, t, p) => { for (let i = 0; i < 5; i++) { const w = i * 0.07 + Math.random() * 0.04; air(r, o, t + w, 3400 * p, 1100, 0.06, 0.13); tone(r, o, t + w + 0.03, (190 + i * 14) * p, 90, 0.05, 'triangle', 0.13); } },
  hit: (r, o, t, p) => { air(r, o, t, 1700 * p, 500, 0.08, 0.3); tone(r, o, t, 170 * p, 62, 0.12, 'triangle', 0.32); },
  crit: (r, o, t, p) => { air(r, o, t, 2600 * p, 500, 0.14, 0.42); tone(r, o, t, 210 * p, 48, 0.2, 'triangle', 0.42); metal(r, o, t, 1250 * p, 0.35, 0.1); },
  spin: (r, o, t, p) => { air(r, o, t, 400 * p, 2400 * p, 0.26, 0.6, 'bandpass', 0.08); air(r, o, t + 0.16, 2400 * p, 500, 0.22, 0.36, 'bandpass', 0.03); },
  hurt: (r, o, t, p) => { tone(r, o, t, 190 * p, 80, 0.15, 'triangle', 0.34); air(r, o, t, 700, 260, 0.1, 0.2, 'lowpass'); },
  kill: (r, o, t, p) => { tone(r, o, t, 300 * p, 55, 0.26, 'triangle', 0.24); air(r, o, t + 0.05, 1500, 260, 0.3, 0.16); },
  level: (r, o, t) => { [392, 494, 587, 784, 988].forEach((f, i) => metal(r, o, t + i * 0.1, f, 1.1, 0.17)); metal(r, o, t, 98, 2, 0.24, [1, 1.52, 2.31]); },
  accept: (r, o, t) => { metal(r, o, t, 587, 0.5, 0.14); metal(r, o, t + 0.12, 784, 0.8, 0.14); },
  ready: (r, o, t) => { [784, 988, 1175].forEach((f, i) => metal(r, o, t + i * 0.09, f, 0.9, 0.14)); },
  reward: (r, o, t) => { [523, 659, 784, 1047].forEach((f, i) => metal(r, o, t + i * 0.08, f, 1, 0.15)); metal(r, o, t + 0.36, 1319, 1.5, 0.12); metal(r, o, t, 131, 1.4, 0.18, [1, 1.52, 2.31]); },
  coin: (r, o, t, p) => { metal(r, o, t, 1480 * p, 0.16, 0.09); metal(r, o, t + 0.06, 1980 * p, 0.22, 0.09); },
  item: (r, o, t) => { tone(r, o, t, 420, 640, 0.13, 'triangle', 0.17); tone(r, o, t + 0.09, 640, 960, 0.2, 'triangle', 0.16); },
  treasure: (r, o, t) => { [523, 659, 880, 1175].forEach((f, i) => metal(r, o, t + i * 0.08, f, 0.7, 0.15)); },
  gem: (r, o, t) => { metal(r, o, t, 1180, 0.4, 0.13); metal(r, o, t + 0.07, 1770, 0.5, 0.1); },
  combine: (r, o, t) => { air(r, o, t, 500, 3000, 0.4, 0.1, 'bandpass', 0.3); [587, 784, 988, 1319].forEach((f, i) => metal(r, o, t + 0.1 + i * 0.09, f, 0.8, 0.14)); },
  forge: (r, o, t, p) => { for (const [w, v] of [[0, 0.2], [0.17, 0.26]]) { air(r, o, t + w, 2400, 700, 0.06, v * 1.4); metal(r, o, t + w, 830 * p, 0.7, v, [1, 1.51, 2.32, 3.7]); } },
  raise: (r, o, t) => { air(r, o, t, 300, 4200, 0.6, 0.16, 'bandpass', 0.35); [392, 494, 587, 784, 1175].forEach((f, i) => metal(r, o, t + 0.12 + i * 0.075, f, 0.9 + i * 0.12, 0.13)); tone(r, o, t + 0.42, 196, 196, 0.9, 'triangle', 0.2, 0.04); },
  hop: (r, o, t, p) => { air(r, o, t, 500 * p, 2300 * p, 0.17, 0.42, 'bandpass', 0.03); air(r, o, t + 0.13, 420, 160, 0.07, 0.4, 'lowpass'); },
  wear: (r, o, t, p) => { air(r, o, t, 1400 * p, 600, 0.1, 0.2); metal(r, o, t + 0.05, 620 * p, 0.18, 0.09); },
  clap: (r, o, t, p) => { for (const w of [0, 0.09]) air(r, o, t + w, 1500 * p, 900, 0.08, 0.95, 'bandpass', 0.002, 1); },
  slip: (r, o, t, p) => { air(r, o, t, 1800 * p, 260, 0.35, 0.2, 'bandpass', 0.02); tone(r, o, t, 420 * p, 90, 0.3, 'sine', 0.12); },
  cry: (r, o, t, p) => { for (const [w, f, e, l] of [[0, 560, 470, 0.38], [0.5, 600, 430, 0.5]]) { tone(r, o, t + w, f * p, e * p, l, 'triangle', 0.13, 0.08); tone(r, o, t + w, f * 2.02 * p, e * 2 * p, l * 0.8, 'sine', 0.05, 0.08); } },
  neigh: (r, o, t, p) => { for (let i = 0; i < 7; i++) tone(r, o, t + i * 0.065, (980 - i * 80) * p, (780 - i * 75) * p, 0.085, 'sawtooth', 0.22); air(r, o, t + 0.1, 1800, 700, 0.45, 0.26, 'bandpass', 0.06); },
  roar: (r, o, t, p) => { const low = r.ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 520; low.connect(o); for (const [f, v] of [[96, 0.32], [101, 0.26], [148, 0.14]]) tone(r, low, t, f * p, f * 0.5, 1, 'sawtooth', v, 0.09); air(r, o, t, 420, 130, 1, 0.3, 'lowpass', 0.12); },
  blast: (r, o, t, p) => { air(r, o, t, 1300 * p, 90, 0.45, 0.42, 'lowpass'); tone(r, o, t, 120 * p, 36, 0.4, 'sine', 0.42); },
  drink: (r, o, t) => { [360, 430, 520].forEach((f, i) => tone(r, o, t + i * 0.11, f, f * 1.5, 0.1, 'sine', 0.2)); metal(r, o, t + 0.36, 880, 0.6, 0.09); },
  death: (r, o, t) => { [294, 262, 220, 147].forEach((f, i) => metal(r, o, t + i * 0.24, f, 1.2, 0.2)); tone(r, o, t, 90, 40, 1.2, 'triangle', 0.3); },
  click: (r, o, t) => { tone(r, o, t, 620, 480, 0.05, 'triangle', 0.13); },
} satisfies Record<string, Fx>;
export type SoundName = keyof typeof SOUNDS;

const hertz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
/** Play one written note. `s` is the length of a sixteenth in seconds. */
export function playNote(r: Rig, o: AudioNode, t: number, n: Note, s: number) {
  const hz = hertz(n.midi), len = n.len * s, v = n.vol;
  if (n.voice === 'bell') metal(r, o, t, hz, Math.max(0.9, len * 1.6), v * 0.42);
  if (n.voice === 'gong') metal(r, o, t, hz / 2, 3.4, v * 0.6, [1, 1.48, 2.02, 2.9]);
  if (n.voice === 'pluck') { tone(r, o, t, hz, hz, 0.55, 'triangle', v * 0.55); tone(r, o, t, hz * 2, hz * 2, 0.22, 'sine', v * 0.22); }
  if (n.voice === 'bass') { tone(r, o, t, hz, hz, len, 'sine', v * 0.9, 0.015); tone(r, o, t, hz * 2, hz * 2, len * 0.7, 'triangle', v * 0.25, 0.015); }
  if (n.voice === 'pad') for (const d of [0.997, 1.003, 2.001]) tone(r, o, t, hz * d, hz * d, len * 1.1, 'triangle', v * (d > 2 ? 0.12 : 0.34), len * 0.35);
  if (n.voice === 'flute') {
    const w = tone(r, o, t, hz, hz, len + 0.12, 'sine', v * 0.42, 0.06), sway = r.ctx.createOscillator(), deep = r.ctx.createGain();
    sway.frequency.value = 5; deep.gain.setValueAtTime(0, t); deep.gain.linearRampToValueAtTime(hz * 0.008, t + Math.max(0.2, len)); sway.connect(deep).connect(w.frequency); sway.start(t); sway.stop(t + len + 0.15);
    tone(r, o, t, hz * 2, hz * 2, len, 'sine', v * 0.08, 0.06); air(r, o, t, hz * 2, hz * 2, Math.min(len, 0.25), v * 0.07, 'bandpass', 0.03, 3);
  }
  if (n.voice === 'drum') { tone(r, o, t, hz * 1.8, hz * 0.8, 0.28, 'sine', v); air(r, o, t, 900, 200, 0.05, v * 0.4, 'lowpass'); }
  if (n.voice === 'stick') tone(r, o, t, hz * 1.4, hz, 0.05, 'triangle', v);
  if (n.voice === 'shaker') air(r, o, t, 5200, 4600, 0.06, v, 'highpass', 0.012);
  if (n.voice === 'bird') for (let i = 0; i < 3; i++) tone(r, o, t + i * 0.11, hz * (1 + i * 0.06), hz * (1.12 + i * 0.05), 0.08, 'sine', v, 0.015);
  if (n.voice === 'cricket') for (let i = 0; i < 6; i++) tone(r, o, t + i * 0.045, hz, hz, 0.03, 'sine', v, 0.008);
}

export interface SoundSettings { on: boolean; music: number; effects: number }
/** Volumes run from 0 to 1. */
export const sound: SoundSettings = { on: true, music: 0.6, effects: 0.8 };
/** Loudness is not even to the ear, so a slider's middle is squared to feel like half. */
export const loud = (v: number) => Math.max(0, Math.min(1, v)) ** 2;
/** How loud each group is at full volume. */
const FULL = { music: 1.1, effects: 1.1 };

let rig: Rig | undefined, ac: AudioContext | undefined, wanted: Mood | null = null, since = 0, now: { mood: Mood; out: GainNode; bar: number; next: number } | undefined;
const last: Partial<Record<SoundName, number>> = {};
/** Browsers only allow sound after a click, so this is first called when the player enters the valley. */
export function startSound() {
  if (ac) { if (ac.state === 'suspended' && !document.hidden) void ac.resume(); return; }
  try {
    ac = new AudioContext(); rig = makeRig(ac); applySound(true); setInterval(tick, 120);
    document.addEventListener('visibilitychange', () => { if (document.hidden) void ac?.suspend(); else void ac?.resume(); });
  } catch { ac = rig = undefined; /* the game plays fine without sound */ }
}
/** Use the current settings. Call after changing `sound`. */
export function applySound(atOnce = false) {
  if (!rig) return; const t = rig.ctx.currentTime, glide = atOnce ? 0.001 : 0.05;
  rig.fx.gain.setTargetAtTime(sound.on ? loud(sound.effects) * FULL.effects : 0, t, glide); rig.music.gain.setTargetAtTime(sound.on ? loud(sound.music) * FULL.music : 0, t, glide);
}
/** Say which tune fits this moment. It fades across once the hero has settled there; a boss changes it at once. */
export function setMood(mood: Mood) { if (mood === wanted) return; wanted = mood; since = ac?.currentTime ?? 0; }
function tick() {
  if (!rig || !ac || ac.state !== 'running') return; const t = ac.currentTime;
  if (wanted && now?.mood !== wanted && (!now || wanted === 'boss' || t - since > 1.5)) {
    if (now) { const old = now.out; old.gain.cancelScheduledValues(t); old.gain.setTargetAtTime(0, t, wanted === 'boss' ? 0.2 : 0.6); setTimeout(() => old.disconnect(), 6000); }
    const out = rig.ctx.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.setTargetAtTime(1, t + (now ? 0.4 : 0), wanted === 'boss' ? 0.15 : 0.7); out.connect(rig.duck); out.connect(rig.echo);
    now = { mood: wanted, out, bar: 0, next: t + (now ? 0.6 : 0.2) };
  }
  if (!now) return; if (now.next < t) now.next = t + 0.05;
  if (now.next < t + 0.5) { const s = barTime(now.mood) / 16; if (sound.on && sound.music > 0) for (const n of barOf(now.mood, now.bar)) playNote(rig, now.out, now.next + n.at * s, n, s); now.bar++; now.next += s * 16; }
}
/** Quiet repeats: the same effect cannot start twice within this many seconds. */
const GAP: Partial<Record<SoundName, number>> = { hit: 0.05, hurt: 0.09, coin: 0.06, blast: 0.07, neigh: 0.4, roar: 0.8, cry: 1.2 };
/** Play an effect. `pan` runs from -1 (left) to 1 (right), `near` from 0 (too far to hear) to 1. */
export function play(name: SoundName, pan = 0, near = 1) {
  if (!rig || !ac || !sound.on || !sound.effects || near <= 0.03 || ac.state !== 'running') return; const t = ac.currentTime;
  if (t - (last[name] ?? -9) < (GAP[name] ?? 0.03)) return; last[name] = t;
  const g = rig.ctx.createGain(), p = rig.ctx.createStereoPanner(); g.gain.value = near; p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p).connect(rig.fx); setTimeout(() => p.disconnect(), 4000);
  (SOUNDS[name] as Fx)(rig, g, t + 0.002, 0.94 + Math.random() * 0.12);
  if (name === 'level' || name === 'death' || name === 'treasure') { const d = rig.duck.gain; d.cancelScheduledValues(t); d.setTargetAtTime(0.35, t, 0.05); d.setTargetAtTime(1, t + 1.2, 0.5); }
}
/** What is playing now, for tests in the browser. */
export const soundState = () => ({ state: ac?.state ?? 'off', mood: now?.mood ?? null, bar: now?.bar ?? 0 });
