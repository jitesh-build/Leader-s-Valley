// client/src/Features/Settings/components/CopyMessageMenu.tsx
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Copy } from "lucide-react";
import { copyToClipboard } from "../../../lib/clipboard";
import { useLayoutContext } from "../../Layout/useLayoutContext";
import { fillTemplate, useSettings, type MessageKind, type MessagePreset, type MessageType } from "../settingsStore";

/** Clan chat messages are limited to about this many characters. */
const CHAT_LIMIT = 256;

interface Props {
  type: MessageType;
  kind: MessageKind;
  /** The players this preset applies to (it is told which preset, because each preset has its own rule). */
  playersFor: (preset: MessagePreset) => string[];
  label: string;
  tone?: "gold" | "amber";
}

/**
 * "Copy warning" / "Copy reminder" button for a page. Lists the presets saved in Settings for this place; picking one
 * fills {players} with the players that preset's rule applies to right now and copies the message for clan chat.
 */
export default function CopyMessageMenu({ type, kind, playersFor, label, tone = "gold" }: Props) {
  const [settings] = useSettings();
  const { showToast } = useLayoutContext();
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const presets = settings.messagePresets.filter((p) => p.type === type && p.kind === kind);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function copy(preset: MessagePreset) {
    setOpen(false);
    const names = playersFor(preset);
    if (preset.text.includes("{players}") && names.length === 0) {
      showToast(`Nobody matches “${preset.name}” right now`);
      return;
    }
    const text = fillTemplate(preset.text, { clan: settings.clanName, players: names.join(", ") });
    if (!(await copyToClipboard(text))) {
      showToast("Couldn't copy to the clipboard");
      return;
    }
    showToast(
      text.length > CHAT_LIMIT
        ? `Copied, but it's ${text.length} characters and clan chat takes about ${CHAT_LIMIT}. Trim it or send it in two parts, then tag the players yourself`
        : "Copied — paste it in clan chat, then tag the players yourself"
    );
  }

  if (presets.length === 0) return null;
  const color = tone === "amber" ? "text-amber-400" : "text-gold";

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        aria-haspopup={presets.length > 1 ? "menu" : undefined}
        aria-expanded={presets.length > 1 ? open : undefined}
        onClick={() => (presets.length === 1 && presets[0] ? void copy(presets[0]) : setOpen((v) => !v))}
        className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-bold transition hover:bg-white/10 ${color}`}
      >
        <Copy size={12} /> {label}
        {presets.length > 1 && <ChevronDown size={12} />}
      </button>
      {open && presets.length > 1 && (
        <ul role="menu" className="absolute right-0 top-full z-40 mt-1 min-w-[180px] overflow-hidden rounded-lg border border-line bg-card py-1 shadow-xl">
          {presets.map((p) => (
            <li key={p.id} role="none">
              <button type="button" role="menuitem" onClick={() => void copy(p)} className="block w-full px-3 py-2 text-left text-xs text-white/90 transition hover:bg-white/10">
                {p.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}