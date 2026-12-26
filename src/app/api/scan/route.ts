import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

const PROMPT = `You are a Roblox UGC stylist building a "steal the look" avatar from one photo.
First, privately identify the outfit aesthetic, dominant colors, and material. Aesthetics include Y2K, streetwear, anime cosplay, goth, preppy, cyber, coquette, and military. Use that read only to choose search words. Do not output it.

Then return pure JSON with this shape only: {"items":["keyword 1","keyword 2"]}

Slot rules:
- Maximum 5 keywords, one per visible Roblox body slot. Never put two items in the same slot.
- Skip a slot you cannot see. Keep this order and drop empty slots:
  1. Hair / head. Popular UGC phrases such as "messy black wolfcut hair", "blonde anime spiky hair", "brown fluffy hair".
  2. Hat, glasses, face, or neck accessory. Examples: "black cat ear headphones", "white star sunglasses", "silver cross chain".
  3. Top, jacket, or shirt. Examples: "black oversized zip hoodie", "white graphic crop top", "dark denim jacket".
  4. Pants, skirt, or other bottoms. Examples: "baggy dark gray cargo pants", "black pleated skirt", "ripped baggy jeans".
  5. Back, waist, wings, or held accessory. Examples: "black angel wings", "cyber katana back", "white bow backpack".
- Each keyword is a 2 to 6 word English Roblox Marketplace search phrase.
- Put the color, material, and specific item noun in every phrase.
- Roblox rule: never output a generic noun alone. Forbidden alone: "shirt", "pants", "shoes", "hair", "hat", "top", "jacket", "skirt". Classic Roblox shoes are part of the pants item, so if the shoes stand out, fold them into the bottoms phrase, for example "baggy jeans with white sneakers".
- No sentences, no markdown, and no extra keys.`;

const COLOR_WORDS = new Set([
  "black",
  "white",
  "pink",
  "red",
  "blue",
  "green",
  "yellow",
  "purple",
  "brown",
  "gray",
  "grey",
  "beige",
]);

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "for",
  "from",
  "in",
  "into",
  "of",
  "on",
  "or",
  "the",
  "to",
  "with",
]);

const BARE_NOUNS = new Set([
  "shirt",
  "shirts",
  "pants",
  "shoes",
  "shoe",
  "hair",
  "hat",
  "top",
  "jacket",
  "skirt",
  "jeans",
]);

const JUNK_WORDS = ["test", "donation", "donate", "template", "placeholder", "invisible"];

type CatalogItem = {
  id: number;
  name?: string;
  price?: unknown;
  creatorName?: string;
  itemType?: string;
  favoriteCount?: number;
};

type CatalogResponse = {
  data?: CatalogItem[];
  errors?: { message?: string }[];
};

type ThumbnailResponse = {
  data?: { targetId?: number; imageUrl?: string; state?: string }[];
};

const ROBLOX_HEADERS = {
  Accept: "application/json",
  "User-Agent": "Fit2Blox/1.0",
};

export async function POST(request: Request) {
  let chargedUserId: string | null = null;

  try {
    const form = await request.formData();
    const file = form.get("image");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Choose an image before scanning." }, { status: 400 });
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Use a JPG, PNG, or WEBP image." },
        { status: 400 },
      );
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "That photo is over 5 MB. Try a smaller file." },
        { status: 400 },
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey.includes("PASTE_API_KEY")) {
      return NextResponse.json(
        { error: "Add your GEMINI_API_KEY in .env.local, then restart the app." },
        { status: 500 },
      );
    }

    // 1. Cek Login User
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in with Google first." }, { status: 401 });
    }

    // 2. Potong 1 Token di Server sebelum panggil AI
    const admin = createAdminClient();
    const { data: remainingTokens, error: spendError } = await admin.rpc("spend_token", {
      user_id: user.id,
    });

    if (spendError) {
      console.error("Spend token RPC error:", spendError);
      return NextResponse.json(
        { error: `Token system error: ${spendError.message}` },
        { status: 500 },
      );
    }

    if (typeof remainingTokens !== "number" || remainingTokens < 0) {
      return NextResponse.json(
        { error: "No scans left. You have used all your free tokens." },
        { status: 403 },
      );
    }

    chargedUserId = user.id;

    // 3. Jalankan Gemini AI
    const keywords = await detectKeywords(file, apiKey);
    if (keywords.length === 0) {
      return NextResponse.json(
        { error: "No outfit pieces were detected. Try a clearer photo of the full look." },
        { status: 422 },
      );
    }

    // 4. Cari di Roblox Catalog
    const searches = await Promise.all(keywords.map((keyword) => searchCatalog(keyword)));
    const slots: { keyword: string; candidates: CatalogItem[] }[] = [];
    const allItemsToThumb: CatalogItem[] = [];
    const seenThumbIds = new Set<number>();
    const unmatched: string[] = [];

    keywords.forEach((keyword, index) => {
      const topCandidates = pickTopCandidates(searches[index] ?? [], keyword, 5);
      if (topCandidates.length === 0) {
        unmatched.push(keyword);
        return;
      }
      slots.push({ keyword, candidates: topCandidates });
      for (const cand of topCandidates) {
        if (!seenThumbIds.has(cand.id)) {
          seenThumbIds.add(cand.id);
          allItemsToThumb.push(cand);
        }
      }
    });

    if (slots.length === 0) {
      return NextResponse.json(
        {
          error: "No priced Roblox catalog items matched this outfit.",
          keywords,
        },
        { status: 404 },
      );
    }

    const thumbs = await fetchThumbnails(allItemsToThumb);

    const formattedSlots = slots.map(({ keyword, candidates }) => ({
      keyword,
      options: candidates.map((item) => ({
        id: item.id,
        name: item.name?.trim() || "Untitled item",
        creatorName: item.creatorName?.trim() || "Unknown creator",
        price: item.price as number,
        thumbnailUrl: thumbs.get(item.id) ?? null,
        keyword,
      })),
    }));

    const items = formattedSlots.map((slot) => slot.options[0]);
    const totalPrice = items.reduce((sum, item) => sum + item.price, 0);

    return NextResponse.json({
      keywords,
      unmatched,
      totalPrice,
      items,
      slots: formattedSlots,
      remainingTokens,
    });
  } catch (error) {
    // Kembalikan token jika Gemini atau Roblox mengalami error sistem
    if (chargedUserId) {
      try {
        const admin = createAdminClient();
        await admin.rpc("refund_token", { user_id: chargedUserId });
      } catch {}
    }

    const message = error instanceof Error ? error.message : "The scan failed.";
    const status = message.startsWith("Roblox") ? 502 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}

async function detectKeywords(file: File, apiKey: string) {
  const ai = new GoogleGenAI({ apiKey });
  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");

  const candidateModels = [
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3-flash-preview",
    "gemini-3.5-flash-lite",
  ];

  let response;
  let lastError = "The AI scan failed.";

  for (const modelName of candidateModels) {
    try {
      response = await ai.models.generateContent({
        model: modelName,
        contents: [
          {
            role: "user",
            parts: [
              { text: PROMPT },
              { inlineData: { mimeType: file.type, data: base64 } },
            ],
          },
        ],
        config: {
          responseMimeType: "application/json",
          temperature: 0.15,
          responseJsonSchema: {
            type: "object",
            additionalProperties: false,
            required: ["items"],
            properties: {
              items: {
                type: "array",
                maxItems: 5,
                items: { type: "string" },
              },
            },
          },
        },
      });
      if (response?.text) break;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
  }

  if (!response?.text) {
    throw new Error(`Gemini API Error: ${lastError}`);
  }

  const raw = response.text.trim();
  if (!raw) {
    throw new Error("The AI scan returned an empty result. Try another photo.");
  }

  let parsed: { items?: unknown };
  try {
    parsed = JSON.parse(raw.replace(/^```json\s*/i, "").replace(/```$/, "")) as {
      items?: unknown;
    };
  } catch {
    throw new Error("The AI scan returned an unreadable result. Try another photo.");
  }

  if (!Array.isArray(parsed.items)) {
    throw new Error("The AI scan did not return outfit keywords.");
  }

  const seen = new Set<string>();
  const keywords: string[] = [];
  for (const entry of parsed.items) {
    if (typeof entry !== "string") continue;
    const keyword = entry.replace(/\s+/g, " ").trim();
    const key = keyword.toLowerCase();
    const wordCount = key.split(" ").filter(Boolean).length;
    if (wordCount < 2 || keyword.length > 80 || seen.has(key) || BARE_NOUNS.has(key)) continue;
    seen.add(key);
    keywords.push(keyword);
    if (keywords.length === 5) break;
  }
  return keywords;
}

async function searchCatalog(keyword: string) {
  const url = new URL(
    "/v1/search/items/details",
    "https://" + ["catalog", "roblox", "com"].join("."),
  );
  url.searchParams.set("Category", "1");
  url.searchParams.set("Keyword", keyword);
  url.searchParams.set("Limit", "28");

  const response = await fetch(url.toString(), { headers: ROBLOX_HEADERS, cache: "no-store" });
  const payload = (await response.json().catch(() => null)) as CatalogResponse | null;

  if (!response.ok || !payload || !Array.isArray(payload.data)) {
    const detail = payload?.errors?.[0]?.message;
    throw new Error(
      detail
        ? `Roblox catalog search failed: ${detail}`
        : "Roblox catalog search failed. Try again in a moment.",
    );
  }

  return payload.data;
}

function pickTopCandidates(items: CatalogItem[], keyword: string, maxCount: number) {
  const tokens = keyword
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length > 2);

  const uniqueMap = new Map<number, CatalogItem>();
  for (const item of items) {
    if (
      typeof item.price === "number" &&
      Number.isFinite(item.price) &&
      item.price >= 0 &&
      Number.isSafeInteger(item.id) &&
      item.id > 0 &&
      !uniqueMap.has(item.id)
    ) {
      uniqueMap.set(item.id, item);
    }
  }

  const priced = Array.from(uniqueMap.values());
  priced.sort((a, b) => rank(b, tokens) - rank(a, tokens));
  return priced.slice(0, maxCount);
}

function rank(item: CatalogItem, tokens: string[]) {
  const name = (item.name ?? "").toLowerCase();
  let score = isJunkName(name) ? -60 : 0;

  for (const token of tokens) {
    if (STOP_WORDS.has(token)) continue;
    if (name.includes(token)) score += 20;
    if (!hasWholeWord(name, token)) continue;
    if (COLOR_WORDS.has(token)) score += 20;
    score += 15;
  }

  const popularity = Math.log10((item.favoriteCount ?? 0) + 1) * 4;
  const assetBonus = item.itemType === "Asset" ? 3 : 0;
  return score + popularity + assetBonus;
}

function isJunkName(name: string) {
  if (name.includes("shirt template")) return true;
  return JUNK_WORDS.some((word) => hasWholeWord(name, word));
}

function hasWholeWord(name: string, word: string) {
  const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`).test(name);
}

async function fetchThumbnails(items: CatalogItem[]) {
  const assetIds = items.filter((item) => item.itemType !== "Bundle").map((item) => item.id);
  const bundleIds = items.filter((item) => item.itemType === "Bundle").map((item) => item.id);
  const map = new Map<number, string>();
  const thumbOrigin = "https://" + ["thumbnails", "roblox", "com"].join(".");

  const jobs: Promise<void>[] = [];
  if (assetIds.length > 0) {
    const assetUrl = new URL("/v1/assets", thumbOrigin);
    assetUrl.searchParams.set("assetIds", assetIds.join(","));
    assetUrl.searchParams.set("size", "420x420");
    assetUrl.searchParams.set("format", "Png");
    jobs.push(loadThumbs(assetUrl.toString(), map));
  }
  if (bundleIds.length > 0) {
    const bundleUrl = new URL("/v1/bundles/thumbnails", thumbOrigin);
    bundleUrl.searchParams.set("bundleIds", bundleIds.join(","));
    bundleUrl.searchParams.set("size", "420x420");
    bundleUrl.searchParams.set("format", "Png");
    jobs.push(loadThumbs(bundleUrl.toString(), map));
  }

  await Promise.all(jobs);
  return map;
}

async function loadThumbs(url: string, map: Map<number, string>) {
  const response = await fetch(url, { headers: ROBLOX_HEADERS, cache: "no-store" });
  if (!response.ok) {
    throw new Error("Roblox thumbnail lookup failed. Try the scan again.");
  }
  const payload = (await response.json()) as ThumbnailResponse;
  for (const thumb of payload.data ?? []) {
    if (!thumb.targetId || !thumb.imageUrl) continue;
    const safe = safeThumbnail(thumb.imageUrl);
    if (safe) map.set(thumb.targetId, safe);
  }
}

function safeThumbnail(value: string) {
  try {
    const url = new URL(value);
    const cdnDomain = ["rbxcdn", "com"].join(".");
    const hostOk = url.hostname === "tr." + cdnDomain || url.hostname.endsWith("." + cdnDomain);
    if (url.protocol === "https:" && hostOk) return url.toString();
  } catch {
    return null;
  }
  return null;
}