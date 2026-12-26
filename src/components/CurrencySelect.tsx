"use client";

import { CURRENCY_OPTIONS, type CurrencyCode } from "@/lib/currency";

type Props = {
  currency: CurrencyCode;
  onChange: (currency: string) => void;
};

export function CurrencySelect({ currency, onChange }: Props) {
  return (
    <label className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9aafa6]">
      <span className="sr-only">Display currency</span>
      <select
        aria-label="Display currency"
        value={currency}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 cursor-pointer appearance-none rounded-full border border-white/15 bg-[#10141b] bg-[length:12px] bg-[right_0.8rem_center] bg-no-repeat px-3 pr-8 text-xs font-bold tracking-normal text-white outline-none transition hover:border-[#49c8ff]/70 focus:border-[#3dff9a]"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12' fill='none'%3E%3Cpath d='M2.5 4.5 6 8l3.5-3.5' stroke='%239aafa6' stroke-width='1.4' stroke-linecap='round'/%3E%3C/svg%3E\")",
        }}
      >
        {CURRENCY_OPTIONS.map((option) => (
          <option key={option.code} value={option.code}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
