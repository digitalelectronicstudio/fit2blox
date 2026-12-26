export type PlanId = "starter" | "creator" | "pro";

export type Plan = {
  id: PlanId;
  name: string;
  tokens: number;
  usd: number;
  idr: number;
  blurb: string;
  popular: boolean;
};

export const PLANS: Plan[] = [
  {
    id: "starter",
    name: "Starter Pack",
    tokens: 15,
    usd: 1.99,
    idr: 15000,
    blurb: "Great for testing outfits",
    popular: false,
  },
  {
    id: "creator",
    name: "Creator Pack",
    tokens: 50,
    usd: 4.99,
    idr: 39000,
    blurb: "Best value for Roblox content creators",
    popular: true,
  },
  {
    id: "pro",
    name: "Pro Studio Pack",
    tokens: 150,
    usd: 9.99,
    idr: 79000,
    blurb: "For daily UGC outfit hunting",
    popular: false,
  },
];

export function getPlan(id: string | null | undefined) {
  return PLANS.find((plan) => plan.id === id) ?? null;
}
