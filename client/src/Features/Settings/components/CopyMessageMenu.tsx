// client/src/Features/Settings/components/CopyMessageMenu.tsx
import { useEffect, useRef, useState } from "react";
import { ChevronDown, MessageSquareText } from "lucide-react";
import { useSettings, type MessageKind, type MessagePreset, type MessageType } from "../settingsStore";
import MessageComposer from "./MessageComposer";

interface Props {
  type: MessageType;
  kind: MessageKind;
  /** The players this preset applies to (each preset has its own rule), as plain names. */
  playersFor: (preset: MessagePreset) => string[];
  label: string;
  tone?: "gold" | "amber";
}

/**
 * "Copy warning" / "Copy reminder" button for a page. Lists the presets saved in Settings for this place; picking one
 * opens the composer with the real players for that preset's rule: edit the message, choose how many players per
 * message, then copy each message (clan chat takes 128 characters and 5 tags).
 */
export default function CopyMessageMenu({ type, kind, playersFor, label, tone = "gold" }: Props) {
  const [settings] = useSettings();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<{ preset: MessagePreset; names: string[] } | null>(null);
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

  function choose(preset: MessagePreset) {
    setOpen(false);
    setPicked({ preset, names: [...new Set(playersFor(preset))] });
  }

  if (presets.length === 0) return null;
  const color = tone === "amber" ? "text-amber-400" : "text-gold";

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        aria-haspopup={presets.length > 1 ? "menu" : undefined}
        aria-expanded={presets.length > 1 ? open : undefined}
        onClick={() => (presets.length === 1 && presets[0] ? choose(presets[0]) : setOpen((v) => !v))}
        className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-bold transition hover:bg-white/10 ${color}`}
      >
        <MessageSquareText size={12} /> {label}
        {presets.length > 1 && <ChevronDown size={12} />}
      </button>
      {open && presets.length > 1 && (
        <ul role="menu" className="absolute right-0 top-full z-40 mt-1 min-w-[180px] overflow-hidden rounded-lg border border-line bg-card py-1 shadow-xl">
          {presets.map((p) => (
            <li key={p.id} role="none">
              <button type="button" role="menuitem" onClick={() => choose(p)} className="block w-full px-3 py-2 text-left text-xs text-white/90 transition hover:bg-white/10">
                {p.name}
              </button>
            </li>
          ))}
        </ul>
      )}
      {picked && <MessageComposer key={picked.preset.id} preset={picked.preset} names={picked.names} onClose={() => setPicked(null)} />}
    </div>
  );
}