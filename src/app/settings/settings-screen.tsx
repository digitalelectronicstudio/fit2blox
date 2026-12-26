"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Copy, LogIn, Sparkles, Ticket } from "lucide-react";
import { createClient } from "@/lib/supabase/browser";
import { CurrencySelect } from "@/components/CurrencySelect";
import { formatPrice, formatRateDate, useCurrency } from "@/lib/currency";
import { PLANS } from "@/lib/plans";
import { useAccount } from "@/lib/use-account";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "billing", label: "Billing & Plans" },
  { id: "about", label: "About" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function SettingsScreen() {
  const params = useSearchParams();
  const requested = params.get("tab");
  const tab: TabId = TABS.some((item) => item.id === requested) ? (requested as TabId) : "overview";
  const { user, tokens, loading } = useAccount();
  const { currency, setCurrency, rates, ratesUpdatedAt } = useCurrency();
  const supabase = useMemo(() => createClient(), []);

  async function signIn() {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-6xl flex-col px-4 py-5 sm:px-6 sm:py-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div className="flex items-center gap-3">
          <BrandMark />
          <div>
            <p className="font-display text-2xl font-extrabold tracking-tight text-white">Settings</p>
            <p className="text-xs font-medium uppercase tracking-[0.22em] text-[#8effc4]">Account & tokens</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CurrencySelect currency={currency} onChange={setCurrency} />
          <Link
            href="/"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white transition hover:bg-white/10"
          >
            <ArrowLeft size={14} />
            Back to Scanner
          </Link>
        </div>
      </header>

      <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Settings sections">
        {TABS.map((item) => {
          const active = tab === item.id;
          return (
            <Link
              key={item.id}
              href={`/settings?tab=${item.id}`}
              role="tab"
              aria-selected={active}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                active
                  ? "bg-[#3dff9a] text-[#062116]"
                  : "border border-white/10 bg-black/30 text-[#d5e4dc] hover:border-[#49c8ff]/60"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>

      <section className="mt-6">
        {tab === "overview" && (
          <Overview user={user} tokens={tokens} loading={loading} onSignIn={signIn} />
        )}
        {tab === "billing" && (
          <Billing
            currency={currency}
            rates={rates}
            ratesUpdatedAt={ratesUpdatedAt}
            signedIn={Boolean(user)}
            onSignIn={signIn}
          />
        )}
        {tab === "about" && <About />}
      </section>
    </main>
  );
}

function Overview({
  user,
  tokens,
  loading,
  onSignIn,
}: {
  user: { id: string; email?: string | null } | null;
  tokens: number | null;
  loading: boolean;
  onSignIn: () => void;
}) {
  const [copied, setCopied] = useState(false);

  async function copyId() {
    if (!user) return;
    try {
      await navigator.clipboard.writeText(user.id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  if (loading) return <LoadingCard label="Loading your account" />;
  if (!user) return <SignInCard onSignIn={onSignIn} />;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
      <article className="flex flex-col rounded-3xl border border-white/10 bg-[var(--panel)] p-5 sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#49c8ff]">Google account</p>
        <h1 className="mt-3 break-all font-display text-2xl font-extrabold text-white sm:text-3xl">
          {user.email || "Google account"}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[#b7c7bf]">
          Scan tokens and top-ups stay on this Google account.
        </p>
        <div className="mt-8 border-t border-white/10 pt-4">
          <p className="text-[11px] leading-5 text-[#7d8f86]">
            Account Reference ID (share this only if you need support)
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
            <code className="max-w-full truncate font-mono text-[11px] text-[#8ea199]">{user.id}</code>
            <button
              type="button"
              onClick={copyId}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8effc4] hover:underline"
            >
              {copied ? <Check size={12} /> : <Copy size={12} />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      </article>

      <article className="rounded-3xl border border-[#3dff9a]/30 bg-[linear-gradient(160deg,rgba(61,255,154,0.16),rgba(16,20,27,0.9))] p-5 sm:p-6">
        <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#8effc4]">
          <Ticket size={14} />
          Scan tokens
        </p>
        <p className="mt-4 font-display text-6xl font-extrabold text-white">{tokens ?? 0}</p>
        <p className="mt-1 text-sm text-[#d5e4dc]">remaining {tokens === 1 ? "scan" : "scans"}</p>
      </article>

      <article className="rounded-3xl border border-white/10 bg-black/25 p-5 sm:p-6 lg:col-span-2">
        <h2 className="font-display text-xl font-bold text-white">How tokens work</h2>
        <ul className="mt-3 space-y-2 text-sm leading-6 text-[#b7c7bf]">
          <li>A new Google sign-in starts with 3 free scan tokens.</li>
          <li>Each outfit scan spends 1 token before the catalog search begins.</li>
          <li>If the AI or Roblox lookup fails after that charge, the token is refunded.</li>
          <li>Top-ups add tokens to this same balance. They do not reset your account.</li>
        </ul>
      </article>
    </div>
  );
}

function Billing({
  currency,
  rates,
  ratesUpdatedAt,
  signedIn,
  onSignIn,
}: {
  currency: string;
  rates: Record<string, number>;
  ratesUpdatedAt: number | null;
  signedIn: boolean;
  onSignIn: () => void;
}) {
  return (
    <div>
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl font-extrabold text-white">Top up scan tokens</h1>
        <p className="mt-2 text-sm leading-6 text-[#b7c7bf]">
          One price, converted live into the currency selected in the header.
        </p>
        <p className="mt-1 text-xs font-medium text-[#8ea199]">
          The price is up to date ({formatRateDate(ratesUpdatedAt)})
        </p>
      </div>
      {!signedIn && (
        <div className="mt-4">
          <SignInCard onSignIn={onSignIn} compact />
        </div>
      )}
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        {PLANS.map((plan) => (
          <article
            key={plan.id}
            className={`flex flex-col rounded-3xl border p-5 sm:p-6 ${
              plan.popular
                ? "border-[#3dff9a] bg-[#3dff9a]/10 shadow-[0_0_32px_rgba(61,255,154,0.12)]"
                : "border-white/10 bg-[#10141b]"
            }`}
          >
            <div className="mb-4 flex h-6 items-center">
              {plan.popular ? (
                <span className="rounded-full bg-[#f5c15d] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#1a1406]">
                  Most Popular
                </span>
              ) : null}
            </div>
            <h2 className="font-display text-2xl font-extrabold text-white">{plan.name}</h2>
            <p className="mt-3 text-sm font-semibold text-[#49c8ff]">{plan.tokens} Scan Tokens</p>
            <p className="mt-4 font-display text-4xl font-extrabold text-white">
              {formatPrice(plan.usd, currency, rates)}
            </p>
            <p className="mt-4 flex-1 text-sm leading-6 text-[#b7c7bf]">{plan.blurb}</p>
            <Link
              href={`/checkout?plan=${plan.id}`}
              className="mt-6 inline-flex h-12 items-center justify-center rounded-2xl bg-[#3dff9a] text-sm font-bold text-[#062116] transition hover:bg-[#6dffb4]"
            >
              Buy Plan
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}

function About() {
  return (
    <div className="max-w-3xl space-y-4">
      <article className="rounded-3xl border border-white/10 bg-[var(--panel)] p-5 sm:p-6">
        <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#8effc4]">
          <Sparkles size={14} />
          What Fit2Blox does
        </p>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-white">Steal the look, then shop the catalog</h1>
        <p className="mt-3 text-sm leading-7 text-[#b7c7bf]">
          Fit2Blox reads a photo of a real outfit or character, names the pieces in marketplace language, and pulls priced Roblox catalog matches. You get a Robux estimate and direct links so you can rebuild the avatar yourself.
        </p>
      </article>
      <article className="rounded-3xl border border-[#f5c15d]/30 bg-[rgba(245,193,93,0.08)] p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-[#f5c15d]">Disclaimer</h2>
        <p className="mt-3 text-sm leading-7 text-[#f3e6c4]">
          Fit2Blox is an independent fan-built tool and is not affiliated with, endorsed by, or sponsored by Roblox Corporation. Roblox, the Roblox logo, and Robux are trademarks of Roblox Corporation.
        </p>
      </article>
      <article className="rounded-3xl border border-white/10 bg-black/25 p-5 sm:p-6">
        <h2 className="font-display text-xl font-bold text-white">Support</h2>
        <p className="mt-3 text-sm leading-7 text-[#b7c7bf]">
          For manual top-ups and account help, email Digital Electronic Studio and include the Account Reference ID from the Overview tab. That ID is how a payment is matched to your token balance.
        </p>
        <a
          href="mailto:digitalelectronicstudio@gmail.com"
          className="mt-4 inline-flex text-sm font-semibold text-[#49c8ff] underline-offset-4 hover:underline"
        >
          digitalelectronicstudio@gmail.com
        </a>
      </article>
    </div>
  );
}

function SignInCard({ onSignIn, compact = false }: { onSignIn: () => void; compact?: boolean }) {
  return (
    <div className="rounded-3xl border border-white/10 bg-black/30 p-5 sm:p-6">
      <h2 className="font-display text-2xl font-extrabold text-white">Sign in to see your account</h2>
      {!compact && (
        <p className="mt-2 max-w-xl text-sm leading-6 text-[#b7c7bf]">
          Google sign-in unlocks your 3 free scans, your account reference, and the token balance tied to future top-ups.
        </p>
      )}
      <button
        type="button"
        onClick={onSignIn}
        className="mt-4 inline-flex h-12 items-center gap-2 rounded-full bg-white px-4 text-sm font-bold text-[#10141b] hover:bg-[#d9ffe9]"
      >
        <LogIn size={16} />
        Sign in with Google
      </button>
    </div>
  );
}

function LoadingCard({ label }: { label: string }) {
  return (
    <div className="rounded-3xl border border-white/10 bg-black/25 px-5 py-10 text-sm text-[#9aafa6]">{label}…</div>
  );
}

function BrandMark() {
  return (
    <span className="grid h-11 w-11 grid-cols-2 gap-1 rounded-xl bg-black/50 p-2 shadow-[0_0_24px_rgba(61,255,154,0.25)] ring-1 ring-[#3dff9a]/50">
      <span className="rounded-[3px] bg-[#3dff9a]" />
      <span className="rounded-[3px] bg-[#49c8ff]" />
      <span className="rounded-[3px] bg-white/80" />
      <span className="rounded-[3px] bg-[#3dff9a]/70" />
    </span>
  );
}