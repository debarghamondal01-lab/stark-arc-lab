import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import SuitScene, { SUIT_META } from "../components/SuitScene";
import { usePageMeta } from "../components/Layout";
import { trackEvent } from "../utils/analytics";
import {
  isAudioEnabled,
  playAssembly,
  playRepulsor,
  playServoTick,
  playUiLock,
  playUnibeam,
  playVoiceClip,
  setAudioEnabled,
  setThrusters,
  unlockAudio
} from "../utils/sfx";

const SUIT_ORDER = ["mk7", "mk50", "mk42", "mks"];

export default function SuitsPage() {
  usePageMeta(
    "Hall of Armor 3D Suit Simulator | Stark Arc Lab",
    "Interactive 3D Hall of Armor featuring Mark VII, Mark L, Mark XLII, and MK-S Nighthawk 3D armors with clickable combat hotspots, holographic dissection, repulsors, unibeam, and flight thrusters.",
    "/suits"
  );

  const [manifest, setManifest] = useState(null);
  const [suitKey, setSuitKey] = useState("mk7");
  const [customFile, setCustomFile] = useState(null);
  const [interactionMode, setInteractionMode] = useState("interact");
  const [explodePercent, setExplodePercent] = useState(0);
  const [wireframe, setWireframe] = useState(false);
  const [hoverMode, setHoverMode] = useState(false);
  const [audioOn, setAudioOn] = useState(isAudioEnabled());
  const [cursorLabel, setCursorLabel] = useState("CLICK CHEST / ARMS / BOOTS OR DRAG TO ORBIT");
  const [loadStatus, setLoadStatus] = useState({ loading: true, progress: 5, error: null });

  const [repulsorTrigger, setRepulsorTrigger] = useState(0);
  const [unibeamTrigger, setUnibeamTrigger] = useState(0);
  const [assemblyTrigger, setAssemblyTrigger] = useState(0);
  const [resetTrigger, setResetTrigger] = useState(0);
  const welcomedRef = useRef(false);
  const fileInputRef = useRef();

  useEffect(() => {
    fetch("/models/manifest.json")
      .then((r) => r.json())
      .then((data) => setManifest(data))
      .catch(() => setLoadStatus({ loading: false, progress: 0, error: "Could not read models manifest." }));
    return () => setThrusters(false);
  }, []);

  const selectSuit = (key) => {
    setCustomFile(null);
    setSuitKey(key);
    setExplodePercent(0);
    playAssembly();
    if (!welcomedRef.current) {
      welcomedRef.current = true;
      playVoiceClip("jarvis-suits");
    }
    setAudioOn(isAudioEnabled());
    trackEvent("suit_selected", { suit: key });
  };

  const triggerRepulsors = () => {
    setRepulsorTrigger((n) => n + 1);
    playRepulsor();
    setAudioOn(isAudioEnabled());
    trackEvent("suit_action", { action: "repulsors", suit: suitKey });
  };

  const triggerUnibeam = () => {
    setUnibeamTrigger((n) => n + 1);
    playUnibeam();
    playVoiceClip("jarvis-unibeam");
    setAudioOn(isAudioEnabled());
    trackEvent("suit_action", { action: "unibeam", suit: suitKey });
  };

  const toggleFlight = () => {
    const next = !hoverMode;
    setHoverMode(next);
    setThrusters(next);
    setAudioOn(isAudioEnabled());
  };

  const triggerHoloScan = () => {
    setAssemblyTrigger((n) => n + 1);
    playAssembly();
    setAudioOn(isAudioEnabled());
  };

  const handleResetPose = () => {
    setExplodePercent(0);
    setResetTrigger((n) => n + 1);
    playAssembly();
    setAudioOn(isAudioEnabled());
    setCursorLabel("ALL ARMOR MODULES LOCKED TO CHASSIS");
  };

  const handleHotspotFire = (zone) => {
    if (zone === "chest") triggerUnibeam();
    else if (zone === "arms") triggerRepulsors();
    else if (zone === "boots") toggleFlight();
  };

  const handleCustomUpload = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const ext = file.name.split(".").pop().toLowerCase();
    const url = URL.createObjectURL(file);
    setCustomFile({ url, format: ext, name: file.name, tintMode: ext === "fbx" ? "fbx_matte" : "none" });
    setExplodePercent(0);
    playAssembly();
    setAudioOn(isAudioEnabled());
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      const k = e.key.toLowerCase();
      if (k === "r") triggerRepulsors();
      else if (k === "u") triggerUnibeam();
      else if (k === "t") toggleFlight();
      else if (k === "a") triggerHoloScan();
      else if (k === "1") selectSuit("mk7");
      else if (k === "2") selectSuit("mk50");
      else if (k === "3") selectSuit("mk42");
      else if (k === "4") selectSuit("mks");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const activeMeta = SUIT_META[suitKey] || SUIT_META.mk7;

  return (
    <main>
      <section className="stage-shell" aria-label="Interactive 3D Hall of Armor">
        <aside className="hud-panel">
          <div className="panel-heading">
            <span>HALL OF ARMOR</span>
            <span className="status-tag">4 SUITS</span>
          </div>
          <div className="selector-list">
            {SUIT_ORDER.map((k, idx) => {
              const item = SUIT_META[k];
              const mEntry = manifest && manifest[k];
              const fmtTag = mEntry && mEntry.available ? mEntry.format.toUpperCase() : "3D";
              return (
                <button
                  key={k}
                  type="button"
                  className={"unit-card" + (!customFile && suitKey === k ? " active" : "")}
                  onClick={() => selectSuit(k)}
                >
                  <span className="unit-name">
                    <span>[{idx + 1}] {item.name}</span>
                    <span className="unit-pill-tag">{fmtTag}</span>
                  </span>
                  <span className="unit-sub">{item.sub}</span>
                </button>
              );
            })}
          </div>

          <div className="panel-heading">
            <span>ARMOR DOSSIER</span>
            <span className="status-tag">SPEC</span>
          </div>
          <ul className="spec-list">
            <li><span>CLASS</span><strong>{activeMeta.classLabel}</strong></li>
            <li><span>CHASSIS</span><strong>{activeMeta.alloy}</strong></li>
            <li><span>REACTOR</span><strong>{activeMeta.core}</strong></li>
            <li><span>STATE</span><strong>{hoverMode ? "FLIGHT HOVER" : "COMBAT READY"}</strong></li>
          </ul>
        </aside>

        <div className="stage-canvas-wrap corner-frame">
          <div className="canvas-hud-top">
            <div className="canvas-badge">
              GANTRY BAY // {customFile ? customFile.name.toUpperCase() : activeMeta.name}
            </div>
            <div className="canvas-badge gold">{cursorLabel}</div>
          </div>

          {loadStatus.loading && (
            <div className="model-loader-bar">
              <div>LOADING 3D MOVIE ARMOR... {loadStatus.progress}%</div>
              <div className="loader-track">
                <div className="loader-fill" style={{ width: loadStatus.progress + "%" }} />
              </div>
            </div>
          )}

          {loadStatus.error && !loadStatus.loading && (
            <div className="model-loader-bar" style={{ borderColor: "#C8102E", color: "#FF6B7E" }}>
              {loadStatus.error}
            </div>
          )}

          <SuitScene
            suitKey={suitKey}
            manifest={manifest}
            customFile={customFile}
            interactionMode={interactionMode}
            explodePercent={explodePercent}
            wireframe={wireframe}
            hoverMode={hoverMode}
            repulsorTrigger={repulsorTrigger}
            unibeamTrigger={unibeamTrigger}
            assemblyTrigger={assemblyTrigger}
            resetTrigger={resetTrigger}
            onLoadStatus={setLoadStatus}
            onCursorLabel={setCursorLabel}
            onHotspotFire={handleHotspotFire}
            onServoTick={() => {
              if (!isAudioEnabled()) {
                unlockAudio();
                setAudioOn(true);
              }
              playServoTick();
            }}
          />

          <div className="canvas-hud-bottom">
            <div className="canvas-hint">CLICK CHEST / ARMS / BOOTS / HELMET | DRAG TO ORBIT 360 DEG</div>
            <div className="canvas-hint">KEYS: [R] REPULSORS | [U] UNIBEAM | [T] FLIGHT | [A] HOLO SCAN | [1-4] SUITS</div>
          </div>
        </div>

        <aside className="hud-panel">
          <div className="panel-heading">
            <span>HOLOGRAM CONTROLS</span>
            <span className="status-tag">DIRECT 3D</span>
          </div>

          <div className="btn-grid">
            <button
              type="button"
              className={"hud-btn" + (interactionMode === "interact" ? " active" : "")}
              onClick={() => { setInteractionMode("interact"); setCursorLabel("CLICK CHEST / ARMS / BOOTS OR DRAG TO ORBIT"); }}
            >
              INTERACT / ORBIT
            </button>
            <button
              type="button"
              className={"hud-btn" + (interactionMode === "pull" ? " active" : "")}
              onClick={() => { setInteractionMode("pull"); setCursorLabel("DRAG LAYERS: SLIDE ARMOR SHELLS APART"); }}
            >
              DRAG LAYERS
            </button>
          </div>

          <div className="control-group">
            <label htmlFor="suitExplode" className="control-label">
              <span>HOLO DISSECTION</span>
              <strong>{explodePercent}%</strong>
            </label>
            <input
              id="suitExplode"
              type="range"
              className="hud-range"
              min="0"
              max="100"
              value={explodePercent}
              onChange={(e) => setExplodePercent(Number(e.target.value))}
            />
          </div>

          <button type="button" className="hud-btn hud-btn-amber" onClick={handleResetPose}>
            RESET VIEW / LOCK LAYERS
          </button>

          <div className="panel-heading">
            <span>COMBAT &amp; SYSTEMS</span>
            <span className="status-tag">GAME HUD</span>
          </div>
          <div className="btn-stack">
            <button type="button" className="hud-btn hud-btn-primary" onClick={triggerRepulsors}>[R] FIRE PALM REPULSORS</button>
            <button type="button" className="hud-btn hud-btn-crimson" onClick={triggerUnibeam}>[U] FIRE CHEST UNIBEAM</button>
            <button type="button" className={"hud-btn hud-btn-amber" + (hoverMode ? " active" : "")} onClick={toggleFlight}>[T] FLIGHT THRUSTERS</button>
            <button type="button" className="hud-btn" onClick={triggerHoloScan}>[A] HOLO ASSEMBLY SCAN</button>
          </div>

          <div className="btn-grid">
            <button type="button" className={"hud-btn" + (wireframe ? " active" : "")} onClick={() => { setWireframe((w) => !w); playUiLock(); }}>
              CAD SCAN
            </button>
            <button
              type="button"
              className={"hud-btn hud-btn-amber" + (audioOn ? " active" : "")}
              onClick={() => {
                const next = !audioOn;
                setAudioEnabled(next);
                setAudioOn(next);
                if (next) playVoiceClip("jarvis-suits");
              }}
            >
              {audioOn ? "AUDIO: ON" : "AUDIO: OFF"}
            </button>
          </div>

          <input ref={fileInputRef} type="file" accept=".glb,.gltf,.fbx,.obj,.dae" hidden onChange={handleCustomUpload} />
          <button type="button" className="hud-btn" onClick={() => fileInputRef.current && fileInputRef.current.click()}>
            LOAD EXTRA .GLB / .FBX
          </button>
          <Link to="/" className="hud-btn">RETURN TO REACTOR BAY</Link>
        </aside>
      </section>
    </main>
  );
}