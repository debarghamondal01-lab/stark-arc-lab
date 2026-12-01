(function () {
  let ctx = null;
  let noiseBuffer = null;
  let enabled = false;
  let activeVoiceSource = null;
  const voiceCache = {};

  let humOsc1 = null;
  let humOsc2 = null;
  let humGain = null;

  let jetSource = null;
  let jetFilter = null;
  let jetGain = null;
  let jetWhine = null;
  let jetWhineGain = null;

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      const len = ctx.sampleRate * 2;
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.18) * 1.6));
      }
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function unlock() {
    const c = ensureContext();
    if (!c) return false;
    enabled = true;
    return true;
  }

  function setEnabled(flag) {
    if (flag) ensureContext();
    enabled = Boolean(flag);
    if (!enabled) {
      setReactorHum(false, 0);
      setThrusters(false);
      stopVoice();
    }
    return enabled;
  }

  function isEnabled() {
    return enabled;
  }

  function stopVoice() {
    if (activeVoiceSource) {
      try { activeVoiceSource.stop(); } catch (e) {}
      activeVoiceSource = null;
    }
    if ("speechSynthesis" in window) {
      try { window.speechSynthesis.cancel(); } catch (e) {}
    }
  }

  // Plays recorded British Neural MP3 with subtle Stark workshop presence + faint echo
  async function playVoiceClip(clipKey, fallbackText) {
    if (!unlock()) return;
    stopVoice();
    const url = "/assets/audio/" + clipKey + ".mp3";
    try {
      let audioBuf = voiceCache[clipKey];
      if (!audioBuf) {
        const resp = await fetch(url);
        if (!resp.ok) throw new Error("Clip not found");
        const arr = await resp.arrayBuffer();
        audioBuf = await ctx.decodeAudioData(arr);
        voiceCache[clipKey] = audioBuf;
      }

      const src = ctx.createBufferSource();
      src.buffer = audioBuf;

      // Subtle Stark Lab Acoustic Chain (Warm clarity + crisp presence + gentle lab room air)
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 95;

      const presence = ctx.createBiquadFilter();
      presence.type = "peaking";
      presence.frequency.value = 2800;
      presence.Q.value = 1.2;
      presence.gain.value = 3.2;

      const dryGain = ctx.createGain();
      dryGain.gain.value = 1.05;

      const delay = ctx.createDelay();
      delay.delayTime.value = 0.042;
      const wetFilter = ctx.createBiquadFilter();
      wetFilter.type = "bandpass";
      wetFilter.frequency.value = 1800;
      const wetGain = ctx.createGain();
      wetGain.gain.value = 0.14;

      src.connect(hp);
      hp.connect(presence);
      presence.connect(dryGain);
      dryGain.connect(ctx.destination);

      presence.connect(delay);
      delay.connect(wetFilter);
      wetFilter.connect(wetGain);
      wetGain.connect(ctx.destination);

      activeVoiceSource = src;
      src.onended = function () {
        if (activeVoiceSource === src) activeVoiceSource = null;
      };
      src.start(0);
    } catch (err) {
      if (fallbackText && "speechSynthesis" in window) {
        const utter = new SpeechSynthesisUtterance(fallbackText);
        const voices = window.speechSynthesis.getVoices();
        const best = voices.find(function (v) { return /en-GB/i.test(v.lang) && /natural|online|ryan|george|daniel/i.test(v.name); })
          || voices.find(function (v) { return /en-GB/i.test(v.lang); });
        if (best) utter.voice = best;
        utter.rate = 0.94;
        utter.pitch = 0.9;
        window.speechSynthesis.speak(utter);
      }
    }
  }

  function playNoiseBurst(startTime, duration, freqStart, freqEnd, q, peakGain) {
    if (!ctx || !noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.setValueAtTime(q, startTime);
    filter.frequency.setValueAtTime(freqStart, startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), startTime + duration);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, startTime);
    g.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.03, duration * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(startTime);
    src.stop(startTime + duration + 0.05);
  }

  function playMetalClank(startTime, intensity) {
    if (!ctx) return;
    const scale = intensity || 1.0;
    const freqs = [620, 1180, 1890, 2740];
    freqs.forEach(function (f, idx) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx % 2 === 0 ? "triangle" : "square";
      osc.frequency.setValueAtTime(f, startTime);
      osc.frequency.exponentialRampToValueAtTime(f * 0.86, startTime + 0.14);
      g.gain.setValueAtTime((0.055 / (idx + 1)) * scale, startTime);
      g.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.14);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(startTime);
      osc.stop(startTime + 0.16);
    });
    playNoiseBurst(startTime, 0.06, 2600, 700, 2.2, 0.22 * scale);
  }

  function playBootSequence() {
    if (!unlock()) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(36, now);
    sub.frequency.exponentialRampToValueAtTime(128, now + 1.5);
    subG.gain.setValueAtTime(0.001, now);
    subG.gain.linearRampToValueAtTime(0.18, now + 0.45);
    subG.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
    sub.connect(subG);
    subG.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 1.95);

    playNoiseBurst(now + 0.05, 1.3, 180, 2600, 5.5, 0.11);

    [0.15, 0.52, 0.9, 1.28].forEach(function (offset, idx) {
      const t = now + offset;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880 + idx * 240, t);
      osc.frequency.exponentialRampToValueAtTime(1320 + idx * 260, t + 0.09);
      g.gain.setValueAtTime(0.06, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.12);
    });

    const chord = [440, 659.25, 880, 1108.73];
    chord.forEach(function (freq) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + 1.48);
      g.gain.setValueAtTime(0.001, now + 1.48);
      g.gain.linearRampToValueAtTime(0.045, now + 1.56);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.35);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + 1.48);
      osc.stop(now + 2.4);
    });
    playMetalClank(now + 1.48, 0.55);

    playVoiceClip(
      "jarvis-boot",
      "Good evening, sir. Allow me to introduce myself. I am Jarvis. Systems are now fully operational."
    );
  }

  function playRepulsor() {
    if (!enabled && !unlock()) return;
    const now = ctx.currentTime;

    const whine1 = ctx.createOscillator();
    const whine2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const wg = ctx.createGain();

    whine1.type = "sawtooth";
    whine2.type = "sine";
    whine1.frequency.setValueAtTime(280, now);
    whine1.frequency.exponentialRampToValueAtTime(3200, now + 0.56);
    whine2.frequency.setValueAtTime(560, now);
    whine2.frequency.exponentialRampToValueAtTime(4800, now + 0.56);

    filter.type = "bandpass";
    filter.Q.setValueAtTime(6.0, now);
    filter.frequency.setValueAtTime(450, now);
    filter.frequency.exponentialRampToValueAtTime(3800, now + 0.56);

    wg.gain.setValueAtTime(0.001, now);
    wg.gain.linearRampToValueAtTime(0.14, now + 0.45);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    whine1.connect(filter);
    whine2.connect(filter);
    filter.connect(wg);
    wg.connect(ctx.destination);
    whine1.start(now);
    whine2.start(now);
    whine1.stop(now + 0.6);
    whine2.stop(now + 0.6);

    const blastT = now + 0.58;
    const punch = ctx.createOscillator();
    const punchG = ctx.createGain();
    punch.type = "sine";
    punch.frequency.setValueAtTime(195, blastT);
    punch.frequency.exponentialRampToValueAtTime(28, blastT + 0.36);
    punchG.gain.setValueAtTime(0.42, blastT);
    punchG.gain.exponentialRampToValueAtTime(0.0001, blastT + 0.42);
    punch.connect(punchG);
    punchG.connect(ctx.destination);
    punch.start(blastT);
    punch.stop(blastT + 0.44);

    playNoiseBurst(blastT, 0.45, 3200, 180, 1.1, 0.38);
    playNoiseBurst(blastT + 0.02, 0.55, 1100, 220, 3.2, 0.18);
  }

  function playUnibeam() {
    if (!enabled && !unlock()) return;
    const now = ctx.currentTime;

    const ch1 = ctx.createOscillator();
    const ch2 = ctx.createOscillator();
    const chG = ctx.createGain();
    ch1.type = "sawtooth";
    ch2.type = "triangle";
    ch1.frequency.setValueAtTime(75, now);
    ch1.frequency.exponentialRampToValueAtTime(520, now + 0.42);
    ch2.frequency.setValueAtTime(150, now);
    ch2.frequency.exponentialRampToValueAtTime(1040, now + 0.42);
    chG.gain.setValueAtTime(0.001, now);
    chG.gain.linearRampToValueAtTime(0.16, now + 0.38);
    chG.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    ch1.connect(chG);
    ch2.connect(chG);
    chG.connect(ctx.destination);
    ch1.start(now);
    ch2.start(now);
    ch1.stop(now + 0.46);
    ch2.stop(now + 0.46);

    const fireT = now + 0.43;
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = "sawtooth";
    sub.frequency.setValueAtTime(84, fireT);
    sub.frequency.exponentialRampToValueAtTime(42, fireT + 0.95);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(900, fireT);
    lp.frequency.exponentialRampToValueAtTime(160, fireT + 0.95);
    subG.gain.setValueAtTime(0.32, fireT);
    subG.gain.exponentialRampToValueAtTime(0.0001, fireT + 1.0);
    sub.connect(lp);
    lp.connect(subG);
    subG.connect(ctx.destination);
    sub.start(fireT);
    sub.stop(fireT + 1.02);

    playNoiseBurst(fireT, 0.98, 2200, 260, 1.4, 0.36);
    playNoiseBurst(fireT, 0.85, 4200, 900, 4.0, 0.16);
  }

  function playFaceplate(opening) {
    if (!enabled && !unlock()) return;
    const now = ctx.currentTime;
    const servo = ctx.createOscillator();
    const sf = ctx.createBiquadFilter();
    const sg = ctx.createGain();
    servo.type = "sawtooth";
    servo.frequency.setValueAtTime(opening ? 320 : 640, now);
    servo.frequency.exponentialRampToValueAtTime(opening ? 760 : 260, now + 0.16);
    sf.type = "bandpass";
    sf.frequency.setValueAtTime(950, now);
    sf.Q.setValueAtTime(4.5, now);
    sg.gain.setValueAtTime(0.085, now);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    servo.connect(sf);
    sf.connect(sg);
    sg.connect(ctx.destination);
    servo.start(now);
    servo.stop(now + 0.19);
    playMetalClank(now + 0.15, opening ? 0.75 : 1.15);
  }

  function playAssembly() {
    if (!enabled && !unlock()) return;
    const now = ctx.currentTime;
    [0.04, 0.17, 0.31, 0.44, 0.59, 0.74].forEach(function (t, i) {
      playMetalClank(now + t, 0.75 + i * 0.08);
      playNoiseBurst(now + t - 0.03, 0.08, 1200 + i * 180, 600, 3.5, 0.1);
    });
    const lockT = now + 0.86;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(220, lockT);
    osc.frequency.exponentialRampToValueAtTime(880, lockT + 0.32);
    g.gain.setValueAtTime(0.11, lockT);
    g.gain.exponentialRampToValueAtTime(0.0001, lockT + 0.45);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(lockT);
    osc.stop(lockT + 0.48);
  }

  function playServoTick() {
    if (!enabled || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.055);
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  function setThrusters(active) {
    if (active) {
      if (!enabled && !unlock()) return;
      const now = ctx.currentTime;
      if (!jetSource) {
        jetSource = ctx.createBufferSource();
        jetSource.buffer = noiseBuffer;
        jetSource.loop = true;
        jetFilter = ctx.createBiquadFilter();
        jetFilter.type = "bandpass";
        jetFilter.frequency.value = 420;
        jetFilter.Q.value = 0.85;
        jetGain = ctx.createGain();
        jetGain.gain.value = 0.0001;
        jetSource.connect(jetFilter);
        jetFilter.connect(jetGain);
        jetGain.connect(ctx.destination);
        jetSource.start();

        jetWhine = ctx.createOscillator();
        jetWhine.type = "sine";
        jetWhine.frequency.value = 620;
        jetWhineGain = ctx.createGain();
        jetWhineGain.gain.value = 0.0001;
        jetWhine.connect(jetWhineGain);
        jetWhineGain.connect(ctx.destination);
        jetWhine.start();
      }
      playNoiseBurst(now, 0.42, 1600, 220, 1.0, 0.32);
      jetFilter.frequency.setTargetAtTime(520, now, 0.25);
      jetGain.gain.setTargetAtTime(0.22, now, 0.2);
      jetWhine.frequency.setTargetAtTime(980, now, 0.3);
      jetWhineGain.gain.setTargetAtTime(0.022, now, 0.25);
    } else if (ctx && jetGain && jetWhineGain) {
      const now = ctx.currentTime;
      jetFilter.frequency.setTargetAtTime(160, now, 0.18);
      jetGain.gain.setTargetAtTime(0.0001, now, 0.18);
      jetWhine.frequency.setTargetAtTime(280, now, 0.22);
      jetWhineGain.gain.setTargetAtTime(0.0001, now, 0.18);
    }
  }

  function setReactorHum(active, powerPercent) {
    if (!ctx) return;
    if (!humGain && active && enabled) {
      humGain = ctx.createGain();
      humGain.gain.value = 0.0001;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 280;
      humOsc1 = ctx.createOscillator();
      humOsc1.type = "sawtooth";
      humOsc1.frequency.value = 52;
      humOsc2 = ctx.createOscillator();
      humOsc2.type = "triangle";
      humOsc2.frequency.value = 104.5;
      humOsc1.connect(lp);
      humOsc2.connect(lp);
      lp.connect(humGain);
      humGain.connect(ctx.destination);
      humOsc1.start();
      humOsc2.start();
    }
    if (!humGain) return;
    const now = ctx.currentTime;
    if (enabled && active) {
      const ratio = (powerPercent || 80) / 120;
      humGain.gain.setTargetAtTime(0.03 + ratio * 0.055, now, 0.12);
      humOsc1.frequency.setTargetAtTime(46 + ratio * 34, now, 0.12);
      humOsc2.frequency.setTargetAtTime(92.5 + ratio * 68, now, 0.12);
    } else {
      humGain.gain.setTargetAtTime(0.0001, now, 0.12);
    }
  }

  function playReactorPower(ignited) {
    if (!enabled && !unlock()) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(ignited ? 110 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(ignited ? 680 : 75, now + 0.36);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.42);
    playNoiseBurst(now, 0.28, ignited ? 400 : 1800, ignited ? 2200 : 200, 3.0, 0.12);
  }

  function playUiLock() {
    if (!enabled) return;
    playMetalClank(ctx.currentTime, 0.55);
  }

  window.StarkSFX = {
    unlock: unlock,
    setEnabled: setEnabled,
    isEnabled: isEnabled,
    playVoiceClip: playVoiceClip,
    playBootSequence: playBootSequence,
    playRepulsor: playRepulsor,
    playUnibeam: playUnibeam,
    playFaceplate: playFaceplate,
    playAssembly: playAssembly,
    playServoTick: playServoTick,
    setThrusters: setThrusters,
    setReactorHum: setReactorHum,
    playReactorPower: playReactorPower,
    playUiLock: playUiLock
  };
})();