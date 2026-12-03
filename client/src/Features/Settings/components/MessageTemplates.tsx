// client/src/Features/Settings/components/MessageTemplates.tsx
import { useRef, useState } from "react";
import { Copy, Info, Plus, Trash2 } from "lucide-react";
import { copyToClipboard } from "../../../lib/clipboard";
import { useRules } from "../../ClanWars/hooks/useRules";
import { useLayoutContext } from "../../Layout/useLayoutContext";
import { CHAT_LIMIT, MAX_TAGS, buildMessages } from "../chatMessages";
import { PLAYERS_SUPPORTED, SAMPLE_NAMES, ruleOptions } from "../messageRules";
import {
  DEFAULT_PRESETS,
  MESSAGE_KINDS,
  defaultPresetId,
  isDefaultPreset,
  useSettings,
  type MessageKind,
  type MessagePreset,
  type MessageType,
} from "../settingsStore";
import { Field, ghostButton, inputClass, primaryButton } from "./ui";

const newId = (): string => `preset-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

interface EditorProps {
  type: MessageType;
  kind: MessageKind;
  preset: MessagePreset;
  clanName: string;
  rules: { id: string; title: string }[];
  /** Names already used by the other presets of this place. */
  takenNames: string[];
  onSave: (patch: Pick<MessagePreset, "name" | "text" | "ruleId" | "perMessage">) => void;
  onSaveAsNew: (draft: Pick<MessagePreset, "name" | "text" | "ruleId" | "perMessage">) => void;
  onDelete: () => void;
}

function PresetEditor({ type, kind, preset, clanName, rules, takenNames, onSave, onSaveAsNew, onDelete }: EditorProps) {
  const { showToast } = useLayoutContext();
  const [name, setName] = useState(preset.name);
  const [text, setText] = useState(preset.text);
  const [ruleId, setRuleId] = useState(preset.ruleId);
  const [per, setPer] = useState(preset.perMessage);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  const isDefault = isDefaultPreset(preset);
  const supported = PLAYERS_SUPPORTED[kind];
  const options = ruleOptions(type, kind, rules);
  // a war rule that was deleted since: keep it visible so the choice isn't silently lost
  const selectOptions = options.some((o) => o.id === ruleId) ? options : [...options, { id: ruleId, label: "(rule no longer exists)" }];

  const fallback = DEFAULT_PRESETS.find((d) => d.id === defaultPresetId(type, kind));
  // the first message with example names (the pages build the real ones, with the real players)
  const sample = buildMessages(text, clanName, SAMPLE_NAMES.slice(0, per), per)[0];
  const preview = sample?.text ?? "";
  const hasPlayers = text.includes("{players}");
  const changed = name !== preset.name || text !== preset.text || ruleId !== preset.ruleId || per !== preset.perMessage;
  const cleanName = name.trim() || "My preset";
  const draft = { name: cleanName, text, ruleId, perMessage: per };

  /** Puts the token where the cursor is. */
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

  function uniqueName(base: string): string {
    if (!takenNames.includes(base)) return base;
    let n = 2;
    while (takenNames.includes(`${base} ${n}`)) n += 1;
    return `${base} ${n}`;
  }

  return (
    <div className="mt-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="PRESET NAME">
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} disabled={isDefault} className={`${inputClass} disabled:opacity-60`} />
        </Field>
        <Field label={type === "warning" ? "WARN PLAYERS WHO…" : "REMIND PLAYERS WHO…"}>
          <select value={ruleId} onChange={(e) => setRuleId(e.target.value)} disabled={selectOptions.length < 2} className={`${inputClass} disabled:opacity-60`}>
            {selectOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="mt-4">
        <Field label="MESSAGE" error={text.trim().length === 0 ? "Write a message, or use the default." : null}>
          <textarea ref={areaRef} value={text} onChange={(e) => setText(e.target.value)} rows={4} className={inputClass} />
        </Field>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-[11px] text-muted">Insert:</span>
        <button type="button" title="Your clan's name" onClick={() => insert("{clan}")} className="rounded border border-line px-2 py-1 font-mono text-[11px] text-gold transition hover:bg-gold/10">
          {"{clan}"}
        </button>
        <button
          type="button"
          disabled={!supported}
          title={supported ? "The players this message applies to" : "Not available here — see the note below"}
          onClick={() => insert("{players}")}
          className="rounded border border-line px-2 py-1 font-mono text-[11px] text-gold transition hover:bg-gold/10 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
        >
          {"{players}"}
        </button>
        {supported && (
          <label className="ml-auto flex items-center gap-2 text-[11px] text-muted">
            Players per message
            <select value={per} onChange={(e) => setPer(Number(e.target.value))} className={`${inputClass} w-auto py-1`}>
              {Array.from({ length: MAX_TAGS }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="mt-4 rounded-xl bg-panel p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="text-[10px] font-semibold tracking-[0.14em] text-muted">PREVIEW{hasPlayers ? ` (example names, ${per} per message)` : ""}</div>
          <div className={`text-[11px] font-semibold ${preview.length > CHAT_LIMIT ? "text-red-400" : "text-muted"}`}>
            {preview.length} / {CHAT_LIMIT}
          </div>
        </div>
        <p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted2">{preview || "—"}</p>
        {preview.length > CHAT_LIMIT && <p className="mt-2 text-[11px] text-red-400">Clan chat takes {CHAT_LIMIT} characters including the @tags. Shorten the message or tag fewer players per message.</p>}
      </div>

      <div className="mt-4 space-y-2 rounded-xl border border-amber-500/25 bg-amber-500/5 px-4 py-3 text-xs leading-relaxed text-amber-200/90">
        <div className="flex items-start gap-2">
          <Info size={15} className="mt-0.5 shrink-0" />
          <span>
            {supported ? (
              <>
                You can still insert <span className="font-mono">{"{players}"}</span> here to see how the message will look. On the page it becomes the real players for the rule you picked, tagged
                as <span className="font-mono">@name</span> — {kind === "war" ? "from the Rule breakers panel on the Clan War page" : kind === "cwl" ? "from the Rule breakers panel on the CWL page" : "from the Raiders list on Capital Hall"}.
                Clan chat takes {CHAT_LIMIT} characters and {MAX_TAGS} tags per message, so with more players you get several messages, each with its own Copy button.
              </>
            ) : (
              <>
                The site has no live list of players for this message, so there is nothing to put in <span className="font-mono">{"{players}"}</span> here. Write the message and name the
                players yourself.
              </>
            )}
          </span>
        </div>
        <div className="flex items-start gap-2">
          <Info size={15} className="mt-0.5 shrink-0 opacity-0" />
          <span>
            Tags are written as <span className="font-mono">@playername</span>. Paste each message into your clan chat.
          </span>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {!hasPlayers && (
            <button
              type="button"
              onClick={async () => showToast((await copyToClipboard(preview)) ? "Message copied — paste it in clan chat" : "Couldn't copy to the clipboard")}
              disabled={!preview.trim()}
              className={`${ghostButton} flex items-center gap-2`}
            >
              <Copy size={14} /> Copy message
            </button>
          )}
          {isDefault && fallback && (
            <button
              type="button"
              disabled={text === fallback.text && ruleId === fallback.ruleId && per === fallback.perMessage}
              onClick={() => {
                setText(fallback.text);
                setRuleId(fallback.ruleId);
                setPer(fallback.perMessage);
              }}
              className={ghostButton}
            >
              Reset to original
            </button>
          )}
          {!isDefault && (
            <button type="button" onClick={onDelete} className={`${ghostButton} flex items-center gap-2 text-red-300 hover:text-red-200`}>
              <Trash2 size={14} /> Delete preset
            </button>
          )}
        </div>
        <div className="ml-auto flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!text.trim()}
            onClick={() => onSaveAsNew({ ...draft, name: uniqueName(isDefault || cleanName === preset.name ? (cleanName === "Default" ? "My preset" : `${cleanName} copy`) : cleanName) })}
            className={ghostButton}
          >
            Save as new preset
          </button>
          <button type="button" disabled={!changed || !text.trim()} onClick={() => onSave(draft)} className={primaryButton}>
            Save changes
          </button>
        </div>
      </div>
    </div>
  );
}

interface Props {
  type: MessageType;
}

/**
 * Warning / reminder messages. One tab per place (Clan War, CWL, Capital Hall, Other); each place has a
 * default message plus any presets the leader saves. A preset is a message tied to the rule it is for,
 * and the "Copy" buttons on the Clan War and Capital Hall pages offer them.
 */
export default function MessageTemplates({ type }: Props) {
  const [settings, update] = useSettings();
  const { rules } = useRules();
  const [kind, setKind] = useState<MessageKind>("war");
  const [selectedId, setSelectedId] = useState<string>(defaultPresetId(type, "war"));
  const { showToast } = useLayoutContext();

  const presets = settings.messagePresets.filter((p) => p.type === type && p.kind === kind);
  const selected = presets.find((p) => p.id === selectedId) ?? presets[0];

  const store = (next: MessagePreset[]): void => update({ messagePresets: next });

  function pickKind(k: MessageKind) {
    setKind(k);
    setSelectedId(defaultPresetId(type, k));
  }

  function addPreset() {
    const base = presets[0];
    if (!base) return;
    const names = presets.map((p) => p.name);
    let n = 1;
    while (names.includes(`New preset${n > 1 ? ` ${n}` : ""}`)) n += 1;
    const created: MessagePreset = { id: newId(), type, kind, name: `New preset${n > 1 ? ` ${n}` : ""}`, text: base.text, ruleId: base.ruleId, perMessage: base.perMessage };
    store([...settings.messagePresets, created]);
    setSelectedId(created.id);
  }

  return (
    <div>
      <div role="tablist" aria-label="Where this message is used" className="flex flex-wrap gap-2">
        {MESSAGE_KINDS.map((k) => (
          <button
            key={k.id}
            type="button"
            role="tab"
            aria-selected={kind === k.id}
            onClick={() => pickKind(k.id)}
            className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition ${kind === k.id ? "border-gold/60 bg-gold/10 text-gold" : "border-line bg-panel text-muted2 hover:text-white"}`}
          >
            {k.label}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-[11px] text-muted">Presets:</span>
        {presets.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={selected?.id === p.id}
            onClick={() => setSelectedId(p.id)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${selected?.id === p.id ? "border-gold/60 bg-gold/10 text-gold" : "border-line text-muted2 hover:text-white"}`}
          >
            {p.name}
          </button>
        ))}
        <button type="button" onClick={addPreset} className="flex items-center gap-1 rounded-full border border-dashed border-line px-3 py-1 text-xs font-semibold text-muted2 transition hover:border-gold/40 hover:text-gold">
          <Plus size={12} /> New preset
        </button>
      </div>

      {selected && (
        <PresetEditor
          key={selected.id}
          type={type}
          kind={kind}
          preset={selected}
          clanName={settings.clanName}
          rules={rules}
          takenNames={presets.filter((p) => p.id !== selected.id).map((p) => p.name)}
          onSave={(patch) => {
            store(settings.messagePresets.map((p) => (p.id === selected.id ? { ...p, ...patch } : p)));
            showToast("Preset saved");
          }}
          onSaveAsNew={(draft) => {
            const created: MessagePreset = { id: newId(), type, kind, ...draft };
            store([...settings.messagePresets, created]);
            setSelectedId(created.id);
            showToast("Saved as a new preset");
          }}
          onDelete={() => {
            store(settings.messagePresets.filter((p) => p.id !== selected.id));
            setSelectedId(defaultPresetId(type, kind));
            showToast("Preset deleted");
          }}
        />
      )}
    </div>
  );
}