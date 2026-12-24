'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Save,
  Shield,
  User,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

export default function ProfilePage() {
  const { user, hydrated, isAuthenticated, isAdmin, updateProfile } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setEmail(user.email || '');
    }
  }, [user]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();
    const emailChanged = trimmedEmail !== (user?.email || '').toLowerCase();
    const passwordChanged = newPassword.length > 0;

    if (!trimmedName) {
      setError('Display name is required.');
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    if (passwordChanged && newPassword.length < 6) {
      setError('New password must be at least 6 characters long.');
      return;
    }
    if (passwordChanged && newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    if ((emailChanged || passwordChanged) && !currentPassword) {
      setError('Please enter your current password to update email or password.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: trimmedName,
        email: trimmedEmail,
      };
      if (emailChanged || passwordChanged) {
        payload.currentPassword = currentPassword;
      }
      if (passwordChanged) {
        payload.newPassword = newPassword;
      }

      await updateProfile(payload);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess('Your profile credentials have been updated.');
    } catch (err) {
      setError(err?.message || 'Unable to update profile.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!hydrated) {
    return (
      <div className="flex min-h-[240px] items-center justify-center text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-md py-8">
        <div className="rounded-2xl border border-slate-800 bg-[#1c1e22] p-6 text-center">
          <User className="mx-auto h-10 w-10 text-sky-400" aria-hidden="true" />
          <h1 className="mt-3 text-xl font-bold text-white">
            Sign in to manage your profile
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Log in to update your display name, email address, or password.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <Link
              href="/login"
              className="inline-flex min-h-[44px] items-center rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-400"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700"
            >
              Sign up
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-xl py-4 sm:py-6">
      <div className="rounded-2xl border border-slate-800 bg-[#1c1e22] p-6 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              {isAdmin ? (
                <Shield className="h-5 w-5" aria-hidden="true" />
              ) : (
                <User className="h-5 w-5" aria-hidden="true" />
              )}
            </span>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white">
                Profile &amp; Credentials
              </h1>
              <p className="text-xs text-slate-400">
                Update your account details and password.
              </p>
            </div>
          </div>

          <span
            className={`rounded-full border px-3 py-1 text-xs font-bold uppercase tracking-wider ${
              isAdmin
                ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-300'
                : 'border-sky-500/40 bg-sky-500/15 text-sky-300'
            }`}
          >
            {user?.role || 'fan'}
          </span>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-sm text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
            <span>
              <strong className="font-semibold">Error:</strong> {error}
            </span>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-sky-500/40 bg-sky-500/10 p-3.5 text-sm text-sky-200"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="profile-name"
              className="mb-1.5 block text-sm font-medium text-slate-200"
            >
              Display name
            </label>
            <input
              id="profile-name"
              type="text"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="profile-email"
              className="mb-1.5 block text-sm font-medium text-slate-200"
            >
              Email address
            </label>
            <input
              id="profile-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div className="border-t border-slate-800 pt-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-200">
              <KeyRound className="h-4 w-4 text-sky-400" aria-hidden="true" />
              <span>Change Password / Verify Credentials</span>
            </div>
            <p className="mb-3 text-xs text-slate-400">
              Current password is required only when changing your email or setting a new password.
            </p>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="profile-current-password"
                  className="mb-1.5 block text-xs font-medium text-slate-300"
                >
                  Current password
                </label>
                <input
                  id="profile-current-password"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Required for email or password changes"
                  className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="profile-new-password"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    New password
                  </label>
                  <input
                    id="profile-new-password"
                    type="password"
                    autoComplete="new-password"
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 6 characters"
                    className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="profile-confirm-password"
                    className="mb-1.5 block text-xs font-medium text-slate-300"
                  >
                    Confirm new password
                  </label>
                  <input
                    id="profile-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Saving changes...</span>
              </>
            ) : (
              <>
                <Save className="h-4 w-4" aria-hidden="true" />
                <span>Save Profile</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
