import { useState, type FormEvent } from "react";
import { Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { ApiError } from "../../lib/authApi";
import { useAuth } from "../../lib/AuthProvider";
import AuthLayout from "./AuthLayout";
import { fieldClass, labelClass, primaryButton } from "./formStyles";

export default function ForgotPasswordPage() {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ message: string; devResetUrl?: string } | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      setResult(await forgotPassword(email.trim()));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong — try again.");
    } finally {
      setSubmitting(false);
    }
  }

  // The link the server emails always points at this same page, with ?token=...
  const devPath = result?.devResetUrl ? new URL(result.devResetUrl).pathname + new URL(result.devResetUrl).search : null;

  return (
    <AuthLayout
      eyebrow="ACCOUNT RECOVERY"
      title="Reset your password"
      subtitle="We'll email you a link to set a new one."
      footer={
        <Link to="/login" className="font-semibold text-gold hover:underline">
          Back to log in
        </Link>
      }
    >
      {result ? (
        <div className="space-y-3">
          <p className="text-sm text-white">{result.message}</p>
          {devPath && (
            <div className="rounded-lg border border-dashed border-gold/40 bg-gold/5 p-3 text-xs text-muted2">
              <p className="font-semibold text-gold">No email service is configured yet, so here's the link directly (only shown outside production):</p>
              <Link to={devPath} className="mt-1 block break-all text-gold underline">
                {devPath}
              </Link>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <label className="block">
            <span className={labelClass}>EMAIL</span>
            <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={fieldClass} autoFocus />
          </label>
          {error && (
            <p role="alert" className="text-sm text-red-400">
              {error}
            </p>
          )}
          <button type="submit" disabled={submitting} className={`${primaryButton} flex w-full items-center justify-center gap-2`}>
            {submitting && <Loader2 size={16} className="animate-spin" />}
            Send reset link
          </button>
        </form>
      )}
    </AuthLayout>
  );
}