"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Check, Copy, LogIn } from "lucide-react";
import { createClient } from "@/lib/supabase/browser";
import { CurrencySelect } from "@/components/CurrencySelect";
import { formatPrice, formatRateDate, useCurrency } from "@/lib/currency";
import { getPlan } from "@/lib/plans";
import { useAccount } from "@/lib/use-account";

export function CheckoutScreen() {
  const params = useSearchParams();
  const plan = getPlan(params.get("plan"));
  const { user, loading } = useAccount();
  const { currency, setCurrency, rates, ratesUpdatedAt } = useCurrency();
  const [copied, setCopied] = useState(false);
  const supabase = useMemo(() => createClient(), []);
  const livePrice = plan ? formatPrice(plan.usd, currency, rates) : "";

  async function signIn() {
    const next = plan ? `/checkout?plan=${plan.id}` : "/checkout";
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
  }

  async function copyOrder() {
    if (!plan) return;
    const lines = [
      `Email: ${user?.email || "Not signed in"}`,
      `Account Reference ID: ${user?.id || "Not signed in"}`,
      `Selected Plan: ${plan.name} (${plan.tokens} Scan Tokens, ${livePrice})`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 py-5 sm:px-6 sm:py-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#8effc4]">Fit2Blox checkout</p>
          <h1 className="mt-1 font-display text-3xl font-extrabold text-white">Confirm your pack</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <CurrencySelect currency={currency} onChange={setCurrency} />
          <Link
            href="/settings?tab=billing"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 text-xs font-semibold text-white hover:bg-white/10"
          >
            <ArrowLeft size={14} />
            Back to Plans
          </Link>
        </div>
      </header>

      {!plan ? (
        <section className="mt-8 rounded-3xl border border-white/10 bg-black/30 p-6">
          <h2 className="font-display text-2xl font-bold text-white">Pick a plan first</h2>
          <p className="mt-2 text-sm text-[#b7c7bf]">This checkout link does not match Starter, Creator, or Pro.</p>
          <Link
            href="/settings?tab=billing"
            className="mt-5 inline-flex h-12 items-center rounded-2xl bg-[#3dff9a] px-4 text-sm font-bold text-[#062116]"
          >
            View Plans
          </Link>
        </section>
      ) : (
        <section className="mt-8 space-y-4">
          <article className="rounded-3xl border border-[#3dff9a]/35 bg-[linear-gradient(160deg,rgba(61,255,154,0.14),rgba(16,20,27,0.92))] p-5 sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8effc4]">{plan.name}</p>
            <p className="mt-3 font-display text-4xl font-extrabold text-white">{livePrice}</p>
            <p className="mt-2 text-xs font-medium text-[#8ea199]">
              The price is up to date ({formatRateDate(ratesUpdatedAt)})
            </p>
            <dl className="mt-5 text-sm">
              <div>
                <dt className="text-[#9aafa6]">Tokens</dt>
                <dd className="mt-1 font-semibold text-white">{plan.tokens} Scan Tokens</dd>
              </div>
            </dl>
            <p className="mt-4 text-sm text-[#b7c7bf]">{plan.blurb}</p>
          </article>

          <article className="rounded-3xl border border-[#49c8ff]/30 bg-[#49c8ff]/10 p-5">
            <p className="text-sm font-semibold text-[#d8f4ff]">
              Automated Payment Gateway (Lemon Squeezy & QRIS) Coming Soon
            </p>
            <p className="mt-2 text-sm leading-6 text-[#b7d7e4]">
              Copy your order details and send them with your payment while automatic verification is being finished. Tokens are added to the account reference below.
            </p>
          </article>

          <article className="rounded-3xl border border-white/10 bg-[#10141b] p-5 sm:p-6">
            <h2 className="font-display text-xl font-bold text-white">Buyer</h2>
            {loading ? (
              <p className="mt-3 text-sm text-[#9aafa6]">Loading your account…</p>
            ) : user ? (
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-[#9aafa6]">Email</dt>
                  <dd className="mt-1 break-all font-semibold text-white">{user.email || "Google account"}</dd>
                </div>
                <div>
                  <dt className="text-[#9aafa6]">Account Reference ID</dt>
                  <dd className="mt-1 break-all font-mono text-xs text-[#8ea199]">{user.id}</dd>
                </div>
              </dl>
            ) : (
              <div className="mt-4">
                <p className="text-sm text-[#b7c7bf]">Sign in with Google so this order can be matched to your token balance.</p>
                <button
                  type="button"
                  onClick={signIn}
                  className="mt-4 inline-flex h-12 items-center gap-2 rounded-full bg-white px-4 text-sm font-bold text-[#10141b] hover:bg-[#d9ffe9]"
                >
                  <LogIn size={16} />
                  Sign in with Google
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={copyOrder}
              className="mt-5 inline-flex h-12 items-center gap-2 rounded-2xl bg-[#3dff9a] px-4 text-sm font-bold text-[#062116] hover:bg-[#6dffb4]"
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? "Order details copied" : "Copy Order Details"}
            </button>
          </article>

          <p className="text-sm leading-6 text-[#9aafa6]">
            Need help with this order? Email{" "}
            <a
              href="mailto:digitalelectronicstudio@gmail.com"
              className="font-semibold text-[#49c8ff] underline-offset-4 hover:underline"
            >
              digitalelectronicstudio@gmail.com
            </a>
            .
          </p>
        </section>
      )}
    </main>
  );
}