import type { Metadata } from "next";
import { Suspense } from "react";
import { CheckoutScreen } from "./checkout-screen";

export const metadata: Metadata = {
  title: "Checkout — Fit2Blox",
  description: "Review a Fit2Blox token pack before completing a top-up.",
};

export default function CheckoutPage() {
  return (
    <Suspense fallback={<CheckoutFallback />}>
      <CheckoutScreen />
    </Suspense>
  );
}

function CheckoutFallback() {
  return (
    <main className="mx-auto flex min-h-full w-full max-w-3xl flex-col px-4 py-8 sm:px-6">
      <p className="text-sm text-[#9aafa6]">Loading checkout…</p>
    </main>
  );
}
