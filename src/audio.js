(() => {
  "use strict";

  const GravTrack = (window.GravTrack = window.GravTrack || {});

  function createAudioController() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext || null;

    let ctx = null;
    let masterGain = null;
    let engineOsc = null;
    let engineFilter = null;
    let engineGain = null;
    let noiseBuffer = null;

    let isMuted = true;
    let userExplicitChoice = false;

    function ensureContext() {
      if (!AudioCtx) return null;
      if (!ctx) {
        try {
          ctx = new AudioCtx();
          masterGain = ctx.createGain();
          masterGain.gain.value = isMuted ? 0 : 0.45;
          masterGain.connect(ctx.destination);

          // Continuous subtle engine hum
          engineOsc = ctx.createOscillator();
          engineOsc.type = "triangle";
          engineOsc.frequency.value = 68;

          engineFilter = ctx.createBiquadFilter();
          engineFilter.type = "lowpass";
          engineFilter.frequency.value = 320;

          engineGain = ctx.createGain();
          engineGain.gain.value = 0;

          engineOsc.connect(engineFilter);
          engineFilter.connect(engineGain);
          engineGain.connect(masterGain);
          engineOsc.start();

          // Reusable short white noise buffer for collision/skid effects
          const sampleCount = Math.floor(ctx.sampleRate * 0.3);
          noiseBuffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
          const data = noiseBuffer.getChannelData(0);
          for (let i = 0; i < sampleCount; i++) {
            data[i] = Math.random() * 2 - 1;
          }
        } catch (_err) {
          ctx = null;
        }
      }

      if (ctx && ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function setMuted(muted, isExplicit = false) {
      isMuted = Boolean(muted);
      if (isExplicit) {
        userExplicitChoice = true;
      }

      if (!isMuted) {
        ensureContext();
      }

      if (ctx && masterGain) {
        const now = ctx.currentTime;
        masterGain.gain.setTargetAtTime(isMuted ? 0 : 0.45, now, 0.025);
        if (isMuted && engineGain) {
          engineGain.gain.setTargetAtTime(0, now, 0.02);
        }
      }
      return isMuted;
    }

    function unlockOnStart() {
      if (!userExplicitChoice) {
        setMuted(false, false);
      } else if (!isMuted) {
        ensureContext();
      }
    }

    function playTone(startFreq, endFreq, duration, type = "sine", peakGain = 0.14, delay = 0) {
      if (isMuted) return;
      const audio = ensureContext();
      if (!audio || !masterGain) return;

      const now = audio.currentTime + delay;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, startFreq), now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(peakGain, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    function playNoise(filterType, startFreq, endFreq, duration, peakGain = 0.12) {
      if (isMuted) return;
      const audio = ensureContext();
      if (!audio || !masterGain || !noiseBuffer) return;

      const now = audio.currentTime;
      const src = audio.createBufferSource();
      src.buffer = noiseBuffer;

      const filter = audio.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(startFreq, now);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

      const gain = audio.createGain();
      gain.gain.setValueAtTime(peakGain, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(masterGain);
      src.start(now);
      src.stop(now + duration + 0.02);
    }

    function updateEngine(vehicle, gameState) {
      if (!ctx || !engineOsc || !engineFilter || !engineGain) return;

      const now = ctx.currentTime;
      if (isMuted || gameState !== "PLAYING" || !vehicle) {
        engineGain.gain.setTargetAtTime(0, now, 0.04);
        return;
      }

      const speedRatio = Math.min(1, Math.abs(vehicle.speed) / 260);
      const baseFreq = vehicle.isOffTrack ? 58 : 70;
      const targetFreq = baseFreq + speedRatio * 145 + (vehicle.isSwitching ? 35 : 0);
      const targetCutoff = 280 + speedRatio * 580 + (vehicle.isAccelerating ? 160 : 0);
      const targetGain = 0.022 + speedRatio * 0.045 + (vehicle.isAccelerating ? 0.015 : 0);

      engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.045);
      engineFilter.frequency.setTargetAtTime(targetCutoff, now, 0.045);
      engineGain.gain.setTargetAtTime(targetGain, now, 0.05);
    }

    function playGravitySwitch(gravity) {
      if (gravity === "UP") {
        playTone(250, 560, 0.14, "sine", 0.13);
      } else {
        playTone(520, 220, 0.14, "sine", 0.13);
      }
    }

    function playBarrierHit() {
      playTone(155, 45, 0.2, "sawtooth", 0.18);
      playNoise("lowpass", 650, 140, 0.18, 0.16);
    }

    function playSlickHit() {
      playNoise("bandpass", 1100, 420, 0.24, 0.13);
      playTone(340, 190, 0.18, "triangle", 0.08);
    }

    function playBoundaryHit() {
      playTone(200, 115, 0.14, "square", 0.1);
    }

    function playRouteSelect() {
      playTone(460, 660, 0.11, "triangle", 0.11);
    }

    function playFinish() {
      playTone(440, 440, 0.14, "triangle", 0.14, 0);
      playTone(554, 554, 0.14, "triangle", 0.14, 0.1);
      playTone(659, 659, 0.16, "triangle", 0.15, 0.2);
      playTone(880, 880, 0.28, "triangle", 0.16, 0.3);
    }

    function playFail() {
      playTone(300, 210, 0.18, "sawtooth", 0.12, 0);
      playTone(200, 110, 0.28, "sawtooth", 0.13, 0.15);
    }

    return {
      isSupported: () => Boolean(AudioCtx),
      isMuted: () => isMuted,
      setMuted,
      toggleMute: () => setMuted(!isMuted, true),
      unlockOnStart,
      updateEngine,
      playGravitySwitch,
      playBarrierHit,
      playSlickHit,
      playBoundaryHit,
      playRouteSelect,
      playFinish,
      playFail
    };
  }

  GravTrack.Audio = {
    createAudioController
  };
})();
