'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut, Shield, Trophy, User, Zap } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

export default function Header() {
  const pathname = usePathname();
  const {
    user,
    isAuthenticated,
    isAdmin,
    logout,
    sessionExpired,
    dismissSessionExpired,
  } = useAuth();

  const navLinks = [
    { href: '/', label: 'Matches' },
    { href: '/match/demo', label: 'Live Demo' },
    { href: '/leaderboard/demo', label: 'Leaderboard' },
  ];

  if (isAdmin) {
    navLinks.push({ href: '/admin', label: 'Admin' });
  }

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-[#0b1120]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <Link
            href="/"
            className="flex min-h-[44px] items-center gap-2 text-base font-bold tracking-tight text-white sm:text-lg"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-slate-950">
              <Zap className="h-4 w-4" aria-hidden="true" />
            </span>
            <span>
              Krikbuzz <span className="text-emerald-400">Live</span>
            </span>
          </Link>

          <nav aria-label="Main navigation" className="hidden items-center gap-1 md:flex">
            {navLinks.map((link) => {
              const isActive =
                link.href === '/'
                  ? pathname === '/'
                  : pathname?.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  {link.href === '/admin' && (
                    <Shield className="h-4 w-4" aria-hidden="true" />
                  )}
                  {link.href.startsWith('/leaderboard') && (
                    <Trophy className="h-4 w-4" aria-hidden="true" />
                  )}
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <span className="hidden items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 sm:inline-flex">
                  <User className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span className="max-w-[120px] truncate">{user?.name}</span>
                  {isAdmin && (
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                      Admin
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={logout}
                  aria-label="Log out"
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/60 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-700 hover:text-white"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">Log out</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/login"
                  className="inline-flex min-h-[44px] items-center rounded-lg border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 sm:text-sm"
                >
                  Log in
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex min-h-[44px] items-center rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 sm:text-sm"
                >
                  Sign up
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      {sessionExpired && (
        <div
          role="alert"
          className="border-b border-amber-500/40 bg-amber-500/15 px-4 py-2.5 text-sm text-amber-200"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <span>
              Your session has expired. Please log in again to submit predictions, chat, or ask questions.
            </span>
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-md bg-amber-400 px-3 py-1 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                Log in
              </Link>
              <button
                type="button"
                onClick={dismissSessionExpired}
                className="rounded-md border border-amber-400/40 px-2.5 py-1 text-xs font-medium text-amber-100 hover:bg-amber-500/20"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
