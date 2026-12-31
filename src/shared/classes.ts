/** The characters a player can have, one of each. The keys are stored in saves, so rename only the `name`. */
export type ClassId = 'knight' | 'archer';
export interface ClassInfo { name: string; blurb: string; /** Can it be played yet? */ ready: boolean }
export const CLASSES: Record<ClassId, ClassInfo> = {
  knight: { name: 'Knight', blurb: 'Tough, and fights up close with a sword and shield', ready: true },
  archer: { name: 'Archer', blurb: 'Stands still to shoot from far away, and is easier to hurt', ready: true },
};
export const CLASS_IDS = Object.keys(CLASSES) as ClassId[];
export const isClassId = (v: unknown): v is ClassId => typeof v === 'string' && Object.hasOwn(CLASSES, v);
/** The characters that can be played now. */
export const readyClasses = () => CLASS_IDS.filter(k => CLASSES[k].ready);
