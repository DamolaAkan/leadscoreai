// Human QA survey (public page at /qa-survey). Questions, options and the check
// that turns what the browser sent into a clean response. Safe on both sides.

export type QAOption = { id: string; label: string; price?: string; detail?: string };
export type QAQuestion = {
  id: "products" | "shipping" | "tester" | "hardest" | "wants" | "matters" | "pricing";
  section: string;
  text: string;
  pickAny?: boolean;
  options: QAOption[];
};

export const QA_COPY = {
  headline: "Human QA for builders who ship fast",
  sub: "I click every button so your users don't find the bugs first, especially if you ship fast with AI.",
};

export const NONE_FIT = "none_fit";

export const QA_QUESTIONS: QAQuestion[] = [
  {
    id: "products",
    section: "About you",
    text: "How many products are you running right now?",
    options: [
      { id: "one", label: "1" },
      { id: "two", label: "2" },
      { id: "three_plus", label: "3+" },
      { id: "building_first", label: "Still building my first" },
    ],
  },
  {
    id: "shipping",
    section: "About you",
    text: "How often do you ship updates?",
    options: [
      { id: "weekly", label: "Weekly" },
      { id: "two_weeks", label: "Every 2 weeks" },
      { id: "monthly", label: "Monthly" },
      { id: "rarely", label: "Rarely" },
    ],
  },
  {
    id: "tester",
    section: "How you test today",
    text: "Who tests your product before you ship?",
    options: [
      { id: "myself", label: "I test it myself" },
      { id: "someone_else", label: "Someone else does", detail: "Friend, freelancer or team" },
      { id: "tool", label: "A tool" },
      { id: "no_one", label: "No one really" },
    ],
  },
  {
    id: "hardest",
    section: "How you test today",
    text: "What's hardest about testing your own product?",
    pickAny: true,
    options: [
      { id: "no_time", label: "No time" },
      { id: "too_close", label: "I miss things because I built it" },
      { id: "no_one_to_ask", label: "No one to ask" },
      { id: "what_to_check", label: "I don't know what to check" },
    ],
  },
  {
    id: "wants",
    section: "What you'd want",
    text: "If you had a tester, what would you want them to do?",
    pickAny: true,
    options: [
      { id: "test_everything", label: "Test every page and feature" },
      { id: "find_bugs", label: "Find bugs before users do" },
      { id: "ux_feedback", label: "Give honest UX feedback" },
      { id: "video", label: "Record a video walkthrough" },
      { id: "fix_prompts", label: "Write fix prompts for my AI builder" },
      { id: "retest", label: "Retest after I fix things" },
      { id: "fix_bugs", label: "Fix the bugs for me" },
    ],
  },
  {
    id: "matters",
    section: "What you'd want",
    text: "What matters most to you in a tester?",
    options: [
      { id: "speed", label: "Speed" },
      { id: "thoroughness", label: "Thoroughness" },
      { id: "honest", label: "Honest feedback" },
      { id: "price", label: "Price" },
      { id: "knows_tools", label: "Knowing my tools", detail: "Lovable, Replit, Bubble" },
    ],
  },
  {
    id: "pricing",
    section: "Pricing",
    text: "Which option would you feel most confident paying for?",
    options: [
      { id: "launch_500", label: "One-off launch review", price: "$500" },
      { id: "starter_750", label: "Starter", price: "$750/mo", detail: "2 test cycles a month" },
      { id: "growth_1250", label: "Growth", price: "$1,250/mo", detail: "Weekly testing" },
      { id: "pro_2000", label: "Pro", price: "$2,000/mo", detail: "Unlimited cycles, plus fixes" },
      { id: NONE_FIT, label: "None of these fit me" },
    ],
  },
];

export type QAAnswers = Partial<Record<QAQuestion["id"], string[]>>;

export type QAResponse = {
  answers: Required<QAAnswers>;
  priceThatFits: string | null;
  wantsCheck: boolean;
  name: string | null;
  email: string | null;
  productLink: string | null;
  anythingElse: string | null;
};

export const isEmail = (s: string) => s.length <= 200 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(s);

// "myapp.com" and "https://myapp.com" both become a full web link. Null if it isn't one.
export function cleanLink(raw: string): string | null {
  const s = raw.trim();
  if (!s || s.length > 400) return null;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^[^/]+:\d+/.test(s) ? s : `https://${s}`);
    return (u.protocol === "https:" || u.protocol === "http:") && u.hostname.includes(".") ? u.href : null;
  } catch {
    return null;
  }
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const oneLine = (v: unknown, max: number) => text(v, max).replace(/\s+/g, " ");

export function parseResponse(body: unknown): { ok: true; value: QAResponse } | { ok: false; error: string } {
  const b = (body && typeof body === "object" ? body : {}) as Record<string, unknown>;
  const sent = (b.answers && typeof b.answers === "object" ? b.answers : {}) as Record<string, unknown>;
  const answers = {} as Required<QAAnswers>;

  for (const q of QA_QUESTIONS) {
    const raw = sent[q.id];
    const picked = Array.isArray(raw) ? raw : [];
    // Keep the survey's own order, and drop anything that isn't a real option.
    const ids = q.options.map((o) => o.id).filter((id) => picked.includes(id));
    if (ids.length === 0 || (!q.pickAny && ids.length > 1)) {
      return { ok: false, error: `Please answer: ${q.text}` };
    }
    answers[q.id] = ids;
  }

  if (typeof b.wantsCheck !== "boolean") {
    return { ok: false, error: "Please say if you'd like the free QA check." };
  }
  const wantsCheck = b.wantsCheck;
  const name = oneLine(b.name, 120);
  const email = oneLine(b.email, 201).toLowerCase();
  const link = cleanLink(text(b.productLink, 401));

  if (email && !isEmail(email)) return { ok: false, error: "Please check your email address." };
  if (wantsCheck) {
    if (!name) return { ok: false, error: "Please add your name." };
    if (!email) return { ok: false, error: "Please add your email." };
    if (!link) return { ok: false, error: "Please add a link to your product, like myapp.com." };
  }

  return {
    ok: true,
    value: {
      answers,
      priceThatFits: answers.pricing[0] === NONE_FIT ? text(b.priceThatFits, 500) || null : null,
      wantsCheck,
      name: wantsCheck ? name : null,
      email: email || null,
      productLink: wantsCheck ? link : null,
      anythingElse: text(b.anythingElse, 2000) || null,
    },
  };
}

export function answerLabels(q: QAQuestion, ids: string[]): string[] {
  return q.options
    .filter((o) => ids.includes(o.id))
    .map((o) => [o.label, o.price].filter(Boolean).join(", "));
}
