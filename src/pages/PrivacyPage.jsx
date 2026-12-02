import React from "react";
import { Link } from "react-router-dom";
import { usePageMeta } from "../components/Layout";

export default function PrivacyPage() {
  usePageMeta(
    "Privacy Policy | Stark Arc Lab",
    "Privacy Policy for Stark Arc Lab explaining Google Analytics 4 usage, server-side contact form handling, rate limiting, and visitor privacy rights.",
    "/privacy"
  );

  return (
    <main className="page-container">
      <div className="page-hero">
        <p className="page-kicker">LEGAL PROTOCOL // PRIVACY</p>
        <h1>Privacy Policy</h1>
        <p>Effective Date: December 2, 2026. This policy explains what data Stark Arc Lab collects, why it is collected, and how it is protected.</p>
      </div>

      <section className="doc-section">
        <h2>1. Analytics Data</h2>
        <p>Stark Arc Lab uses Google Analytics 4 (GA4) to measure aggregate page traffic and interaction events with IP anonymization enabled. No personally identifiable information is intentionally sent to Google Analytics.</p>
      </section>

      <section className="doc-section">
        <h2>2. Contact Form Submissions</h2>
        <p>When you submit the <Link to="/contact">Contact Form</Link>, we receive your name, email address, subject, and message strictly to read and respond to your inquiry. Your IP address is checked in volatile server memory solely for spam rate limiting and is never written to a permanent database.</p>
      </section>

      <section className="doc-section">
        <h2>3. Local 3D Rendering &amp; Audio</h2>
        <p>All Three.js WebGL rendering, optional custom model imports, and Web Audio synthesis run locally inside your browser. No microphone, camera, or local filesystem upload occurs.</p>
      </section>

      <section className="doc-section">
        <h2>4. Hosting &amp; Security</h2>
        <p>This website runs over HTTPS on Vercel with HSTS, Content Security Policy, and strict HTTP security headers. Visitor data is never sold, rented, or traded.</p>
      </section>
    </main>
  );
}