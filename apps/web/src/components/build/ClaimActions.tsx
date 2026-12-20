'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { buildsApi } from '@/lib/api';
import { claimPortfolio, signInToClaim, type ClaimResult } from '@/lib/build';

type Reason = Extract<ClaimResult, { ok: false }>['reason'];

export function ClaimActions({
  username,
  resumeUrl,
  initialReason,
  stacked = false,
}: {
  username: string;
  resumeUrl: string | null;
  /** Why a claim failed after returning from GitHub. */
  initialReason?: Reason;
  stacked?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState<Reason | undefined>(initialReason);

  const claim = async () => {
    // Already told it was the wrong account: the next step is signing in again.
    if (reason === 'wrong-account') return signInToClaim(username);
    setBusy(true);
    const result = await claimPortfolio(username);
    if (result.ok) return router.push(`/editor/${result.portfolioId}`);
    if (result.reason === 'signed-out') return signInToClaim(username);
    setReason(result.reason);
    setBusy(false);
  };

  return (
    <div className={stacked ? '' : 'flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-5'}>
      {reason && (
        <p role="alert" className={`text-sm ${stacked ? 'mb-4' : ''}`}>
          {reason === 'wrong-account' &&
            `You\u2019re signed in with a different account. Only the GitHub account @${username} can claim this page.`}
          {reason === 'has-portfolio' && (
            <>
              You already have a portfolio, and claiming won&rsquo;t overwrite it.{' '}
              <Link href="/dashboard" className="df-link">
                Open your dashboard
              </Link>
            </>
          )}
          {reason === 'expired' && (
            <>
              This preview has expired.{' '}
              <a href={`/build?u=${username}`} className="df-link">
                Build it again
              </a>
            </>
          )}
          {(reason === 'failed' || reason === 'signed-out') && 'That didn\u2019t go through. Please try again.'}
        </p>
      )}
      <div className={stacked ? 'flex flex-col gap-3' : 'flex gap-3 [&>*]:flex-1 [&>*]:px-3 sm:[&>*]:flex-none sm:[&>*]:px-5'}>
        {resumeUrl && (
          <a
            href={buildsApi.fileUrl(resumeUrl)}
            target="_blank"
            rel="noopener"
            className={`df-btn df-btn-ghost px-5 py-3 ${stacked ? 'order-2' : ''}`}
          >
            Resume PDF
          </a>
        )}
        <button onClick={claim} disabled={busy} className="df-btn df-btn-primary px-5 py-3">
          {busy ? 'Claiming\u2026' : reason === 'wrong-account' ? `Sign in as @${username}` : 'Claim this portfolio'}
        </button>
      </div>
    </div>
  );
}
