'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Radio, Shield, Trophy, User } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

export default function BottomNav() {
  const pathname = usePathname();
  const { isAuthenticated, isAdmin } = useAuth();

  const items = [
    { href: '/', label: 'Matches', Icon: Home },
    { href: '/match/demo', label: 'Demo Live', Icon: Radio },
    { href: '/leaderboard/demo', label: 'Leaders', Icon: Trophy },
    isAdmin
      ? { href: '/admin', label: 'Admin', Icon: Shield }
      : {
          href: isAuthenticated ? '/match/demo' : '/login',
          label: isAuthenticated ? 'Account' : 'Log in',
          Icon: User,
        },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800 bg-[#0b1120]/95 backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-4">
        {items.map((item) => {
          const isActive =
            item.href === '/'
              ? pathname === '/'
              : pathname?.startsWith(item.href);
          const { Icon } = item;
          return (
            <li key={item.label}>
              <Link
                href={item.href}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'text-emerald-400'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
