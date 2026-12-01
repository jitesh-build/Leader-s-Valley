// client/src/Features/ClanWars/ClanWarPage.tsx
// import { useEffect, useMemo, useState } from "react";
// import { Info, RefreshCw } from "lucide-react";
// import { useClanTag } from "../../lib/useClanTag";
// import ClanTagForm from "./components/ClanTagForm";
// import { RuleBreakersButton, RulesButton } from "./components/PanelButtons";
// import RuleEditor from "./components/RuleEditor";
// import RulesPanel from "./components/RulesPanel";
// import Scoreboard from "./components/Scoreboard";
// import StatusCard from "./components/StatusCard";
// import ViolationsPanel from "./components/ViolationPanel";
// import WarMap from "./components/WarMap";
// import { useLiveWar, type WarSource } from "./hooks/useLiveWar";
// import { useNow } from "./hooks/useNow";
// import { useRules } from "./hooks/useRules";
// import { useWarData } from "./hooks/useWarData";
// import { evaluateRules } from "./rules/engine";
// import { phaseOfWar, rulePhase } from "./rules/phase";
// import type { Assignments, Rule } from "./rules/types";

// /**
//  * Height the page has with a 15v15 war — the size the background was tuned on.
//  * Smaller wars make a shorter page, so instead of re-scaling the picture to fit
//  * we keep this scale and just hide the bottom of it. Taller pages stretch it
//  * exactly like before. If the look drifts, open a 15v15 war in the browser dev
//  * tools, read the page's height, and put that number here.
//  */
// const BG_REF_HEIGHT = 2400;

// /** Live wars have no assignments yet (they come from the CWL base assigner), so the "assigned base" rule stays quiet. */
// const NO_ASSIGNMENTS: Assignments = {};

// const SOURCE_KEY = "clanwar-source-v1";

// function loadSource(): WarSource {
//   try {
//     return localStorage.getItem(SOURCE_KEY) === "cwl" ? "cwl" : "war";
//   } catch {
//     return "war";
//   }
// }

// const SOURCES: { id: WarSource; label: string }[] = [
//   { id: "war", label: "Clan war" },
//   { id: "cwl", label: "CWL round" },
// ];

// const chipButton =
//   "rounded-md px-2 py-1 text-xs font-semibold text-white/70 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/70";

// export default function ClanWarPage() {
//   const { clanTag, setClanTag } = useClanTag();
//   const [source, setSource] = useState<WarSource>(loadSource);
//   const [demo, setDemo] = useState(false);
//   const [changingClan, setChangingClan] = useState(false);

//   useEffect(() => {
//     try {
//       localStorage.setItem(SOURCE_KEY, source);
//     } catch {
//       /* storage unavailable — the choice just won't be remembered */
//     }
//   }, [source]);

//   const sample = useWarData();
//   const live = useLiveWar({ clanTag: demo ? null : clanTag, source });

//   const war = demo ? sample.war : live.war;
//   const assignments = demo ? sample.assignments : NO_ASSIGNMENTS;

//   const { rules, saveRule, toggleRule, deleteRule } = useRules();
//   // Re-check once a minute so "at risk" warnings kick in as the timer runs down.
//   const now = useNow(60_000);

//   // `null` = closed, `{ rule: null }` = adding, `{ rule }` = editing
//   const [editor, setEditor] = useState<{ rule: Rule | null } | null>(null);
//   const [showBreakers, setShowBreakers] = useState(false);
//   const [showRules, setShowRules] = useState(false);

//   // Which player's rule breaks to jump to inside the rule breakers panel.
//   // `nonce` makes clicking the same player twice play the highlight again.
//   const [focus, setFocus] = useState<{ tag: string; nonce: number } | null>(null);

//   // Forget the target whenever the panel closes, so opening it later doesn't jump anywhere.
//   useEffect(() => {
//     if (!showBreakers) setFocus(null);
//   }, [showBreakers]);

//   function showRuleBreaksFor(tag: string) {
//     setShowBreakers(true);
//     setFocus({ tag, nonce: Date.now() });
//   }

//   // Esc closes the floating panels (the rule editor handles its own Esc).
//   useEffect(() => {
//     const onKey = (e: KeyboardEvent) => {
//       if (e.key !== "Escape" || editor) return;
//       setShowBreakers(false);
//       setShowRules(false);
//     };
//     window.addEventListener("keydown", onKey);
//     return () => window.removeEventListener("keydown", onKey);
//   }, [editor]);

//   const violations = useMemo(
//     () => (war ? evaluateRules(war, rules, { now, assignments }) : []),
//     [war, rules, now, assignments]
//   );

//   const countByRule = useMemo(() => {
//     const counts: Record<string, number> = {};
//     for (const v of violations) counts[v.ruleId] = (counts[v.ruleId] ?? 0) + 1;
//     return counts;
//   }, [violations]);

//   const { violatedMembers, atRiskMembers } = useMemo(() => {
//     const violated = new Set<string>();
//     const risk = new Set<string>();
//     for (const v of violations) (v.status === "violated" ? violated : risk).add(v.memberTag);
//     for (const tag of violated) risk.delete(tag);
//     return { violatedMembers: violated.size, atRiskMembers: risk.size };
//   }, [violations]);

//   // Which rules are being checked right now: preparation-day rules on prep day, battle-day rules after that.
//   const activePhase = war ? phaseOfWar(war.state) : null;
//   const activeRuleCount = rules.filter(
//     (r) => r.enabled && r.type !== "manual" && (activePhase === null || rulePhase(r) === activePhase)
//   ).length;

//   const showClanForm = !demo && (clanTag === null || changingClan);
//   const lastUpdated = live.updatedAt?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

//   function saveClan(tag: string) {
//     setClanTag(tag);
//     setChangingClan(false);
//   }

//   /** What to show in the middle of the page when there is no war to draw. */
//   function renderNoWar() {
//     if (live.loading) {
//       return <StatusCard tone="loading" title="Loading your war…">Asking Clash of Clans for the latest. The first load can take a few seconds.</StatusCard>;
//     }
//     const retry = (
//       <button type="button" onClick={live.refresh} className="rounded-lg border border-line bg-black/40 px-3 py-1.5 text-xs font-bold text-white hover:border-gold/40">
//         Try again
//       </button>
//     );
//     if (live.error) {
//       return (
//         <StatusCard tone="error" title="Couldn't load the war" action={retry}>
//           <p>{live.error.message}</p>
//           {live.error.status === 403 && <p className="mt-1.5 text-white/60">A leader can make it public in the game: Clan settings → War log → Public.</p>}
//           {live.error.status === 404 && <p className="mt-1.5 text-white/60">Check the clan tag with “Change”.</p>}
//           {live.error.status === 503 && <p className="mt-1.5 text-white/60">The server may not have its Clash of Clans key set up yet.</p>}
//         </StatusCard>
//       );
//     }
//     if (source === "cwl") {
//       return (
//         <StatusCard tone="info" title={live.cwl?.round ? "Couldn't find your war in this round" : "No CWL round yet"} action={retry}>
//           {live.cwl?.round
//             ? `Round ${live.cwl.round} has started, but ${clanTag ?? "your clan"} isn't listed in any of its wars.`
//             : `${clanTag ?? "Your clan"} isn't in a Clan War League right now, or the first round hasn't started.`}
//         </StatusCard>
//       );
//     }
//     return (
//       <StatusCard tone="info" title="Not in a war right now" action={retry}>
//         {clanTag ?? "Your clan"} has no clan war in preparation or battle. If your clan is in the Clan War League, switch to “CWL round” above.
//       </StatusCard>
//     );
//   }

//   return (
//     <div className="relative isolate min-h-full px-12 pb-10 pt-10">
//       {/* Background. Not on the page itself because `overflow-hidden` on an ancestor would break the
//           pinned buttons — this separate clip box only hides the bottom of the picture. */}
//       <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
//         <div
//           className="absolute inset-x-0 top-0 h-full bg-[url('/cw_bg.png')] bg-cover bg-center bg-no-repeat"
//           style={{ minHeight: BG_REF_HEIGHT }}
//         />
//       </div>

//       {/* Clan rules button + overlay: pinned to the middle-right of the screen while you scroll */}
//       <div className="pointer-events-none sticky top-1/2 z-30 h-0">
//         <div className="absolute right-0 top-0 -translate-y-1/2">
//           <RulesButton open={showRules} onClick={() => setShowRules((v) => !v)} />
//         </div>
//         {showRules && (
//           <div className="pointer-events-auto absolute right-[84px] top-0 -translate-y-1/2">
//             <RulesPanel
//               rules={rules}
//               countByRule={countByRule}
//               activePhase={activePhase}
//               onAdd={() => setEditor({ rule: null })}
//               onEdit={(rule) => setEditor({ rule })}
//               onToggle={toggleRule}
//               onDelete={deleteRule}
//               onClose={() => setShowRules(false)}
//             />
//           </div>
//         )}
//       </div>

//       <div className="flex flex-wrap items-end justify-between gap-4">
//         <div>
//           <div className="text-[11px] font-semibold tracking-[0.16em] text-gold-dim">CLAN WAR</div>
//           <h1 className="mt-5 font-display text-[40px] font-bold leading-none text-white">War room</h1>
//           <p className="mt-3 text-sm text-muted">Track the battle and let the rules catch the rule breakers for you.</p>
//         </div>

//         <div className="mb-1 flex flex-wrap items-center gap-2">
//           {demo ? (
//             <div className="flex items-center gap-2 rounded-lg border border-line bg-card px-4 py-2.5 text-xs text-muted2">
//               <Info size={14} className="text-gold" />
//               Sample data — not your clan
//               <button type="button" onClick={() => setDemo(false)} className={`${chipButton} text-gold`}>
//                 Use my clan
//               </button>
//             </div>
//           ) : (
//             clanTag !== null &&
//             !changingClan && (
//               <div className="flex items-center gap-1 rounded-lg border border-line bg-black/50 py-1.5 pl-3 pr-1.5 text-xs backdrop-blur-sm">
//                 <span className="font-bold text-white">{clanTag}</span>
//                 <button type="button" onClick={() => setChangingClan(true)} className={chipButton}>
//                   Change
//                 </button>
//                 <button
//                   type="button"
//                   onClick={live.refresh}
//                   disabled={live.refreshing || live.loading}
//                   aria-label="Refresh war"
//                   title={lastUpdated ? `Updated ${lastUpdated}` : "Refresh"}
//                   className={`${chipButton} flex items-center gap-1.5 disabled:opacity-60`}
//                 >
//                   <RefreshCw size={13} className={live.refreshing || live.loading ? "animate-spin" : ""} />
//                   {lastUpdated ?? "Refresh"}
//                 </button>
//               </div>
//             )
//           )}
//         </div>
//       </div>

//       {/* Regular war or CWL round */}
//       {!demo && clanTag !== null && !changingClan && (
//         <div role="group" aria-label="War type" className="mt-6 flex gap-2">
//           {SOURCES.map((s) => (
//             <button
//               key={s.id}
//               type="button"
//               aria-pressed={source === s.id}
//               onClick={() => setSource(s.id)}
//               className={`rounded-lg border px-3.5 py-1.5 text-xs font-bold transition ${
//                 source === s.id ? "border-gold/60 bg-gold/10 text-gold" : "border-line bg-black/40 text-white/70 hover:border-gold/30 hover:text-white"
//               }`}
//             >
//               {s.label}
//               {s.id === "cwl" && live.cwl?.round && source === "cwl" ? ` · round ${live.cwl.round}` : ""}
//             </button>
//           ))}
//         </div>
//       )}

//       <div className="mt-9 space-y-5">
//         {showClanForm ? (
//           <ClanTagForm
//             initial={clanTag ?? ""}
//             onSave={saveClan}
//             onCancel={clanTag !== null ? () => setChangingClan(false) : undefined}
//             onDemo={clanTag === null ? () => setDemo(true) : undefined}
//           />
//         ) : war ? (
//           <>
//             {!demo && live.error && (
//               <p className="text-center text-xs font-semibold text-amber-400" style={{ textShadow: "0 1px 2px #000" }}>
//                 Couldn't refresh just now — showing the last data we got.
//               </p>
//             )}
//             <Scoreboard war={war} violatedMembers={violatedMembers} atRiskMembers={atRiskMembers} />
//             <WarMap war={war} violations={violations} onShowRuleBreaks={showRuleBreaksFor} />
//           </>
//         ) : (
//           renderNoWar()
//         )}
//       </div>

//       {/* Rule breakers button + overlay: pinned to the bottom-left of the screen while you scroll */}
//       <div className="pointer-events-none sticky bottom-6 z-30 h-0">
//         <div className="absolute bottom-0 left-0">
//           <RuleBreakersButton
//             open={showBreakers}
//             onClick={() => setShowBreakers((v) => !v)}
//             count={violatedMembers > 0 ? violatedMembers : atRiskMembers}
//             tone={violatedMembers > 0 ? "red" : "amber"}
//           />
//         </div>
//         {showBreakers && (
//           <div className="pointer-events-auto absolute bottom-0 left-[92px]">
//             <ViolationsPanel violations={violations} activeRuleCount={activeRuleCount} onClose={() => setShowBreakers(false)} focus={focus} />
//           </div>
//         )}
//       </div>

//       {editor && (
//         <RuleEditor
//           // key forces a fresh form every time it's opened for a different rule
//           key={editor.rule?.id ?? "new"}
//           initial={editor.rule}
//           onSave={(rule) => {
//             saveRule(rule);
//             setEditor(null);
//           }}
//           onClose={() => setEditor(null)}
//         />
//       )}
//     </div>
//   );
// }

import { useEffect, useMemo, useState } from "react";
import { Info, RefreshCw } from "lucide-react";
import { useClanTag } from "../../lib/useClanTag";
import ClanTagForm from "./components/ClanTagForm";
import { RuleBreakersButton, RulesButton } from "./components/PanelButtons";
import RuleEditor from "./components/RuleEditor";
import RulesPanel from "./components/RulesPanel";
import Scoreboard from "./components/Scoreboard";
import StatusCard from "./components/StatusCard";
import ViolationsPanel from "./components/ViolationPanel";
import WarMap from "./components/WarMap";
import { useLiveWar } from "./hooks/useLiveWar";
import { useNow } from "./hooks/useNow";
import { useRules } from "./hooks/useRules";
import { useWarData } from "./hooks/useWarData";
import { evaluateRules } from "./rules/engine";
import type { Assignments, Rule } from "./rules/types";

/**
 * Height the page has with a 15v15 war — the size the background was tuned on.
 * Smaller wars make a shorter page, so instead of re-scaling the picture to fit
 * we keep this scale and just hide the bottom of it. Taller pages stretch it
 * exactly like before. If the look drifts, open a 15v15 war in the browser dev
 * tools, read the page's height, and put that number here.
 */
const BG_REF_HEIGHT = 2400;

/** Live wars have no assignments yet (they come from the CWL base assigner), so the "assigned base" rule stays quiet. */
const NO_ASSIGNMENTS: Assignments = {};

const chipButton =
  "rounded-md px-2 py-1 text-xs font-semibold text-white/70 transition hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-gold/70";

export default function ClanWarPage() {
  const { clanTag, setClanTag } = useClanTag();
  const [demo, setDemo] = useState(false);
  const [changingClan, setChangingClan] = useState(false);

  const sample = useWarData();
  const live = useLiveWar({ clanTag: demo ? null : clanTag, source: "war" });

  const war = demo ? sample.war : live.war;
  const assignments = demo ? sample.assignments : NO_ASSIGNMENTS;

  const { rules, saveRule, toggleRule, deleteRule } = useRules();
  // Re-check once a minute so "at risk" warnings kick in as the timer runs down.
  const now = useNow(60_000);

  // `null` = closed, `{ rule: null }` = adding, `{ rule }` = editing
  const [editor, setEditor] = useState<{ rule: Rule | null } | null>(null);
  const [showBreakers, setShowBreakers] = useState(false);
  const [showRules, setShowRules] = useState(false);

  // Which player's rule breaks to jump to inside the rule breakers panel.
  // `nonce` makes clicking the same player twice play the highlight again.
  const [focus, setFocus] = useState<{ tag: string; nonce: number } | null>(null);

  // Forget the target whenever the panel closes, so opening it later doesn't jump anywhere.
  useEffect(() => {
    if (!showBreakers) setFocus(null);
  }, [showBreakers]);

  function showRuleBreaksFor(tag: string) {
    setShowBreakers(true);
    setFocus({ tag, nonce: Date.now() });
  }

  // Esc closes the floating panels (the rule editor handles its own Esc).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || editor) return;
      setShowBreakers(false);
      setShowRules(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editor]);

  const violations = useMemo(
    () => (war ? evaluateRules(war, rules, { now, assignments }) : []),
    [war, rules, now, assignments]
  );

  const countByRule = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const v of violations) counts[v.ruleId] = (counts[v.ruleId] ?? 0) + 1;
    return counts;
  }, [violations]);

  const { violatedMembers, atRiskMembers } = useMemo(() => {
    const violated = new Set<string>();
    const risk = new Set<string>();
    for (const v of violations) (v.status === "violated" ? violated : risk).add(v.memberTag);
    for (const tag of violated) risk.delete(tag);
    return { violatedMembers: violated.size, atRiskMembers: risk.size };
  }, [violations]);

  // Players who still have attacks to use in a war that is being fought (for the reminder message).
  const attacksLeft = useMemo(() => {
    if (!war || war.state !== "inWar") return [];
    return war.clan.members
      .map((m) => ({ name: m.name, left: Math.max(0, war.attacksPerMember - m.attacks.length) }))
      .filter((m) => m.left > 0)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [war]);

  const activeRuleCount = rules.filter((r) => r.enabled && r.type !== "manual").length;

  const showClanForm = !demo && (clanTag === null || changingClan);
  const lastUpdated = live.updatedAt?.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  function saveClan(tag: string) {
    setClanTag(tag);
    setChangingClan(false);
  }

  /** What to show in the middle of the page when there is no war to draw. */
  function renderNoWar() {
    if (live.loading) {
      return <StatusCard tone="loading" title="Loading your war…">Asking Clash of Clans for the latest. The first load can take a few seconds.</StatusCard>;
    }
    const retry = (
      <button type="button" onClick={live.refresh} className="rounded-lg border border-line bg-black/40 px-3 py-1.5 text-xs font-bold text-white hover:border-gold/40">
        Try again
      </button>
    );
    if (live.error) {
      return (
        <StatusCard tone="error" title="Couldn't load the war" action={retry}>
          <p>{live.error.message}</p>
          {live.error.status === 403 && <p className="mt-1.5 text-white/60">A leader can make it public in the game: Clan settings → War log → Public.</p>}
          {live.error.status === 404 && <p className="mt-1.5 text-white/60">Check the clan tag with “Change”.</p>}
          {live.error.status === 503 && <p className="mt-1.5 text-white/60">The server may not have its Clash of Clans key set up yet.</p>}
        </StatusCard>
      );
    }
    return (
      <StatusCard tone="info" title="Not in a war right now" action={retry}>
        {clanTag ?? "Your clan"} has no clan war in preparation or battle. Clan War League rounds are on the CWL page.
      </StatusCard>
    );
  }

  return (
    <div className="relative isolate min-h-full px-12 pb-10 pt-10">
      {/* Background. Not on the page itself because `overflow-hidden` on an ancestor would break the
          pinned buttons — this separate clip box only hides the bottom of the picture. */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div
          className="absolute inset-x-0 top-0 h-full bg-[url('/cw_bg.png')] bg-cover bg-center bg-no-repeat"
          style={{ minHeight: BG_REF_HEIGHT }}
        />
      </div>

      {/* Clan rules button + overlay: pinned to the middle-right of the screen while you scroll */}
      <div className="pointer-events-none sticky top-1/2 z-30 h-0">
        <div className="absolute right-0 top-0 -translate-y-1/2">
          <RulesButton open={showRules} onClick={() => setShowRules((v) => !v)} />
        </div>
        {showRules && (
          <div className="pointer-events-auto absolute right-[84px] top-0 -translate-y-1/2">
            <RulesPanel
              rules={rules}
              countByRule={countByRule}
              onAdd={() => setEditor({ rule: null })}
              onEdit={(rule) => setEditor({ rule })}
              onToggle={toggleRule}
              onDelete={deleteRule}
              onClose={() => setShowRules(false)}
            />
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold tracking-[0.16em] text-gold-dim">CLAN WAR</div>
          <h1 className="mt-5 font-display text-[40px] font-bold leading-none text-white">War room</h1>
          <p className="mt-3 text-sm text-muted">Track the battle and let the rules catch the rule breakers for you.</p>
        </div>

        <div className="mb-1 flex flex-wrap items-center gap-2">
          {demo ? (
            <div className="flex items-center gap-2 rounded-lg border border-line bg-card px-4 py-2.5 text-xs text-muted2">
              <Info size={14} className="text-gold" />
              Sample data — not your clan
              <button type="button" onClick={() => setDemo(false)} className={`${chipButton} text-gold`}>
                Use my clan
              </button>
            </div>
          ) : (
            clanTag !== null &&
            !changingClan && (
              <div className="flex items-center gap-1 rounded-lg border border-line bg-black/50 py-1.5 pl-3 pr-1.5 text-xs backdrop-blur-sm">
                <span className="font-bold text-white">{clanTag}</span>
                <button type="button" onClick={() => setChangingClan(true)} className={chipButton}>
                  Change
                </button>
                <button
                  type="button"
                  onClick={live.refresh}
                  disabled={live.refreshing || live.loading}
                  aria-label="Refresh war"
                  title={lastUpdated ? `Updated ${lastUpdated}` : "Refresh"}
                  className={`${chipButton} flex items-center gap-1.5 disabled:opacity-60`}
                >
                  <RefreshCw size={13} className={live.refreshing || live.loading ? "animate-spin" : ""} />
                  {lastUpdated ?? "Refresh"}
                </button>
              </div>
            )
          )}
        </div>
      </div>

      <div className="mt-9 space-y-5">
        {showClanForm ? (
          <ClanTagForm
            initial={clanTag ?? ""}
            onSave={saveClan}
            onCancel={clanTag !== null ? () => setChangingClan(false) : undefined}
            onDemo={clanTag === null ? () => setDemo(true) : undefined}
          />
        ) : war ? (
          <>
            {!demo && live.error && (
              <p className="text-center text-xs font-semibold text-amber-400" style={{ textShadow: "0 1px 2px #000" }}>
                Couldn't refresh just now — showing the last data we got.
              </p>
            )}
            <Scoreboard war={war} violatedMembers={violatedMembers} atRiskMembers={atRiskMembers} />
            <WarMap war={war} violations={violations} onShowRuleBreaks={showRuleBreaksFor} />
          </>
        ) : (
          renderNoWar()
        )}
      </div>

      {/* Rule breakers button + overlay: pinned to the bottom-left of the screen while you scroll */}
      <div className="pointer-events-none sticky bottom-6 z-30 h-0">
        <div className="absolute bottom-0 left-0">
          <RuleBreakersButton
            open={showBreakers}
            onClick={() => setShowBreakers((v) => !v)}
            count={violatedMembers > 0 ? violatedMembers : atRiskMembers}
            tone={violatedMembers > 0 ? "red" : "amber"}
          />
        </div>
        {showBreakers && (
          <div className="pointer-events-auto absolute bottom-0 left-[92px]">
            <ViolationsPanel violations={violations} activeRuleCount={activeRuleCount} onClose={() => setShowBreakers(false)} focus={focus} attacksLeft={attacksLeft} />
          </div>
        )}
      </div>

      {editor && (
        <RuleEditor
          // key forces a fresh form every time it's opened for a different rule
          key={editor.rule?.id ?? "new"}
          initial={editor.rule}
          onSave={(rule) => {
            saveRule(rule);
            setEditor(null);
          }}
          onClose={() => setEditor(null)}
        />
      )}
    </div>
  );
}