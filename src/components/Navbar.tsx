import { AlertTriangle, Database, FilePlus2, HardDrive, LayoutDashboard, Moon, Sun } from 'lucide-react';
import { SUPABASE_BUCKET } from '../lib/supabase';
import type { DatabaseConnectionStatus } from '../types/document';

export type AppTab = 'editor' | 'overview';

interface NavbarProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  savedCount: number;
  dbStatus: DatabaseConnectionStatus;
  isDark: boolean;
  onToggleTheme: () => void;
  onOpenSetup: () => void;
}

export function Navbar({
  activeTab,
  onTabChange,
  savedCount,
  dbStatus,
  isDark,
  onToggleTheme,
  onOpenSetup,
}: NavbarProps) {
  const statusStyles =
    dbStatus === 'connected'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 dark:hover:bg-emerald-900/60'
      : dbStatus === 'migration_required'
        ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-900/60'
        : 'border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur transition-colors dark:border-slate-800 dark:bg-slate-900/95">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#1d1478] to-[#3b2fc9] text-sm font-extrabold tracking-tight text-white shadow-sm">
            VJC
          </div>
          <div>
            <h1 className="text-base font-bold leading-tight text-slate-900 sm:text-lg dark:text-white">
              VJC Document Generator
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Vens Jaya Computindo &bull; Penawaran, Invoice &amp; Surat Jalan
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <nav
            className="flex items-center rounded-xl bg-slate-100 p-1 dark:bg-slate-800"
            aria-label="Navigasi utama"
          >
            <button
              type="button"
              onClick={() => onTabChange('overview')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                activeTab === 'overview'
                  ? 'bg-white text-[#1d1478] shadow-sm dark:bg-slate-900 dark:text-indigo-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <LayoutDashboard className="h-4 w-4" />
              <span>Overview</span>
              <span className="ml-0.5 rounded-full bg-slate-200 px-1.5 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                {savedCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onTabChange('editor')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                activeTab === 'editor'
                  ? 'bg-white text-[#1d1478] shadow-sm dark:bg-slate-900 dark:text-indigo-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              <FilePlus2 className="h-4 w-4" />
              <span>Buat Dokumen</span>
            </button>
          </nav>

          <button
            type="button"
            onClick={onToggleTheme}
            title={isDark ? 'Ganti ke Light Mode' : 'Ganti ke Dark Mode'}
            aria-label={isDark ? 'Ganti ke Light Mode' : 'Ganti ke Dark Mode'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300 dark:hover:bg-slate-700"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenSetup}
            title={`Konfigurasi penyimpanan (bucket: ${SUPABASE_BUCKET})`}
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${statusStyles}`}
          >
            {dbStatus === 'connected' ? (
              <Database className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : dbStatus === 'migration_required' ? (
              <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            ) : (
              <HardDrive className="h-3.5 w-3.5" />
            )}
            <span>
              {dbStatus === 'connected'
                ? 'Supabase Connected'
                : dbStatus === 'migration_required'
                  ? 'Supabase — Run SQL Setup'
                  : 'Local Mode'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
