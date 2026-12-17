"use client";

import { useEffect, useRef, useState } from "react";
import { NONE_FIT, QA_COPY, QA_QUESTIONS, cleanLink, isEmail, type QAAnswers } from "@/lib/qa-survey";
import "./qa-survey.css";

// Seven tap questions, one per screen, then a last step with the free check
// offer and the open question.
const LAST = QA_QUESTIONS.length;

type Details = { name: string; email: string; productLink: string };

export default function QASurvey() {
  const [step, setStep] = useState(-1); // -1 = start, 0..LAST-1 = questions, LAST = last step
  const [answers, setAnswers] = useState<QAAnswers>({});
  const [priceThatFits, setPriceThatFits] = useState("");
  const [wantsCheck, setWantsCheck] = useState<boolean | null>(null);
  const [details, setDetails] = useState<Details>({ name: "", email: "", productLink: "" });
  const [anythingElse, setAnythingElse] = useState("");
  const [trap, setTrap] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<{ thanksSent: boolean } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  // Each new screen starts at the top, with focus on its heading.
  useEffect(() => {
    if (step < 0 && !done) return;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [step, done]);

  const go = (n: number) => {
    setError("");
    setStep(n);
  };

  const q = step >= 0 && step < LAST ? QA_QUESTIONS[step] : null;
  const picked = q ? answers[q.id] || [] : [];

  const choose = (id: string) => {
    if (!q) return;
    setError("");
    const next = !q.pickAny ? [id] : picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id];
    setAnswers({ ...answers, [q.id]: next });
  };

  const onNext = (e: React.FormEvent) => {
    e.preventDefault();
    if (picked.length === 0) {
      setError(q?.pickAny ? "Pick at least one to carry on." : "Pick one to carry on.");
      return;
    }
    go(step + 1);
  };

  const onSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const email = details.email.trim();
    if (wantsCheck === null) return setError("Please say if you'd like the free QA check.");
    if (wantsCheck && !details.name.trim()) return setError("Please add your name.");
    if (wantsCheck && !email) return setError("Please add your email.");
    if (email && !isEmail(email)) return setError("Please check your email address.");
    if (wantsCheck && !cleanLink(details.productLink)) {
      return setError("Please add a link to your product, like myapp.com.");
    }
    setError("");
    setSending(true);
    try {
      const res = await fetch("/api/qa-survey/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answers,
          priceThatFits,
          wantsCheck,
          ...details,
          anythingElse,
          company_website: trap,
          source: { url: window.location.href, referrer: document.referrer },
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) setError(data?.error || "Your answers didn't go through. Please try again.");
      else setDone({ thanksSent: !!data?.thanksSent });
    } catch {
      setError("Your answers didn't go through. Check your connection and try again.");
    }
    setSending(false);
  };

  const field = (key: keyof Details, label: string, type: string, autoComplete: string, placeholder?: string) => (
    <label className="qa-field">
      <span>{label}</span>
      <input
        type={type}
        inputMode={key === "productLink" ? "url" : undefined}
        autoCapitalize={key === "name" ? undefined : "none"}
        autoComplete={autoComplete}
        placeholder={placeholder}
        maxLength={key === "productLink" ? 400 : 200}
        value={details[key]}
        onChange={(e) => {
          setError("");
          setDetails({ ...details, [key]: e.target.value });
        }}
      />
    </label>
  );

  const Wordmark = (
    <div className="qa-brand">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo/favicon-192.png" alt="" width={28} height={28} />
      LeadScore<span>AI</span>
    </div>
  );

  const nav = (label: string, busy = false) => (
    <>
      <p className="qa-error" role="alert">{error}</p>
      <div className="qa-nav">
        <button type="button" className="qa-back" onClick={() => go(step - 1)} disabled={busy}>Back</button>
        <button type="submit" className="qa-btn" disabled={busy}>{label}</button>
      </div>
    </>
  );

  if (done) {
    return (
      <main className="qa-page">
        {Wordmark}
        <section className="qa-start">
          <h1 ref={heading} tabIndex={-1}>Thanks. That really helps.</h1>
          <p>
            {wantsCheck
              ? "I have your product link. I'll take a look and email you what I find."
              : "I read every answer, and yours will help me decide what this service should look like."}
          </p>
          {done.thanksSent && <p>There&apos;s a thank-you email on its way to {details.email.trim()}.</p>}
        </section>
      </main>
    );
  }

  if (step < 0) {
    return (
      <main className="qa-page">
        {Wordmark}
        <section className="qa-start">
          <h1>{QA_COPY.headline}</h1>
          <p>{QA_COPY.sub}</p>
          <button type="button" className="qa-btn big" onClick={() => go(0)}>Start the survey</button>
          <p className="qa-small">10 short questions. Most of them are one tap.</p>
        </section>
      </main>
    );
  }

  return (
    <main className="qa-page">
      {Wordmark}
      <div
        className="qa-progress"
        role="progressbar"
        aria-label="Survey progress"
        aria-valuemin={0}
        aria-valuemax={LAST + 1}
        aria-valuenow={step + 1}
      >
        <i style={{ width: `${((step + 1) / (LAST + 1)) * 100}%` }} />
      </div>

      {q ? (
        <form key={q.id} className="qa-step" onSubmit={onNext} noValidate>
          <p className="qa-section">{q.section}</p>
          <h1 ref={heading} tabIndex={-1} id="qa-q">{q.text}</h1>
          {q.pickAny && <p className="qa-hint">Pick any that apply.</p>}
          <div className="qa-opts" role={q.pickAny ? "group" : "radiogroup"} aria-labelledby="qa-q">
            {q.options.map((o) => (
              <label key={o.id} className="qa-opt">
                <input
                  type={q.pickAny ? "checkbox" : "radio"}
                  name={q.id}
                  checked={picked.includes(o.id)}
                  onChange={() => choose(o.id)}
                />
                <span className="qa-opt-text">
                  {o.label}
                  {o.detail && <small>{o.detail}</small>}
                </span>
                {o.price && <b>{o.price}</b>}
              </label>
            ))}
          </div>
          {q.id === "pricing" && picked[0] === NONE_FIT && (
            <label className="qa-field qa-follow">
              <span>If none fit, what would?</span>
              <small>For example: $300 per launch, pay per feature, or $500/mo for 1 cycle.</small>
              <input
                type="text"
                maxLength={500}
                value={priceThatFits}
                onChange={(e) => setPriceThatFits(e.target.value)}
              />
            </label>
          )}
          {nav("Next")}
        </form>
      ) : (
        <form key="last" className="qa-step" onSubmit={onSend} noValidate>
          <p className="qa-section">Last step</p>
          <h1 ref={heading} tabIndex={-1} id="qa-q">Want a free quick QA check on your product?</h1>
          <div className="qa-opts" role="radiogroup" aria-labelledby="qa-q">
            {[true, false].map((v) => (
              <label key={String(v)} className="qa-opt">
                <input
                  type="radio"
                  name="wantsCheck"
                  checked={wantsCheck === v}
                  onChange={() => {
                    setError("");
                    setWantsCheck(v);
                  }}
                />
                <span className="qa-opt-text">{v ? "Yes" : "Not right now"}</span>
              </label>
            ))}
          </div>
          {wantsCheck && (
            <div className="qa-follow">
              {field("name", "Your name", "text", "name")}
              {field("email", "Email", "email", "email")}
              {field("productLink", "Product link", "text", "url", "myapp.com")}
            </div>
          )}
          {wantsCheck === false && (
            <div className="qa-follow">{field("email", "Email (optional)", "email", "email")}</div>
          )}
          <label className="qa-field qa-open">
            <span>Anything else you&apos;d want from a QA service? (optional)</span>
            <textarea rows={4} maxLength={2000} value={anythingElse} onChange={(e) => setAnythingElse(e.target.value)} />
          </label>
          <input
            className="qa-trap"
            type="text"
            name="company_website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden="true"
            value={trap}
            onChange={(e) => setTrap(e.target.value)}
          />
          {nav(sending ? "Sending…" : "Send my answers", sending)}
        </form>
      )}
    </main>
  );
}
