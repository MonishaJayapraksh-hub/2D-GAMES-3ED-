(() => {
  "use strict";

  const LOGICAL_WIDTH = 1200;
  const LOGICAL_HEIGHT = 720;

  const canvas = document.getElementById("gameCanvas");
  const stageWrap = document.getElementById("stageWrap");

  if (!canvas || !stageWrap) {
    return;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }

  const GravTrack = (window.GravTrack = window.GravTrack || {});
  const levels = GravTrack.Track && GravTrack.Track.getLevels ? GravTrack.Track.getLevels() : [];
  const difficulties =
    GravTrack.Track && GravTrack.Track.getDifficulties ? GravTrack.Track.getDifficulties() : [];
  let track = GravTrack.Track
    ? GravTrack.Track.createLevel(0, LOGICAL_WIDTH, LOGICAL_HEIGHT, "NORMAL")
    : null;
  const inputController = GravTrack.Input ? GravTrack.Input.createInputController() : null;
  const hudController = GravTrack.HUD ? GravTrack.HUD.createHudController() : null;
  const audioController = GravTrack.Audio ? GravTrack.Audio.createAudioController() : null;
  let vehicle = track && GravTrack.Vehicle ? GravTrack.Vehicle.createVehicle(track) : null;

  const state = {
    logicalWidth: LOGICAL_WIDTH,
    logicalHeight: LOGICAL_HEIGHT,
    dpr: 1,
    displayWidth: LOGICAL_WIDTH,
    displayHeight: LOGICAL_HEIGHT,
    elapsedTime: 0,
    lastFrameMs: 0,
    rafId: 0,
    currentLevelIndex: 0,
    difficultyKey: "NORMAL",
    campaignScore: 0,
    levelStartCampaignScore: 0,
    gameState: "START",
    showHelp: false,
    helpPausedFromPlaying: false,
    timeRemaining: track ? track.parTime : 65,
    runTime: 0,
    failReason: "",
    lastSwitchCount: 0,
    lastBoundaryCount: 0,
    lastHazardCount: 0,
    lastChosenRoute: null
  };

  function fitCanvasToStage() {
    if (stageWrap.clientWidth <= 12 || stageWrap.clientHeight <= 12) {
      window.requestAnimationFrame(fitCanvasToStage);
      return;
    }

    const availW = Math.max(1, stageWrap.clientWidth - 4);
    const availH = Math.max(1, stageWrap.clientHeight - 4);
    const scale = Math.min(availW / LOGICAL_WIDTH, availH / LOGICAL_HEIGHT);

    const displayW = Math.max(1, Math.floor(LOGICAL_WIDTH * scale));
    const displayH = Math.max(1, Math.floor(LOGICAL_HEIGHT * scale));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    state.dpr = dpr;
    state.displayWidth = displayW;
    state.displayHeight = displayH;

    canvas.style.width = `${displayW}px`;
    canvas.style.height = `${displayH}px`;

    const targetW = Math.round(LOGICAL_WIDTH * dpr);
    const targetH = Math.round(LOGICAL_HEIGHT * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    renderFrame();
  }

  function screenToLogical(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = rect.width > 0 ? LOGICAL_WIDTH / rect.width : 1;
    const scaleY = rect.height > 0 ? LOGICAL_HEIGHT / rect.height : 1;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  }

  function loadLevel(levelIndex, nextState = "START", difficultyKey = state.difficultyKey) {
    if (!GravTrack.Track || !GravTrack.Vehicle) return;
    const count = Math.max(1, levels.length);
    const safeIdx = Math.max(0, Math.min(count - 1, levelIndex));
    state.currentLevelIndex = safeIdx;
    state.difficultyKey = difficultyKey || "NORMAL";
    state.levelStartCampaignScore = state.campaignScore;
    track = GravTrack.Track.createLevel(
      safeIdx,
      LOGICAL_WIDTH,
      LOGICAL_HEIGHT,
      state.difficultyKey
    );
    vehicle = GravTrack.Vehicle.createVehicle(track);

    state.timeRemaining = track.parTime || 65;
    state.runTime = 0;
    state.failReason = "";
    state.showHelp = false;
    state.helpPausedFromPlaying = false;
    state.lastSwitchCount = 0;
    state.lastBoundaryCount = 0;
    state.lastHazardCount = 0;
    state.lastChosenRoute = null;
    state.gameState = nextState;

    if (inputController) {
      inputController.clear();
    }
    if (hudController) {
      hudController.reset();
    }
    syncUiState(0);
  }

  function startOrRestartRace() {
    if (!track || !GravTrack.Vehicle) return;
    if (GravTrack.Track.resetCircuitState) {
      GravTrack.Track.resetCircuitState(track);
    }
    state.campaignScore = state.levelStartCampaignScore;
    vehicle = GravTrack.Vehicle.createVehicle(track);
    state.timeRemaining = track.parTime || 65;
    state.runTime = 0;
    state.failReason = "";
    state.showHelp = false;
    state.helpPausedFromPlaying = false;
    state.lastSwitchCount = 0;
    state.lastBoundaryCount = 0;
    state.lastHazardCount = 0;
    state.lastChosenRoute = null;
    state.gameState = "PLAYING";

    if (audioController) {
      audioController.unlockOnStart();
    }
    if (inputController) {
      inputController.clear();
    }
    if (hudController) {
      hudController.reset();
    }
    syncUiState(0);
  }

  function togglePause() {
    if (state.gameState === "PLAYING") {
      state.gameState = "PAUSED";
      if (inputController) inputController.clear();
      syncUiState(0);
    } else if (state.gameState === "PAUSED") {
      state.gameState = "PLAYING";
      if (inputController) inputController.clear();
      syncUiState(0);
    }
  }

  function toggleHelp() {
    if (state.showHelp) {
      state.showHelp = false;
      if (state.helpPausedFromPlaying && state.gameState === "PAUSED") {
        state.gameState = "PLAYING";
      }
      state.helpPausedFromPlaying = false;
    } else {
      state.helpPausedFromPlaying = state.gameState === "PLAYING";
      if (state.gameState === "PLAYING") {
        state.gameState = "PAUSED";
      }
      state.showHelp = true;
    }
    if (inputController) inputController.clear();
    syncUiState(0);
  }

  function handleOverlayAction(action, payload) {
    if (action === "start" || action === "restart") {
      startOrRestartRace();
    } else if (action === "resume") {
      togglePause();
    } else if (action === "closeHelp") {
      toggleHelp();
    } else if (action === "selectLevel") {
      loadLevel(payload, "START", state.difficultyKey);
    } else if (action === "selectDifficulty") {
      loadLevel(state.currentLevelIndex, "START", payload);
    } else if (action === "nextLevel") {
      const nextIdx = Math.min(levels.length - 1, state.currentLevelIndex + 1);
      loadLevel(nextIdx, "PLAYING");
      if (audioController) audioController.unlockOnStart();
    } else if (action === "restartCampaign") {
      state.campaignScore = 0;
      state.levelStartCampaignScore = 0;
      loadLevel(0, "PLAYING");
      if (audioController) audioController.unlockOnStart();
    }
  }

  function syncUiState(dt = 0) {
    if (!vehicle || !hudController || !track) return;
    const hasNextLevel = state.currentLevelIndex < levels.length - 1;
    const levelLabel = track.label || `TRACK ${state.currentLevelIndex + 1}`;

    hudController.update(vehicle, dt, {
      levelLabel: `${levelLabel}: ${track.name}`,
      difficultyKey: state.difficultyKey,
      timeRemaining: state.timeRemaining,
      gameState: state.gameState,
      isMuted: audioController ? audioController.isMuted() : true,
      showHelp: state.showHelp,
      routeMeta: track.routeMeta
    });

    hudController.renderOverlay(
      state.gameState,
      {
        showHelp: state.showHelp,
        levelIndex: state.currentLevelIndex,
        levelLabel,
        levelName: track.name,
        levelSubtitle: track.subtitle,
        levels,
        difficulties,
        difficultyKey: state.difficultyKey,
        hasNextLevel,
        campaignScore: state.campaignScore,
        score: vehicle.score,
        runTime: state.runTime,
        timeRemaining: state.timeRemaining,
        routeTaken: vehicle.chosenRoute || "MAIN",
        hull: vehicle.integrity,
        collisions: vehicle.collisions,
        progress: vehicle.progress,
        failReason: state.failReason
      },
      handleOverlayAction
    );
  }

  function syncSoundEffects() {
    if (!audioController || !vehicle) return;

    if (vehicle.switchCount > state.lastSwitchCount) {
      state.lastSwitchCount = vehicle.switchCount;
      audioController.playGravitySwitch(vehicle.gravity);
    }

    if (vehicle.boundaryCollisions > state.lastBoundaryCount) {
      state.lastBoundaryCount = vehicle.boundaryCollisions;
      audioController.playBoundaryHit();
    }

    if (vehicle.hazardCollisions > state.lastHazardCount) {
      state.lastHazardCount = vehicle.hazardCollisions;
      if (vehicle.lastHazardType === "barrier") {
        audioController.playBarrierHit();
      } else {
        audioController.playSlickHit();
      }
    }

    if (vehicle.chosenRoute && vehicle.chosenRoute !== state.lastChosenRoute) {
      state.lastChosenRoute = vehicle.chosenRoute;
      audioController.playRouteSelect();
    }
  }

  function checkRaceCompletion() {
    if (!vehicle || !track) return;

    if (vehicle.integrity <= 0) {
      state.gameState = "FAILED";
      state.failReason = "HULL DESTROYED";
      if (audioController) audioController.playFail();
      if (inputController) inputController.clear();
      return;
    }

    if (state.timeRemaining <= 0) {
      state.timeRemaining = 0;
      state.gameState = "FAILED";
      state.failReason = "TIME EXPIRED";
      if (audioController) audioController.playFail();
      if (inputController) inputController.clear();
      return;
    }

    if (
      vehicle.activeSegmentId === "mainEnd" &&
      !vehicle.isOffTrack &&
      vehicle.trackS >= track.finishGate.s - 6
    ) {
      const timeBonus = Math.round(state.timeRemaining * 15);
      const hullBonus = Math.round(vehicle.integrity * 5);
      vehicle.score += timeBonus + hullBonus;
      vehicle.progress = 1;
      state.campaignScore += Math.round(vehicle.score);
      state.gameState = "FINISH";
      if (audioController) audioController.playFinish();
      if (inputController) inputController.clear();
    }
  }

  function renderFrame() {
    ctx.save();
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

    if (track && GravTrack.Renderer) {
      GravTrack.Renderer.renderScene(ctx, track, state.elapsedTime, vehicle);
    }

    ctx.restore();
  }

  function stepScene(timestampMs) {
    if (state.lastFrameMs === 0) {
      state.lastFrameMs = timestampMs;
    }
    const dt = Math.min(0.05, Math.max(0, (timestampMs - state.lastFrameMs) / 1000));
    state.lastFrameMs = timestampMs;
    if (state.gameState !== "PAUSED") {
      state.elapsedTime += dt;
    }

    if (track && vehicle && inputController && GravTrack.Vehicle) {
      const inputState = inputController.consumeState();

      if (inputState.soundToggle && audioController) {
        audioController.toggleMute();
      }
      if (inputState.helpToggle) {
        toggleHelp();
      }

      if (state.showHelp) {
        if (inputState.confirm || inputState.pause) {
          toggleHelp();
        }
      } else if (state.gameState === "START") {
        if (inputState.confirm || inputState.flip) {
          startOrRestartRace();
        }
      } else if (state.gameState === "PLAYING") {
        if (inputState.pause) {
          togglePause();
        } else if (inputState.restart) {
          startOrRestartRace();
        } else {
          state.runTime += dt;
          state.timeRemaining = Math.max(0, state.timeRemaining - dt);
          GravTrack.Vehicle.updateVehicle(vehicle, track, inputState, dt);
          syncSoundEffects();
          checkRaceCompletion();
        }
      } else if (state.gameState === "PAUSED") {
        if (inputState.pause || inputState.confirm) {
          togglePause();
        } else if (inputState.restart) {
          startOrRestartRace();
        }
      } else if (state.gameState === "FINISH") {
        GravTrack.Vehicle.updateVisualEffects(vehicle, track, dt);
        vehicle.speed *= Math.max(0, 1 - 5 * dt);
        if (inputState.confirm) {
          if (state.currentLevelIndex < levels.length - 1) {
            handleOverlayAction("nextLevel");
          } else {
            handleOverlayAction("restartCampaign");
          }
        } else if (inputState.restart) {
          startOrRestartRace();
        }
      } else if (state.gameState === "FAILED") {
        GravTrack.Vehicle.updateVisualEffects(vehicle, track, dt);
        vehicle.speed *= Math.max(0, 1 - 6 * dt);
        if (inputState.confirm || inputState.restart) {
          startOrRestartRace();
        }
      }

      if (audioController) {
        audioController.updateEngine(vehicle, state.gameState);
      }
      syncUiState(dt);
    }

    renderFrame();
    state.rafId = window.requestAnimationFrame(stepScene);
  }

  window.addEventListener("resize", fitCanvasToStage);
  window.addEventListener("orientationchange", () => {
    window.requestAnimationFrame(fitCanvasToStage);
    window.setTimeout(fitCanvasToStage, 120);
  });
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", fitCanvasToStage);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (state.gameState === "PLAYING") {
        togglePause();
      }
      if (audioController) {
        audioController.updateEngine(null, "PAUSED");
      }
    } else {
      state.lastFrameMs = 0;
    }
  });

  if (typeof ResizeObserver === "function") {
    const observer = new ResizeObserver(fitCanvasToStage);
    observer.observe(stageWrap);
  }

  window.GravTrackStage = {
    canvas,
    ctx,
    getDimensions: () => ({
      logicalWidth: state.logicalWidth,
      logicalHeight: state.logicalHeight,
      displayWidth: state.displayWidth,
      displayHeight: state.displayHeight,
      scale: state.displayWidth / state.logicalWidth,
      dpr: state.dpr
    }),
    screenToLogical,
    getTrack: () => track,
    getVehicle: () => vehicle,
    getGameState: () => state.gameState,
    getLevelIndex: () => state.currentLevelIndex,
    redraw: renderFrame
  };

  fitCanvasToStage();
  syncUiState(0);
  state.rafId = window.requestAnimationFrame(stepScene);
})();
