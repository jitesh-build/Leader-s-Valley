// client/src/Features/CWL/types.ts
export const WAR_MODES = ["5v5", "15v15", "30v30", "custom"] as const;

export type WarMode = (typeof WAR_MODES)[number];

export const WAR_MODE_SIZES: Record<Exclude<WarMode, "custom">, number> = {
  "5v5": 5,
  "15v15": 15,
  "30v30": 30,
};

export function isWarMode(value: unknown): value is WarMode {
  return typeof value === "string" && (WAR_MODES as readonly string[]).includes(value);
}

export type StarCount = 1 | 2 | 3;

export interface War {
  _id: string;
  name: string;
  mode: WarMode;
  size: number;
  leagueTier: string;
  clanTag: string;
  /** CWL season "YYYY-MM" and round 1-7 when the war is linked to the live CWL, otherwise null. */
  season: string | null;
  round: number | null;
  /** When battle day ends. The war is deleted automatically 12 hours later. */
  battleEndTime: string | null;
  opponentName: string;
  state: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WarSummary {
  size: number;
  slotCount: number;
  teamBasesTotal: number;
  teamBasesAssigned: number;
  teamBasesAvailable: number;
  enemyBasesTotal: number;
  enemyBasesAssigned: number;
  enemyBasesAvailable: number;
}

export interface Slot {
  _id: string;
  warId: string;
  index: number;
  teamBaseNumber: number | null;
  /** Single locked-in enemy target. Always null while isMultiSelect is true. */
  enemyBaseNumber: number | null;
  /** Candidate enemy bases. Only meaningful while isMultiSelect is true. */
  enemyBaseNumbers: number[];
  isMultiSelect: boolean;
  starsNeeded: StarCount;
  createdAt: string;
  updatedAt: string;
}

export interface EnemyScout {
  _id: string;
  warId: string;
  baseNumber: number;
  expectedStars: StarCount;
  createdAt: string;
  updatedAt: string;
}

// ---- live data from the game (GET /api/wars/:id/live) ----

export interface LivePlayer {
  tag: string;
  name: string;
  townHallLevel: number | null;
  /** Base number in the war: the same number the slots use. */
  mapPosition: number;
}

export interface LiveAttack {
  stars: number;
  destructionPercentage: number;
  defenderTag: string;
  defenderPosition: number | null;
  order: number;
}

export interface LiveOurPlayer extends LivePlayer {
  attack: LiveAttack | null;
}

/**
 *  idle       slot not filled in, or nobody on that base
 *  pending    the player hasn't attacked yet
 *  good       hit the assigned target and got the stars the slot asked for
 *  bad        hit the assigned target but got fewer stars than needed -> review
 *  offTarget  attacked another base than assigned -> rule break
 *  missed     the war is over and the player never attacked
 */
export type ReviewStatus = "idle" | "pending" | "good" | "bad" | "offTarget" | "missed";

export interface SlotReview {
  slotId: string;
  status: ReviewStatus;
  stars: number | null;
  destructionPercentage: number | null;
  attackedBase: number | null;
  /** Someone else attacked this slot's target, so this slot's player needs a new base. */
  takenBy: string | null;
}

export interface LiveRound {
  linked: true;
  state: string;
  season: string;
  round: number;
  startTime: string | null;
  endTime: string | null;
  opponent: { name: string | null; tag: string | null; badge: string | null };
  us: LiveOurPlayer[];
  them: LivePlayer[];
  reviews: SlotReview[];
}

export type LiveData = LiveRound | { linked: false; reason: string };

/** What the "new war" form fills in by itself. */
export interface WarSuggestion {
  /** true = a started round has no war yet, so the war will be linked to live data. */
  available: boolean;
  reason: string | null;
  season: string | null;
  round: number;
  leagueTier: string | null;
  size: number | null;
  name: string;
}

export interface RuleBreakerEntry {
  _id: string;
  /** The rule that was broken: an auto rule id or a manual rule's id. */
  ruleId: string;
  ruleTitle: string;
  /** What happened (or the leader's note, for a manual one). */
  detail: string;
  /** Added by a leader by hand. */
  manual: boolean;
  season: string;
  round: number;
  warName: string;
  attackerTag: string;
  attackerName: string;
  attackerBase: number;
  attackedBase: number;
  allowedBases: number[];
  stars: number;
  destructionPercentage: number;
  victims: { baseNumber: number; playerTag: string; playerName: string; enemyBase: number }[];
  detectedAt: string;
  dismissed: boolean;
  dismissedByName: string | null;
}


export interface CwlAutoRule {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
}

export interface CwlManualRule {
  id: string;
  title: string;
}

/** The clan's CWL rules (GET /api/wars/cwl-rules). */
export interface CwlRulesConfig {
  canEdit: boolean;
  auto: CwlAutoRule[];
  maxDown: number;
  manual: CwlManualRule[];
}