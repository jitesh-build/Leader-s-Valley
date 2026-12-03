// client/src/Features/Settings/chatMessages.ts
import { fillTemplate } from "./settingsStore";

/** Clash of Clans clan chat: at most this many characters in a message (the @tags count)... */
export const CHAT_LIMIT = 128;
/** ...and at most this many players tagged in one message. */
export const MAX_TAGS = 5;

export interface ChatMessage {
  /** The exact text to paste into clan chat. */
  text: string;
  length: number;
  /** The players tagged in this message. */
  tags: string[];
  tooLong: boolean;
}

/** "Name" -> "@Name" */
export const tagOf = (name: string): string => `@${name}`;

/**
 * Turns a message template into the real messages for clan chat. `{players}` becomes the @tags of the players in
 * each message; with more players than fit in one message there are several messages, each with at most
 * `perMessage` players (never more than 5). A template without `{players}` is a single message.
 */
export function buildMessages(template: string, clanName: string, names: string[], perMessage: number): ChatMessage[] {
  const per = Math.max(1, Math.min(MAX_TAGS, Math.floor(perMessage) || MAX_TAGS));
  const make = (tags: string[]): ChatMessage => {
    const text = fillTemplate(template, { clan: clanName, players: tags.map(tagOf).join(" ") }).replace(/\s+/g, " ").trim();
    return { text, length: text.length, tags, tooLong: text.length > CHAT_LIMIT };
  };

  if (!template.includes("{players}") || names.length === 0) return [make([])];

  const out: ChatMessage[] = [];
  for (let i = 0; i < names.length; i += per) out.push(make(names.slice(i, i + per)));
  return out;
}