// client/src/Features/Settings/components/MessageComposer.tsx
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, Info, X } from "lucide-react";
import { copyToClipboard } from "../../../lib/clipboard";
import { useLayoutContext } from "../../Layout/useLayoutContext";
import { CHAT_LIMIT, MAX_TAGS, buildMessages } from "../chatMessages";
import { useSettings, type MessagePreset } from "../settingsStore";

interface Props {
  preset: MessagePreset;
  /** The players this message is about right now (real names, from the page). */
  names: string[];
  onClose: () => void;
}

const FIELD = "rounded-lg border border-line bg-black/40 px-3 py-2 text-sm text-white [color-scheme:dark] focus:border-gold/50 focus:outline-none";

/**
 * Write a clan chat message, tag the players and copy it. Clan chat takes 128 characters (the @tags count)
 * and 5 tags per message, so the real message is shown with the real names, split into as many messages as
 * needed, each with its own character count and Copy button.
 */
export default function MessageComposer({ preset, names, onClose }: Props) {
  const [settings, update] = useSettings();
  const { showToast } = useLayoutContext();
  const [text, setText] = useState(preset.text);
  const [per, setPer] = useState(preset.perMessage);
  const [skipped, setSkipped] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState<number | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const chosen = useMemo(() => names.filter((n) => !skipped.has(n)), [names, skipped]);
  const messages = useMemo(() => buildMessages(text, settings.clanName, chosen, per), [text, settings.clanName, chosen, per]);
  const longest = Math.max(...messages.map((m) => m.length));
  const usesPlayers = text.includes("{players}");
  const changedFromPreset = text !== preset.text || per !== preset.perMessage;

  function insert(token: string) {
    const el = areaRef.current;
    const start = el?.selectionStart ?? text.length;
    const end = el?.selectionEnd ?? text.length;
    setText(text.slice(0, start) + token + text.slice(end));
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  }

  function toggle(name: string) {
    setSkipped((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  }

  async function copy(index: number, value: string) {
    if (await copyToClipboard(value)) {
      setCopied(index);
      setTimeout(() => setCopied((c) => (c === index ? null : c)), 1800);
    } else {
      showToast("Couldn't copy to the clipboard");
    }
  }

  function saveToPreset() {
    update({ messagePresets: settings.messagePresets.map((p) => (p.id === preset.id ? { ...p, text, perMessage: per } : p)) });
    showToast("Saved to the preset");
  }

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-black/65 p-4 sm:items-center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label="Clan chat message" className="w-full max-w-2xl rounded-xl border border-line bg-card p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-[11px] font-semibold tracking-[0.14em] text-gold-dim">CLAN CHAT MESSAGE</div>
            <h2 className="mt-1 font-display text-2xl font-bold text-white">{preset.name}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1.5 text-muted transition hover:bg-white/10 hover:text-white">
            <X size={18} />
          </button>
        </div>

        {names.length > 0 && (
          <div className="mt-4">
            <div className="text-[10px] font-semibold tracking-[0.14em] text-muted">
              PLAYERS ({chosen.length} of {names.length}) — click a name to leave it out
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {names.map((n) => {
                const off = skipped.has(n);
                return (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={!off}
                    onClick={() => toggle(n)}
                    className={`rounded-full border px-2.5 py-1 text-xs font-semibold transition ${off ? "border-line text-muted line-through" : "border-gold/50 bg-gold/10 text-gold"}`}
                  >
                    @{n}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <label className="mt-5 block">
          <span className="mb-1.5 block text-[10px] font-semibold tracking-[0.14em] text-muted">MESSAGE</span>
          <textarea ref={areaRef} value={text} onChange={(e) => setText(e.target.value)} rows={3} className={`${FIELD} w-full`} />
        </label>

        <div className="mt-3 flex flex-wrap items-center gap-3">
          <span className="text-[11px] text-muted">Insert:</span>
          <button type="button" onClick={() => insert("{players}")} className="rounded border border-line px-2 py-1 font-mono text-[11px] text-gold transition hover:bg-gold/10">
            {"{players}"}
          </button>
          <button type="button" onClick={() => insert("{clan}")} className="rounded border border-line px-2 py-1 font-mono text-[11px] text-gold transition hover:bg-gold/10">
            {"{clan}"}
          </button>
          <label className="ml-auto flex items-center gap-2 text-xs text-muted2">
            Players per message
            <select value={per} onChange={(e) => setPer(Number(e.target.value))} className={`${FIELD} py-1`}>
              {Array.from({ length: MAX_TAGS }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-5 flex items-center justify-between">
          <div className="text-[10px] font-semibold tracking-[0.14em] text-muted">
            {messages.length > 1 ? `${messages.length} MESSAGES TO SEND` : "MESSAGE TO SEND"}
          </div>
          <div className={`text-[11px] font-semibold ${longest > CHAT_LIMIT ? "text-red-400" : "text-muted"}`}>
            {messages.length > 1 ? "longest: " : ""}
            {longest} / {CHAT_LIMIT}
          </div>
        </div>

        <ul className="mt-2 space-y-2.5">
          {messages.map((m, i) => (
            <li key={i} className={`rounded-xl border p-3 ${m.tooLong ? "border-red-500/50 bg-red-950/20" : "border-line bg-panel"}`}>
              <div className="flex items-center justify-between gap-3 text-[11px]">
                <span className="font-semibold text-muted2">{messages.length > 1 ? `Message ${i + 1} of ${messages.length}` : "Message"}</span>
                <span className={`font-semibold ${m.tooLong ? "text-red-400" : "text-muted"}`}>
                  {m.length} / {CHAT_LIMIT}
                </span>
              </div>
              <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-white">{m.text || "—"}</p>
              <div className="mt-2.5 flex items-center justify-between gap-3">
                <span className="text-[11px] text-red-300">{m.tooLong ? "Too long for clan chat — shorten the message or tag fewer players." : ""}</span>
                <button
                  type="button"
                  disabled={m.tooLong || !m.text}
                  onClick={() => void copy(i, m.text)}
                  className="flex shrink-0 items-center gap-1.5 rounded-lg bg-gradient-to-b from-gold-soft to-gold px-3.5 py-1.5 text-xs font-bold text-[#1a1405] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {copied === i ? <Check size={13} /> : <Copy size={13} />}
                  {copied === i ? "Copied" : "Copy"}
                </button>
              </div>
            </li>
          ))}
        </ul>

        {!usesPlayers && names.length > 0 && (
          <p className="mt-3 flex items-start gap-2 text-xs text-amber-200/90">
            <Info size={14} className="mt-0.5 shrink-0" />
            <span>
              Your message has no <span className="font-mono">{"{players}"}</span>, so nobody is tagged. Insert it to tag them.
            </span>
          </p>
        )}
        {usesPlayers && names.length === 0 && (
          <p className="mt-3 flex items-start gap-2 text-xs text-amber-200/90">
            <Info size={14} className="mt-0.5 shrink-0" />
            <span>Nobody matches this rule right now, so there is nobody to tag.</span>
          </p>
        )}

        <div className="mt-5 flex items-center justify-between gap-3 border-t border-line pt-4">
          <span className="text-[11px] text-muted">Paste each message into clan chat. Tags are typed as @name.</span>
          <button type="button" onClick={saveToPreset} disabled={!changedFromPreset || !text.trim()} className="shrink-0 rounded-lg border border-line px-3 py-1.5 text-xs font-semibold text-muted2 transition hover:text-white disabled:opacity-40">
            Save to preset
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}