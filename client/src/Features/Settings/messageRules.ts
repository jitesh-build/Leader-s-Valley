// client/src/Features/Settings/messageRules.ts
import type { MessageKind, MessageType } from "./settingsStore";

/** Example names shown in the Settings preview wherever {players} is used (the pages use the real players). */
export const SAMPLE_NAMES = ["Pixel_Pete", "Tinker", "LittleBob", "Raider_Rae", "Maxine"];

/**
 * Where this site knows WHO to name: the Clan War page (rule breakers, attacks left), the CWL page (rule breakers,
 * attacks left) and Capital Hall (raid attacks). For Other there is no live list of players, so tag them by hand in clan chat.
 */
export const PLAYERS_SUPPORTED: Record<MessageKind, boolean> = { war: true, cwl: true, capital: true, other: false };

export interface RuleOption {
  id: string;
  label: string;
}

/** The "applies to" choices for a message. For clan war warnings they are your own war rules. */
export function ruleOptions(type: MessageType, kind: MessageKind, warRules: { id: string; title: string }[]): RuleOption[] {
  if (type === "warning") {
    switch (kind) {
      case "war":
        return [{ id: "any", label: "Any rule broken" }, ...warRules.map((r) => ({ id: r.id, label: r.title }))];
      case "capital":
        return [
          { id: "any", label: "Left raid attacks unused or didn't raid" },
          { id: "unused", label: "Left raid attacks unused" },
          { id: "none", label: "No raid activity" },
        ];
      case "cwl":
        return [
          { id: "any", label: "Any CWL rule broken" },
          { id: "assigned-target", label: "Didn't attack their assigned target" },
          { id: "use-attack", label: "Didn't use their attack" },
          { id: "no-repeat-three-star", label: "Attacked a base that was already 3-starred" },
          { id: "no-hit-down", label: "Hit far below their town hall" },
        ];
      case "other":
        return [{ id: "manual", label: "Players I choose myself" }];
    }
  }
  switch (kind) {
    case "war":
      return [{ id: "attacks-left", label: "Still has war attacks left" }];
    case "capital":
      return [{ id: "attacks-left", label: "Still has raid attacks left" }];
    case "cwl":
      return [{ id: "attacks-left", label: "Still has CWL attacks left" }];
    case "other":
      return [{ id: "manual", label: "Players I choose myself" }];
  }
}