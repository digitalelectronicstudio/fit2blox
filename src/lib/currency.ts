"use client";

import { useEffect, useState } from "react";

export const FALLBACK_RATES: Record<string, number> = {
  USD: 1,
  IDR: 16200,
  EUR: 0.92,
  GBP: 0.79,
  SGD: 1.34,
  MYR: 4.45,
  PHP: 58,
  AUD: 1.54,
};

export const CURRENCY_OPTIONS = [
  { code: "USD", label: "USD $" },
  { code: "IDR", label: "IDR Rp" },
  { code: "EUR", label: "EUR €" },
  { code: "GBP", label: "GBP £" },
  { code: "SGD", label: "SGD S$" },
  { code: "MYR", label: "MYR RM" },
] as const;

export type CurrencyCode = (typeof CURRENCY_OPTIONS)[number]["code"];

const RATES_KEY = "fit2blox.fx.v1";
const CURRENCY_KEY = "fit2blox.currency";
const HOUR = 60 * 60 * 1000;
const RATE_URL = "https://open.er-api.com/v6/latest/USD";

type RateCache = { savedAt: number; rates: Record<string, number> };

let memoryCache: RateCache | null = null;

export function isCurrencyCode(value: string): value is CurrencyCode {
  return CURRENCY_OPTIONS.some((option) => option.code === value);
}

export function formatRateDate(timestamp: number | null) {
  const date = new Date(timestamp ?? Date.now());
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(safe);
}

export function formatListedUsd(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatListedIdr(amount: number) {
  const formatted = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
  return formatted.replace(/^Rp\s*/, "Rp ");
}

export function formatPrice(usdAmount: number, currency: string, rates: Record<string, number>) {
  const rate = rates[currency];
  const safeRate = typeof rate === "number" && Number.isFinite(rate) && rate > 0 ? rate : 1;
  const value = usdAmount * safeRate;
  const zeroDecimal = currency === "IDR";
  const code = isCurrencyCode(currency) ? currency : "USD";

  try {
    const formatted = new Intl.NumberFormat(zeroDecimal ? "id-ID" : "en-US", {
      style: "currency",
      currency: code,
      minimumFractionDigits: zeroDecimal ? 0 : 2,
      maximumFractionDigits: zeroDecimal ? 0 : 2,
    }).format(zeroDecimal ? Math.round(value) : value);
    return code === "IDR" ? formatted.replace(/^Rp\s*/, "Rp ") : formatted;
  } catch {
    return formatListedUsd(usdAmount);
  }
}

function readFreshCache(): RateCache | null {
  if (memoryCache && Date.now() - memoryCache.savedAt < HOUR) return memoryCache;
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(RATES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RateCache;
    if (!parsed?.rates || typeof parsed.savedAt !== "number") return null;
    if (Date.now() - parsed.savedAt >= HOUR) return null;
    memoryCache = parsed;
    return parsed;
  } catch {
    return null;
  }
}

function readCache(): Record<string, number> | null {
  return readFreshCache()?.rates ?? null;
}

function writeCache(rates: Record<string, number>) {
  const entry: RateCache = { savedAt: Date.now(), rates };
  memoryCache = entry;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(RATES_KEY, JSON.stringify(entry));
  } catch {
    // Ignore private-mode storage failures.
  }
}

export async function loadRates() {
  const cached = readCache();
  if (cached) return cached;

  try {
    const response = await fetch(RATE_URL);
    if (!response.ok) throw new Error("Exchange rates are unavailable.");
    const body = (await response.json()) as { rates?: Record<string, number> };
    const rates = { ...FALLBACK_RATES, ...(body.rates ?? {}) };
    writeCache(rates);
    return rates;
  } catch {
    return { ...FALLBACK_RATES };
  }
}

export function useCurrency() {
  const [currency, setCurrencyState] = useState<CurrencyCode>("USD");
  const [rates, setRates] = useState<Record<string, number>>(FALLBACK_RATES);
  const [ratesUpdatedAt, setRatesUpdatedAt] = useState<number | null>(null);

  useEffect(() => {
    const saved = window.localStorage.getItem(CURRENCY_KEY);
    if (saved && isCurrencyCode(saved)) setCurrencyState(saved);

    const cached = readFreshCache();
    if (cached) {
      setRates(cached.rates);
      setRatesUpdatedAt(cached.savedAt);
    }

    let active = true;
    if (!cached) {
      void loadRates().then((next) => {
        if (!active) return;
        setRates(next);
        setRatesUpdatedAt(memoryCache?.savedAt ?? Date.now());
      });
    }
    return () => {
      active = false;
    };
  }, []);

  function setCurrency(next: string) {
    if (!isCurrencyCode(next)) return;
    setCurrencyState(next);
    try {
      window.localStorage.setItem(CURRENCY_KEY, next);
    } catch {
      // The in-memory choice still updates this page.
    }
  }

  return { currency, setCurrency, rates, ratesUpdatedAt };
}