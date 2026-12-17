import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase";
import { checkRateLimit } from "@/lib/rate-limit";
import { decrypt } from "@/lib/encryption";
import { sendSequenceEmail } from "@/lib/email";
import { parseResponse, type QAResponse } from "@/lib/qa-survey";
import { TEAM_INBOX, teamEmail, thanksEmail } from "@/lib/qa-survey-email";

export const dynamic = "force-dynamic";

// Public Human QA survey submission. Each response is saved, emailed in full to
// akanbi@leadscoreai.com, and the person gets a thank-you if they left an email.
// They only see an error if the response was neither saved nor emailed, so a
// response is never lost silently.

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// The stored LeadScoreAI Resend keys first (same lookup as the other alerts),
// then the env key.
async function resendKeys(): Promise<string[]> {
  const keys: string[] = [];
  try {
    const { data } = await createServiceClient()
      .from("org_features")
      .select("resend_api_key")
      .not("resend_api_key", "is", null);
    for (const row of data || []) {
      try {
        keys.push(decrypt(row.resend_api_key));
      } catch {
        // A key we can't read: try the next one.
      }
    }
  } catch (e) {
    console.error("[qa-survey] key lookup error:", e);
  }
  if (process.env.RESEND_API_KEY) keys.push(process.env.RESEND_API_KEY);
  return Array.from(new Set(keys.filter(Boolean)));
}

async function save(r: QAResponse, source: { url: string; referrer: string }): Promise<boolean> {
  try {
    const { error } = await createServiceClient().from("qa_survey_responses").insert({
      products: r.answers.products[0],
      shipping: r.answers.shipping[0],
      tester: r.answers.tester[0],
      hardest: r.answers.hardest,
      wants: r.answers.wants,
      matters: r.answers.matters[0],
      pricing: r.answers.pricing[0],
      price_that_fits: r.priceThatFits,
      wants_check: r.wantsCheck,
      name: r.name,
      email: r.email,
      product_link: r.productLink,
      anything_else: r.anythingElse,
      source_url: source.url || null,
      referrer: source.referrer || null,
    });
    if (error) console.error("[qa-survey] save error:", error.message);
    return !error;
  } catch (e) {
    console.error("[qa-survey] save exception:", e);
    return false;
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);

    // Hidden field people never see. Only bots fill it in.
    if (str(body?.company_website, 10)) return NextResponse.json({ ok: true, thanksSent: false });

    const parsed = parseResponse(body);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    const r = parsed.value;

    const { allowed } = await checkRateLimit(request, "qa_survey_submit", 10);
    if (!allowed) {
      return NextResponse.json({ error: "Too many tries from this connection. Please try again in an hour." }, { status: 429 });
    }

    const [saved, keys] = await Promise.all([
      save(r, { url: str(body?.source?.url, 500), referrer: str(body?.source?.referrer, 500) }),
      resendKeys(),
    ]);

    const send = async (to: string, mail: { subject: string; html: string }, fromName: string, replyTo?: string) => {
      for (const apiKey of keys) {
        try {
          const { error } = await sendSequenceEmail({ to, ...mail, apiKey, fromEmail: "hello@leadscoreai.com", fromName, replyTo });
          if (!error) return true;
        } catch (e) {
          console.error("[qa-survey] email exception:", e);
        }
      }
      return false;
    };

    const alerted = await send(TEAM_INBOX, teamEmail(r), "QA survey", r.email || undefined);
    if (!saved && !alerted) {
      return NextResponse.json({ error: "Your answers didn't go through. Please try again." }, { status: 502 });
    }
    const thanksSent = r.email ? await send(r.email, thanksEmail(r), "Akanbi from LeadScoreAI", TEAM_INBOX) : false;

    return NextResponse.json({ ok: true, thanksSent });
  } catch (err) {
    console.error("[qa-survey] error:", err);
    return NextResponse.json({ error: "Your answers didn't go through. Please try again." }, { status: 500 });
  }
}
