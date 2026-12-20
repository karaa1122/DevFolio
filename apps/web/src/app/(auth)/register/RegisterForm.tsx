'use client';

import { useState, useEffect, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { authApi } from '@/lib/api';
import { slugify } from '@/lib/utils';
import { Logo } from '@/components/Logo';
import { SocialSignIn } from '@/components/SocialSignIn';

export function RegisterForm({ google }: { google: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [eyeBounce, setEyeBounce] = useState(false);

  const togglePassword = () => {
    setShowPassword((v) => !v);
    setEyeBounce(true);
    setTimeout(() => setEyeBounce(false), 300);
  };

  useEffect(() => {
    if (!done) return;
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'devfolio_email_verified' && e.newValue === 'true') {
        localStorage.removeItem('devfolio_email_verified');
        router.push('/login?verified=true');
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [done, router]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await authApi.register(form);
      setDone(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  if (done) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ink px-4">
        <div className="relative w-full max-w-md text-center">
          <Link href="/" aria-label="DevFolio home" className="mb-10 inline-flex">
            <Logo
              withWordmark
              className="h-8 w-8"
              wordmarkClassName="font-display text-2xl font-bold tracking-tight text-content"
            />
          </Link>
          <div className="df-card p-10">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent/15 text-accent">
              <svg
                className="h-7 w-7"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={1.75}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
            </div>
            <h1 className="mb-2 font-display text-xl font-bold text-content">Check your inbox</h1>
            <p className="text-sm leading-relaxed text-content-muted">
              We sent a verification link to <span className="text-accent">{form.email}</span>.
              Click it to activate your account, then sign in.
            </p>
            <p className="mt-6">
              <Link
                href="/login"
                className="text-sm font-medium text-accent transition-colors hover:text-accent-2"
              >
                Back to sign in →
              </Link>
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-ink px-4 py-10">
      <div className="relative w-full max-w-md">
        <div className="mb-8 text-center">
          <Link href="/" aria-label="DevFolio home" className="inline-flex">
            <Logo
              withWordmark
              className="h-8 w-8"
              wordmarkClassName="font-display text-2xl font-bold tracking-tight text-content"
            />
          </Link>
          <h1 className="mt-6 font-display text-2xl font-bold text-content">Create your account</h1>
          <p className="mt-1 text-content-muted">Free forever</p>
        </div>

        <div className="df-card p-8">
          {error && (
            <div className="mb-6 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
              {error}
            </div>
          )}

          <SocialSignIn google={google} />

          <div className="relative my-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-line" />
            </div>
            <div className="relative flex justify-center text-xs text-content-faint">
              <span className="bg-surface px-3">or sign up with email</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="mb-1.5 block text-sm text-content-muted">Full Name</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                required
                minLength={2}
                className="df-input"
                placeholder="Karaa Kamaran"
              />
              {form.name && (
                <p className="mt-1.5 text-xs text-content-faint">
                  Your portfolio will be at:{' '}
                  <span className="text-accent">{slugify(form.name) || 'your-name'}</span>
                </p>
              )}
            </div>
            <div>
              <label className="mb-1.5 block text-sm text-content-muted">Email</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                required
                autoComplete="email"
                className="df-input"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-sm text-content-muted">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={form.password}
                  onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  className="df-input pr-12"
                  placeholder="Min 8 characters"
                />
                <button
                  type="button"
                  onClick={togglePassword}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-content-faint transition-colors hover:text-accent"
                  style={{
                    transform: `translateY(-50%) ${eyeBounce ? 'scale(1.4) rotate(15deg)' : 'scale(1) rotate(0deg)'}`,
                    transition: 'transform 0.15s cubic-bezier(.36,.07,.19,.97), color 0.15s',
                  }}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
                      />
                    </svg>
                  ) : (
                    <svg
                      className="w-5 h-5"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                      />
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                      />
                    </svg>
                  )}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="df-btn df-btn-primary w-full py-3"
            >
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-content-faint">
            Already have an account?{' '}
            <Link href="/login" className="text-accent transition-colors hover:text-accent-2">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
