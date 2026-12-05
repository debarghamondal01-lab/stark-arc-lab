import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ReactorScene, { REACTORS } from "../components/ReactorScene";
import { usePageMeta } from "../components/Layout";
import { trackEvent } from "../utils/analytics";
import {
  isAudioEnabled,
  playBootSequence,
  playReactorPower,
  playUiLock,
  setAudioEnabled,
  setReactorHum,
  unlockAudio
} from "../utils/sfx";

const BOOT_LINES = [
  "[SYS] INITIALIZING J.A.R.V.I.S. HOLOGRAPHIC WORKSPACE...",
  "[GPU] REACT THREE FIBER + HDR BLOOM PIPELINE LOCKED...",
  "[MAG] TOROIDAL CONTAINMENT MATRIX CALIBRATED...",
  "[HUD] 6 ARC REACTOR SCHEMATICS LOADED. SELECT CORE TO DEPLOY."
];

export default function ReactorPage() {
  usePageMeta(
    "Arc Reactor Bay | Stark Arc Lab 3D WebGL Workbench",
    "Interactive 3D Iron Man Arc Reactor workbench built with React and Three.js. Inspect 6 custom and classic reactor cores with exploded internal view, ignition controls, and live telemetry.",
    "/"
  );

  const [reactorKey, setReactorKey] = useState("mk3");
  const [ignited, setIgnited] = useState(true);
  const [explode, setExplode] = useState(0);
  const [power, setPower] = useState(80);
  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [audioOn, setAudioOn] = useState(isAudioEnabled());
  const [cameraPreset, setCameraPreset] = useState("front");
  const [resetTrigger, setResetTrigger] = useState(0);

  const [showBoot, setShowBoot] = useState(true);
  const [bootStarted, setBootStarted] = useState(false);
  const [bootStep, setBootStep] = useState(0);
  const [bootBoost, setBootBoost] = useState(1);

  const spec = REACTORS[reactorKey];

  useEffect(() => {
    setReactorHum(ignited, power);
    return () => setReactorHum(false, 0);
  }, [ignited, power, audioOn]);

  useEffect(() => {
    if (!bootStarted || !showBoot) return;
    if (bootStep >= BOOT_LINES.length) {
      setBootBoost(1.4);
      return;
    }
    const id = setTimeout(() => setBootStep((s) => s + 1), 390);
    return () => clearTimeout(id);
  }, [bootStarted, bootStep, showBoot]);

  const handleEngageBoot = () => {
    setBootStarted(true);
    setBootBoost(6.0);
    playBootSequence();
    setAudioOn(isAudioEnabled());
  };

  const finishBoot = (chosenKey) => {
    if (chosenKey) setReactorKey(chosenKey);
    setBootBoost(1);
    setShowBoot(false);
    if (isAudioEnabled()) {
      playReactorPower(true);
      setReactorHum(true, power);
    }
  };

  const selectCore = (key) => {
    if (!isAudioEnabled()) {
      unlockAudio();
      setAudioOn(true);
    }
    setReactorKey(key);
    playUiLock();
    trackEvent("reactor_selected", { reactor: key });
  };

  const toggleIgnite = () => {
    const next = !ignited;
    setIgnited(next);
    playReactorPower(next);
    setAudioOn(isAudioEnabled());
    trackEvent("reactor_power_toggle", { ignited: next });
  };

  const toggleAudio = () => {
    const next = !audioOn;
    setAudioEnabled(next);
    setAudioOn(next);
    if (next) {
      playReactorPower(true);
      setReactorHum(ignited, power);
    }
  };

  const factor = ignited ? power / 100 : 0;
  const outputVal = (spec.outputMax * factor).toFixed(2) + " GJ/s";
  const tempVal = Math.round(295 + spec.tempBase * factor) + " K";
  const fluxVal = (spec.fluxBase * factor).toFixed(1) + " T";
  const stateLabel = !ignited ? "STANDBY" : power > 100 ? "OVERDRIVE" : "ONLINE";

  return (
    <>
      {showBoot && (
        <div className="jarvis-boot" role="dialog" aria-modal="true" aria-labelledby="bootHeading">
          <div className="boot-box">
            <div className="boot-header">
              <h1 id="bootHeading" className="boot-title">J.A.R.V.I.S. CORE INITIALIZATION</h1>
              <button type="button" className="hud-btn" onClick={() => finishBoot("mk3")}>SKIP BOOT</button>
            </div>

            {!bootStarted && (
              <div style={{ marginBottom: "1.1rem" }}>
                <p style={{ color: "#8BA7BA", marginBottom: "0.9rem" }}>
                  Activate J.A.R.V.I.S. British neural voice diagnostics, 3D holographic calibration rings, and turbine startup audio.
                </p>
                <button type="button" className="hud-btn hud-btn-primary" onClick={handleEngageBoot}>
                  ENGAGE J.A.R.V.I.S. SYSTEM (AUDIO ON)
                </button>
              </div>
            )}

            <div className="boot-log">
              {BOOT_LINES.slice(0, bootStep).map((line, i) => (
                <div key={i} className={i === BOOT_LINES.length - 1 ? "ok" : ""}>{line}</div>
              ))}
            </div>

            <div className="boot-bar-track">
              <div className="boot-bar-fill" style={{ width: (bootStep / BOOT_LINES.length) * 100 + "%" }} />
            </div>

            {bootStep >= BOOT_LINES.length && (
              <div>
                <p className="control-label"><span>SELECT INITIAL ARC REACTOR TO DEPLOY ON STAGE:</span></p>
                <div className="chooser-grid">
                  {Object.entries(REACTORS).map(([k, r]) => (
                    <button key={k} type="button" className="chooser-tile" onClick={() => finishBoot(k)}>
                      <strong>{r.name.split(" - ")[0]}</strong>
                      <span>{r.sub}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <main>
        <section className="stage-shell" aria-label="Interactive 3D Arc Reactor Bay">
          <aside className="hud-panel">
            <div className="panel-heading">
              <span>CORE SELECTION</span>
              <span className="status-tag">6 UNITS</span>
            </div>
            <div className="selector-list">
              {Object.entries(REACTORS).map(([k, r]) => (
                <button
                  key={k}
                  type="button"
                  className={"unit-card" + (reactorKey === k ? " active" : "")}
                  onClick={() => selectCore(k)}
                >
                  <span className="unit-name">{r.name.split(" - ")[0]}</span>
                  <span className="unit-sub">{r.sub}</span>
                </button>
              ))}
            </div>

            <div className="panel-heading">
              <span>ENGINEERING SPECS</span>
              <span className="status-tag">CAD</span>
            </div>
            <ul className="spec-list">
              <li><span>CORE ELEMENT</span><strong>{spec.element}</strong></li>
              <li><span>ARCHITECTURE</span><strong>{spec.geometry}</strong></li>
              <li><span>EM COILS</span><strong>{spec.coils} EM Units</strong></li>
              <li><span>RATED OUTPUT</span><strong>{spec.outputMax.toFixed(1)} GJ/s</strong></li>
            </ul>
          </aside>

          <div className="stage-canvas-wrap corner-frame">
            <div className="canvas-hud-top">
              <div className="canvas-badge">ACTIVE CORE // {spec.name}</div>
              <div className="canvas-badge gold">REACT THREE FIBER + HDR BLOOM</div>
            </div>

            <ReactorScene
              reactorKey={reactorKey}
              ignited={ignited}
              explode={explode}
              power={power}
              wireframe={wireframe}
              autoRotate={autoRotate}
              bootBoost={bootBoost}
              cameraPreset={cameraPreset}
              resetTrigger={resetTrigger}
            />

            <div className="canvas-hud-bottom">
              <div className="canvas-hint">DRAG TO ORBIT 360 DEG | SCROLL TO ZOOM</div>
              <div className="canvas-hint">SLIDE INTERNAL STRUCTURE TO EXPLODE 6 LAYERS</div>
            </div>
          </div>

          <aside className="hud-panel">
            <div className="panel-heading">
              <span>CORE CONTROLS</span>
              <span className="status-tag">INTERACTIVE</span>
            </div>

            <div className="btn-stack">
              <button type="button" className={"hud-btn" + (ignited ? " active" : "")} onClick={toggleIgnite}>
                {ignited ? "SHUTDOWN CORE" : "IGNITE CORE"}
              </button>
            </div>

            <div className="control-group">
              <label htmlFor="sliderExplode" className="control-label">
                <span>INTERNAL STRUCTURE</span>
                <strong>{explode}%</strong>
              </label>
              <input
                id="sliderExplode"
                type="range"
                className="hud-range"
                min="0"
                max="100"
                value={explode}
                onChange={(e) => setExplode(Number(e.target.value))}
              />
            </div>

            <div className="control-group">
              <label htmlFor="sliderPower" className="control-label">
                <span>POWER THROTTLE</span>
                <strong>{power}%</strong>
              </label>
              <input
                id="sliderPower"
                type="range"
                className="hud-range"
                min="10"
                max="120"
                value={power}
                onChange={(e) => setPower(Number(e.target.value))}
              />
            </div>

            <div className="btn-grid">
              <button type="button" className={"hud-btn" + (cameraPreset === "front" ? " active" : "")} onClick={() => setCameraPreset("front")}>
                CAM: FRONT
              </button>
              <button type="button" className={"hud-btn" + (cameraPreset === "closeup" ? " active" : "")} onClick={() => setCameraPreset("closeup")}>
                CAM: CORE
              </button>
              <button type="button" className={"hud-btn" + (cameraPreset === "side" ? " active" : "")} onClick={() => setCameraPreset("side")}>
                CAM: ANGLE
              </button>
              <button type="button" className="hud-btn" onClick={() => { setCameraPreset("front"); setResetTrigger((n) => n + 1); }}>
                RESET VIEW
              </button>
            </div>

            <div className="btn-grid">
              <button type="button" className={"hud-btn" + (wireframe ? " active" : "")} onClick={() => { setWireframe((w) => !w); playUiLock(); }}>
                X-RAY CAD
              </button>
              <button type="button" className={"hud-btn" + (autoRotate ? " active" : "")} onClick={() => setAutoRotate((a) => !a)}>
                AUTO ORBIT
              </button>
              <button type="button" className={"hud-btn hud-btn-amber" + (audioOn ? " active" : "")} onClick={toggleAudio}>
                {audioOn ? "AUDIO: ON" : "AUDIO: OFF"}
              </button>
            </div>

            <div className="panel-heading">
              <span>LIVE TELEMETRY</span>
              <span className="status-tag">SIMULATED</span>
            </div>
            <div className="telemetry-grid">
              <div className="telemetry-box"><span className="telemetry-label">OUTPUT</span><strong className="telemetry-val">{outputVal}</strong></div>
              <div className="telemetry-box"><span className="telemetry-label">CORE TEMP</span><strong className="telemetry-val">{tempVal}</strong></div>
              <div className="telemetry-box"><span className="telemetry-label">MAG FLUX</span><strong className="telemetry-val">{fluxVal}</strong></div>
              <div className="telemetry-box"><span className="telemetry-label">STATUS</span><strong className={"telemetry-val" + (power > 100 && ignited ? " warn" : "")}>{stateLabel}</strong></div>
            </div>

            <Link to="/suits" className="hud-btn hud-btn-primary">ENTER HALL OF ARMOR</Link>
          </aside>
        </section>

        <section className="page-container">
          <div className="info-grid">
            <article className="info-card">
              <img src="/assets/reactor-schematic.svg" alt="Technical blueprint diagram of a circular arc reactor electromagnetic coil assembly" width="320" height="200" />
              <h2>Exploded 6-Layer Reactor Inspection</h2>
              <p>Separate the sapphire lens, outer housing bezel, electromagnetic coil ring, central plasma emitter, thermal backplate, and rear containment housing with real-time HDR WebGL bloom.</p>
              <Link to="/contact" className="hud-btn">REQUEST CUSTOM CORE DESIGN</Link>
            </article>
            <article className="info-card">
              <img src="/assets/armor-schematic.svg" alt="Technical wireframe schematic of an articulated Iron Man armor helmet and chest emitter" width="320" height="200" />
              <h2>Hall of Armor Real 3D Movie Suits</h2>
              <p>Inspect high-detail Mark VII, Mark L, Mark XLII, and MK-S Nighthawk 3D armors on the Stark gantry with holographic dissection, target lock-on, palm repulsors, chest unibeam, and flight thrusters.</p>
              <Link to="/suits" className="hud-btn">LAUNCH SUIT GANTRY</Link>
            </article>
          </div>
        </section>
      </main>
    </>
  );
}