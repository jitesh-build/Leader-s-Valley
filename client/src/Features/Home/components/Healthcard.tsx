// client/src/Features/Home/components/Healthcard.tsx
import { useEffect, useRef, useState } from "react";
import { Check, MoreHorizontal } from "lucide-react";
import type { HealthView } from "../data/buildHome";
import { DEFAULT_HEALTH_MEASURES, HEALTH_MEASURE_IDS, useSettings } from "../../Settings/settingsStore";
import ProgressBar from "./Progressbar";

const R = 34;
const C = 2 * Math.PI * R;

export default function HealthCard({ health }: { health: HealthView }) {
  const { score, title, text, metrics, all } = health;
  const [settings, update] = useSettings();
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const enabled = settings.healthMeasures;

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

  const toggle = (id: string): void => update({ healthMeasures: enabled.includes(id) ? enabled.filter((x) => x !== id) : [...enabled, id] });
  // keep the menu in the same order as the server lists them
  const menu = [...all].sort((a, b) => HEALTH_MEASURE_IDS.indexOf(a.id as (typeof HEALTH_MEASURE_IDS)[number]) - HEALTH_MEASURE_IDS.indexOf(b.id as (typeof HEALTH_MEASURE_IDS)[number]));

  return (
    <section className="rounded-xl border border-line bg-card p-6">
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[11px] font-semibold tracking-[0.14em] text-gold-dim">READINESS</div>
          <h2 className="mt-2 font-display text-[26px] font-bold text-white">Clan health</h2>
        </div>

        <div ref={boxRef} className="relative">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label="Choose which measures count towards clan health"
            title="Choose measures"
            onClick={() => setOpen((v) => !v)}
            className="rounded-md p-1.5 text-muted transition hover:bg-white/10 hover:text-white"
          >
            <MoreHorizontal size={18} />
          </button>

          {open && (
            <div role="menu" aria-label="Clan health measures" className="absolute right-0 top-full z-40 mt-1 w-[330px] max-w-[85vw] rounded-xl border border-line bg-black p-2 shadow-2xl">
              <div className="px-3 pb-1 pt-2 text-[10px] font-semibold tracking-[0.14em] text-muted">CHOOSE WHAT COUNTS</div>
              <ul className="max-h-[360px] overflow-y-auto">
                {menu.map((m) => {
                  const on = enabled.includes(m.id);
                  return (
                    <li key={m.id} role="none">
                      <button
                        type="button"
                        role="menuitemcheckbox"
                        aria-checked={on}
                        onClick={() => toggle(m.id)}
                        className="flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left transition hover:bg-white/5"
                      >
                        <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${on ? "border-gold bg-gold text-[#1a1405]" : "border-line text-transparent"}`}>
                          <Check size={12} strokeWidth={3} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold text-white">{m.label}</span>
                          {m.description && <span className="block text-[11px] leading-snug text-muted">{m.description}</span>}
                        </span>
                        <span className="shrink-0 text-[11px] font-semibold text-muted2">{m.value !== null ? `${m.value}%` : "—"}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-1 flex items-center justify-between border-t border-line px-3 pb-1 pt-2 text-[11px]">
                <button type="button" onClick={() => update({ healthMeasures: menu.map((m) => m.id) })} className="font-semibold text-gold hover:brightness-110">
                  Select all
                </button>
                <button type="button" onClick={() => update({ healthMeasures: DEFAULT_HEALTH_MEASURES })} className="font-semibold text-muted2 hover:text-white">
                  Reset
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="mt-5 flex items-center gap-5 rounded-xl bg-panel p-4">
        <div className="relative h-[76px] w-[76px] shrink-0">
          <svg viewBox="0 0 80 80" className="-rotate-90" aria-hidden>
            <circle cx="40" cy="40" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="6" />
            {score !== null && (
              <circle cx="40" cy="40" r={R} fill="none" stroke="#d9a93f" strokeWidth="6" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - score / 100)} />
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-display text-xl font-bold leading-none text-white">{score ?? "—"}</span>
            <span className="text-[9px] text-muted">/ 100</span>
          </div>
        </div>
        <div>
          <div className="font-display text-lg font-bold text-white">{title}</div>
          <div className="text-xs text-muted">{text}</div>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-4">
        {metrics.map(({ id, label, value, detail }) => (
          <div key={id} title={detail} className="flex items-center gap-4 text-xs">
            <span className="w-[120px] shrink-0 text-muted2">{label}</span>
            <ProgressBar value={value ?? 0} className="flex-1" />
            <span className="w-9 text-right font-semibold text-white/80">{value !== null ? `${value}%` : "—"}</span>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[10px] text-muted">
        {metrics.length} of {all.length} measures count. Use the ⋯ menu to change them. Hover a row for details.
      </p>
    </section>
  );
}