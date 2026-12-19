// ============================================================================
// Motifs: semantic skill families keyed by what a name MEANS.
// Each template is a SkillIdea in compact text form, compiled by the same
// compiler the live AI uses — the library is the procedural "imagination".
// ============================================================================
import type { Archetype, DeedVector, Element, SkillKind, SkillStyleHint, SkillVisual } from '@fate/shared';

export type TemplateRole = 'signature' | 'branch' | 'utility' | 'passive' | 'identity' | 'ultimate' | 'mythic';
export type DeedAxis = keyof DeedVector;

export interface SkillTemplate {
  role: TemplateRole;
  /** May contain {Name} → the character's display name. */
  name: string;
  /** Mechanic DSL: "creates: football; motion: kicked, curving | behavior: ...". */
  mech: string;
  fantasy?: string;
  /** Earliest job index this can appear at. */
  minJob?: number;
  /** Deed axes that pull this template forward. */
  deeds?: DeedAxis[];
  /** Mutually exclusive alternatives share a group (deeds decide the winner). */
  group?: string;
  /** Signature evolution names for jobs 1..5. */
  evolve?: string[];
  /** Override the kind implied by the role. */
  kind?: SkillKind;
  /** Visual style hint (motion/trail/impact/cast/pose); the compiler fills the rest. */
  style?: SkillStyleHint;
  /** Only for names whose canonical form or tags include one of these (lets a shared motif hold personal moves). */
  only?: string[];
  /** Never for names whose canonical form or tags include one of these. */
  except?: string[];
}

export interface Motif {
  id: string;
  /** Tags, words, famous names. Matched against genome tags, concept and name. */
  keys: string[];
  elements: Element[];
  archetypes?: Archetype[];
  /** Job title nouns for jobs 0..5. */
  titles: string[];
  /** Deed-driven alternative title path. */
  altTitles?: { deeds: DeedAxis[]; titles: string[] };
  /** Basic ("Z") attack: [name, mech]. */
  basic?: [string, string];
  /**
   * Words that clash with this meaning: when this motif is a name's primary, templates
   * from OTHER motifs whose name/mechanics contain one of these are never picked
   * (a footballer never borrows "Hundred Fists").
   */
  avoid?: string[];
  particle?: SkillVisual['particle'];
  sfx?: SkillVisual['sfx'];
  skills: SkillTemplate[];
}

type Opts = Omit<Partial<SkillTemplate>, 'role' | 'name' | 'mech' | 'fantasy'>;
const mk = (role: TemplateRole) => (name: string, mech: string, fantasy?: string, o: Opts = {}): SkillTemplate => ({ role, name, mech, fantasy, ...o });

export const sig = mk('signature');
export const br = mk('branch');
export const ut = mk('utility');
export const pa = mk('passive');
export const idn = mk('identity');
export const ult = mk('ultimate');
export const myth = mk('mythic');

export const ROLE_KIND: Record<TemplateRole, SkillKind> = {
  signature: 'active', branch: 'active', utility: 'utility', passive: 'passive', identity: 'active', ultimate: 'ultimate', mythic: 'ultimate',
};

export function motif(m: Motif): Motif { return m; }
