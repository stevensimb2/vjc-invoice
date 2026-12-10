import { useState } from 'react';
import { AlertCircle, Eye, EyeOff, Loader2, Lock, Mail, Moon, Sun } from 'lucide-react';

interface LoginPageProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onSignIn: (email: string, password: string) => Promise<void>;
}

export function LoginPage({ isDark, onToggleTheme, onSignIn }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Email dan password wajib diisi');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSignIn(email, password);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses autentikasi');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[var(--surface-page)] px-4 py-8 text-[var(--text-primary)]">
      <button
        type="button"
        onClick={onToggleTheme}
        title={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
        aria-label={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
        className="ui-transition absolute top-4 right-4 inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--hairline)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] active:scale-[0.98]"
      >
        {isDark ? (
          <Sun className="h-4 w-4 shrink-0" strokeWidth={1.5} />
        ) : (
          <Moon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
        )}
      </button>

      <div className="ui-enter w-full max-w-[384px] rounded-[16px] border border-[var(--hairline)] bg-[var(--surface-card)] p-6 shadow-[var(--shadow-float)]">
        <div className="mb-6 flex items-center gap-3">
          <img
            src="/assets/vjc-logo.png"
            alt="Vens Jaya Computindo"
            className="h-9 w-9 shrink-0 rounded-[8px] object-cover"
          />
          <div>
            <h1 className="text-[16px] font-semibold leading-5 text-[var(--text-primary)]">
              VJC Document Generator
            </h1>
            <p className="mt-1 text-[12px] text-[var(--text-muted)]">
              Vens Jaya Computindo — Penawaran, Invoice, dan Surat Jalan
            </p>
          </div>
        </div>

        {error && (
          <div
            className="mb-4 flex items-start gap-2 rounded-[8px] border border-[var(--hairline)] px-3 py-2 text-[13px] text-[var(--text-primary)]"
            style={{ backgroundColor: 'var(--semantic-negative-soft)' }}
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={1.5}
              style={{ color: 'var(--semantic-negative)' }}
            />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
              Email
            </label>
            <div className="relative">
              <Mail
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 shrink-0 -translate-y-1/2 text-[var(--text-muted)]"
                strokeWidth={1.5}
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@vensjayacomputindo.com"
                autoComplete="email"
                className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] pr-3 pl-9 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
              Password
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 shrink-0 -translate-y-1/2 text-[var(--text-muted)]"
                strokeWidth={1.5}
              />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                autoComplete="current-password"
                className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] pr-9 pl-9 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                className="ui-transition absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[6px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                ) : (
                  <Eye className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="ui-transition inline-flex h-9 w-full items-center justify-center gap-2 rounded-[8px] bg-[var(--btn-primary-bg)] px-4 text-[13px] font-medium text-[var(--btn-primary-fg)] hover:bg-[var(--btn-primary-hover)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 shrink-0 animate-spin" strokeWidth={1.5} />}
            <span>{isSubmitting ? 'Memproses' : 'Masuk'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
