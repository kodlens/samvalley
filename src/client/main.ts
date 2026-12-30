import * as Phaser from 'phaser';
import { HERO, MONSTERS } from '../shared/data';
import { GEMS, GEM_IDS, gemKind, gemName } from '../shared/gems';
import { QUALITY, SLOTS, TIERS, baseOf, itemName } from '../shared/items';
import { DEEP, WIDE, COUNTER, ELDER, groundZ, index, zoneOf, type Point, type Zone } from '../shared/map';
import { World, inCamp, present, type Monster } from '../shared/world';
import { SwordFx } from './effects';
import { HERO_BOX, STILL, grip, heroKey } from './hero';
import { lookOf } from './look';
import { FOE } from './sigbin';
import { LAND, PIECE, PROP, RISE, TH, TW, iso, paintAll } from './art';
import { paintGem, paintTool, paintGold, paintIcon } from './icons';
import { TOOLS, TOOL_IDS } from '../shared/tools';
import { play, setMood, type SoundName } from './sound';
import { openHero } from './account';
import { loadEffects, saveNow } from './store';
import { openShop } from './shop';
import { advice, banner, keep, log, playing, setupUi, updateUi, zone } from './ui';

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
  private bank = 0; private swing = 0; private whirl = 0; private held = 0; private hover: number | null = null; private wasInCamp = true; private was: Zone = 'terraces'; private floor!: Phaser.GameObjects.Graphics; private stall = { x: 0, y: 0 }; private elder = { x: 0, y: 0 }; private errand: 'shop' | 'elder' | null = null; private bubble: Phaser.GameObjects.Text | null = null; private cryIn = 2; private trees: { i: Phaser.GameObjects.Image; tall: number; wide: number }[] = [];

  create() {
    paintAll(this, this.world.map);
    const icon = (key: string, f: (c: CanvasRenderingContext2D) => void) => { const t = this.textures.createCanvas(key, 96, 96)!, c = t.getContext(); c.scale(2, 2); f(c); t.refresh(); };
    for (const s of SLOTS) for (let k = 0; k < TIERS; k++) icon(`${s}${k}`, c => paintIcon(c, s, k));
    icon('gold', paintGold); for (const g of GEM_IDS) icon(g, c => paintGem(c, g)); for (const k of TOOL_IDS) icon(k, c => paintTool(c, k));
    this.cameras.main.setBackgroundColor('#8fb0a4');
    for (let k = 0; k < LAND.pieces; k++) this.add.image(LAND.x + k * PIECE, LAND.y, `land${k}`).setOrigin(0).setScale(1 / LAND.scale).setDepth(-10);
    for (const p of this.world.map.props) {
      const b = PROP[p.kind], at = iso(p.x + 0.5, p.y + 0.5, this.world.map.height[index(p.x, p.y)]);
      const i = this.add.image(at.x, at.y, p.kind).setOrigin(0.5, b.foot / b.h).setScale(0.5).setDepth(p.x + p.y + 1);
      if (p.kind === 'stall') { this.stall = at; this.sign(at.x, at.y - 166, 'Shop'); } if (p.kind === 'elder') this.elder = at;
      if (p.kind === 'fire') this.fires.push(i);
      if (b.h > 120 && p.kind !== 'hut' && p.kind !== 'stall') this.trees.push({ i, tall: b.foot, wide: b.w / 2 });
    }
    this.focus = this.add.image(0, 0, 'ring').setTint(0xff6a4d).setDepth(-5); this.mark = this.add.image(0, 0, 'ring').setDepth(-5).setAlpha(0);
    const actor = (key: string, foot: number, h: number): Actor => ({ sprite: this.add.image(0, 0, key).setOrigin(0.5, foot / h), shadow: this.add.image(0, 0, 'shadow').setAlpha(0.3).setDepth(-4), x: 0, y: 0, flip: false, back: false, stride: 0, flash: 0, moving: 0 });
    this.me = actor(heroKey(this, lookOf(this.world.hero.gear).armor, false, STILL), HERO_BOX.foot, HERO_BOX.h);
    this.fx = new SwordFx(this); this.fx.level = loadEffects();
    this.foes = this.world.monsters.map(m => actor(`${m.kind}-0`, FOE[m.kind].foot, FOE[m.kind].h));
    this.world.monsters.forEach((m, k) => { if (m.kind === 'sigbin') this.foes[k].eyes = this.add.image(0, 0, `${m.kind}-eyes`).setOrigin(0.5, FOE[m.kind].foot / FOE[m.kind].h).setScale(0.5 * FOE[m.kind].big).setVisible(false); });
    this.floor = this.add.graphics().setDepth(-4.5);
    this.bars = this.add.graphics().setDepth(900);
    for (let k = 0; k < 36; k++) { const i = this.add.image(LAND.x + Math.random() * LAND.w, Math.random() * LAND.h, 'mist').setScale(1.2 + Math.random() * 1.6).setAlpha(0.16 + Math.random() * 0.16).setDepth(950); this.mists.push({ i, v: 5 + Math.random() * 9 }); }
    this.scale.on('resize', () => this.fit()); this.fit();
    const p = iso(this.world.hero.x, this.world.hero.y); this.cameras.main.centerOn(p.x, p.y);
    this.input.on('pointerdown', (q: Phaser.Input.Pointer) => this.click(q, true));
    setupUi(this.world, !!this.saved, this.fx);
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
    if (this.errand === 'shop' ? this.world.atShop : Math.hypot(h.x - ELDER.x, h.y - ELDER.y) < 2) { if (this.errand === 'shop') openShop(); else this.say(advice(h.level)); this.errand = null; h.path = []; }
    else if (!h.path.length) this.errand = null;
  }
  private say(t: string) {
    this.bubble?.destroy(); const b = this.bubble = this.add.text(this.elder.x, this.elder.y - 104, t, { fontFamily: '"Alegreya Sans",sans-serif', fontStyle: '700', fontSize: '15px', color: '#2a1c17', backgroundColor: '#f7e8c9', padding: { x: 10, y: 7 }, align: 'center', wordWrap: { width: 210 }, resolution: 3 }).setOrigin(0.5, 1).setDepth(970);
    this.time.delayedCall(6500, () => { b.destroy(); if (this.bubble === b) this.bubble = null; });
  }
  private sign(x: number, y: number, t: string) { this.add.text(x, y, t, { fontFamily: '"Alegreya Sans",sans-serif', fontStyle: '800', fontSize: '15px', color: '#ffd35e', stroke: '#2a1c17', strokeThickness: 4, resolution: 3 }).setOrigin(0.5).setDepth(870); }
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
      if (e.type === 'swing') { this.swing = 0.26; const a = iso(h.x, h.y), b = iso(e.at.x, e.at.y); this.me.flip = b.x < a.x; this.me.back = b.y < a.y - 6; play('swing'); }
      if (e.type === 'spin') { this.whirl = 0.36; play('spin'); const s = this.screen(h); for (const k of [0, 1]) { const r = this.add.image(s.x, s.y - 18, 'ring').setScale(0.4).setTint(k ? 0xe8a92f : 0xffffff).setDepth(h.x + h.y); this.tweens.add({ targets: r, scale: 1.5 + k * 0.3, alpha: 0, duration: 340 + k * 90, onComplete: () => r.destroy() }); } }
      if (e.type === 'hit') { const m = this.world.monsters[e.id], s = this.screen(m); this.foes[e.id].flash = 0.1; this.fx.hit(lookOf(h.gear), s.x, s.y - 22); play(e.crit ? 'crit' : 'hit'); this.float(s.x, s.y - 48, `${e.amount}`, e.crit ? '#ffd35e' : '#ffffff', e.crit ? 26 : 18); this.sparks(s.x, s.y - 24, e.crit ? 8 : 4, 0xffe9b0); if (e.crit && !calm) this.cameras.main.shake(70, 0.003); }
      if (e.type === 'kill') { const m = this.world.monsters[e.id], s = this.screen(m); play('kill'); this.sparks(s.x, s.y - 20, MONSTERS[m.kind].prize ? 40 : 12, MONSTERS[m.kind].prize ? 0xc58bf0 : 0x8fe3d2); this.float(s.x, s.y - 70, `+${e.xp} XP`, '#f3c04b', 15); if (m.kind === 'alpha') banner('Alpha defeated!'); if (m.kind === 'kapre') { banner('The Kapre is defeated!', 4000); play('level'); this.sparks(s.x, s.y - 110, 60, 0xffb03a); } }
      if (e.type === 'hurt') { this.me.flash = 0.12; const s = this.screen(h); play('hurt'); this.float(s.x, s.y - 102, `-${e.amount}`, '#ff8a76', 17); }
      if (e.type === 'level') { banner(`Level ${e.level}`); play('level'); const s = this.screen(h); this.sparks(s.x, s.y - 40, 30, 0xffd35e); }
      if (e.type === 'death') { play('death'); banner('You have fallen', 2800); }
      if (e.type === 'took') { if (e.item) { log(`Picked up ${itemName(e.item)}`, QUALITY[e.item.quality].color); play('item'); } else if (e.gem) { log(`Found a ${gemName(e.gem)}`, GEMS[gemKind(e.gem)].color); play('gem'); } else if (e.tool) { log(`Found: ${TOOLS[e.tool].name}`, TOOLS[e.tool].color); play('gem'); } else { log(`+${e.gold} gold`, '#ffd35e'); play('coin'); } this.saveIn = 0; }
      if (e.type === 'full') { log('Your bag is full', '#ff9d8a'); }
      if (e.type === 'wake' || e.type === 'slip') {
        const m = this.world.monsters[e.id], s = this.screen(m);
        if (m.kind === 'kapre') { banner('The Kapre wakes'); this.hear('roar', m); if (!calm) this.cameras.main.shake(400, 0.004); }
        else if (m.kind !== 'alpha') { this.puff(s.x, s.y - 20); this.hear(e.type === 'slip' ? 'slip' : 'clap', m); }
      }
      if (e.type === 'aim') this.hear('neigh', this.world.monsters[e.id]);
      if (e.type === 'throw') play('roar');
      if (e.type === 'land') { const s = this.screen(e.at); this.hear('blast', e.at); this.sparks(s.x, s.y - 6, 14, 0xff8a3a); this.puff(s.x, s.y - 8); if (!calm) this.cameras.main.shake(90, 0.002); }
      if (e.type === 'drink') { const s = this.screen(h); play('drink'); this.sparks(s.x, s.y - 50, 16, 0x8fd884); this.float(s.x, s.y - 110, `+${Math.round(this.world.maxHp * HERO.tonic.heal)}`, '#a5e89a', 20); }
      if (e.type === 'respawn') banner('Back in Lantern Town');
    }
    this.world.events = [];
    const camp = inCamp(h); if (camp !== this.wasInCamp && this.world.alive) { if (camp) banner('Lantern Town', 1600); this.wasInCamp = camp; }
    const z = zoneOf(h); if (z !== this.was) { this.was = z; zone(z, h.level); }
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
  private render(dt: number) {
    const w = this.world, h = w.hero, t = this.time.now / 1000;
    this.swing = Math.max(0, this.swing - dt); this.whirl = Math.max(0, this.whirl - dt);
    const foot = Math.floor(this.me.stride / 3); this.place(this.me, h, dt); if (Math.floor(this.me.stride / 3) !== foot && w.alive && playing()) play('step');
    const pose = this.swing > 0 ? 6 + Math.min(3, Math.floor((0.26 - this.swing) / 0.065)) : this.whirl > 0 ? 8 : this.me.moving ? Math.floor(this.me.stride) % 6 : STILL, look = lookOf(h.gear), breath = pose === STILL && !calm ? 1 + Math.sin(t * 3) * 0.01 : 1;
    const turn = Math.floor(this.whirl / 0.06), flip = this.whirl > 0 ? turn % 2 === 1 : this.me.flip, back = this.whirl > 0 ? turn % 4 > 1 : this.me.back;
    this.me.sprite.setTexture(heroKey(this, look.armor, back, pose)).setFlipX(flip).setScale(0.5, 0.5 * breath).setAngle(w.alive ? 0 : 82).setAlpha(w.alive ? 1 : 0.75); this.me.shadow.setScale(0.46);
    const g = grip(pose, back); this.fx.update(dt, look, { x: this.me.x, y: this.me.y, grip: { ...g, y: g.y * breath }, flip, back, tilt: w.alive ? 0 : 82 * Math.PI / 180, depth: h.x + h.y, swing: this.swing > 0 ? 1 - this.swing / 0.26 : 0, alive: w.alive });

    this.renderLoot(t);
    this.bars.clear(); this.danger(dt);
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
  private renderLoot(t: number) {
    const live = new Set<number>();
    for (const d of this.world.drops) {
      live.add(d.id); const s = this.screen(d); let v = this.loot.get(d.id);
      if (!v) {
        const named = d.item ? { name: itemName(d.item), color: QUALITY[d.item.quality].color } : d.gem ? { name: gemName(d.gem), color: GEMS[gemKind(d.gem)].color } : d.tool ? TOOLS[d.tool] : null, tint = Phaser.Display.Color.HexStringToColor(named?.color ?? '#ffd35e').color;
        v = { icon: this.add.image(s.x, s.y - 10, d.item ? `${baseOf(d.item).slot}${baseOf(d.item).tier}` : d.gem ?? d.tool ?? 'gold').setScale(d.item ? 0.32 : 0.24), glow: this.add.image(s.x, s.y, 'ring').setTint(tint).setDepth(-3).setScale(0.36), label: null };
        const q = d.item?.quality ?? 0; if (d.item) v.glow.setScale(0.36 + q * 0.04); if (q > 1) v.beam = this.add.image(s.x, s.y + 4, 'beam').setOrigin(0.5, 1).setTint(tint).setBlendMode(Phaser.BlendModes.ADD).setScale([0, 0, 0.36, 0.55, 0.75][q], [0, 0, 0.3, 0.5, 0.75][q]);
        if (named) { v.label = this.add.text(s.x, s.y - 32, named.name, { fontFamily: '"Alegreya Sans",sans-serif', fontStyle: q ? '800' : '700', fontSize: `${13 + q}px`, color: q ? '#1d120d' : named.color, backgroundColor: q ? named.color : '#2a1c17cc', padding: { x: 6, y: 1 }, resolution: 3 }).setOrigin(0.5).setDepth(880 + q * 0.1); if (d.gem || d.tool || q > 2) { play('treasure'); this.sparks(s.x, s.y - 10, 24, tint); } }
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
    this.place(a, m, dt);
    const { big, top, ring } = FOE[m.kind]; if (m.windup > 0 || m.cast > 0 || (m.charge && m.charge.wait > 0)) a.flip = iso(this.world.hero.x, this.world.hero.y).x < a.x - 1 || (a.flip && iso(this.world.hero.x, this.world.hero.y).x < a.x + 1);
    const lure = m.kind === 'tiyanak' && m.hidden, pose = lure ? 'cry' : m.windup > 0 || m.cast > 0 || (m.charge && m.charge.wait > 0) ? 6 : m.charge ? 7 : m.cooldown > MONSTERS[m.kind].cooldown * 0.75 && m.mode === 'chase' ? 7 : a.moving ? Math.floor(a.stride) % 6 : 0;
    a.sprite.setTexture(`${m.kind}-${pose}`).setFlipX(a.flip).setScale(0.5 * big).setAngle(dead ? (a.flip ? -80 : 80) : 0).setAlpha(dead ? 1 - m.time / 0.7 : m.time < 0.5 && m.mode === 'idle' ? m.time * 2 : 1); a.shadow.setScale(0.7 * ring);
    if (!dead && top > 120 && a.y > this.me.y && a.y - this.me.y < top && Math.abs(a.x - this.me.x) < ring * 50) a.sprite.setAlpha(0.45);   // never hide the hero behind a giant
    if (m.charge && m.charge.wait <= 0 && Math.random() < 0.5) this.sparks(a.x, a.y - 4, 1, 0xb9a58a);
    if (a.eyes) { const lurk = m.hidden && !dead; if (lurk) { a.sprite.setAlpha(0.16); a.shadow.setVisible(false); } a.eyes.setPosition(a.x, a.y).setFlipX(a.flip).setDepth(m.x + m.y + 0.01).setAlpha(calm || (this.time.now / 1000 + m.id * 0.7) % 3.4 > 0.14 ? 0.95 : 0); }
    if (!dead && (m.hp < m.maxHp || m.id === this.hover) && !lure) { const w = 34 * Math.max(big, ring * 1.4), y = a.y - top; this.bars.fillStyle(0x2a1c17).fillRect(a.x - w / 2 - 1, y - 1, w + 2, 6).fillStyle(0xcf3d33).fillRect(a.x - w / 2, y, w * Math.max(0, m.hp / m.maxHp), 4); }
  }
}

const scene = new Valley('valley');
new Phaser.Game({ type: Phaser.AUTO, parent: 'game', backgroundColor: '#8fb0a4', scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' }, scene, disableContextMenu: true, audio: { noAudio: true } });
if (import.meta.env.DEV) (window as unknown as { sam: Valley }).sam = scene;    // for testing in the browser console
