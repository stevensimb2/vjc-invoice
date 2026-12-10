import {
  AlertTriangle,
  Database,
  FilePlus2,
  HardDrive,
  LayoutDashboard,
  LogOut,
  Moon,
  Sun,
} from 'lucide-react';
import { SUPABASE_BUCKET } from '../lib/supabase';
import type { DatabaseConnectionStatus } from '../types/document';

export type AppTab = 'overview' | 'editor';

interface NavbarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  savedCount: number;
  dbStatus: DatabaseConnectionStatus;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSetup: () => void;
  userEmail?: string | null;
  onSignOut: () => void;
}

export function Navbar({
  activeTab,
  onTabChange,
  savedCount,
  dbStatus,
  isDark,
  onToggleTheme,
  onOpenSetup,
  userEmail,
  onSignOut,
}: NavbarProps) {
  const statusLabel =
    dbStatus === 'connected'
      ? 'Terhubung'
      : dbStatus === 'migration_required'
        ? 'Setup SQL'
        : 'Lokal';

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--hairline)] bg-[var(--surface-card)] ui-transition">
      <div className="mx-auto flex min-h-14 max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-2 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[#1d1478] text-[12px] font-semibold text-white dark:border dark:border-white/15">
            VJC
          </div>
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
              <span className="font-mono text-[12px] tabular-nums text-[var(--text-muted)]">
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
            onClick={onOpenSetup}
            title={`Konfigurasi penyimpanan (bucket: ${SUPABASE_BUCKET})`}
            className="ui-transition inline-flex h-8 items-center gap-2 rounded-[8px] border border-[var(--hairline)] bg-transparent px-3 text-[12px] font-medium text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] active:scale-[0.98]"
          >
            {dbStatus === 'connected' ? (
              <Database
                className="h-4 w-4 shrink-0"
                strokeWidth={1.5}
                style={{ color: 'var(--semantic-positive)' }}
              />
            ) : dbStatus === 'migration_required' ? (
              <AlertTriangle
                className="h-4 w-4 shrink-0"
                strokeWidth={1.5}
                style={{ color: 'var(--semantic-warning)' }}
              />
            ) : (
              <HardDrive className="h-4 w-4 shrink-0 text-[var(--text-muted)]" strokeWidth={1.5} />
            )}
            <span className="hidden sm:inline">{statusLabel}</span>
          </button>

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
