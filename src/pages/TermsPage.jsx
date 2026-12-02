import React from "react";
import { Link } from "react-router-dom";
import { usePageMeta } from "../components/Layout";

export default function TermsPage() {
  usePageMeta(
    "Terms and Conditions | Stark Arc Lab",
    "Terms and Conditions for Stark Arc Lab, covering acceptable use, MIT open-source license, and independent non-commercial fan project notice.",
    "/terms"
  );

  return (
    <main className="page-container">
      <div className="page-hero">
        <p className="page-kicker">LEGAL PROTOCOL // TERMS</p>
        <h1>Terms and Conditions</h1>
        <p>Effective Date: December 2, 2026. By accessing Stark Arc Lab, you agree to the terms outlined below.</p>
      </div>

      <section className="doc-section">
        <h2>1. Independent Non-Commercial Tribute</h2>
        <p>Stark Arc Lab is an independent, non-commercial portfolio 3D WebGL project created by Debargha Mondal. It is not affiliated with, endorsed by, sponsored by, or connected to Marvel Entertainment, Marvel Studios, or The Walt Disney Company. All character trademarks and third-party 3D models belong to their respective creators and owners.</p>
      </section>

      <section className="doc-section">
        <h2>2. Acceptable Use</h2>
        <ul>
          <li>Do not attempt to bypass rate limits, spam protection, or security headers on the <Link to="/contact">Contact API</Link>.</li>
          <li>Do not use automated bots to flood or disrupt server endpoints.</li>
        </ul>
      </section>

      <section className="doc-section">
        <h2>3. Open-Source Code License</h2>
        <p>The custom React, Node.js, CSS, and Three.js source code in the public GitHub repository is released under the MIT License. Review our <Link to="/privacy">Privacy Policy</Link> for data handling practices.</p>
      </section>
    </main>
  );
}