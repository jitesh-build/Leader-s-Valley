// client/src/Features/Settings/settingsStore.ts
import { useSyncExternalStore } from "react";
import { onAccountDataLoaded, persistLocal, readPersisted } from "../../lib/persist";

/** Where a message is used. Warnings go to rule breakers, reminders to people who still have something to do. */
export type MessageKind = "war" | "cwl" | "capital" | "other";
export type MessageType = "warning" | "reminder";

export const MESSAGE_KINDS: { id: MessageKind; label: string }[] = [
  { id: "war", label: "Clan War" },
  { id: "cwl", label: "CWL" },
  { id: "capital", label: "Capital Hall" },
  { id: "other", label: "Other" },
];

/**
 * A saved message the leader copies into clan chat.
 * Tokens: {clan} = the clan's name, {players} = the players it applies to (filled in when copying from the page).
 * `ruleId` says which rule / situation the message is for (see messageRules.ts) and so who {players} are.
 */
export interface MessagePreset {
  id: string;
  type: MessageType;
  kind: MessageKind;
  name: string;
  text: string;
  ruleId: string;
  /** How many players are tagged in one clan chat message (1-5). */
  perMessage: number;
}

/** Every measure the clan health card can use (the server sends a value for each). */
export const HEALTH_MEASURE_IDS = ["donations", "fairDonors", "raids", "raidParticipation", "war", "warRecord", "cwl", "roster", "townHalls", "leadership"] as const;
/** Measures counted until the leader chooses others. */
export const DEFAULT_HEALTH_MEASURES: string[] = ["donations", "raids", "war"];

export interface ClanSettings {
  clanName: string;
  clanTag: string;
  clanLevel: number;
  description: string;
  /** Ids of the clan health measures the leader wants counted. */
  healthMeasures: string[];
  messagePresets: MessagePreset[];
}

export const SETTINGS_KEY = "clan-settings-v1";

// Clan chat takes 128 characters INCLUDING the @tags, and up to 5 tags per message, so the defaults are short.
const DEFAULT_PRESET_DATA: { type: MessageType; kind: MessageKind; ruleId: string; text: string }[] = [
  { type: "warning", kind: "war", ruleId: "any", text: "War rule broken: {players} Please follow the war rules." },
  { type: "warning", kind: "cwl", ruleId: "any", text: "CWL rule broken: {players} Follow the CWL rules." },
  { type: "warning", kind: "capital", ruleId: "any", text: "Raid attacks unused: {players} Please use them." },
  { type: "warning", kind: "other", ruleId: "manual", text: "{clan} warning: please follow the clan rules." },
  { type: "reminder", kind: "war", ruleId: "attacks-left", text: "War reminder: {players} use your attacks!" },
  { type: "reminder", kind: "cwl", ruleId: "attacks-left", text: "CWL reminder: {players} attack before the day ends!" },
  { type: "reminder", kind: "capital", ruleId: "attacks-left", text: "Raid reminder: {players} use your raid attacks!" },
  { type: "reminder", kind: "other", ruleId: "manual", text: "Reminder: please check the clan rules." },
];

/** The longer default texts of earlier versions. A saved default that is still one of these is switched to the new short one. */
const OLD_DEFAULT_TEXTS = new Set<string>([
  "{clan} war warning: {players} broke the war rules. Please follow the rules next war. Repeat breaks can cost you your spot.",
  "{clan} CWL warning: stick to your assigned base and attack on time. Missed or off-plan attacks cost the whole clan. Repeat offenders will be benched.",
  "{clan} CWL warning: {players} attacked a base that wasn't assigned. Stick to your assigned target. Off-plan attacks cost the whole clan. Repeat offenders will be benched.",
  "{clan} CWL warning: {players} broke the CWL rules (attack only your assigned target, and always use your attack). Repeat offenders will be benched.",
  "{clan} Capital warning: {players} left raid attacks unused. Use all your attacks every weekend. Repeat misses can lead to a demotion or kick.",
  "{clan} warning: please follow the clan rules. Repeated rule breaks will lead to demotion or removal.",
  "{clan} war reminder: {players} still have attacks left. Please attack before the war ends!",
  "{clan} CWL reminder: today's attacks are open. Use them before the day ends and stick to your assigned base!",
  "{clan} CWL reminder: {players} still haven't attacked. Use your attack before the day ends and stick to your assigned base!",
  "Raid weekend reminder — still have attacks left: {players}. Please use them before it ends!",
  "{clan} reminder: please check the clan rules and announcements.",
]);

export const defaultPresetId = (type: MessageType, kind: MessageKind): string => `default-${type}-${kind}`;
export const isDefaultPreset = (p: Pick<MessagePreset, "id">): boolean => p.id.startsWith("default-");

export const DEFAULT_PRESETS: MessagePreset[] = DEFAULT_PRESET_DATA.map((d) => ({
  id: defaultPresetId(d.type, d.kind),
  type: d.type,
  kind: d.kind,
  name: "Default",
  text: d.text,
  ruleId: d.ruleId,
  perMessage: 5,
}));

export const DEFAULT_SETTINGS: ClanSettings = {
  clanName: "Dark Exiles",
  clanTag: "#2L8Y9J",
  clanLevel: 18,
  description: "",
  healthMeasures: DEFAULT_HEALTH_MEASURES,
  messagePresets: DEFAULT_PRESETS,
};

const KINDS = new Set<string>(MESSAGE_KINDS.map((k) => k.id));

/**
 * Saved presets + the built-in default for each (type, place). Also carries over messages saved by earlier
 * versions (one text per place, or the single raid reminder).
 */
function mergePresets(saved: unknown, oldTexts: { warning?: unknown; reminder?: unknown; raidReminder?: unknown }): MessagePreset[] {
  const per = (n: unknown): number => (typeof n === "number" && n >= 1 && n <= 5 ? Math.floor(n) : 5);
  const fromSaved: MessagePreset[] = Array.isArray(saved)
    ? saved
        .filter((p): p is MessagePreset => {
          const x = p as Partial<MessagePreset> | null;
          return !!x && typeof x.id === "string" && typeof x.name === "string" && typeof x.text === "string" && typeof x.ruleId === "string" && (x.type === "warning" || x.type === "reminder") && typeof x.kind === "string" && KINDS.has(x.kind);
        })
        .map((p) => ({ ...p, perMessage: per((p as Partial<MessagePreset>).perMessage) }))
    : [];

  const oldText = (type: MessageType, kind: MessageKind): string | null => {
    const group = type === "warning" ? oldTexts.warning : oldTexts.reminder;
    const v = group && typeof group === "object" ? (group as Record<string, unknown>)[kind] : undefined;
    if (typeof v === "string" && v.trim()) return v;
    return type === "reminder" && kind === "capital" && typeof oldTexts.raidReminder === "string" && oldTexts.raidReminder.trim() ? oldTexts.raidReminder : null;
  };

  const defaults = DEFAULT_PRESETS.map((d) => {
    const have = fromSaved.find((p) => p.id === d.id);
    if (!have) return { ...d, text: oldText(d.type, d.kind) ?? d.text };
    return OLD_DEFAULT_TEXTS.has(have.text) ? { ...have, text: d.text } : have;
  });
  return [...defaults, ...fromSaved.filter((p) => !isDefaultPreset(p))];
}

function load(): ClanSettings {
  try {
    const raw = readPersisted(SETTINGS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    const saved = parsed && typeof parsed === "object" ? (parsed as Partial<ClanSettings> & Record<string, unknown>) : {};
    const measures = Array.isArray(saved.healthMeasures) ? saved.healthMeasures.filter((m): m is string => typeof m === "string") : DEFAULT_HEALTH_MEASURES;
    return {
      clanName: typeof saved.clanName === "string" ? saved.clanName : DEFAULT_SETTINGS.clanName,
      clanTag: typeof saved.clanTag === "string" ? saved.clanTag : DEFAULT_SETTINGS.clanTag,
      clanLevel: typeof saved.clanLevel === "number" ? saved.clanLevel : DEFAULT_SETTINGS.clanLevel,
      description: typeof saved.description === "string" ? saved.description : "",
      healthMeasures: measures,
      messagePresets: mergePresets(saved.messagePresets, {
        warning: saved.warningTemplates,
        reminder: saved.reminderTemplates,
        raidReminder: saved.raidReminderTemplate,
      }),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/**
 * One shared store (not per-component state) so that saving on the Settings
 * page updates the sidebar, home page, etc. instantly.
 */
let current: ClanSettings = load();
const listeners = new Set<() => void>();
const emit = (): void => listeners.forEach((l) => l());

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// The account's data is loaded from the server after sign-in (and cleared on logout): re-read it then.
onAccountDataLoaded(() => {
  current = load();
  emit();
});

export function updateSettings(patch: Partial<ClanSettings>): void {
  current = { ...current, ...patch };
  persistLocal(SETTINGS_KEY, JSON.stringify(current));
  emit();
}

export function useSettings(): [ClanSettings, typeof updateSettings] {
  const settings = useSyncExternalStore(subscribe, () => current, () => DEFAULT_SETTINGS);
  return [settings, updateSettings];
}

/** Replaces {tokens} in a template; unknown tokens are left as they are. */
export function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => vars[key] ?? match);
}