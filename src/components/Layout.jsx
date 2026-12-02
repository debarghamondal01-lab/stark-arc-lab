import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { trackPageView } from "../utils/analytics";

export function usePageMeta(title, description, path) {
  useEffect(() => {
    document.title = title;
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute("content", description);
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute("content", title);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute("content", description);
    const canon = document.querySelector('link[rel="canonical"]');
    if (canon) canon.setAttribute("href", "https://stark-arc-lab.vercel.app" + path);
    trackPageView(path, title);
  }, [title, description, path]);
}

export default function Layout({ children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  return (
    <>
      <header className="hud-header">
        <div className="hud-header-inner">
          <Link to="/" className="brand-link">
            <img
              src="/assets/favicon.svg"
              alt="Stark Arc Lab circular core emblem"
              className="brand-icon"
              width="32"
              height="32"
            />
            <span>
              STARK ARC LAB
              <span className="brand-sub">REACT + THREE.JS WEBGL STUDIO</span>
            </span>
          </Link>

          <button
            type="button"
            className="nav-toggle"
            aria-expanded={menuOpen}
            aria-controls="primaryNav"
            onClick={() => setMenuOpen((o) => !o)}
          >
            MENU
          </button>

          <nav aria-label="Primary Navigation">
            <ul id="primaryNav" className={"nav-links" + (menuOpen ? " open" : "")}>
              <li><NavLink to="/" end>Arc Reactor Bay</NavLink></li>
              <li><NavLink to="/suits">Hall of Armor</NavLink></li>
              <li><NavLink to="/contact">Contact</NavLink></li>
              <li><NavLink to="/privacy">Privacy</NavLink></li>
              <li><NavLink to="/terms">Terms</NavLink></li>
            </ul>
          </nav>
        </div>
      </header>

      {children}

      <footer className="hud-footer">
        <div className="hud-footer-inner">
          <ul className="footer-links">
            <li><Link to="/">Arc Reactor Bay</Link></li>
            <li><Link to="/suits">Hall of Armor</Link></li>
            <li><Link to="/contact">Direct Transmission</Link></li>
            <li><Link to="/privacy">Privacy Policy</Link></li>
            <li><Link to="/terms">Terms &amp; Conditions</Link></li>
            <li><a href="/sitemap.xml">Sitemap</a></li>
          </ul>
          <p className="footer-copy">
            STARK ARC LAB // OPEN-SOURCE REACT + THREE.JS PROJECT BY DEBARGHA MONDAL
          </p>
        </div>
      </footer>
    </>
  );
}