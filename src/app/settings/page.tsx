import type { Metadata } from "next";
import { Suspense } from "react";
import { SettingsScreen } from "./settings-screen";

export const metadata: Metadata = {
  title: "Settings — Fit2Blox",
  description: "Review your Fit2Blox tokens, top-up plans, and account details.",
};

export default function SettingsPage() {
  return (
    <Suspense fallback={<RouteFallback label="Loading settings" />}>
      <SettingsScreen />
    </Suspense>
  );
}

function RouteFallback({ label }: { label: string }) {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-6xl flex-col px-4 py-8 sm:px-6">
      <p className="text-sm text-[#9aafa6]">{label}…</p>
    </main>
  );
}
