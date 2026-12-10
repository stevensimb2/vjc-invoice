import { FilePlus2, LayoutDashboard, LogOut, Moon, Sun } from 'lucide-react';

export type AppTab = 'overview' | 'editor';

interface NavbarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  savedCount: number;
  isDark: boolean;
  onToggleTheme: () => void;
  userEmail?: string | null;
  onSignOut: () => void;
}

export function Navbar({
  activeTab,
  onTabChange,
  savedCount,
  isDark,
  onToggleTheme,
  userEmail,
  onSignOut,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[var(--hairline)] bg-[var(--surface-card)] ui-transition">
      <div className="mx-auto flex min-h-14 max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-2 sm:px-6">
        <div className="flex items-center gap-3">
          <img
            src="/assets/vjc-logo.png"
            alt="Vens Jaya Computindo"
            className="h-8 w-8 shrink-0 rounded-[8px] object-cover"
          />
          <h1 className="text-[15px] font-semibold leading-5 text-[var(--text-primary)]">
            VJC Document Generator
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <nav
            className="flex items-center gap-1 rounded-[10px] bg-[var(--surface-sunken)] p-1"
            aria-label="Navigasi utama"
          >
            <button
              type="button"
              onClick={() => onTabChange('overview')}
              className={`ui-transition inline-flex h-8 items-center gap-2 rounded-[6px] px-3 text-[13px] font-medium active:scale-[0.98] ${
                activeTab === 'overview'
                  ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-[var(--shadow-active)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <LayoutDashboard className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
              <span>Overview</span>
              <span className="text-[12px] tabular-nums text-[var(--text-muted)]">
                {savedCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange('editor')}
              className={`ui-transition inline-flex h-8 items-center gap-2 rounded-[6px] px-3 text-[13px] font-medium active:scale-[0.98] ${
                activeTab === 'editor'
                  ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-[var(--shadow-active)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <FilePlus2 className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
              <span>Buat Dokumen</span>
            </button>
          </nav>

          <button
            type="button"
            onClick={onToggleTheme}
            title={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
            aria-label={isDark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
            className="ui-transition inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[var(--hairline)] bg-transparent text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] active:scale-[0.98]"
          >
            {isDark ? (
              <Sun className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            ) : (
              <Moon className="h-4 w-4 shrink-0" strokeWidth={1.5} />
            )}
          </button>

          {userEmail && (
            <span
              title={userEmail}
              className="hidden max-w-[180px] truncate px-1 text-[12px] text-[var(--text-muted)] md:inline"
            >
              {userEmail}
            </span>
          )}

          <button
            type="button"
            onClick={onSignOut}
            title="Keluar dari akun"
            className="ui-transition inline-flex h-8 items-center gap-2 rounded-[8px] border border-[var(--hairline)] bg-transparent px-3 text-[13px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] active:scale-[0.98]"
          >
            <LogOut className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </div>
    </header>
  );
}
