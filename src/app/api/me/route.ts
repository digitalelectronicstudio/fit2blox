import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ user: null, tokens: 0 });
  }

  const admin = createAdminClient();
  let { data: profile } = await admin
    .from("profiles")
    .select("tokens")
    .eq("id", user.id)
    .single();

  if (!profile) {
    const { data: created } = await admin
      .from("profiles")
      .upsert({ id: user.id, email: user.email, tokens: 3 })
      .select("tokens")
      .single();
    profile = created;
  }

  return NextResponse.json({
    user: { id: user.id, email: user.email },
    tokens: profile?.tokens ?? 3,
  });
}
