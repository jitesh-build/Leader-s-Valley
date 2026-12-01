import { useSyncExternalStore } from "react";
import { onAccountDataLoaded, persistLocal, readPersisted } from "../../lib/persist";
import { initials } from "../ClanWars/format";

/** Where a message is used. Warnings go to rule breakers, reminders to people who still have something to do. */
export type MessageKind = "war" | "cwl" | "capital" | "other";
export type MessageTemplates = Record<MessageKind, string>;

export const MESSAGE_KINDS: { id: MessageKind; label: string }[] = [
  { id: "war", label: "Clan War" },
  { id: "cwl", label: "CWL" },
  { id: "capital", label: "Capital Hall" },
  { id: "other", label: "Other" },
];

export interface ClanSettings {
  clanName: string;
  clanTag: string;
  clanLevel: number;
  /** How the app addresses the signed-in leader ("Welcome back, …"). */
  leaderName: string;
  /** Badge letters. Empty = made from the clan name. */
  badgeInitials: string;
  description: string;
  /** Warning messages the leader copies into clan chat. Token: {clan}. */
  warningTemplates: MessageTemplates;
  /** Reminder messages the leader copies into clan chat. Tokens: {clan}, and {players} for the capital one. */
  reminderTemplates: MessageTemplates;
}

export const SETTINGS_KEY = "clan-settings-v1";

export const DEFAULT_SETTINGS: ClanSettings = {
  clanName: "Dark Exiles",
  clanTag: "#2L8Y9J",
  clanLevel: 18,
  leaderName: "Warchief",
  badgeInitials: "DX",
  description: "",
  warningTemplates: {
    war: "{clan} war warning: attack the target you were given and use both attacks. Rule breakers, this is your warning. Repeat breaks can cost you your spot in future wars.",
    cwl: "{clan} CWL warning: stick to your assigned base and attack on time. Missed or off-plan attacks cost the whole clan. Repeat offenders will be benched.",
    capital: "{clan} Capital warning: use all your raid attacks every weekend. Unused attacks cost the clan loot. Repeat misses can lead to a demotion or kick.",
    other: "{clan} warning: please follow the clan rules. Repeated rule breaks will lead to demotion or removal.",
  },
  reminderTemplates: {
    war: "{clan} war reminder: please use your attacks before the war ends!",
    cwl: "{clan} CWL reminder: today's attacks are open. Use them before the day ends and stick to your assigned base!",
    capital: "Raid weekend reminder — still have attacks left: {players}. Please use them before it ends!",
    other: "{clan} reminder: please check the clan rules and announcements.",
  },
};

/** Takes the saved text for each message kind and falls back to the default for anything missing. */
function mergeTemplates(defaults: MessageTemplates, saved: unknown, legacyCapital?: unknown): MessageTemplates {
  const out: MessageTemplates = { ...defaults };
  if (typeof legacyCapital === "string" && legacyCapital.trim()) out.capital = legacyCapital;
  if (saved && typeof saved === "object") {
    for (const { id } of MESSAGE_KINDS) {
      const v = (saved as Record<string, unknown>)[id];
      if (typeof v === "string") out[id] = v;
    }
  }
  return out;
}

function load(): ClanSettings {
  try {
    const raw = readPersisted(SETTINGS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    const saved = parsed && typeof parsed === "object" ? (parsed as Partial<ClanSettings> & { raidReminderTemplate?: unknown }) : {};
    // raidReminderTemplate is the old single reminder message: it becomes the capital reminder
    const { raidReminderTemplate: legacyRaid, ...rest } = saved;
    return {
      ...DEFAULT_SETTINGS,
      ...rest,
      warningTemplates: mergeTemplates(DEFAULT_SETTINGS.warningTemplates, rest.warningTemplates),
      reminderTemplates: mergeTemplates(DEFAULT_SETTINGS.reminderTemplates, rest.reminderTemplates, legacyRaid),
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

/** On a brand-new account, shows the username as the display name until the person picks another in Settings. */
export function seedLeaderName(username: string): void {
  let saved = false;
  try {
    const parsed: unknown = JSON.parse(readPersisted(SETTINGS_KEY) ?? "{}");
    saved = !!parsed && typeof parsed === "object" && typeof (parsed as { leaderName?: unknown }).leaderName === "string";
  } catch {
    saved = false;
  }
  if (!saved && username) updateSettings({ leaderName: username });
}

export function updateSettings(patch: Partial<ClanSettings>): void {
  current = { ...current, ...patch };
  persistLocal(SETTINGS_KEY, JSON.stringify(current));
  emit();
}

export function useSettings(): [ClanSettings, typeof updateSettings] {
  const settings = useSyncExternalStore(subscribe, () => current, () => DEFAULT_SETTINGS);
  return [settings, updateSettings];
}

/** Letters shown on the clan badge. */
export function badgeInitials(s: Pick<ClanSettings, "badgeInitials" | "clanName">): string {
  const custom = s.badgeInitials.trim().toUpperCase().slice(0, 3);
  return custom || initials(s.clanName);
}

/** Replaces {tokens} in a template; unknown tokens are left as they are. */
export function fillTemplate(template: string, vars: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => vars[key] ?? match);
}