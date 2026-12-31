import * as Phaser from 'phaser';
import { FIGHT, HERO, MONSTERS } from '../shared/data';
import { GEMS, GEM_IDS, gemKind, gemName } from '../shared/gems';
import { QUALITY, SLOTS, TIERS, baseOf, itemName } from '../shared/items';
import { DEEP, SOUTH, WIDE, COUNTER, ELDER, groundZ, index, zoneOf, type Point, type Zone } from '../shared/map';
import { World, inCamp, present, type Monster } from '../shared/world';
import { SwordFx } from './effects';
import { GUARD, RAIN, ROLL, SKILLS, skillsOf } from '../shared/skills';
import type { SkillId } from '../shared/skills';
import { pointer } from './skillbar';
import { drawOf } from './archer';
import { HERO_BOX, STILL, gripOf, heroKey } from './hero';
import { lookOf } from './look';
import { FOE } from './sigbin';
import { setupMap } from './map';
import { openQuests } from './quests';
import { LAND, PIECE, PROP, RISE, TH, TW, iso, paintAll } from './art';
import { paintGem, paintTool, paintGold, paintIcon, artOf } from './icons';
import { TOOLS, TOOL_IDS } from '../shared/tools';
import { play, setMood, type SoundName } from './sound';
import { openHero } from './account';
import { loadEffects, saveNow } from './store';
import { openShop } from './shop';
import { advice, banner, keep, log, playing, setupUi, updateUi, lowlands, zone } from './ui';

interface Actor { sprite: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image; x: number; y: number; flip: boolean; back: boolean; stride: number; flash: number; moving: number; eyes?: Phaser.GameObjects.Image }
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const TICK = 1 / 60;

const opened = await openHero();
class Valley extends Phaser.Scene {
  private saved = opened;
  world = new World(Math.random, this.saved);
  private loot = new Map<number, { icon: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; label: Phaser.GameObjects.Text | null; beam?: Phaser.GameObjects.Image }>(); private saveIn = 5;
  private fx!: SwordFx;
  private me!: Actor; private foes: Actor[] = []; private bars!: Phaser.GameObjects.Graphics; private mark!: Phaser.GameObjects.Image; private focus!: Phaser.GameObjects.Image;
  private fires: Phaser.GameObjects.Image[] = []; private mists: { i: Phaser.GameObjects.Image; v: number }[] = [];
  private bank = 0; private swing = 0; private whirl = 0; private held = 0; private hover: number | null = null; private wasInCamp = true; private was: Zone = 'terraces'; private floor!: Phaser.GameObjects.Graphics; private stall = { x: 0, y: 0 }; private elder = { x: 0, y: 0 }; private errand: 'shop' | 'elder' | null = null; private badge!: Phaser.GameObjects.Text; private cryIn = 2; private trees: { i: Phaser.GameObjects.Image; tall: number; wide: number }[] = [];

  create() {
    paintAll(this, this.world.map);
    const icon = (key: string, f: (c: CanvasRenderingContext2D) => void) => { const t = this.textures.createCanvas(key, 96, 96)!, c = t.getContext(); c.scale(2, 2); f(c); t.refresh(); };
    for (const s of [...SLOTS, 'bow'] as const) for (let k = 0; k < TIERS; k++) icon(`${s}${k}`, c => paintIcon(c, s, k));
    icon('gold', paintGold); for (const g of GEM_IDS) icon(g, c => paintGem(c, g)); for (const k of TOOL_IDS) icon(k, c => paintTool(c, k));
    this.cameras.main.setBackgroundColor('#8fb0a4');
    for (let k = 0; k < LAND.pieces; k++) this.add.image(LAND.x + k * PIECE, LAND.y, `land${k}`).setOrigin(0).setScale(1 / LAND.scale).setDepth(-10);
    for (const p of this.world.map.props) {
      const b = PROP[p.kind], at = iso(p.x + 0.5, p.y + 0.5, this.world.map.height[index(p.x, p.y)]);
      const i = this.add.image(at.x, at.y, p.kind).setOrigin(0.5, b.foot / b.h).setScale(0.5).setDepth(p.x + p.y + 1);
      if (p.kind === 'stall') { this.stall = at; this.sign(at.x, at.y - 184, 'Jeseka Soco'); this.sign(at.x, at.y - 168, 'Shop', '#f7e8c9'); } if (p.kind === 'elder') { this.elder = at; this.sign(at.x, at.y - 93, 'Ed Calooy'); }
      if (p.kind === 'fire') this.fires.push(i); this.scenery.push(i);
      if (b.h > 120 && p.kind !== 'hut' && p.kind !== 'stall') this.trees.push({ i, tall: b.foot, wide: b.w / 2 });
    }
    this.focus = this.add.image(0, 0, 'ring').setTint(0xff6a4d).setDepth(-5); this.mark = this.add.image(0, 0, 'ring').setDepth(-5).setAlpha(0);
    const actor = (key: string, foot: number, h: number): Actor => ({ sprite: this.add.image(0, 0, key).setOrigin(0.5, foot / h), shadow: this.add.image(0, 0, 'shadow').setAlpha(0.3).setDepth(-4), x: 0, y: 0, flip: false, back: false, stride: 0, flash: 0, moving: 0 });
    this.me = actor(heroKey(this, this.world.hero.kind, lookOf(this.world.hero.gear).armor, false, STILL), HERO_BOX.foot, HERO_BOX.h);
    this.fx = new SwordFx(this); this.fx.level = loadEffects();
    this.foes = this.world.monsters.map(m => actor(`${m.kind}-0`, FOE[m.kind].foot, FOE[m.kind].h));
    this.world.monsters.forEach((m, k) => { if (m.kind === 'sigbin') this.foes[k].eyes = this.add.image(0, 0, `${m.kind}-eyes`).setOrigin(0.5, FOE[m.kind].foot / FOE[m.kind].h).setScale(0.5 * FOE[m.kind].big).setVisible(false); });
    this.badge = this.add.text(this.elder.x, this.elder.y, '', { fontFamily: '"Alegreya Sans",sans-serif', fontStyle: '800', fontSize: '42px', color: '#ffd35e', stroke: '#2a1c17', strokeThickness: 8, resolution: 3 }).setOrigin(0.5, 1).setDepth(870);
    this.floor = this.add.graphics().setDepth(-4.5);
    this.bars = this.add.graphics().setDepth(900);
    for (let k = 0; k < 52; k++) { const i = this.add.image(LAND.x + Math.random() * LAND.w, Math.random() * LAND.h, 'mist').setScale(1.2 + Math.random() * 1.6).setAlpha(0.16 + Math.random() * 0.16).setDepth(950); this.mists.push({ i, v: 5 + Math.random() * 9 }); }
    this.scale.on('resize', () => this.fit()); this.fit();
    const p = iso(this.world.hero.x, this.world.hero.y); this.cameras.main.centerOn(p.x, p.y);
    this.input.on('pointerdown', (q: Phaser.Input.Pointer) => this.click(q, true));
    pointer.at = () => { const q = this.input.activePointer; if (q.wasTouch || (!q.x && !q.y)) return null; const v = this.cameras.main.getWorldPoint(q.x, q.y); return this.ground(v.x, v.y); };
    setupMap(this.world, p => { this.errand = null; this.world.moveTo(p); }, who => this.visit(who));
    setupUi(this.world, !!this.saved, this.fx, who => this.visit(who));
    window.addEventListener('pagehide', () => { keep(this.world); saveNow(); }); document.addEventListener('visibilitychange', () => { if (document.hidden) { keep(this.world); saveNow(); } });
  }
  private fit() { this.cameras.main.setZoom(Phaser.Math.Clamp(Math.min(this.scale.height / 600, this.scale.width / 480), 0.75, 1.7)); }
  private screen(p: Point) { return iso(p.x, p.y, groundZ(this.world.map, p.x, p.y)); }

  /** Which spot of ground is under a point on screen? Higher terraces are tried first. */
  private ground(wx: number, wy: number): Point {
    let last = { x: 0, y: 0 };
    for (let z = 3; z >= 0; z -= 0.25) {
      const v = wy + z * RISE; last = { x: (wx / (TW / 2) + v / (TH / 2)) / 2, y: (v / (TH / 2) - wx / (TW / 2)) / 2 };
      if (last.x >= 0 && last.y >= 0 && last.x < WIDE && last.y < DEEP && Math.abs(groundZ(this.world.map, last.x, last.y) - z) < 0.13) return last;
    }
    return { x: Phaser.Math.Clamp(last.x, 0, WIDE - 0.01), y: Phaser.Math.Clamp(last.y, 0, DEEP - 0.01) };
  }
  private foeAt(wx: number, wy: number): number | null {
    let best: number | null = null, d = 1;
    for (const m of this.world.monsters) { if (!present(m)) continue; const s = this.screen(m), b = FOE[m.kind], v = Math.hypot((wx - s.x) / Math.max(32, b.ring * 55), (wy - s.y + Math.max(22, b.top * 0.48)) / Math.max(28, b.top * 0.55)); if (v < d) { d = v; best = m.id; } }
    return best;
  }
  private lootAt(wx: number, wy: number): number | null {
    for (const d of this.world.drops) { const v = this.loot.get(d.id); if (!v || !d.item) continue; if (Math.hypot(wx - v.icon.x, wy - v.icon.y) < 18 || v.label?.getBounds().contains(wx, wy)) return d.id; }
    return null;
  }
  private townAt(wx: number, wy: number): 'shop' | 'elder' | null { return Math.hypot((wx - this.elder.x) / 20, (wy - this.elder.y + 42) / 48) < 1 ? 'elder' : Math.hypot((wx - this.stall.x) / 62, (wy - this.stall.y + 78) / 86) < 1 ? 'shop' : null; }
  /** Walk over to a townsperson; `arrive` does the talking once the hero is there. */
  private visit(who: 'shop' | 'elder') { this.errand = who; this.world.moveTo(who === 'shop' ? COUNTER : { x: ELDER.x + 1.2, y: ELDER.y + 0.4 }); this.arrive(); }
  private arrive() {
    const h = this.world.hero; if (!this.errand) return;
    if (this.errand === 'shop' ? this.world.atShop : Math.hypot(h.x - ELDER.x, h.y - ELDER.y) < 2) { if (this.errand === 'shop') openShop(); else openQuests(advice(h.level)); this.errand = null; h.path = []; }
    else if (!h.path.length) this.errand = null;
  }
  private sign(x: number, y: number, t: string, color = '#ffd35e') { this.add.text(x, y, t, { fontFamily: '"Alegreya Sans",sans-serif', fontStyle: '800', fontSize: '15px', color, stroke: '#2a1c17', strokeThickness: 4, resolution: 3 }).setOrigin(0.5).setDepth(870); }
  private click(q: Phaser.Input.Pointer, first: boolean) {
    if (!playing()) return;
    const w = this.cameras.main.getWorldPoint(q.x, q.y), foe = first ? this.foeAt(w.x, w.y) : null;
    this.errand = null;
    if (foe !== null) { this.world.attack(foe); this.held = -1; return; }
    const loot = first ? this.lootAt(w.x, w.y) : null;
    if (loot !== null) { this.world.pickUp(loot); this.held = -1; return; }
    const town = first && this.world.alive ? this.townAt(w.x, w.y) : null; if (town) { this.visit(town); this.held = -1; return; }
    const g = this.ground(w.x, w.y); this.world.moveTo(g); this.held = 0.16;
    if (first && this.world.alive) { const s = this.screen(g); this.mark.setPosition(s.x, s.y).setScale(0.4).setAlpha(1); }
  }

  update(_: number, ms: number) {
    const dt = Math.min(0.1, ms / 1000);
    if (playing()) {
      const q = this.input.activePointer;
      if (!q.isDown) this.held = 0; else if (this.held > 0 && (this.held -= dt) <= 0) this.click(q, false);
      for (this.bank += dt; this.bank >= TICK; this.bank -= TICK) this.world.step(TICK);
      this.react(); this.arrive();
      if ((this.saveIn -= dt) <= 0) { this.saveIn = 5; keep(this.world); }
    }
    this.render(dt);
  }

  private react() {
    const h = this.world.hero;
    for (const e of this.world.events) {
      if (e.type === 'swing') { this.swing = 0.26; this.face(e.at); play(h.kind === 'archer' ? 'bow' : 'swing'); }
      if (e.type === 'skill' && e.id !== 'spin') this.show(e.id, e.at);
      if (e.type === 'hop') { play('hop'); this.dust(); }
      if (e.type === 'patter') this.hear('patter', e.at);
      if (e.type === 'stun') { const m = this.world.monsters[e.id], s = this.screen(m); this.float(s.x, s.y - FOE[m.kind].top - 8, 'Stunned', '#ffe08a', 17); }
      if (e.type === 'dodge') { const s = this.screen(h); this.float(s.x, s.y - 108, 'Dodged', '#a5e89a', 17); }
      if (e.type === 'skill' && e.id === 'spin') { this.whirl = 0.36; play('spin'); const s = this.screen(h); for (const k of [0, 1]) { const r = this.add.image(s.x, s.y - 18, 'ring').setScale(0.4).setTint(k ? 0xe8a92f : 0xffffff).setDepth(h.x + h.y); this.tweens.add({ targets: r, scale: 1.5 + k * 0.3, alpha: 0, duration: 340 + k * 90, onComplete: () => r.destroy() }); } }
      if (e.type === 'hit') { const m = this.world.monsters[e.id], s = this.screen(m); this.foes[e.id].flash = 0.1; this.fx.hit(lookOf(h.gear, h.kind), s.x, s.y - 22); play(e.crit ? 'crit' : 'hit'); this.float(s.x, s.y - 48, `${e.amount}`, e.crit ? '#ffd35e' : '#ffffff', e.crit ? 26 : 18); this.sparks(s.x, s.y - 24, e.crit ? 8 : 4, 0xffe9b0); if (e.crit && !calm) this.cameras.main.shake(70, 0.003); }
      if (e.type === 'kill') { const m = this.world.monsters[e.id], s = this.screen(m); play('kill'); this.sparks(s.x, s.y - 20, MONSTERS[m.kind].prize ? 40 : 12, MONSTERS[m.kind].prize ? 0xc58bf0 : 0x8fe3d2); this.float(s.x, s.y - 70, `+${e.xp} XP`, '#f3c04b', 15); if (m.kind === 'alpha') banner('Alpha defeated!'); if (m.kind === 'kapre') { banner('The Kapre is defeated!', 4000); play('level'); this.sparks(s.x, s.y - 110, 60, 0xffb03a); } }
      if (e.type === 'hurt') { this.me.flash = 0.12; const s = this.screen(h); play('hurt'); this.float(s.x, s.y - 102, `-${e.amount}`, '#ff8a76', 17); }
      if (e.type === 'level') { banner(`Level ${e.level}`); skillsOf(h.kind).forEach((k, n) => { if (SKILLS[k].level === e.level) log(`New skill: ${SKILLS[k].name}. Press ${n + 1} or its button`, '#ffd35e'); }); play('level'); const s = this.screen(h); this.sparks(s.x, s.y - 40, 30, 0xffd35e); }
      if (e.type === 'death') { play('death'); banner('You have fallen', 2800); }
      if (e.type === 'took') { if (e.item) { log(`Picked up ${itemName(e.item)}`, QUALITY[e.item.quality].color); play('item'); } else if (e.gem) { log(`Found a ${gemName(e.gem)}`, GEMS[gemKind(e.gem)].color); play('gem'); } else if (e.tool) { log(`Found: ${TOOLS[e.tool].name}${e.count > 1 ? ` x${e.count}` : ''}`, TOOLS[e.tool].color); play('gem'); } else { log(`+${e.gold} gold`, '#ffd35e'); play('coin'); } this.saveIn = 0; }
      if (e.type === 'full') { log('Your bag is full', '#ff9d8a'); }
      if (e.type === 'wake' || e.type === 'slip') {
        const m = this.world.monsters[e.id], s = this.screen(m);
        if (m.kind === 'kapre') { banner('The Kapre wakes'); this.hear('roar', m); if (!calm) this.cameras.main.shake(400, 0.004); }
        else if (m.kind !== 'alpha') { this.puff(s.x, s.y - 20); this.hear(e.type === 'slip' ? 'slip' : 'clap', m); }
      }
      if (e.type === 'aim') this.hear('neigh', this.world.monsters[e.id]);
      if (e.type === 'hurry') { const m = this.world.monsters[e.id], s = this.screen(m); this.hear('roar', m); this.float(s.x, s.y - FOE[m.kind].top - 14, 'Runs at you!', '#ff8a76', 20); }
      if (e.type === 'throw') play('roar');
      if (e.type === 'land') { const s = this.screen(e.at); this.hear('blast', e.at); this.sparks(s.x, s.y - 6, 14, 0xff8a3a); this.puff(s.x, s.y - 8); if (!calm) this.cameras.main.shake(90, 0.002); }
      if (e.type === 'drink') { const s = this.screen(h); play('drink'); this.sparks(s.x, s.y - 50, 16, 0x8fd884); this.float(s.x, s.y - 110, `+${Math.round(this.world.maxHp * HERO.tonic.heal)}`, '#a5e89a', 20); }
      if (e.type === 'respawn') banner('Back in Lantern Town');
    }
    this.world.events = [];
    const camp = inCamp(h); if (camp !== this.wasInCamp && this.world.alive) { if (camp) banner('Lantern Town', 1600); this.wasInCamp = camp; }
    const z = zoneOf(h); if (z !== this.was) { this.was = z; zone(z, h.level); }
    if (h.y > SOUTH + 2 && !this.low) { this.low = true; lowlands(); } else if (h.y < SOUTH - 1) this.low = false;
    setMood(this.world.monsters.some(m => m.kind === 'kapre' && m.mode === 'chase') ? 'boss' : camp ? 'town' : z);
  }
  /** Play a sound from a place in the world: quieter far away, and to the left or right of the hero. */
  private hear(name: SoundName, at: Point) { const h = this.world.hero; play(name, (iso(at.x, at.y).x - iso(h.x, h.y).x) / 500, 1 - Math.hypot(at.x - h.x, at.y - h.y) / 15); }
  private float(x: number, y: number, t: string, color: string, size: number) { const o = this.add.text(x + (Math.random() - 0.5) * 18, y, t, { fontFamily: '"Alegreya Sans",sans-serif', fontStyle: '800', fontSize: `${size}px`, color, stroke: '#2a1c17', strokeThickness: 4, resolution: 2 }).setOrigin(0.5).setDepth(960); this.tweens.add({ targets: o, y: y - 32, alpha: { from: 1, to: 0 }, ease: 'Quad.easeOut', duration: 750, onComplete: () => o.destroy() }); }
  /** Dark smoke where a sigbin appears or vanishes. */
  private puff(x: number, y: number) { for (let k = 0; k < 7; k++) { const i = this.add.image(x, y, 'mist').setScale(0.12).setTint(0x4b4560).setAlpha(0.85).setDepth(889), a = k * 0.9; this.tweens.add({ targets: i, x: x + Math.cos(a) * 20, y: y + Math.sin(a) * 13 - 8, scale: 0.3, alpha: 0, duration: 480, ease: 'Quad.easeOut', onComplete: () => i.destroy() }); } }
  /** Trees in front of the hero, or of any monster fighting them, turn see-through. */
  private clearView(dt: number, target: Monster | null) {
    const seen = [{ x: this.me.x, y: this.me.y }, ...this.world.monsters.filter(m => m === target || (m.mode === 'chase' && present(m))).map(m => this.screen(m))];
    for (const { i, tall, wide } of this.trees) { const hides = seen.some(p => i.y > p.y && i.y - p.y < tall + 6 && Math.abs(i.x - p.x) < wide + 10), to = hides ? 0.16 : 1; if (i.alpha !== to) i.setAlpha(Math.abs(i.alpha - to) < 0.02 ? to : i.alpha + (to - i.alpha) * Math.min(1, dt * 9)); }
  }
  private sparks(x: number, y: number, n: number, tint: number) { for (let k = 0; k < n; k++) { const i = this.add.image(x, y, 'spark').setScale(0.2 + Math.random() * 0.4).setTint(tint).setDepth(890), a = Math.random() * 7, r = 18 + Math.random() * (n > 20 ? 70 : 30); this.tweens.add({ targets: i, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.7, alpha: 0, duration: 260 + Math.random() * 300, ease: 'Quad.easeOut', onComplete: () => i.destroy() }); } }

  /** Moves a sprite to its place in the world and works out which way it faces from how it moved. */
  private place(a: Actor, p: Point, dt: number) {
    const s = this.screen(p), dx = s.x - a.x, dy = s.y - a.y, d = Math.hypot(dx, dy); a.x = s.x; a.y = s.y;
    a.moving = d > 0.15 && d < 60 ? 0.1 : Math.max(0, a.moving - dt); if (d < 60) a.stride += d * 0.11;
    if (a.moving && this.swing <= 0 || a !== this.me) { if (d < 60 && Math.abs(dx) > 0.25) a.flip = dx < 0; if (d < 60 && Math.abs(dy) > 0.2) a.back = dy < 0; }
    a.sprite.setPosition(s.x, s.y).setDepth(p.x + p.y); a.shadow.setPosition(s.x, s.y); a.flash = Math.max(0, a.flash - dt);
    if (a.flash > 0) a.sprite.setTint(0xff9a80); else a.sprite.clearTint();
  }
  /** Turns the hero toward a place. */
  private face(p: Point) { const a = iso(this.world.hero.x, this.world.hero.y), b = iso(p.x, p.y); this.me.flip = b.x < a.x; this.me.back = b.y < a.y - 6; }
  /** Is the archer about to shoot? Then she draws the bow, a little more as the moment comes near. */
  private aiming() {
    const w = this.world, h = w.hero, m = h.target === null ? null : w.monsters[h.target]; if (h.kind !== 'archer' || !m || !w.alive || h.roll || h.aim <= 0) return 0;
    const left = Math.max(h.attackIn, FIGHT.archer.draw - h.aim); if (left > 0.32) return 0;
    this.face(m);
    return left > 0.18 ? 6 : 7;
  }
  private dust() {
    const h = this.world.hero, s = this.screen(h);
    for (let k = 0; k < 5; k++) { const i = this.add.image(s.x + (Math.random() - 0.5) * 20, s.y - 3, 'mist').setScale(0.08).setTint(0xd9c49a).setAlpha(0.8).setDepth(h.x + h.y - 0.1); this.tweens.add({ targets: i, x: i.x + (Math.random() - 0.5) * 30, y: i.y - 8, scale: 0.2, alpha: 0, duration: 420, onComplete: () => i.destroy() }); }
  }
  /** The start of a skill. Spin has its own. */
  private show(id: Exclude<SkillId, 'spin'>, at: Point) {
    const h = this.world.hero, s = this.screen(h); play(id);
    const burst = (x: number, y: number, tint: number, to: number, wait = 0) => { const r = this.add.image(x, y, 'ring').setScale(0.15).setTint(tint).setDepth(881); this.tweens.add({ targets: r, scale: to, alpha: 0, delay: wait, duration: 300, onComplete: () => r.destroy() }); };
    if (id === 'guard') { for (const k of [0, 1]) burst(s.x, s.y - 8, k ? 0xffffff : 0xffd35e, 1.3, k * 110); this.sparks(s.x, s.y - 40, 22, 0xffd35e); return; }
    if (id === 'bash') { this.swing = 0.26; this.face(at); const q = this.screen(at), x = (s.x + q.x) / 2, y = (s.y + q.y) / 2 - 26; burst(x, y, 0xffe08a, 0.75); this.sparks(x, y, 14, 0xfff0b0); if (!calm) this.cameras.main.shake(110, 0.004); return; }
    if (id === 'roll' || id === 'dash') { if (id === 'dash') this.face(at); this.dust(); return; }
    this.swing = 0.26; this.face(at); const side = this.me.flip ? -18 : 18;
    if (id === 'power') { const r = this.add.image(s.x + side, s.y - 28, 'ring').setScale(0.15).setTint(0x8fe3d2).setDepth(881); this.tweens.add({ targets: r, scale: 0.7, alpha: 0, duration: 260, onComplete: () => r.destroy() }); if (!calm) this.cameras.main.shake(80, 0.002); }
    if (id === 'rain') for (let k = 0; k < 4; k++) { const i = this.add.image(s.x + side * 0.6, s.y - 40, 'arrow').setScale(0.5).setAngle(-90 + (k - 1.5) * 7).setDepth(881); this.tweens.add({ targets: i, x: i.x + (k - 1.5) * 34, y: i.y - 330, alpha: { from: 1, to: 0.2 }, delay: k * 35, duration: 300, onComplete: () => i.destroy() }); }
  }
  private shots = new Map<number, { i: Phaser.GameObjects.Image; past: Point[] }>(); private streaks: Phaser.GameObjects.Graphics | null = null; private rainOwed = 0;
  private tag?: Phaser.GameObjects.Text;
  /** The hero's name, above their head. */
  private renderName() {
    const h = this.world.hero, t = (this.tag ??= this.add.text(0, 0, '', { fontFamily: '"Alegreya Sans",sans-serif', fontStyle: '800', fontSize: '15px', color: '#fff4d6', stroke: '#2a1c17', strokeThickness: 4, resolution: 3 }).setOrigin(0.5, 1).setDepth(890)), name = h.name ?? '';
    if (t.text !== name) t.setText(name); t.setVisible(!!name && this.world.alive).setPosition(this.me.x, this.me.y - 86);
  }
  private rushed: (Point & { t: number })[] = [];
  private trail?: Phaser.GameObjects.Graphics;
  private low = false; private scenery: Phaser.GameObjects.Image[] = [];
  /** Is this place on screen, or close to it? Things far away are not drawn. */
  private near(x: number, y: number) { const v = this.cameras.main.worldView; return !v.width || (x > v.x - 260 && x < v.right + 260 && y > v.y - 120 && y < v.bottom + 420); }
  private quick = false;
  /** The dust and streak of a dash, red for Shield Rush, and the golden light of Iron Guard. */
  private renderKnight() {
    const h = this.world.hero, x = this.me.x, y = this.me.y, t = this.time.now / 1000, f = this.floor;
    const p = this.rushed, last = p[p.length - 1]; if (h.dash || h.hop) { this.quick = !h.dash; if (!last || last.x !== x || last.y !== y) p.push({ x, y, t }); if (Math.random() < 0.6) this.sparks(x, y - 4, 1, 0xd9c49a); } while (p.length && t - p[0].t > 0.28) p.shift();
    const g = (this.trail ??= this.add.graphics()).clear().setDepth(h.x + h.y - 0.05); for (let k = 1; k < p.length; k++) for (const [up, wide, col] of this.quick ? [[24, 20, 0xbfe9e2], [28, 6, 0xffffff]] : [[24, 26, 0xb92f38], [30, 9, 0xffc27a]]) g.lineStyle(wide * k / p.length, col, (this.quick ? 0.55 : 0.75) * k / p.length).lineBetween(p[k - 1].x, p[k - 1].y - up, p[k].x, p[k].y - up);
    if (h.guard > 0) {
      const al = Math.min(1, h.guard * 2, (GUARD.time - h.guard) * 6 + 0.2), beat = calm ? 1 : 1 + Math.sin(t * 5) * 0.04; f.fillStyle(0xffd35e, 0.28 * al).fillEllipse(x, y, 74 * beat, 37 * beat).lineStyle(3, 0xffe9a8, 0.95 * al).strokeEllipse(x, y, 74 * beat, 37 * beat);
      for (let k = 0; k < 3; k++) { const a = (calm ? 0 : t * 2.2) + k * Math.PI * 2 / 3, sx = x + Math.cos(a) * 31, sy = y - 26 + Math.sin(a) * 11; if (Math.sin(a) < -0.2) continue; const q = [-6, -8, 0, -10, 6, -8, 6, 2, 0, 10, -6, 2], pts = Array.from({ length: 6 }, (_, i) => ({ x: sx + q[i * 2], y: sy + q[i * 2 + 1] })) as Phaser.Math.Vector2[]; this.bars.fillStyle(0xf0b93a, 0.85 * al).fillPoints(pts, true).lineStyle(1.6, 0xfff4cf, al).strokePoints(pts, true, true); }
    }
  }
  /** Arrows from skills, with a streak of light behind them, and the arrows of Arrow Rain. */
  private renderSkills(dt: number) {
    this.renderKnight(); this.renderName();
    const w = this.world, look = lookOf(w.hero.gear, w.hero.kind), g = (this.streaks ??= this.add.graphics().setDepth(878)).clear(), live = new Set<number>();
    for (const b of w.bolts) {
      live.add(b.id); const p = this.screen(b), y = p.y - 26, strong = b.skill === 'power'; let v = this.shots.get(b.id);
      if (!v) { const q = iso(b.ux, b.uy), i = this.add.image(p.x, y, 'arrow').setScale(strong ? 0.85 : 0.5).setRotation(Math.atan2(q.y, q.x)).setDepth(880); v = { i, past: [] }; this.shots.set(b.id, v); }
      v.i.setPosition(p.x, y); const old = v.past[v.past.length - 1]; if (!old || old.x !== p.x || old.y !== y) v.past.push({ x: p.x, y }); if (v.past.length > (strong ? 13 : 7)) v.past.shift(); this.fx.arrow(look, p.x, y, 879, dt);
      const n = v.past.length; for (let k = 1; k < n; k++) for (const [wide, col, al] of strong ? [[13, 0x5fd0c4, 0.4], [5, 0xe9fffa, 0.85]] : [[4, 0xf7e8c9, 0.5]]) g.lineStyle(wide * k / n, col, al * k / n).lineBetween(v.past[k - 1].x, v.past[k - 1].y, v.past[k].x, v.past[k].y);
    }
    for (const [id, v] of this.shots) if (!live.has(id)) { this.sparks(v.i.x, v.i.y, 4, 0xe9fffa); v.i.destroy(); this.shots.delete(id); }
    for (const r of w.rains) {
      const s = this.screen(r), wide = RAIN.radius * TW * Math.SQRT2, al = Math.min(1, r.left * 3); this.floor.fillStyle(0x2f8f8a, 0.22 * al).fillEllipse(s.x, s.y, wide, wide / 2).lineStyle(2.5, 0xa8f0e4, 0.9 * al).strokeEllipse(s.x, s.y, wide, wide / 2);
      for (this.rainOwed += dt * 26; this.rainOwed >= 1; this.rainOwed--) {
        if (r.left < 0.2) continue; const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * RAIN.radius, at = { x: r.x + Math.cos(a) * d, y: r.y + Math.sin(a) * d }, q = this.screen(at), i = this.add.image(q.x - 26, q.y - 230, 'arrow').setScale(0.5).setAngle(83).setDepth(879);
        this.tweens.add({ targets: i, x: q.x, y: q.y - 11, duration: 190, onComplete: () => { i.setDepth(at.x + at.y); this.fx.arrow(look, q.x, q.y - 8, 879, 0.1); this.tweens.add({ targets: i, alpha: 0, delay: 350, duration: 300, onComplete: () => i.destroy() }); } });
      }
    }
  }
  private flying = new Map<number, Phaser.GameObjects.Image>();
  private renderArrows(dt: number) {
    const live = new Set<number>(), look = lookOf(this.world.hero.gear, this.world.hero.kind);
    for (const a of this.world.arrows) {
      live.add(a.id); let i = this.flying.get(a.id); const m = this.world.monsters[a.target], from = this.screen(a.from), to = this.screen(m), high = Math.min(60, FOE[m.kind].top * 0.45);
      const gone = Math.hypot(a.x - a.from.x, a.y - a.from.y), left = Math.hypot(m.x - a.x, m.y - a.y), u = gone / (gone + left || 1), y0 = from.y - 28, y1 = to.y - high, side = to.x < from.x ? -14 : 14, x0 = from.x + side;
      const x = x0 + (to.x - x0) * u, y = y0 + (y1 - y0) * u, turn = Math.atan2(y1 - y0, to.x - x0);
      if (!i) { i = this.add.image(x, y, 'arrow').setScale(0.5); this.flying.set(a.id, i); }
      i.setPosition(x, y).setRotation(turn).setDepth(880); this.fx.arrow(look, x, y, 879, dt);
    }
    for (const [id, i] of this.flying) if (!live.has(id)) { i.destroy(); this.flying.delete(id); }
  }
  private render(dt: number) {
    const w = this.world, h = w.hero, t = this.time.now / 1000;
    this.swing = Math.max(0, this.swing - dt); this.whirl = Math.max(0, this.whirl - dt);
    const foot = Math.floor(this.me.stride / 3); this.place(this.me, h, dt); if (h.roll) { const q = iso(h.roll.ux, h.roll.uy); this.me.flip = q.x > 0; this.me.back = q.y > 6; } if (Math.floor(this.me.stride / 3) !== foot && w.alive && playing()) play('step');
    const aim = this.aiming(), pose = aim || (this.swing > 0 ? h.kind === 'archer' ? this.swing > 0.12 ? 8 : 9 : 6 + Math.min(3, Math.floor((0.26 - this.swing) / 0.065)) : this.whirl > 0 || h.dash ? 8 : h.hop ? 1 : this.me.moving ? Math.floor(this.me.stride) % 6 : STILL), look = lookOf(h.gear, h.kind), breath = pose === STILL && !calm ? 1 + Math.sin(t * 3) * 0.01 : 1;
    const turn = Math.floor(this.whirl / 0.06), flip = this.whirl > 0 ? turn % 2 === 1 : this.me.flip, back = this.whirl > 0 ? turn % 4 > 1 : this.me.back;
    this.me.sprite.setTexture(heroKey(this, h.kind, look.armor, back, pose)).setFlipX(flip).setScale(0.5, 0.5 * breath).setAngle(w.alive ? 0 : 82).setAlpha(w.alive ? 1 : 0.75); this.me.shadow.setScale(0.46);
    // A roll turns the whole hero around their middle, bow and all
    let tilt = w.alive ? 0 : 82 * Math.PI / 180, x = this.me.x, y = this.me.y;
    if (h.roll) { const way = iso(h.roll.ux, h.roll.uy).x < 0 ? -1 : 1; tilt = way * (1 - h.roll.left / ROLL.reach) * Math.PI * 2; x -= 24 * Math.sin(tilt); y += 24 * Math.cos(tilt) - 24; this.me.sprite.setPosition(x, y).setRotation(tilt); }
    const g = gripOf(h.kind, pose, back); this.fx.update(dt, look, { x, y, grip: { ...g, y: g.y * breath }, flip, back, tilt, depth: h.x + h.y, swing: this.swing > 0 ? 1 - this.swing / 0.26 : 0, draw: h.kind === 'archer' ? drawOf(pose) : 0, alive: w.alive }); this.renderArrows(dt);

    this.renderLoot(t); const q0 = w.quest.state, sign = q0 === 'new' ? '!' : q0 === 'ready' ? '?' : ''; if (this.badge.text !== sign) this.badge.setText(sign); this.badge.setY(this.elder.y - 100 + (calm ? 0 : Math.sin(t * 4) * 4));   // Ed Calooy has something for you
    for (const i of this.scenery) i.setVisible(this.near(i.x, i.y));
    this.bars.clear(); this.danger(dt); this.renderSkills(dt);
    w.monsters.forEach((m, k) => this.renderFoe(m, this.foes[k], dt));
    const target = h.target === null ? null : w.monsters[h.target]; this.clearView(dt, target); this.focus.setVisible(!!target);
    if (target) { const s = this.screen(target); this.focus.setPosition(s.x, s.y).setScale(FOE[target.kind].ring); }
    if (this.mark.alpha > 0) this.mark.setAlpha(Math.max(0, this.mark.alpha - dt * 2.2)).setScale(this.mark.scale + dt * 0.25);
    for (const f of this.fires) if (!calm) f.setScale(0.5 + Math.sin(t * 11) * 0.012, 0.5 + Math.sin(t * 9) * 0.025);
    if (!calm) for (const { i, v } of this.mists) { i.x += v * dt; if (i.x > LAND.x + LAND.w + 200) i.x = LAND.x - 200; }

    const c = this.cameras.main, s = this.screen(h), k = 1 - Math.exp(-dt * 7);
    if (Math.hypot(c.midPoint.x - s.x, c.midPoint.y - s.y) > 700) c.centerOn(s.x, s.y - 24); else c.centerOn(c.midPoint.x + (s.x - c.midPoint.x) * k, c.midPoint.y + (s.y - 24 - c.midPoint.y) * k);
    const q = this.input.activePointer, p = c.getWorldPoint(q.x, q.y); this.hover = this.foeAt(p.x, p.y); this.input.setDefaultCursor(this.hover !== null ? 'crosshair' : this.lootAt(p.x, p.y) !== null || this.townAt(p.x, p.y) ? 'pointer' : 'default');
    updateUi(w, this.hover);
  }
  /** Moves a new loot name up until it covers no other. */
  private clearLabel(l: Phaser.GameObjects.Text) {
    const others = [...this.loot.values()].flatMap(v => v.label ?? []).sort((a, b) => b.y - a.y);
    for (const o of others) if (Math.abs(o.x - l.x) < (o.width + l.width) / 2 + 4 && Math.abs(o.y - l.y) < (o.height + l.height) / 2 + 2) l.y = o.y - (o.height + l.height) / 2 - 2;
  }
  private renderLoot(t: number) {
    const live = new Set<number>();
    for (const d of this.world.drops) {
      live.add(d.id); const s = this.screen(d); let v = this.loot.get(d.id);
      if (!v) {
        const named = d.item ? { name: itemName(d.item), color: QUALITY[d.item.quality].color } : d.gem ? { name: gemName(d.gem), color: GEMS[gemKind(d.gem)].color } : d.tool ? { name: `${TOOLS[d.tool].name}${d.count > 1 ? ` x${d.count}` : ''}`, color: TOOLS[d.tool].color } : null, tint = Phaser.Display.Color.HexStringToColor(named?.color ?? '#ffd35e').color;
        v = { icon: this.add.image(s.x, s.y - 10, d.item ? `${artOf(baseOf(d.item))}${baseOf(d.item).tier}` : d.gem ?? d.tool ?? 'gold').setScale(d.item ? 0.32 : 0.24), glow: this.add.image(s.x, s.y, 'ring').setTint(tint).setDepth(-3).setScale(0.36), label: null };
        const q = d.item?.quality ?? 0; if (d.item) v.glow.setScale(0.36 + q * 0.04); if (q > 1) v.beam = this.add.image(s.x, s.y + 4, 'beam').setOrigin(0.5, 1).setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setScale([0, 0, 0.36, 0.55, 0.75][q], [0, 0, 0.3, 0.5, 0.75][q]);
        if (named) { v.label = this.add.text(s.x, s.y - 32, named.name, { fontFamily: '"Alegreya Sans",sans-serif', fontStyle: q ? '800' : '700', fontSize: `${13 + q}px`, color: q ? '#1d120d' : named.color, backgroundColor: q ? named.color : '#2a1c17cc', padding: { x: 6, y: 1 }, resolution: 3 }).setOrigin(0.5).setDepth(880 + q * 0.1); this.clearLabel(v.label); if (d.gem || d.tool || q > 2) { play('treasure'); this.sparks(s.x, s.y - 10, 24, tint); } }
        this.loot.set(d.id, v);
      }
      v.icon.setDepth(d.x + d.y).setY(s.y - 10 + (calm || d.gold > 0 ? 0 : Math.sin(t * 3 + d.id) * 2)); const a = Math.min(1, d.left / 5); v.icon.setAlpha(a); v.glow.setAlpha(a * 0.8).setVisible(d.gold === 0); v.label?.setAlpha(a); v.beam?.setDepth(d.x + d.y - 0.01).setAlpha(a * (calm ? 0.7 : 0.65 + Math.sin(t * 2.5 + d.id) * 0.15));
    }
    for (const [id, v] of this.loot) if (!live.has(id)) { v.icon.destroy(); v.glow.destroy(); v.beam?.destroy(); v.label?.destroy(); this.loot.delete(id); }
  }
  /** Marks on the ground for attacks that are about to land, and the embers on their way down. */
  private danger(dt: number) {
    const g = this.floor.clear();
    for (const e of this.world.embers) {
      const s = this.screen(e), w = e.radius * TW * Math.SQRT2, q = 1 - e.left / e.wait;       // a circle on the ground looks half as tall as it is wide
      g.fillStyle(0xe0432a, 0.2).fillEllipse(s.x, s.y, w, w / 2).fillStyle(0xff7a2f, 0.35).fillEllipse(s.x, s.y, w * q, w * q / 2).lineStyle(2.5, 0xffc27a, 0.95).strokeEllipse(s.x, s.y, w, w / 2);
      const y = s.y - (1 - q) * 210; this.bars.fillStyle(0xff7a2f, 0.45).fillCircle(s.x, y, 13).fillStyle(0xffb13d).fillCircle(s.x, y, 8).fillStyle(0xfff0b0).fillCircle(s.x, y, 4);
    }
    for (const m of this.world.monsters) {
      const c = m.charge, k = MONSTERS[m.kind].charge; if (!c || !k || c.wait <= 0) continue;
      const q = 1 - c.wait / k.wait, wide = 0.6, lane = (d: number) => [[0, -wide], [d, -wide], [d, wide], [0, wide]].map(([a, b]) => this.screen({ x: m.x + c.ux * a - c.uy * b, y: m.y + c.uy * a + c.ux * b })) as Phaser.Math.Vector2[];
      g.fillStyle(0xe0432a, 0.2).fillPoints(lane(k.reach), true).fillStyle(0xff7a2f, 0.35).fillPoints(lane(k.reach * q), true).lineStyle(2.5, 0xffc27a, 0.95).strokePoints(lane(k.reach), true, true);
    }
    // A hidden tiyanak cries now and then to draw you in
    if (playing() && (this.cryIn -= dt) <= 0) {
      this.cryIn = 2.2 + Math.random() * 1.6; const h = this.world.hero, near = this.world.monsters.filter(m => m.kind === 'tiyanak' && m.hidden && m.mode === 'idle' && Math.hypot(m.x - h.x, m.y - h.y) < 9), m = near[Math.floor(Math.random() * near.length)];
      if (m) { const s = this.screen(m); this.float(s.x, s.y - 34, 'uha... uha...', '#d9e8ff', 15); this.hear('cry', m); }
    }
  }
  private renderFoe(m: Monster, a: Actor, dt: number) {
    const dead = m.mode === 'dead', gone = (dead && m.time > 0.7) || m.slip > 0; a.eyes?.setVisible(m.hidden && !dead); a.sprite.setVisible(!gone); a.shadow.setVisible(!gone); if (gone) return;
    this.place(a, m, dt); if (!this.near(a.x, a.y)) { a.sprite.setVisible(false); a.shadow.setVisible(false); a.eyes?.setVisible(false); return; }
    const { big, top, ring } = FOE[m.kind]; if (m.windup > 0 || m.cast > 0 || (m.charge && m.charge.wait > 0)) a.flip = iso(this.world.hero.x, this.world.hero.y).x < a.x - 1 || (a.flip && iso(this.world.hero.x, this.world.hero.y).x < a.x + 1);
    const lure = m.kind === 'tiyanak' && m.hidden, pose = lure ? 'cry' : m.windup > 0 || m.cast > 0 || (m.charge && m.charge.wait > 0) ? 6 : m.charge ? 7 : m.cooldown > MONSTERS[m.kind].cooldown * 0.75 && m.mode === 'chase' ? 7 : a.moving ? Math.floor(a.stride) % 6 : 0;
    a.sprite.setTexture(`${m.kind}-${pose}`).setFlipX(a.flip).setScale(0.5 * big).setAngle(dead ? (a.flip ? -80 : 80) : 0).setAlpha(dead ? 1 - m.time / 0.7 : m.time < 0.5 && m.mode === 'idle' ? m.time * 2 : 1); a.shadow.setScale(0.7 * ring);
    if (!dead && top > 120 && a.y > this.me.y && a.y - this.me.y < top && Math.abs(a.x - this.me.x) < ring * 50) a.sprite.setAlpha(0.45);   // never hide the hero behind a giant
    if (m.stun > 0 && !dead) for (let k = 0; k < 3; k++) { const v = (calm ? 0 : this.time.now / 1000 * 5) + k * 2.1, x = a.x + Math.cos(v) * 13, y = a.y - top - 9 + Math.sin(v) * 4, s = Array.from({ length: 10 }, (_, i) => { const w = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 2.2 : 5; return { x: x + Math.cos(w) * r, y: y + Math.sin(w) * r }; }) as Phaser.Math.Vector2[]; this.bars.fillStyle(0xffe08a).fillPoints(s, true).lineStyle(1, 0x2a1c17, 0.8).strokePoints(s, true, true); }
    if (m.charge && m.charge.wait <= 0 && Math.random() < 0.5) this.sparks(a.x, a.y - 4, 1, 0xb9a58a);
    if (a.eyes) { const lurk = m.hidden && !dead; if (lurk) { a.sprite.setAlpha(0.16); a.shadow.setVisible(false); } a.eyes.setPosition(a.x, a.y).setFlipX(a.flip).setDepth(m.x + m.y + 0.01).setAlpha(calm || (this.time.now / 1000 + m.id * 0.7) % 3.4 > 0.14 ? 0.95 : 0); }
    if (!dead && (m.hp < m.maxHp || m.id === this.hover) && !lure) { const w = 34 * Math.max(big, ring * 1.4), y = a.y - top; this.bars.fillStyle(0x2a1c17).fillRect(a.x - w / 2 - 1, y - 1, w + 2, 6).fillStyle(0xcf3d33).fillRect(a.x - w / 2, y, w * Math.max(0, m.hp / m.maxHp), 4); }
  }
}

const scene = new Valley('valley');
new Phaser.Game({ type: Phaser.AUTO, parent: 'game', backgroundColor: '#8fb0a4', scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' }, scene, disableContextMenu: true, audio: { noAudio: true } });
if (import.meta.env.DEV) (window as unknown as { sam: Valley }).sam = scene;    // for testing in the browser console
