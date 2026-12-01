import { useRef, useState } from "react";
import { Copy, Info } from "lucide-react";
import { copyToClipboard } from "../../../lib/clipboard";
import { useLayoutContext } from "../../Layout/useLayoutContext";
import { MESSAGE_KINDS, fillTemplate, type MessageKind, type MessageTemplates as Templates } from "../settingsStore";
import { Field, ghostButton, inputClass, primaryButton } from "./ui";

export interface TemplateToken {
  token: string;
  hint: string;
  /** Example shown in the preview. */
  sample: string;
}

interface Props {
  /** What is saved now. */
  values: Templates;
  defaults: Templates;
  clanName: string;
  /** Hint shown inside the empty text box, per tab. */
  placeholders: Record<MessageKind, string>;
  /** Tokens that can be inserted, per tab (every tab can use {clan}). */
  tokens: Record<MessageKind, TemplateToken[]>;
  /** What the "Copy" button says it did. */
  copiedToast: string;
  onSave: (next: Templates) => void;
}

/** Clan chat messages are limited to about this many characters. */
const CHAT_LIMIT = 256;

/**
 * One tab per place a message is used (Clan War, CWL, Capital Hall, Other): edit the text, preview it,
 * copy it for clan chat. Used by both the Warnings and the Reminders sections of Settings.
 */
export default function MessageTemplates({ values, defaults, clanName, placeholders, tokens, copiedToast, onSave }: Props) {
  const { showToast } = useLayoutContext();
  const [drafts, setDrafts] = useState<Templates>(values);
  const [active, setActive] = useState<MessageKind>("war");
  const areaRef = useRef<HTMLTextAreaElement>(null);

  const draft = drafts[active];
  const activeTokens = tokens[active];
  const sampleVars: Record<string, string> = { clan: clanName };
  for (const t of activeTokens) sampleVars[t.token.slice(1, -1)] = t.sample;
  const preview = fillTemplate(draft, sampleVars);
  const hasPlayersToken = draft.includes("{players}");

  const changed = (k: MessageKind): boolean => drafts[k] !== values[k];
  const anyChanged = MESSAGE_KINDS.some((k) => changed(k.id));
  const anyEmpty = MESSAGE_KINDS.some((k) => drafts[k.id].trim().length === 0);

  function setDraft(text: string) {
    setDrafts((prev) => ({ ...prev, [active]: text }));
  }

  /** Puts the token where the cursor is. */
  function insert(token: string) {
    const el = areaRef.current;
    const start = el?.selectionStart ?? draft.length;
    const end = el?.selectionEnd ?? draft.length;
    setDraft(draft.slice(0, start) + token + draft.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  }

  async function copy() {
    showToast((await copyToClipboard(preview)) ? copiedToast : "Couldn't copy to the clipboard");
  }

  return (
    <div>
      <div role="tablist" aria-label="Where this message is used" className="flex flex-wrap gap-2">
        {MESSAGE_KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            role="tab"
            aria-selected={active === k.id}
            onClick={() => setActive(k.id)}
            className={`flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold transition ${
              active === k.id ? "border-gold/60 bg-gold/10 text-gold" : "border-line bg-panel text-muted2 hover:text-white"
            }`}
          >
            {k.label}
            {changed(k.id) && <span title="Unsaved changes" className="h-1.5 w-1.5 rounded-full bg-amber-400" />}
          </button>
        ))}
      </div>

      <div className="mt-4">
        <Field label="MESSAGE" error={draft.trim().length === 0 ? "Write a message, or use the default." : null}>
          <textarea ref={areaRef} value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={placeholders[active]} rows={4} className={inputClass} />
        </Field>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-[11px] text-muted">Insert:</span>
        {[{ token: "{clan}", hint: "your clan's name", sample: clanName }, ...activeTokens].map((t) => (
          <button
            key={t.token}
            type="button"
            title={t.hint}
            onClick={() => insert(t.token)}
            className="rounded border border-line px-2 py-1 font-mono text-[11px] text-gold transition hover:bg-gold/10"
          >
            {t.token}
          </button>
        ))}
      </div>

      <div className="mt-4 rounded-xl bg-panel p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="text-[10px] font-semibold tracking-[0.14em] text-muted">PREVIEW</div>
          <div className={`text-[11px] font-semibold ${preview.length > CHAT_LIMIT ? "text-amber-400" : "text-muted"}`}>
            {preview.length} / {CHAT_LIMIT}
          </div>
        </div>
        <p className="mt-2 whitespace-pre-wrap text-sm text-muted2">{preview || "—"}</p>
        {preview.length > CHAT_LIMIT && <p className="mt-2 text-[11px] text-amber-400">Clan chat only fits about {CHAT_LIMIT} characters, so a longer message may be cut off.</p>}
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/5 px-4 py-3 text-xs leading-relaxed text-amber-200/90">
        <Info size={15} className="mt-0.5 shrink-0" />
        <span>
          This site can't tag players in Clash of Clans for you. Copy the message, paste it into your clan chat, then <strong>tag the players yourself</strong>.
        </span>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        {hasPlayersToken ? (
          <span className="text-[11px] text-muted">{"{players}"} is filled in with real names by the “Copy reminder” button on the page.</span>
        ) : (
          <button type="button" onClick={() => void copy()} disabled={!preview.trim()} className={`${ghostButton} flex items-center gap-2`}>
            <Copy size={14} /> Copy message
          </button>
        )}
        <div className="ml-auto flex gap-2">
          <button type="button" onClick={() => setDraft(defaults[active])} disabled={draft === defaults[active]} className={ghostButton}>
            Use default
          </button>
          <button
            type="button"
            disabled={!anyChanged || anyEmpty}
            onClick={() => {
              onSave(drafts);
              showToast("Messages saved");
            }}
            className={primaryButton}
          >
            Save messages
          </button>
        </div>
      </div>
    </div>
  );
}