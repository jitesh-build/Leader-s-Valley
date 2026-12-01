import { useState, type FormEvent } from "react";
import { Loader2, LogOut, RefreshCw, Trash2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { ApiError, authApi } from "../../../lib/authApi";
import { useAuth } from "../../../lib/AuthProvider";
import { useLayoutContext } from "../../Layout/useLayoutContext";
import { Field, SectionCard, ghostButton, inputClass, primaryButton } from "./ui";

/** Change password, sign out, re-sync from the account, and delete the account. */
export default function AccountSection() {
  const { user, logout, resync } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useLayoutContext();

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (next.length < 8) {
      setError("New password must be at least 8 characters.");
      return;
    }
    if (next !== confirm) {
      setError("New passwords don't match.");
      return;
    }
    setBusy(true);
    try {
      await authApi.changePassword(current, next);
      setCurrent("");
      setNext("");
      setConfirm("");
      showToast("Password changed");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't change the password.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true });
  }

  async function handleDelete() {
    setBusy(true);
    try {
      await authApi.deleteAccount();
      navigate("/login", { replace: true });
    } catch {
      showToast("Couldn't delete the account — try again.");
      setBusy(false);
    }
  }

  async function handleResync() {
    setBusy(true);
    try {
      await resync();
      showToast("Already up to date");
    } catch {
      showToast("Couldn't sync right now");
    } finally {
      setBusy(false);
    }
  }

  return (
    <SectionCard
      id="account"
      eyebrow="SECURITY"
      title="Your account"
      description="Signed in with this email. Your settings, rules, notes and other saved choices are tied to this account, not just this browser."
    >
      <div className="rounded-xl border border-line bg-panel px-4 py-3 text-sm text-white">{user?.email}</div>

      <form onSubmit={changePassword} className="mt-6 grid gap-4 sm:grid-cols-3">
        <Field label="CURRENT PASSWORD">
          <input type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className={inputClass} />
        </Field>
        <Field label="NEW PASSWORD">
          <input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} className={inputClass} />
        </Field>
        <Field label="CONFIRM NEW PASSWORD">
          <input type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={inputClass} />
        </Field>
        {error && <p className="text-sm text-red-400 sm:col-span-3">{error}</p>}
        <div className="sm:col-span-3">
          <button type="submit" disabled={busy} className={primaryButton}>
            Change password
          </button>
        </div>
      </form>

      <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-5">
        <button type="button" onClick={() => void handleResync()} disabled={busy} className={`${ghostButton} flex items-center gap-2`}>
          <RefreshCw size={14} className={busy ? "animate-spin" : ""} /> Re-sync from your account
        </button>
        <button type="button" onClick={() => void handleLogout()} className={`${ghostButton} flex items-center gap-2`}>
          <LogOut size={15} /> Log out
        </button>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/20 bg-red-500/5 px-4 py-3">
        <div>
          <div className="text-sm font-semibold text-red-400">Delete account</div>
          <div className="text-[11px] text-muted">Permanently removes your account and everything saved with it. This can't be undone.</div>
        </div>
        {confirmDelete ? (
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={() => setConfirmDelete(false)} className={ghostButton}>
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void handleDelete()}
              disabled={busy}
              className="flex shrink-0 items-center gap-2 rounded-lg border border-red-500/40 px-4 py-2 text-sm font-semibold text-red-400 transition hover:bg-red-500/10"
            >
              {busy && <Loader2 size={14} className="animate-spin" />}
              Confirm delete
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="flex shrink-0 items-center gap-2 rounded-lg border border-red-500/40 px-4 py-2 text-sm font-semibold text-red-400 transition hover:bg-red-500/10"
          >
            <Trash2 size={14} /> Delete account
          </button>
        )}
      </div>
    </SectionCard>
  );
}