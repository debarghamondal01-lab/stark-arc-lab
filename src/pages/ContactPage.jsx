import React, { useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { usePageMeta } from "../components/Layout";
import { trackEvent } from "../utils/analytics";

export default function ContactPage() {
  usePageMeta(
    "Direct Transmission & Contact | Stark Arc Lab",
    "Contact Stark Arc Lab through a server-side validated, spam-protected form to suggest custom 3D Arc Reactor designs, Hall of Armor suits, or report bugs.",
    "/contact"
  );

  const navigate = useNavigate();
  const loadedAt = useRef(Date.now());
  const challenge = useMemo(() => {
    const a = Math.floor(Math.random() * 8) + 2;
    const b = Math.floor(Math.random() * 8) + 2;
    return { a, b, sum: a + b };
  }, []);

  const [form, setForm] = useState({
    name: "",
    email: "",
    subject: "Custom Reactor Idea",
    message: "",
    company_website: "",
    challengeAnswer: ""
  });
  const [status, setStatus] = useState({ text: "", type: "" });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (Number(form.challengeAnswer.trim()) !== challenge.sum) {
      setStatus({ text: "VERIFICATION FAILED: ENTER THE CORRECT SUM.", type: "error" });
      return;
    }

    setSubmitting(true);
    setStatus({ text: "ENCRYPTING & VERIFYING TRANSMISSION...", type: "" });

    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          subject: form.subject.trim(),
          message: form.message.trim(),
          company_website: form.company_website,
          loadedAt: loadedAt.current,
          challengeA: challenge.a,
          challengeB: challenge.b,
          challengeAnswer: Number(form.challengeAnswer.trim())
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({ text: data.error || "TRANSMISSION REJECTED BY SERVER.", type: "error" });
        setSubmitting(false);
        return;
      }
      trackEvent("contact_form_submitted", { subject: form.subject });
      navigate("/thank-you");
    } catch {
      setStatus({ text: "NETWORK ERROR: UNABLE TO REACH SERVER ENDPOINT.", type: "error" });
      setSubmitting(false);
    }
  };

  return (
    <main className="page-container">
      <div className="page-hero">
        <p className="page-kicker">ENCRYPTED RELAY // SERVER-SIDE VERIFIED</p>
        <h1>Direct Transmission</h1>
        <p>Send feedback, report a WebGL issue, or propose a custom reactor or armor build. Every transmission is validated server-side with rate limiting, timing checks, and anti-spam verification.</p>
      </div>

      <div className="contact-layout">
        <form className="hud-form" onSubmit={handleSubmit} noValidate>
          <div className="field-group">
            <label htmlFor="name">Operator Name</label>
            <input id="name" type="text" required maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Enter your name" />
          </div>
          <div className="field-group">
            <label htmlFor="email">Return Email</label>
            <input id="email" type="email" required maxLength={120} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" />
          </div>
          <div className="field-group">
            <label htmlFor="subject">Transmission Subject</label>
            <select id="subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}>
              <option value="Custom Reactor Idea">Custom Arc Reactor Design Request</option>
              <option value="Custom Suit Idea">Hall of Armor Suit Request</option>
              <option value="Bug Report">WebGL or Performance Bug Report</option>
              <option value="General Inquiry">General Project Inquiry</option>
            </select>
          </div>
          <div className="field-group">
            <label htmlFor="message">Message Payload</label>
            <textarea id="message" rows={5} required minLength={10} maxLength={2000} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} placeholder="Write your message here (minimum 10 characters)" />
          </div>

          <div className="hp-field" aria-hidden="true">
            <label htmlFor="company_website">Leave this field empty</label>
            <input id="company_website" type="text" tabIndex={-1} autoComplete="off" value={form.company_website} onChange={(e) => setForm({ ...form, company_website: e.target.value })} />
          </div>

          <div className="field-group">
            <label htmlFor="challengeAnswer">SECURITY CHECK: WHAT IS {challenge.a} + {challenge.b}?</label>
            <input id="challengeAnswer" type="number" required inputMode="numeric" value={form.challengeAnswer} onChange={(e) => setForm({ ...form, challengeAnswer: e.target.value })} placeholder="Enter numeric answer" />
          </div>

          <button type="submit" className="hud-btn hud-btn-primary" disabled={submitting}>
            {submitting ? "TRANSMITTING..." : "TRANSMIT MESSAGE"}
          </button>
          <p className={"form-status " + status.type} role="status" aria-live="polite">{status.text}</p>
        </form>

        <aside className="hud-panel">
          <div className="panel-heading">
            <span>SECURITY PROTOCOLS</span>
            <span className="status-tag">ACTIVE</span>
          </div>
          <ul className="spec-list">
            <li><span>TRANSPORT</span><strong>HTTPS + HSTS</strong></li>
            <li><span>HONEYPOT TRAP</span><strong>SERVER ENFORCED</strong></li>
            <li><span>BOT TIMING GATE</span><strong>2.5s MINIMUM</strong></li>
            <li><span>RATE LIMITER</span><strong>5 REQ / 15 MIN</strong></li>
            <li><span>SANITIZATION</span><strong>SERVER-SIDE</strong></li>
          </ul>
          <p className="footer-copy">
            Review how contact details are handled in our <Link to="/privacy">Privacy Policy</Link> and <Link to="/terms">Terms and Conditions</Link>.
          </p>
          <Link to="/" className="hud-btn">BACK TO REACTOR BAY</Link>
        </aside>
      </div>
    </main>
  );
}