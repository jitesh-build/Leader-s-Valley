import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ApiError } from "../../lib/authApi";
import { useAuth } from "../../lib/AuthProvider";
import AuthLayout from "./AuthLayout";
import { fieldClass, labelClass, primaryButton } from "./formStyles";

export default function ResetPasswordPage() {
  const { resetPassword } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords don't match.");
      return;
    }

    setSubmitting(true);
    try {
      await resetPassword(token, password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "That reset link is invalid or has expired.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!token) {
    return (
      <AuthLayout
        eyebrow="ACCOUNT RECOVERY"
        title="Invalid link"
        footer={
          <Link to="/forgot-password" className="font-semibold text-gold hover:underline">
            Request a new link
          </Link>
        }
      >
        <p className="text-sm text-muted">This page needs a reset link from your email — open that link again, or request a new one.</p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout eyebrow="ACCOUNT RECOVERY" title="Choose a new password">
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="reset-password" className={labelClass}>
            NEW PASSWORD
          </label>
          <input id="reset-password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} className={fieldClass} autoFocus />
          <span className="mt-1 block text-[11px] text-muted">At least 8 characters.</span>
        </div>
        <label className="block">
          <span className={labelClass}>CONFIRM PASSWORD</span>
          <input type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} className={fieldClass} />
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
        )}
        <button type="submit" disabled={submitting} className={`${primaryButton} flex w-full items-center justify-center gap-2`}>
          {submitting && <Loader2 size={16} className="animate-spin" />}
          Set new password
        </button>
      </form>
    </AuthLayout>
  );
}