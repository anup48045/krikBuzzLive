'use client';

import { Radio, RefreshCw, WifiOff } from 'lucide-react';

const STATE_CONFIG = {
  live: {
    label: 'Live',
    Icon: Radio,
    containerClass:
      'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
    dotClass: 'bg-emerald-400 animate-pulse',
    spin: false,
  },
  reconnecting: {
    label: 'Reconnecting',
    Icon: RefreshCw,
    containerClass:
      'bg-amber-500/15 text-amber-300 border-amber-500/40',
    dotClass: 'bg-amber-400',
    spin: true,
  },
  offline: {
    label: 'Offline',
    Icon: WifiOff,
    containerClass:
      'bg-rose-500/15 text-rose-300 border-rose-500/40',
    dotClass: 'bg-rose-400',
    spin: false,
  },
};

export default function ConnectionStatus({ state = 'reconnecting' }) {
  const config = STATE_CONFIG[state] || STATE_CONFIG.reconnecting;
  const { Icon, label, containerClass, dotClass, spin } = config;

  return (
    <span
      role="status"
      aria-live="polite"
      aria-label={`Connection status: ${label}`}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold tracking-wide ${containerClass}`}
    >
      <span className={`h-2 w-2 rounded-full ${dotClass}`} aria-hidden="true" />
      <Icon
        className={`h-3.5 w-3.5 ${spin ? 'animate-spin' : ''}`}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  );
}
