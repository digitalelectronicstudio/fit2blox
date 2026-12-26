"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ImagePlus,
  LogIn,
  LogOut,
  ScanSearch,
  Settings,
  Sparkles,
  Ticket,
  Trash2,
  WandSparkles,
  X,
} from "lucide-react";
import type { CatalogMatch, ScanFailure, ScanSuccess } from "@/lib/scan";
import { CatalogCards, type SlotGroup } from "@/components/CatalogCards";
import { createClient } from "@/lib/supabase/browser";

const ACCEPT = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;
const STEPS = [
  "Reading the silhouette",
  "Naming hair, clothes, and extras",
  "Searching the Roblox catalog",
  "Adding up the Robux",
];

type Status = "idle" | "scanning" | "done" | "error";
type ExtendedScanSuccess = ScanSuccess & { slots?: SlotGroup[] };
type AuthUser = { id: string; email?: string } | null;

export default function Home() {
  const supabase = useMemo(() => createClient(), []);
  const inputRef = useRef<HTMLInputElement>(null);

  const [user, setUser] = useState<AuthUser>(null);
  const [tokens, setTokens] = useState<number | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ExtendedScanSuccess | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<Record<string, number>>({});
  const [copiedIds, setCopiedIds] = useState(false);
  const [outOfTokensOpen, setOutOfTokensOpen] = useState(false);
  const closeOutOfTokens = useCallback(() => setOutOfTokensOpen(false), []);

  const loadAccount = useCallback(async () => {
    try {
      const res = await fetch("/api/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
        setTokens(typeof data.tokens === "number" ? data.tokens : 0);
      }
    } catch {
      // Ignore fetch errors
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccount();
  }, [loadAccount]);

  useEffect(() => {
    if (status !== "scanning") return;
    const timer = window.setInterval(() => {
      setStep((current) => (current + 1) % STEPS.length);
    }, 1400);
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function signInWithGoogle() {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  }

  async function signOut() {
    await supabase.auth.signOut();
    setUser(null);
    setTokens(null);
    setResult(null);
    setError("");
  }

  const fileLabel = useMemo(() => {
    if (!file) return "JPG, PNG, or WEBP · 5 MB max";
    const size =
      file.size >= 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;
    return `${file.name} · ${size}`;
  }, [file]);

  const activeSlots: SlotGroup[] = useMemo(() => {
    if (!result) return [];
    if (Array.isArray(result.slots) && result.slots.length > 0) return result.slots;
    return result.items.map((item) => ({ keyword: item.keyword, options: [item] }));
  }, [result]);

  const activeItems: CatalogMatch[] = useMemo(() => {
    return activeSlots
      .map((slot) => slot.options[selectedIdx[slot.keyword] ?? 0] ?? slot.options[0])
      .filter(Boolean);
  }, [activeSlots, selectedIdx]);

  const dynamicTotalPrice = useMemo(() => {
    return activeItems.reduce((sum, item) => sum + item.price, 0);
  }, [activeItems]);

  function takeFile(next: File | null) {
    if (!next) return;
    if (!ACCEPT.includes(next.type)) {
      setError("Use a JPG, PNG, or WEBP image.");
      setStatus("error");
      return;
    }
    if (next.size > MAX_BYTES) {
      setError("That photo is over 5 MB. Try a smaller file.");
      setStatus("error");
      return;
    }
    if (preview) URL.revokeObjectURL(preview);
    setFile(next);
    setPreview(URL.createObjectURL(next));
    setResult(null);
    setSelectedIdx({});
    setError("");
    setStatus("idle");
  }

  function clearFile() {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview(null);
    setResult(null);
    setSelectedIdx({});
    setError("");
    setStatus("idle");
    if (inputRef.current) inputRef.current.value = "";
  }

  function cycleOption(keyword: string, optionCount: number) {
    if (optionCount <= 1) return;
    setSelectedIdx((prev) => ({
      ...prev,
      [keyword]: ((prev[keyword] ?? 0) + 1) % optionCount,
    }));
  }

  async function copyAllIds() {
    if (activeItems.length === 0) return;
    const text = activeItems.map((item) => `${item.name}: ${item.id}`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedIds(true);
      window.setTimeout(() => setCopiedIds(false), 2000);
    } catch {}
  }

  async function scanOutfit() {
    if (!file || status === "scanning") return;
    if (!user) {
      setError("Please sign in with Google first to use your free scans.");
      setStatus("error");
      return;
    }
    if (tokens !== null && tokens <= 0) {
      setOutOfTokensOpen(true);
      return;
    }

    setStatus("scanning");
    setStep(0);
    setError("");
    setResult(null);
    setSelectedIdx({});

    const body = new FormData();
    body.set("image", file);

    try {
      const response = await fetch("/api/scan", { method: "POST", body });
      const payload = (await response.json()) as ExtendedScanSuccess & ScanFailure;
      await loadAccount();

      if (response.status === 403) {
        setOutOfTokensOpen(true);
        setStatus("idle");
        return;
      }
      if (!response.ok) {
        setResult(
          payload.keywords
            ? { keywords: payload.keywords, unmatched: payload.keywords, totalPrice: 0, items: [] }
            : null,
        );
        setError(payload.error || "The scan failed. Try another photo.");
        setStatus("error");
        return;
      }
      setResult(payload);
      setStatus("done");
    } catch {
      setError("The scan could not reach the server. Check your connection and try again.");
      setStatus("error");
    }
  }

  const noTokensLeft = Boolean(user && tokens !== null && tokens <= 0);

  return (
    <main className="mx-auto flex min-h-full w-full max-w-6xl flex-col px-4 py-5 sm:px-6 sm:py-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 grid-cols-2 gap-1 rounded-xl bg-black/50 p-2 shadow-[0_0_24px_rgba(61,255,154,0.25)] ring-1 ring-[#3dff9a]/50">
            <span className="rounded-[3px] bg-[#3dff9a]" />
            <span className="rounded-[3px] bg-[#49c8ff]" />
            <span className="rounded-[3px] bg-white/80" />
            <span className="rounded-[3px] bg-[#3dff9a]/70" />
          </span>
          <div>
            <p className="font-display text-2xl font-extrabold tracking-tight text-white">Fit2Blox</p>
            <p className="text-xs font-medium uppercase tracking-[0.22em] text-[#8effc4]">
              AI Roblox Steal the Look
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!authLoading && user ? (
            <>
              <Link
                href="/settings"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#3dff9a]/40 bg-[#3dff9a]/10 px-3.5 py-1.5 text-xs font-bold text-[#8effc4] transition hover:bg-[#3dff9a]/20"
              >
                <Ticket size={14} />
                {tokens ?? 0} {tokens === 1 ? "scan" : "scans"} left
              </Link>
              <Link href="/settings" className="hidden max-w-48 truncate text-xs text-[#9aafa6] underline-offset-4 hover:text-white hover:underline sm:inline">
                {user.email}
              </Link>
              <Link
                href="/settings"
                aria-label="Settings"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white transition hover:bg-white/10"
              >
                <Settings size={14} />
              </Link>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/10"
              >
                <LogOut size={13} />
                Sign out
              </button>
            </>
          ) : !authLoading ? (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-bold text-[#10141b] shadow-[0_0_20px_rgba(255,255,255,0.2)] transition hover:bg-[#d9ffe9]"
            >
              <LogIn size={14} />
              Sign in with Google (3 Free Scans)
            </button>
          ) : null}
        </div>
      </header>

      <section className="mt-8 max-w-3xl">
        <h1 className="font-display text-3xl font-extrabold leading-tight text-white sm:text-5xl">
          Turn Any Real-Life Outfit or Character into a Roblox Avatar
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-[#b7c7bf] sm:text-lg">
          Drop a photo. Fit2Blox reads the fit, hunts the marketplace, and builds a priced avatar kit you can open on Roblox.
        </p>
      </section>

      <section className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
        <div className="rounded-3xl border border-white/10 bg-[var(--panel)] p-4 shadow-[0_20px_80px_rgba(0,0,0,0.35)] backdrop-blur sm:p-5">
          <label
            htmlFor="outfit-file"
            onDragEnter={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={(e) => { e.preventDefault(); setDragOver(false); }}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); takeFile(e.dataTransfer.files?.[0] ?? null); }}
            className={`relative flex min-h-72 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border border-dashed px-5 py-8 text-center transition ${
              dragOver
                ? "border-[#3dff9a] bg-[#3dff9a]/10"
                : "border-[#3dff9a]/35 bg-black/30 hover:border-[#49c8ff]/70"
            }`}
          >
            <input
              ref={inputRef}
              id="outfit-file"
              type="file"
              accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
              className="sr-only"
              onChange={(e) => takeFile(e.target.files?.[0] ?? null)}
            />
            {preview ? (
              <div className="relative aspect-[4/5] w-full max-w-sm overflow-hidden rounded-xl bg-black ring-1 ring-white/10">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preview}
                  alt="Selected outfit preview"
                  className="h-full w-full object-cover"
                />
                {status === "scanning" && (
                  <div className="pointer-events-none absolute inset-0">
                    <div className="absolute inset-x-0 top-0 h-1/3 scanline" />
                    <div className="absolute inset-0 bg-[linear-gradient(rgba(61,255,154,0.08)_1px,transparent_1px)] bg-[length:100%_8px]" />
                  </div>
                )}
              </div>
            ) : (
              <>
                <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-[#3dff9a]/10 text-[#3dff9a] ring-1 ring-[#3dff9a]/40">
                  <ImagePlus size={26} />
                </span>
                <p className="font-display text-xl font-bold text-white">Drop an outfit photo</p>
                <p className="mt-2 text-sm text-[#9aafa6]">or click to choose a file</p>
              </>
            )}
          </label>

          <div className="mt-4 flex items-center justify-between gap-3 text-sm text-[#9aafa6]">
            <p className="truncate">{fileLabel}</p>
            {file && (
              <button
                type="button"
                onClick={clearFile}
                className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[#ffb4b4] hover:bg-white/5"
              >
                <Trash2 size={14} />
                Remove
              </button>
            )}
          </div>

          {!authLoading && !user ? (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="mt-4 flex h-14 w-full items-center justify-center gap-3 rounded-2xl bg-white text-base font-bold text-[#10141b] shadow-[0_0_28px_rgba(255,255,255,0.2)] transition hover:bg-[#d9ffe9]"
            >
              <LogIn size={18} />
              Sign in with Google to Scan
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                if (noTokensLeft) {
                  setOutOfTokensOpen(true);
                  return;
                }
                void scanOutfit();
              }}
              disabled={status === "scanning" || (!noTokensLeft && !file)}
              className="mt-4 flex h-14 w-full items-center justify-center gap-3 rounded-2xl bg-[#3dff9a] text-base font-bold text-[#062116] shadow-[0_0_32px_rgba(61,255,154,0.28)] transition hover:bg-[#6dffb4] disabled:bg-white/10 disabled:text-white/40 disabled:shadow-none"
            >
              {status === "scanning" ? (
                <>
                  <span className="relative grid h-5 w-5 place-items-center">
                    <span className="absolute inset-0 rounded-full border border-[#062116]/40 pulse-ring" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#062116]" />
                  </span>
                  {STEPS[step]}
                </>
              ) : (
                <>
                  <ScanSearch size={18} />
                  Scan Outfit (1 Token)
                </>
              )}
            </button>
          )}
        </div>

        <div className="min-w-0">
          {error && (
            <p
              role="alert"
              className="mb-4 rounded-2xl border border-[#ff8d8d]/40 bg-[#ff8d8d]/10 px-4 py-3 text-sm text-[#ffd0d0]"
            >
              {error}
            </p>
          )}

          {!result && status !== "done" && (
            <div className="rounded-3xl border border-white/10 bg-black/25 p-5 sm:p-6">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[#49c8ff]">
                <Sparkles size={14} />
                How the scan works
              </p>
              <ol className="mt-5 space-y-4">
                {[
                  ["01", "Sign in with Google to claim 3 free scan tokens."],
                  ["02", "Upload a real outfit or a character still."],
                  [
                    "03",
                    "Each keyword pulls priced Roblox options you can swap, then the Robux total lands here.",
                  ],
                ].map(([index, copy]) => (
                  <li key={index} className="flex gap-4">
                    <span className="font-display text-lg font-extrabold text-[#3dff9a]">
                      {index}
                    </span>
                    <span className="pt-0.5 text-[#d5e4dc]">{copy}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {result && (
            <CatalogCards
              keywords={result.keywords}
              unmatched={result.unmatched}
              activeSlots={activeSlots}
              activeItems={activeItems}
              selectedIdx={selectedIdx}
              dynamicTotalPrice={dynamicTotalPrice}
              copiedIds={copiedIds}
              onCycleOption={cycleOption}
              onCopyAllIds={copyAllIds}
            />
          )}
        </div>
      </section>

      <footer className="mt-10 flex items-center gap-2 border-t border-white/10 py-6 text-sm text-[#8ea199]">
        <WandSparkles size={15} />
        Prices come from the public Roblox catalog and can change.
      </footer>
      <OutOfTokensModal open={outOfTokensOpen} onClose={closeOutOfTokens} />
    </main>
  );
}

function OutOfTokensModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 px-4 backdrop-blur-sm"
      role="presentation"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="out-of-tokens-title"
        className="w-full max-w-md rounded-3xl border border-[#3dff9a]/40 bg-[#10141b] p-6 shadow-[0_0_48px_rgba(61,255,154,0.16)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#f5c15d]/15 text-[#f5c15d] ring-1 ring-[#f5c15d]/40">
            <Ticket size={22} />
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-9 w-9 place-items-center rounded-full text-[#9aafa6] hover:bg-white/10 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>
        <h2 id="out-of-tokens-title" className="mt-4 font-display text-2xl font-extrabold text-white">
          You are out of scan tokens
        </h2>
        <p className="mt-3 text-sm leading-6 text-[#b7c7bf]">
          You have used all 3 free scan tokens. Top up to keep turning outfits into Roblox avatar kits.
        </p>
        <Link
          href="/settings?tab=billing"
          className="mt-6 flex h-12 items-center justify-center rounded-2xl bg-[#3dff9a] text-sm font-bold text-[#062116] hover:bg-[#6dffb4]"
        >
          View Plans & Top Up
        </Link>
      </div>
    </div>
  );
}
