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

const SUIT_ORDER = ["mk7", "mk5c", "mk42", "mks"];
const REPULSOR_MODES = ["right", "left", "both"];

export default function SuitsPage() {
  usePageMeta(
    "Hall of Armor 3D Suit Simulator | Stark Arc Lab",
    "Interactive 3D Hall of Armor featuring articulated 11-part Mark VII, Mark L Nanotech, Mark XLII, and MK-S Nighthawk movie armors with arm-raising palm repulsors, chest unibeam, flight hover, and target lock.",
    "/suits"
  );

  const [manifest, setManifest] = useState(null);
  const [suitKey, setSuitKey] = useState("mk7");
  const [customFile, setCustomFile] = useState(null);
  const [interactionMode, setInteractionMode] = useState("pose");
  const [explodePercent, setExplodePercent] = useState(0);
  const [wireframe, setWireframe] = useState(false);
  const [hoverMode, setHoverMode] = useState(false);
  const [targetDroneOn, setTargetDroneOn] = useState(true);
  const [cameraPreset, setCameraPreset] = useState("front");
  const [audioOn, setAudioOn] = useState(isAudioEnabled());
  const [cursorLabel, setCursorLabel] = useState("POSE JOINTS: DRAG LIMBS OR CLICK CHEST / ARMS");
  const [loadStatus, setLoadStatus] = useState({ loading: true, progress: 5, error: null });

  const [repulsorRequest, setRepulsorRequest] = useState({ count: 0, mode: "right" });
  const [unibeamTrigger, setUnibeamTrigger] = useState(0);
  const [assemblyTrigger, setAssemblyTrigger] = useState(0);

  const repCycleRef = useRef(0);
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

  const triggerRepulsors = (forcedMode) => {
    const mode = forcedMode || REPULSOR_MODES[repCycleRef.current % REPULSOR_MODES.length];
    if (!forcedMode) repCycleRef.current += 1;
    setRepulsorRequest((prev) => ({ count: prev.count + 1, mode }));
    playRepulsor();
    setAudioOn(isAudioEnabled());
    const tag = mode === "both" ? "DUAL PALMS" : mode === "right" ? "RIGHT PALM" : "LEFT PALM";
    setCursorLabel("FIRING REPULSOR // " + tag);
    trackEvent("suit_action", { action: "repulsors_" + mode, suit: suitKey });
  };

  const triggerUnibeam = () => {
    setUnibeamTrigger((n) => n + 1);
    playUnibeam();
    playVoiceClip("jarvis-unibeam");
    setAudioOn(isAudioEnabled());
    setCursorLabel("FIRING CHEST UNIBEAM CANNON");
    trackEvent("suit_action", { action: "unibeam", suit: suitKey });
  };

  const toggleFlight = () => {
    const next = !hoverMode;
    setHoverMode(next);
    setThrusters(next);
    setAudioOn(isAudioEnabled());
  };

  const triggerFlyingAssembly = () => {
    setExplodePercent(0);
    setCameraPreset("front");
    setAssemblyTrigger((n) => n + 1);
    playAssembly();
    setAudioOn(isAudioEnabled());
    setCursorLabel("DEPLOYING FLYING PLATE ASSEMBLY...");
  };

  const handleHotspotFire = (zone) => {
    if (zone === "chest") triggerUnibeam();
    else if (zone === "rightArm") triggerRepulsors("right");
    else if (zone === "leftArm") triggerRepulsors("left");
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
      else if (k === "a") triggerFlyingAssembly();
      else if (k === "1") selectSuit("mk7");
      else if (k === "2") selectSuit("mk5c");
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
            <span className="status-tag">11 PARTS</span>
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
              <div>SLICING &amp; RIGGING 11 ARMOR PLATES... {loadStatus.progress}%</div>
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
            targetDroneOn={targetDroneOn}
            cameraPreset={cameraPreset}
            repulsorRequest={repulsorRequest}
            unibeamTrigger={unibeamTrigger}
            assemblyTrigger={assemblyTrigger}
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
            <div className="canvas-hint">DRAG ANY LIMB TO POSE | CLICK ARM OR CHEST TO FIRE | DRAG SPACE TO ORBIT</div>
            <div className="canvas-hint">KEYS: [R] RAISE ARM &amp; FIRE | [U] UNIBEAM | [T] FLIGHT | [A] FLY-IN ASSEMBLY</div>
          </div>
        </div>

        <aside className="hud-panel">
          <div className="panel-heading">
            <span>ARMOR MANIPULATION</span>
            <span className="status-tag">11 JOINTS</span>
          </div>

          <div className="btn-grid">
            <button
              type="button"
              className={"hud-btn" + (interactionMode === "pose" ? " active" : "")}
              onClick={() => { setInteractionMode("pose"); setCursorLabel("POSE JOINTS: DRAG LIMBS OR CLICK CHEST / ARMS"); }}
            >
              POSE JOINTS
            </button>
            <button
              type="button"
              className={"hud-btn" + (interactionMode === "pull" ? " active" : "")}
              onClick={() => { setInteractionMode("pull"); setCursorLabel("DRAG PARTS: PULL ANY ARMOR SECTION OFF"); }}
            >
              DRAG PARTS
            </button>
          </div>

          <div className="control-group">
            <label htmlFor="suitExplode" className="control-label">
              <span>HOLO DISSECTION (SPLIT)</span>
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

          <button type="button" className="hud-btn hud-btn-amber" onClick={triggerFlyingAssembly}>
            [A] RESET VIEW &amp; FLY-IN ASSEMBLE
          </button>

          <div className="panel-heading">
            <span>COMBAT &amp; SYSTEMS</span>
            <span className="status-tag">GAME HUD</span>
          </div>
          <div className="btn-stack">
            <button type="button" className="hud-btn hud-btn-primary" onClick={() => triggerRepulsors()}>
              [R] RAISE ARM &amp; FIRE REPULSOR
            </button>
            <button type="button" className="hud-btn hud-btn-crimson" onClick={triggerUnibeam}>
              [U] CHEST UNIBEAM CANNON
            </button>
            <button type="button" className={"hud-btn hud-btn-amber" + (hoverMode ? " active" : "")} onClick={toggleFlight}>
              [T] FLIGHT THRUSTERS
            </button>
          </div>

          <div className="btn-grid">
            <button type="button" className={"hud-btn" + (targetDroneOn ? " active" : "")} onClick={() => setTargetDroneOn((v) => !v)}>
              TARGET RING
            </button>
            <button type="button" className={"hud-btn" + (cameraPreset === "closeup" ? " active" : "")} onClick={() => setCameraPreset((c) => c === "closeup" ? "front" : "closeup")}>
              ZOOM SUIT
            </button>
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