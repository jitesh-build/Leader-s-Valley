// client/src/Features/CWL/lib/assignMessage.ts
import type { Slot, StarCount } from "../types";

/** Longest message the in-game clan chat takes. */
export const MESSAGE_LIMIT = 128;

/**
 * Suggested message. The part in [square brackets] is repeated for every slot, everything outside it is written once:
 *   "1 on 3, 2 on 5, aim for 3 stars"
 */
export const SUGGESTED_TEMPLATE = "[{team base} on {enemy base},] aim for {star} stars";

export type StarFilter = "all" | StarCount;
export type SlotOrder = "normal" | "ascending" | "descending";

export interface AssignMessage {
  text: string;
  /** Which star group this message is for (null when the template has no repeating part). */
  star: StarCount | null;
  /** How many slots are named in it. */
  slotCount: number;
  tooLong: boolean;
}

export interface BuildResult {
  messages: AssignMessage[];
  /** Slots that made it into the messages / slots left out (not filled in yet, or hidden by the star filter). */
  included: number;
  notReady: number;
  error: string | null;
}

interface Row {
  team: number;
  /** "7" for a single target, "4/7/9" for a multi-target slot (any of those bases). */
  enemy: string;
  stars: StarCount;
}

const TEAM_RE = /\{\s*team\s*base\s*\}/gi;
const ENEMY_RE = /\{\s*enemy\s*base\s*\}/gi;
const STAR_RE = /\{\s*stars?\s*\}/gi;

function fill(text: string, v: { team?: string; enemy?: string; star?: string }): string {
  return text.replace(TEAM_RE, v.team ?? "").replace(ENEMY_RE, v.enemy ?? "").replace(STAR_RE, v.star ?? "");
}

/** A slot is ready for the message once it has a team base and at least one enemy target. */
function toRow(slot: Slot): Row | null {
  if (slot.teamBaseNumber === null) return null;
  const targets = slot.isMultiSelect ? [...slot.enemyBaseNumbers].sort((a, b) => a - b) : slot.enemyBaseNumber !== null ? [slot.enemyBaseNumber] : [];
  if (targets.length === 0) return null;
  return { team: slot.teamBaseNumber, enemy: targets.join("/"), stars: slot.starsNeeded };
}

export function buildAssignMessages(slots: Slot[], template: string, starFilter: StarFilter, order: SlotOrder): BuildResult {
  const text = template.trim();
  if (text === "") return { messages: [], included: 0, notReady: 0, error: "Write a message first." };

  let rows: Row[] = [...slots]
    .sort((a, b) => a.index - b.index)
    .map(toRow)
    .filter((r): r is Row => r !== null);
  const notReady = slots.length - rows.length;
  if (order === "ascending") rows.sort((a, b) => a.team - b.team);
  if (order === "descending") rows.sort((a, b) => b.team - a.team);
  if (starFilter !== "all") rows = rows.filter((r) => r.stars === starFilter);

  const open = text.indexOf("[");
  const close = text.lastIndexOf("]");
  const hasGroup = open !== -1 && close > open;

  const messages: AssignMessage[] = [];

  if (!hasGroup) {
    // No repeating part: the whole message is written once per slot.
    for (const r of rows) {
      const out = fill(text, { team: String(r.team), enemy: r.enemy, star: String(r.stars) }).trim();
      messages.push({ text: out, star: r.stars, slotCount: 1, tooLong: out.length > MESSAGE_LIMIT });
    }
  } else {
    const before = text.slice(0, open);
    const group = text.slice(open + 1, close);
    const after = text.slice(close + 1);
    // One message group per star count (3 first), so "aim for {star} stars" is always true for the slots named.
    const groups: StarCount[] = starFilter === "all" ? [3, 2, 1] : [starFilter];
    for (const star of groups) {
      const inGroup = rows.filter((r) => r.stars === star);
      if (inGroup.length === 0) continue;
      const head = fill(before, { star: String(star) });
      const tail = fill(after, { star: String(star) });
      const compose = (segs: string[]) => `${head}${segs.join(" ")}${tail}`.trim();

      let current: string[] = [];
      const flush = () => {
        if (current.length === 0) return;
        const out = compose(current);
        messages.push({ text: out, star, slotCount: current.length, tooLong: out.length > MESSAGE_LIMIT });
        current = [];
      };
      for (const r of inGroup) {
        const seg = fill(group, { team: String(r.team), enemy: r.enemy, star: String(r.stars) }).trim();
        if (current.length > 0 && compose([...current, seg]).length > MESSAGE_LIMIT) flush();
        current.push(seg);
      }
      flush();
    }
  }

  return { messages, included: rows.length, notReady, error: null };
}

// ---- remembered between visits (this browser only) ----

const STORAGE_KEY = "cwl.assignMessage.v1";

export interface SavedMessageSettings {
  template: string;
  starFilter: StarFilter;
  order: SlotOrder;
}

export function loadMessageSettings(): SavedMessageSettings {
  const fallback: SavedMessageSettings = { template: SUGGESTED_TEMPLATE, starFilter: "all", order: "normal" };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<SavedMessageSettings>;
    return {
      template: typeof p.template === "string" ? p.template.slice(0, MESSAGE_LIMIT) : fallback.template,
      starFilter: p.starFilter === 1 || p.starFilter === 2 || p.starFilter === 3 || p.starFilter === "all" ? p.starFilter : "all",
      order: p.order === "ascending" || p.order === "descending" || p.order === "normal" ? p.order : "normal",
    };
  } catch {
    return fallback;
  }
}

export function saveMessageSettings(s: SavedMessageSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  } catch {
    /* storage blocked: the settings just won't be remembered */
  }
}