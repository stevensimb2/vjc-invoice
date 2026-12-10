import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Moon,
  Sun,
  User,
} from 'lucide-react';

interface LoginPageProps {
  isDark: boolean;
  onToggleTheme: () => void;
  onSignIn: (email: string, password: string) => Promise<void>;
  onSignUp: (
    email: string,
    password: string,
    fullName?: string,
  ) => Promise<{ needsEmailConfirmation: boolean }>;
}

type AuthMode = 'signin' | 'signup';

export function LoginPage({
  isDark,
  onToggleTheme,
  onSignIn,
  onSignUp,
}: LoginPageProps) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  function switchMode(next: AuthMode) {
    setMode(next);
    setError(null);
    setInfoMessage(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (!email.trim() || !password) {
      setError('Email dan password wajib diisi');
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'signin') {
        await onSignIn(email, password);
      } else {
        const result = await onSignUp(email, password, fullName);
        if (result.needsEmailConfirmation) {
          setInfoMessage(
            'Akun dibuat. Cek kotak masuk atau spam email Anda untuk konfirmasi sebelum masuk',
          );
          setMode('signin');
          setPassword('');
        }
      }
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
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#1d1478] text-[12px] font-semibold text-white dark:border dark:border-white/15">
            VJC
          </div>
          <div>
            <h1 className="text-[16px] font-semibold leading-5 text-[var(--text-primary)]">
              VJC Document Generator
            </h1>
            <p className="mt-1 text-[12px] text-[var(--text-muted)]">
              Vens Jaya Computindo — Penawaran, Invoice, dan Surat Jalan
            </p>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1 rounded-[10px] bg-[var(--surface-sunken)] p-1">
          <button
            type="button"
            onClick={() => switchMode('signin')}
            className={`ui-transition h-8 rounded-[6px] text-[13px] font-medium active:scale-[0.98] ${
              mode === 'signin'
                ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-[var(--shadow-active)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => switchMode('signup')}
            className={`ui-transition h-8 rounded-[6px] text-[13px] font-medium active:scale-[0.98] ${
              mode === 'signup'
                ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-[var(--shadow-active)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Daftar akun
          </button>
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

        {infoMessage && (
          <div
            className="mb-4 flex items-start gap-2 rounded-[8px] border border-[var(--hairline)] px-3 py-2 text-[13px] text-[var(--text-primary)]"
            style={{ backgroundColor: 'var(--semantic-positive-soft)' }}
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              strokeWidth={1.5}
              style={{ color: 'var(--semantic-positive)' }}
            />
            <span>{infoMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'signup' && (
            <div>
              <label className="mb-1 block text-[12px] font-medium text-[var(--text-secondary)]">
                Nama lengkap (opsional)
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 shrink-0 -translate-y-1/2 text-[var(--text-muted)]"
                  strokeWidth={1.5}
                />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nama staf atau admin"
                  autoComplete="name"
                  className="ui-transition h-9 w-full rounded-[8px] border border-[var(--hairline-strong)] bg-[var(--surface-page)] pr-3 pl-9 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
            </div>
          )}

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
                placeholder="Minimal 6 karakter"
                autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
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
            <span>
              {mode === 'signin'
                ? isSubmitting
                  ? 'Memproses'
                  : 'Masuk'
                : isSubmitting
                  ? 'Mendaftarkan'
                  : 'Daftar akun'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
