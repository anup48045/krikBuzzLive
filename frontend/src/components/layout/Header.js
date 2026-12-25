'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChevronDown,
  LogOut,
  Shield,
  SlidersHorizontal,
  Trophy,
  User,
} from 'lucide-react';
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

  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;

    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    }

    function handleEscape(e) {
      if (e.key === 'Escape') {
        setMenuOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [menuOpen]);

  const navLinks = [
    { href: '/', label: 'Matches' },
    { href: '/match/demo', label: 'Live Demo' },
    { href: '/leaderboard/demo', label: 'Leaderboard' },
  ];

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-[#16181d]/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <Link
            href="/"
            className="flex min-h-[44px] items-center gap-2 text-base font-bold tracking-tight text-white sm:text-lg"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg">
              <img
                src="/images/krikBuzzIcon.png"
                alt="KrikBuzz Logo"
                className="h-8 w-8 object-contain"
              />
            </span>
            <span>KrikBuzz</span>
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
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive
                    ? 'bg-sky-500/15 text-sky-300'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                    }`}
                >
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
              <div ref={menuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((prev) => !prev)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  aria-label="User menu"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500/50 hover:bg-slate-800 hover:text-white"
                >
                  <User className="h-4 w-4 text-sky-400" aria-hidden="true" />
                  <span className="max-w-[110px] truncate">{user?.name}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-slate-400 transition-transform ${menuOpen ? 'rotate-180' : ''
                      }`}
                    aria-hidden="true"
                  />
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    aria-label="User actions"
                    className="absolute right-0 mt-2 w-56 origin-top-right rounded-xl border border-slate-700/80 bg-[#1c1e22] p-1.5 shadow-2xl"
                  >
                    <div className="border-b border-slate-800 px-3 py-2">
                      <p className="truncate text-xs font-semibold text-white">
                        {user?.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {user?.email}
                      </p>
                    </div>

                    <div className="py-1">
                      <Link
                        href="/profile"
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className={`flex min-h-[40px] items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${pathname === '/profile'
                          ? 'bg-sky-500/15 text-sky-300'
                          : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                          }`}
                      >
                        <User className="h-4 w-4 text-sky-400" aria-hidden="true" />
                        <span>Profile</span>
                      </Link>

                      {isAdmin && (
                        <Link
                          href="/admin"
                          role="menuitem"
                          onClick={() => setMenuOpen(false)}
                          className={`flex min-h-[40px] items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${pathname === '/admin'
                            ? 'bg-sky-500/15 text-sky-300'
                            : 'text-slate-200 hover:bg-slate-800 hover:text-white'
                            }`}
                        >
                          <SlidersHorizontal
                            className="h-4 w-4 text-indigo-400"
                            aria-hidden="true"
                          />
                          <span>Admin Controls</span>
                        </Link>
                      )}
                    </div>

                    <div className="border-t border-slate-800 pt-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false);
                          logout();
                        }}
                        className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-300 transition-colors hover:bg-rose-500/15 hover:text-rose-200"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        <span>Log out</span>
                      </button>
                    </div>
                  </div>
                )}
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
                  className="inline-flex min-h-[44px] items-center rounded-lg bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-sky-400 sm:text-sm"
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
          className="border-b border-indigo-500/40 bg-indigo-500/15 px-4 py-2.5 text-sm text-indigo-200"
        >
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
            <span>
              Your session has expired. Please log in again to submit predictions, chat, or ask questions.
            </span>
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-md bg-indigo-500 px-3 py-1 text-xs font-bold text-white hover:bg-indigo-400"
              >
                Log in
              </Link>
              <button
                type="button"
                onClick={dismissSessionExpired}
                className="rounded-md border border-indigo-400/40 px-2.5 py-1 text-xs font-medium text-indigo-100 hover:bg-indigo-500/20"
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
