import { useState, type FormEvent } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { ApiError, type ClanRole } from "../../../lib/authApi";
import { useAuth } from "../../../lib/AuthProvider";
import { parseClanTag } from "../../../lib/clashApi";
import { OUTLINE, SOFT } from "./outline";

interface Props {
  /** Tag to start with (when changing clan). */
  initial?: string;
  /** Called with the clan's tag once the clan has been VERIFIED and saved to the account. */
  onSave: (tag: string) => void;
  /** Shown only when there is a clan to go back to. */
  onCancel?: (() => void) | undefined;
  /** Shows the sample war instead of real data. */
  onDemo?: (() => void) | undefined;
}

const inputClass =
  "w-full rounded-lg border border-line bg-black/40 px-3 py-2 text-sm text-white placeholder:text-white/40 [color-scheme:dark] focus:border-gold/50 focus:outline-none";
const labelClass = "mb-1.5 block text-[10px] font-bold tracking-[0.14em] text-white/60";

const ROLES: { id: ClanRole; label: string }[] = [
  { id: "leader", label: "Leader" },
  { id: "coLeader", label: "Co-leader" },
];

/**
 * Connects a clan to the account. Only the real Leader or a Co-leader can do it: we ask for the clan tag,
 * the person's in-game API token and their role, and the server checks all three against Clash of Clans.
 * The token is sent once to verify and is never stored.
 */
export default function ClanTagForm({ initial = "", onSave, onCancel, onDemo }: Props) {
  const { user, connectClan } = useAuth();
  const [value, setValue] = useState(initial);
  const [token, setToken] = useState("");
  const [showToken, setShowToken] = useState(false);
  const [role, setRole] = useState<ClanRole>("leader");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Already has a clan -> this form is switching it; the old one is dropped only after the new one is verified.
  const hasClan = (user?.clans.length ?? 0) > 0;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const tag = parseClanTag(value);
    if (!tag) {
      setError("That doesn't look like a clan tag. It's 3–15 letters and numbers, e.g. #2PP0JCCL.");
      return;
    }
    if (token.trim().length < 6) {
      setError("Enter your API token from the game (Settings → More Settings → API Token).");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const clan = await connectClan({ clanTag: tag, apiToken: token.trim(), role, replaceExisting: hasClan });
      setToken("");
      onSave(clan.clanTag);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong — try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex justify-center">
      <form
        onSubmit={handleSubmit}
        className="w-[520px] max-w-full rounded-xl border-2 border-line bg-black/65 p-6 shadow-2xl backdrop-blur-sm"
      >
        <div className="text-[11px] font-semibold tracking-[0.14em] text-gold-dim">LIVE DATA</div>
        <h2 className="mb-2 mt-1 font-display text-[26px] font-bold text-white" style={OUTLINE}>
          {onCancel ? "Change clan" : "Connect your clan"}
        </h2>
        <p className="mb-5 text-sm text-white/70" style={SOFT}>
          Only a clan's Leader or a Co-leader can connect it. We check your API token against the game to confirm it.
        </p>

        <label className="block">
          <span className={labelClass}>CLAN TAG</span>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="#2PP0JCCL"
            autoFocus
            autoCapitalize="characters"
            spellCheck={false}
            className={inputClass}
          />
        </label>

        <div className="mt-4">
          <span className={labelClass}>YOUR ROLE IN THE CLAN</span>
          <div className="flex gap-2">
            {ROLES.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setRole(r.id)}
                aria-pressed={role === r.id}
                className={`flex-1 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                  role === r.id ? "border-gold/60 bg-gold/15 text-gold" : "border-line bg-black/40 text-white/70 hover:text-white"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
          <span className="mt-1 block text-[11px] text-white/50">A clan has one Leader and any number of Co-leaders.</span>
        </div>

        <div className="mt-4">
          <label htmlFor="coc-api-token" className={labelClass}>
            API TOKEN
          </label>
          <div className="relative">
            <input
              id="coc-api-token"
              type={showToken ? "text" : "password"}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Your in-game API token"
              className={`${inputClass} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowToken((v) => !v)}
              aria-label={showToken ? "Hide token" : "Show token"}
              className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-white/50 hover:text-white"
            >
              {showToken ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-white/50">
            In Clash of Clans go to <strong className="text-white/70">Settings → More Settings → API Token</strong> and copy it. The token is unique to your
            account and can change, so use a fresh one. We use it once to verify you and never save it.
          </p>
        </div>

        {error && (
          <p role="alert" className="mt-3 text-sm text-red-300">
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          {onDemo ? (
            <button type="button" onClick={onDemo} className="text-xs font-semibold text-white/60 underline-offset-2 hover:text-white hover:underline">
              Preview with sample data
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            {onCancel && (
              <button type="button" onClick={onCancel} disabled={busy} className="rounded-lg px-4 py-2.5 text-sm text-white/70 hover:text-white">
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={busy}
              className="flex h-[42px] items-center gap-2 rounded-lg bg-gradient-to-b from-gold-soft to-gold px-5 text-sm font-bold text-[#1a1405] shadow-lg shadow-gold/10 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy && <Loader2 size={15} className="animate-spin" />}
              {onCancel ? "Verify & save" : "Verify & connect"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}