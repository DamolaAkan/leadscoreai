// Human QA survey emails. SERVER ONLY.
// 1. teamEmail: every response, in full, to akanbi@leadscoreai.com.
// 2. thanksEmail: a short thank-you to the person, when they left an email.

import { NONE_FIT, QA_QUESTIONS, answerLabels, type QAResponse } from "./qa-survey";

export const TEAM_INBOX = "akanbi@leadscoreai.com";

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
}
const multiline = (s: string) => esc(s).replace(/\r?\n/g, "<br>");

export function teamEmail(r: QAResponse) {
  const pricing = QA_QUESTIONS.find((q) => q.id === "pricing")!;
  const price = answerLabels(pricing, r.answers.pricing)[0];
  const who = r.name || r.email || "Anonymous";
  const subject = `${r.wantsCheck ? "Free QA check: " : "QA survey: "}${who} (${price})`;

  const row = (k: string, v: string) =>
    `<tr><td style="padding:10px 0;border-top:1px solid #ebe8f1"><div style="color:#6b6577;font-size:13px">${esc(k)}</div><div style="color:#15131c;font-weight:600">${v}</div></td></tr>`;

  const rows: string[] = [];
  for (const q of QA_QUESTIONS) {
    rows.push(row(q.text, answerLabels(q, r.answers[q.id]).map(esc).join("<br>")));
    if (q.id === "pricing" && r.answers.pricing[0] === NONE_FIT) {
      rows.push(row("If none fit, what would?", r.priceThatFits ? multiline(r.priceThatFits) : "Left blank"));
    }
  }
  rows.push(row("Want a free quick QA check on your product?", r.wantsCheck ? "Yes" : "Not right now"));
  rows.push(row("Anything else you'd want from a QA service?", r.anythingElse ? multiline(r.anythingElse) : "Left blank"));

  const contact = [
    r.name ? `<b>${esc(r.name)}</b>` : "",
    r.email ? `<a href="mailto:${esc(r.email)}">${esc(r.email)}</a>` : "",
    r.productLink ? `<a href="${esc(r.productLink)}">${esc(r.productLink)}</a>` : "",
  ].filter(Boolean);

  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.5;color:#15131c;max-width:600px">
<p style="font-size:17px;margin:0 0 8px"><b>${r.wantsCheck ? "Wants a free QA check" : "New QA survey response"}</b></p>
<p style="margin:0 0 16px">${contact.length ? contact.join("<br>") : "They didn't leave their details."}</p>
<table style="border-collapse:collapse;width:100%">${rows.join("")}</table>
${r.email ? `<p style="color:#6b6577;font-size:13px;margin-top:16px">Reply to this email to write back to them.</p>` : ""}
</div>`;
  return { subject, html };
}

export function thanksEmail(r: QAResponse) {
  const first = r.name?.split(" ")[0];
  const next =
    r.wantsCheck && r.productLink
      ? `<p>You asked for a free quick QA check on <a href="${esc(r.productLink)}">${esc(r.productLink)}</a>. I'll take a look and email you what I find.</p>
<p>If there's one part of it you're most worried about, reply and tell me. I'll start there.</p>`
      : `<p>If you'd like a free quick QA check on your product later, just reply with the link.</p>`;
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#15131c;max-width:560px">
<p>${first ? `Hi ${esc(first)},` : "Hi,"}</p>
<p>Thanks for filling in the QA survey. I read every answer, and yours will help me decide what this service should look like.</p>
${next}
<p>Akanbi<br>LeadScoreAI</p>
</div>`;
  return { subject: "Thanks for filling in the QA survey", html };
}
