"use client";

import Image from "next/image";
import { Check, Copy, ExternalLink, RefreshCw } from "lucide-react";
import type { CatalogMatch } from "@/lib/scan";

export type SlotGroup = {
  keyword: string;
  options: CatalogMatch[];
};

type Props = {
  keywords: string[];
  unmatched: string[];
  activeSlots: SlotGroup[];
  activeItems: CatalogMatch[];
  selectedIdx: Record<string, number>;
  dynamicTotalPrice: number;
  copiedIds: boolean;
  onCycleOption: (keyword: string, optionCount: number) => void;
  onCopyAllIds: () => void;
};

export function CatalogCards({
  keywords,
  unmatched,
  activeSlots,
  activeItems,
  selectedIdx,
  dynamicTotalPrice,
  copiedIds,
  onCycleOption,
  onCopyAllIds,
}: Props) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8effc4]">
          Detected by AI
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {keywords.map((keyword) => (
            <span
              key={keyword}
              className="rounded-full border border-[#3dff9a]/30 bg-[#3dff9a]/10 px-3 py-1.5 text-sm text-[#d9ffe9]"
            >
              {keyword}
            </span>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-3 rounded-3xl border border-[#f5c15d]/30 bg-[linear-gradient(135deg,rgba(245,193,93,0.14),rgba(61,255,154,0.05))] px-5 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#f5c15d]">
            Avatar kit
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold text-white sm:text-3xl">
            Total Estimated Price: {dynamicTotalPrice.toLocaleString("en-US")} Robux
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <p className="text-sm text-[#d7c59a]">
            {activeItems.length} priced {activeItems.length === 1 ? "piece" : "pieces"}
          </p>
          {activeItems.length > 0 && (
            <button
              type="button"
              onClick={onCopyAllIds}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#f5c15d]/40 bg-black/40 px-3 py-1.5 text-xs font-bold text-[#f5c15d] transition hover:bg-[#f5c15d] hover:text-[#1a1406]"
            >
              {copiedIds ? <Check size={14} /> : <Copy size={14} />}
              {copiedIds ? "Copied IDs!" : "Copy All IDs"}
            </button>
          )}
        </div>
      </div>

      {unmatched.length > 0 && activeItems.length > 0 && (
        <p className="text-sm text-[#b7c7bf]">
          No priced match for {unmatched.join(", ")}.
        </p>
      )}

      {activeSlots.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {activeSlots.map((slot) => {
            const currentIndex = selectedIdx[slot.keyword] ?? 0;
            const item = slot.options[currentIndex] ?? slot.options[0];
            if (!item) return null;
            const optionCount = slot.options.length;
            const catalogHref =
              "https://" + ["www", "roblox", "com"].join(".") + "/catalog/" + item.id;

            return (
              <article
                key={`${slot.keyword}-${item.id}`}
                className="overflow-hidden rounded-3xl border border-white/10 bg-[#10141b]"
              >
                <div className="relative aspect-square bg-[#07090d]">
                  {item.thumbnailUrl ? (
                    <Image
                      src={item.thumbnailUrl}
                      alt={item.name}
                      fill
                      sizes="(max-width: 640px) 100vw, 320px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="grid h-full place-items-center text-sm text-[#8ea199]">
                      No thumbnail
                    </div>
                  )}

                  {optionCount > 1 && (
                    <button
                      type="button"
                      onClick={() => onCycleOption(slot.keyword, optionCount)}
                      title="Swap to another catalog option"
                      className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/75 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur transition hover:border-[#3dff9a] hover:text-[#3dff9a]"
                    >
                      <RefreshCw size={12} />
                      Swap ({currentIndex + 1}/{optionCount})
                    </button>
                  )}
                </div>

                <div className="space-y-3 p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#49c8ff]">
                    {item.keyword}
                  </p>
                  <h2 className="font-display text-lg font-bold leading-snug text-white">
                    {item.name}
                  </h2>
                  <p className="text-sm text-[#9aafa6]">by {item.creatorName}</p>
                  <div className="flex items-center justify-between gap-3">
                    <p className="inline-flex items-center gap-2 font-semibold text-[#f5c15d]">
                      <RobuxMark />
                      {item.price.toLocaleString("en-US")} Robux
                    </p>
                    <a
                      href={catalogHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white px-3 text-sm font-bold text-[#10141b] hover:bg-[#d9ffe9]"
                    >
                      View on Roblox
                      <ExternalLink size={14} />
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

function RobuxMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 1.2 14.2 4.6v6.8L8 14.8 1.8 11.4V4.6L8 1.2Z" fill="#f5c15d" />
      <path d="M6.1 5.2h3.8L8.7 7.4h2.1L7.2 11.6l.8-2.6H6.1L6.1 5.2Z" fill="#1a1406" />
    </svg>
  );
}
