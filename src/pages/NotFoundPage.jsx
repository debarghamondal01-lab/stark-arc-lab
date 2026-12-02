import React from "react";
import { Link } from "react-router-dom";
import { usePageMeta } from "../components/Layout";

export default function NotFoundPage() {
  usePageMeta(
    "404 Sector Offline | Stark Arc Lab",
    "Custom 404 error page for Stark Arc Lab with direct links back to the 3D Arc Reactor Bay and Hall of Armor.",
    "/404"
  );

  return (
    <main className="page-container">
      <div className="page-hero">
        <p className="page-kicker">J.A.R.V.I.S. ALERT // ERROR 404</p>
        <h1>Sector Offline: Page Not Found</h1>
        <p>The telemetry coordinate you requested does not exist in Stark Arc Lab. Select one of the verified navigation sectors below.</p>
      </div>

      <div className="doc-section">
        <h2>Available Sectors</h2>
        <div className="btn-grid">
          <Link to="/" className="hud-btn hud-btn-primary">ARC REACTOR BAY</Link>
          <Link to="/suits" className="hud-btn">HALL OF ARMOR</Link>
          <Link to="/contact" className="hud-btn">DIRECT TRANSMISSION</Link>
          <Link to="/privacy" className="hud-btn">PRIVACY POLICY</Link>
        </div>
      </div>
    </main>
  );
}