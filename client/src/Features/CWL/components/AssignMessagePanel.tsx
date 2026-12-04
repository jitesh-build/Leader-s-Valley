// client/src/Features/CWL/components/AssignMessagePanel.tsx
import React, { useMemo, useRef, useState } from "react";
import { Check, Copy, RotateCcw } from "lucide-react";
import type { Slot } from "../types";
import { MESSAGE_LIMIT, SUGGESTED_TEMPLATE, buildAssignMessages, loadMessageSettings, saveMessageSettings } from "../lib/assignMessage";
import type { SlotOrder, StarFilter } from "../lib/assignMessage";
import { BTN_DARK, LABEL, PANEL } from "../lib/gameStyles";
import { OUTLINE, SOFT } from "../lib/outline";

const STAR_OPTIONS: { value: StarFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: 3, label: "3★" },
  { value: 2, label: "2★" },
  { value: 1, label: "1★" },
];
const ORDER_OPTIONS: { value: SlotOrder; label: string }[] = [
  { value: "normal", label: "Normal" },
  { value: "ascending", label: "Ascending" },
  { value: "descending", label: "Descending" },
];

const INSERTS = [
  { label: "Team base", text: "{team base}" },
  { label: "Enemy base", text: "{enemy base}" },
  { label: "Stars", text: "{star}" },
];

function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  return new Promise((resolve, reject) => {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy") ? resolve() : reject(new Error("copy failed"));
    } catch (e) {
      reject(e);
    } finally {
      ta.remove();
    }
  });
}

function Segmented<T extends string | number>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }): React.ReactElement {
  return (
    <div className="inline-flex overflow-hidden rounded-lg border-2 border-line">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={`px-3 py-1.5 text-xs font-bold transition ${value === o.value ? "bg-gold/80 text-black" : "bg-black/50 text-white/80 hover:bg-white/10"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Builds the "who attacks what" chat messages from the slots. Messages are cut so each stays within the 128-character chat limit. */
export default function AssignMessagePanel({ slots }: { slots: Slot[] }): React.ReactElement {
  const [settings, setSettings] = useState(loadMessageSettings);
  const [copied, setCopied] = useState<number | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  function update(patch: Partial<typeof settings>): void {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveMessageSettings(next);
      return next;
    });
  }

  function insert(text: string): void {
    const el = areaRef.current;
    const t = settings.template;
    const start = el?.selectionStart ?? t.length;
    const end = el?.selectionEnd ?? t.length;
    const next = (t.slice(0, start) + text + t.slice(end)).slice(0, MESSAGE_LIMIT);
    update({ template: next });
    window.setTimeout(() => {
      el?.focus();
      el?.setSelectionRange(start + text.length, start + text.length);
    }, 0);
  }

  /** Wraps the selected text (or an empty spot) in [ ] = the part that repeats for every slot. */
  function wrapRepeat(): void {
    const el = areaRef.current;
    const t = settings.template;
    const start = el?.selectionStart ?? t.length;
    const end = el?.selectionEnd ?? t.length;
    update({ template: (t.slice(0, start) + "[" + t.slice(start, end) + "]" + t.slice(end)).slice(0, MESSAGE_LIMIT) });
  }

  const result = useMemo(() => buildAssignMessages(slots, settings.template, settings.starFilter, settings.order), [slots, settings]);

  async function handleCopy(i: number, text: string): Promise<void> {
    try {
      await copyText(text);
      setCopied(i);
      window.setTimeout(() => setCopied((c) => (c === i ? null : c)), 1500);
    } catch {
      /* clipboard blocked: the text is selectable in the preview */
    }
  }

  return (
    <section className={`${PANEL} bg-black/80 p-5`} aria-label="Base assign message">
      <h2 className="text-lg font-extrabold text-white" style={OUTLINE}>
        Base assign message
      </h2>
      <p className="mt-1 text-xs text-white/65" style={SOFT}>
        Turns the slots into clan chat messages (max {MESSAGE_LIMIT} characters each). Copy them and paste in the game.
      </p>

      <div className="mt-4 flex items-end justify-between gap-3">
        <span className={LABEL}>YOUR MESSAGE</span>
        <span className={`text-[11px] font-bold tabular-nums ${settings.template.length >= MESSAGE_LIMIT ? "text-red-300" : "text-white/55"}`}>
          {settings.template.length}/{MESSAGE_LIMIT}
        </span>
      </div>
      <textarea
        ref={areaRef}
        value={settings.template}
        maxLength={MESSAGE_LIMIT}
        rows={2}
        onChange={(e) => update({ template: e.target.value })}
        className="mt-1 w-full resize-none rounded-lg border-2 border-line bg-black/60 px-3 py-2 text-sm font-semibold text-white [color-scheme:dark] focus:border-gold/60 focus:outline-none"
        spellCheck={false}
      />

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold text-white/60">Insert:</span>
        {INSERTS.map((i) => (
          <button key={i.label} type="button" onClick={() => insert(i.text)} className={`${BTN_DARK} px-3 py-1 text-xs`}>
            {i.label}
          </button>
        ))}
        <button type="button" onClick={wrapRepeat} className={`${BTN_DARK} px-3 py-1 text-xs`} title="Put [ ] around the part that should repeat for every slot">
          [ ] Repeat part
        </button>
        <button type="button" onClick={() => update({ template: SUGGESTED_TEMPLATE })} className={`${BTN_DARK} ml-auto flex items-center gap-1 px-3 py-1 text-xs`}>
          <RotateCcw size={12} strokeWidth={3} /> Suggested
        </button>
      </div>
      <p className="mt-2 text-[11px] leading-snug text-white/50" style={SOFT}>
        The part in [ ] is repeated for every slot; the rest is written once. Suggested: <span className="font-bold text-white/70">{SUGGESTED_TEMPLATE}</span> → "1 on 3, 2 on 5, aim for 3 stars". A multi-target slot shows its
        bases like 4/7/9.
      </p>

      <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3">
        <div>
          <span className={LABEL}>STARS</span>
          <div className="mt-1">
            <Segmented value={settings.starFilter} options={STAR_OPTIONS} onChange={(v) => update({ starFilter: v })} />
          </div>
        </div>
        <div>
          <span className={LABEL}>ORDER OF SLOTS</span>
          <div className="mt-1">
            <Segmented value={settings.order} options={ORDER_OPTIONS} onChange={(v) => update({ order: v })} />
          </div>
        </div>
      </div>

      <div className="mt-5 space-y-2">
        {result.error ? (
          <p className="text-sm font-bold text-red-300">{result.error}</p>
        ) : result.messages.length === 0 ? (
          <p className="text-sm text-white/65" style={SOFT}>
            Nothing to announce yet — fill in slots (team base + enemy target){settings.starFilter !== "all" ? ` that need ${settings.starFilter} star${settings.starFilter === 1 ? "" : "s"}` : ""}.
          </p>
        ) : (
          result.messages.map((m, i) => (
            <div key={i} className={`flex items-start gap-3 rounded-lg border-2 bg-black/50 p-3 ${m.tooLong ? "border-red-400/70" : "border-line"}`}>
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm font-semibold text-white">{m.text}</p>
                <p className={`mt-1 text-[11px] font-bold tabular-nums ${m.tooLong ? "text-red-300" : "text-white/50"}`}>
                  {m.text.length}/{MESSAGE_LIMIT}
                  {m.tooLong ? " — too long, shorten your message" : ""}
                  {m.star ? ` · ${m.star}★` : ""} · {m.slotCount} slot{m.slotCount === 1 ? "" : "s"}
                </p>
              </div>
              <button type="button" disabled={m.tooLong} onClick={() => void handleCopy(i, m.text)} className={`${BTN_DARK} flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-xs disabled:opacity-50`}>
                {copied === i ? <Check size={14} strokeWidth={3} /> : <Copy size={14} strokeWidth={2.5} />}
                {copied === i ? "Copied" : "Copy"}
              </button>
            </div>
          ))
        )}
        {!result.error && result.notReady > 0 && (
          <p className="text-[11px] text-white/50" style={SOFT}>
            {result.notReady} slot{result.notReady === 1 ? " isn't" : "s aren't"} filled in yet, so {result.notReady === 1 ? "it's" : "they're"} not in the message.
          </p>
        )}
        {result.messages.length > 1 && <p className="text-[11px] text-white/50" style={SOFT}>Split into {result.messages.length} messages to stay under {MESSAGE_LIMIT} characters — send them in order.</p>}
      </div>
    </section>
  );
}