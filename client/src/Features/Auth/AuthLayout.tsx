import type { ReactNode } from "react";
import { ShieldHalf } from "lucide-react";

interface Props {
  eyebrow: string;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}

/** Shared shell for the login, signup and password pages: a branded hero on the left, the form card on the right. */
export default function AuthLayout({ eyebrow, title, subtitle, children, footer }: Props) {
  return (
    <div className="flex min-h-screen bg-page font-sans text-white">
      <div className="relative hidden w-[46%] shrink-0 overflow-hidden bg-page lg:flex">
        <div
          aria-hidden
          className="absolute inset-0 opacity-70"
          style={{
            backgroundImage:
              "radial-gradient(circle at 18% 20%, rgba(217,169,63,0.22), transparent 42%), radial-gradient(circle at 82% 75%, rgba(217,169,63,0.12), transparent 48%)",
          }}
        />
        <div className="relative z-10 flex flex-col justify-between p-12">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gold/15 text-gold">
              <ShieldHalf size={24} />
            </span>
            <span className="font-display text-2xl font-bold tracking-wide">
              LEADER'S<span className="text-gold"> VALLEY</span>
            </span>
          </div>

          <div>
            <div className="text-[11px] font-semibold tracking-[0.2em] text-gold-dim">LEADER COMMAND CENTER</div>
            <h1 className="mt-4 max-w-md font-display text-[40px] font-bold leading-[1.05]">Run your clan like it's your job.</h1>
            <p className="mt-4 max-w-sm text-sm text-muted">
              Live wars, roles, capital raids and roster health — all synced to your account, from any device.
            </p>
          </div>

          <p className="text-xs text-muted">© {new Date().getFullYear()} Leader's Valley</p>
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center justify-center gap-2 lg:hidden">
            <ShieldHalf size={20} className="text-gold" />
            <span className="font-display text-xl font-bold">
              LEADER'S<span className="text-gold"> VALLEY</span>
            </span>
          </div>

          <div className="rounded-2xl border border-line bg-card p-8 shadow-2xl">
            <div className="text-[11px] font-semibold tracking-[0.16em] text-gold-dim">{eyebrow}</div>
            <h2 className="mt-2 font-display text-[28px] font-bold leading-tight text-white">{title}</h2>
            {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
            <div className="mt-6">{children}</div>
          </div>

          {footer && <div className="mt-6 text-center text-sm text-muted">{footer}</div>}
        </div>
      </div>
    </div>
  );
}