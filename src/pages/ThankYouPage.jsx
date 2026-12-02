import React from "react";
import { Link } from "react-router-dom";
import { usePageMeta } from "../components/Layout";

export default function ThankYouPage() {
  usePageMeta(
    "Transmission Confirmed | Stark Arc Lab",
    "Confirmation page verifying that your Stark Arc Lab contact transmission passed server-side validation.",
    "/thank-you"
  );

  return (
    <main className="page-container">
      <div className="page-hero">
        <p className="page-kicker">STATUS // 200 OK</p>
        <h1>Transmission Confirmed</h1>
        <p>Your message passed server-side security verification and has been logged. Thank you for reaching out to Stark Arc Lab.</p>
      </div>

      <div className="doc-section">
        <h2>Next Navigation Targets</h2>
        <p>Return to the interactive 3D Arc Reactor Bay or inspect the movie suits in the Hall of Armor.</p>
        <div className="btn-grid">
          <Link to="/" className="hud-btn hud-btn-primary">ARC REACTOR BAY</Link>
          <Link to="/suits" className="hud-btn">HALL OF ARMOR</Link>
        </div>
      </div>
    </main>
  );
}