import { BASES, baseOf, type BaseId, type Item } from './items';
import type { Rng } from './rules';

/** Tools: rare things that improve gear for good. They stack like gems and take no bag space. */
export const TOOLS = {
  chisel: { name: 'Iron Chisel', color: '#b9d3e0', about: 'Cuts the first socket into gear that has none', weight: 45, price: 400 },
  goldChisel: { name: 'Golden Chisel', color: '#ffd84f', about: 'Cuts a second socket into gear that has one', weight: 10, price: 0 },
  forge: { name: 'Forge Stone', color: '#ff8f5a', about: 'Raises gear to its next level. It keeps its class, sockets and gems', weight: 45, price: 300 },
} as const;
export type ToolId = keyof typeof TOOLS;
export type ToolBox = Partial<Record<ToolId, number>>;
export const TOOL_IDS = Object.keys(TOOLS) as ToolId[];
export const isToolId = (v: unknown): v is ToolId => typeof v === 'string' && (TOOL_IDS as string[]).includes(v);
export const TOOL_RULES = {
  dropChance: 0.015, mostSockets: 2,
  /** Forge Stones needed to leave each level of gear, lowest first. */
  stones: [1, 2, 2, 3, 3],
};
export const countTools = (b: ToolBox, id: ToolId) => b[id] ?? 0;
export function addTools(b: ToolBox, id: ToolId, n: number) { const v = countTools(b, id) + n; if (v > 0) b[id] = v; else delete b[id]; }
export function rollTool(rng: Rng): ToolId {
  let r = rng() * TOOL_IDS.reduce((n, k) => n + TOOLS[k].weight, 0);
  for (const k of TOOL_IDS) if ((r -= TOOLS[k].weight) < 0) return k;
  return 'chisel';
}
/** The chisel that would cut this item's next socket, or null when it has them all. */
export const chiselFor = (i: Item): ToolId | null => i.sockets >= TOOL_RULES.mostSockets ? null : i.sockets ? 'goldChisel' : 'chisel';
/** What the item becomes when forged and the stones that takes, or null at the highest level there is. */
export function nextLevel(i: Item): { base: BaseId; stones: number } | null {
  const now = baseOf(i), base = (Object.keys(BASES) as BaseId[]).find(k => BASES[k].slot === now.slot && BASES[k].tier === now.tier + 1);
  return base ? { base, stones: TOOL_RULES.stones[now.tier] } : null;
}
