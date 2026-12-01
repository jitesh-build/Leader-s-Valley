import { useState, type FormEvent } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { ApiError } from "../../lib/authApi";
import { useAuth } from "../../lib/AuthProvider";
import AuthLayout from "./AuthLayout";
import { fieldClass, labelClass, primaryButton } from "./formStyles";

/** Same rule as the server: 3-20 letters, numbers, underscore, dot or hyphen. */
const USERNAME_RE = /^[A-Za-z0-9_.-]{3,20}$/;

export default function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!USERNAME_RE.test(username.trim())) {
      setError("Username must be 3–20 characters: letters, numbers, _ . or -");
      return;
    }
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
      await signup(email.trim(), password, username.trim());
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong — try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="GET STARTED"
      title="Create your account"
      subtitle="Free, and only takes a minute."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-gold hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <label className="block">
          <span className={labelClass}>USERNAME</span>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            maxLength={20}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="Pick any name you like"
            className={fieldClass}
            autoFocus
          />
          <span className="mt-1 block text-[11px] text-muted">3–20 characters. It doesn't have to match your Clash of Clans name.</span>
        </label>

        <label className="block">
          <span className={labelClass}>EMAIL</span>
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={fieldClass} />
        </label>

        <div>
          <label htmlFor="signup-password" className={labelClass}>
            PASSWORD
          </label>
          <div className="relative">
            <input
              id="signup-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${fieldClass} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted hover:text-white"
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          <span className="mt-1 block text-[11px] text-muted">At least 8 characters.</span>
        </div>

        <label className="block">
          <span className={labelClass}>CONFIRM PASSWORD</span>
          <input type={showPassword ? "text" : "password"} autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} className={fieldClass} />
        </label>

        {error && (
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
        )}

        <button type="submit" disabled={submitting} className={`${primaryButton} flex w-full items-center justify-center gap-2`}>
          {submitting && <Loader2 size={16} className="animate-spin" />}
          Create account
        </button>
      </form>
    </AuthLayout>
  );
}