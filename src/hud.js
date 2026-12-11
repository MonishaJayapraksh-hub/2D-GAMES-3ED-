(() => {
  "use strict";

  const GravTrack = (window.GravTrack = window.GravTrack || {});

  function createEl(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function createHudController() {
    const stageWrap = document.getElementById("stageWrap");
    const hudLevel = document.getElementById("hudLevel");
    const hudDifficulty = document.getElementById("hudDifficulty");
    const hudSpeed = document.getElementById("hudSpeed");
    const hudGravity = document.getElementById("hudGravity");
    const hudGravityItem = hudGravity ? hudGravity.closest(".hud-item") : null;
    const hudRoute = document.getElementById("hudRoute");
    const hudRouteItem = hudRoute ? hudRoute.closest(".hud-item") : null;
    const hudProgress = document.getElementById("hudProgress");
    const hudProgressFill = document.getElementById("hudProgressFill");
    const hudIntegrity = document.getElementById("hudIntegrity");
    const hudIntegrityItem = hudIntegrity ? hudIntegrity.closest(".hud-item") : null;
    const hudCollisions = document.getElementById("hudCollisions");
    const hudCollisionsItem = hudCollisions ? hudCollisions.closest(".hud-item") : null;
    const hudTime = document.getElementById("hudTime");
    const hudScore = document.getElementById("hudScore");
    const hudToast = document.getElementById("hudToast");
    const gameOverlay = document.getElementById("gameOverlay");
    const btnPause = document.getElementById("btnPause");
    const btnRestart = document.getElementById("btnRestart");
    const btnSound = document.getElementById("btnSound");
    const btnHelp = document.getElementById("btnHelp");

    function buildControlInstructions() {
      const box = createEl("div", "overlay-instructions");
      const rows = [
        ["Drive / Brake", ["W / S", "↑ / ↓", "DRIVE / BRAKE"]],
        ["Steer & Choose Split", ["A / D", "← / →", "◄ / ►"]],
        ["Flip Gravity Lane", ["Space / G", "FLIP / Tap Track"]],
        ["Pause / Restart / Mute", ["P", "R", "M"]]
      ];

      for (const [label, keys] of rows) {
        const row = createEl("div", "instruction-row");
        row.appendChild(createEl("span", "", label));
        const keyGroup = createEl("span", "instruction-keys");
        for (const k of keys) {
          keyGroup.appendChild(createEl("kbd", "key-chip", k));
        }
        row.appendChild(keyGroup);
        box.appendChild(row);
      }

      box.appendChild(
        createEl(
          "div",
          "instruction-note",
          "Flip between UPPER (▲) and LOWER (▼) surfaces to dodge barriers & slick patches and grip sharp turns. Steer Left/Right at the fork for Route A or Route B."
        )
      );
      return box;
    }

    const uiState = {
      lastGravity: null,
      gravityPulseTimer: 0,
      wasOffTrack: false,
      recoveryToastTimer: 0,
      overlaySignature: "",
      lastOverlayMode: ""
    };

    function clearToastClasses() {
      if (!hudToast) return;
      hudToast.classList.remove(
        "is-warning",
        "is-recovery",
        "is-corner-apex",
        "is-corner-drift",
        "is-route-choice",
        "is-hazard-slick"
      );
    }

    function setToast(message, variantClass) {
      if (!hudToast) return;
      clearToastClasses();
      hudToast.textContent = message;
      if (variantClass && message) {
        hudToast.classList.add(variantClass);
      }
    }

    function updateRouteDisplay(vehicle) {
      if (!hudRoute) return;

      if (vehicle.isOffTrack) {
        hudRoute.textContent = "! OFF TRACK";
        hudRoute.setAttribute("data-route", "OFF_TRACK");
        if (hudRouteItem) {
          hudRouteItem.classList.add("is-warning");
          hudRouteItem.classList.remove("is-split-hint");
        }
        return;
      }

      if (hudRouteItem) {
        hudRouteItem.classList.remove("is-warning");
        hudRouteItem.classList.toggle("is-split-hint", vehicle.isNearSplit);
      }

      if (vehicle.activeSegmentId === "routeA") {
        hudRoute.textContent = "◄ ROUTE A";
        hudRoute.setAttribute("data-route", "ROUTE_A");
      } else if (vehicle.activeSegmentId === "routeB") {
        hudRoute.textContent = "► ROUTE B";
        hudRoute.setAttribute("data-route", "ROUTE_B");
      } else if (vehicle.activeSegmentId === "mainEnd" && vehicle.chosenRoute) {
        const tag = vehicle.chosenRoute === "ROUTE A" ? "A" : "B";
        hudRoute.textContent = `MAIN (${tag})`;
        hudRoute.setAttribute(
          "data-route",
          vehicle.chosenRoute === "ROUTE A" ? "ROUTE_A" : "ROUTE_B"
        );
      } else {
        hudRoute.textContent = "MAIN";
        hudRoute.setAttribute("data-route", "MAIN");
      }
    }

    function updateToastFeedback(vehicle, dt, gameState, routeMeta) {
      if (gameState !== "PLAYING") {
        if (hudToast && hudToast.textContent !== "") {
          setToast("", null);
        }
        return;
      }

      if (vehicle.isOffTrack) {
        uiState.recoveryToastTimer = 0;
        setToast("⚠ OFF TRACK! STEER BACK TO TRACK", "is-warning");
        return;
      }

      if (uiState.wasOffTrack) {
        uiState.recoveryToastTimer = 1.1;
      }

      if (uiState.recoveryToastTimer > 0) {
        uiState.recoveryToastTimer = Math.max(0, uiState.recoveryToastTimer - dt);
        if (uiState.recoveryToastTimer > 0) {
          setToast("✓ BACK ON TRACK", "is-recovery");
        } else {
          setToast("", null);
        }
        return;
      }

      if (vehicle.hazardToastTimer > 0) {
        const dmg = vehicle.lastDamageAmount || (vehicle.lastHazardType === "barrier" ? 15 : 5);
        if (vehicle.lastHazardType === "barrier") {
          setToast(`✕ BARRIER HIT! (-${dmg}% HULL) — FLIP LANE`, "is-warning");
        } else {
          setToast(`≈ SLIPPERY PATCH! (-${dmg}% HULL) — LOW GRIP`, "is-hazard-slick");
        }
        return;
      }

      if (vehicle.routeToastTimer > 0) {
        const metaA = routeMeta && routeMeta.routeA;
        const metaB = routeMeta && routeMeta.routeB;
        const nameA = (metaA && metaA.name) || "RIDGE";
        const nameB = (metaB && metaB.name) || "VALLEY";
        const traitA = (metaA && metaA.trait) || "EXPRESS";
        const traitB = (metaB && metaB.trait) || "STEADY";
        setToast(
          vehicle.chosenRoute === "ROUTE A"
            ? `◄ ROUTE A: ${nameA} • ${traitA}`
            : `► ROUTE B: ${nameB} • ${traitB}`,
          "is-route-choice"
        );
        return;
      }

      if (vehicle.rejoinToastTimer > 0) {
        setToast("✓ REJOINED MAIN TRACK", "is-recovery");
        return;
      }

      if (vehicle.isNearSplit) {
        if (vehicle.forkIntent === "routeA") {
          setToast("◄ SPLIT: TAKING ROUTE A (LEFT)", "is-route-choice");
        } else if (vehicle.forkIntent === "routeB") {
          setToast("► SPLIT: TAKING ROUTE B (RIGHT)", "is-route-choice");
        } else {
          setToast("⇄ SPLIT AHEAD — STEER LEFT (A) OR RIGHT (D)", "is-route-choice");
        }
        return;
      }

      if (vehicle.cornerState === "APEX" || vehicle.cornerState === "DRIFT") {
        const isApex = vehicle.cornerState === "APEX";
        setToast(
          isApex ? "★ APEX GRIP" : "» CORNER DRIFT — FLIP FOR APEX",
          isApex ? "is-corner-apex" : "is-corner-drift"
        );
        return;
      }

      if (hudToast && hudToast.textContent !== "") {
        setToast("", null);
      }
    }

    function renderOverlay(gameState, data, onAction) {
      if (!gameOverlay) return;

      if (gameState === "PLAYING" && !data.showHelp) {
        if (uiState.overlaySignature !== "") {
          uiState.overlaySignature = "";
          uiState.lastOverlayMode = "";
          gameOverlay.replaceChildren();
        }
        return;
      }

      const modeKey = `${gameState}:${data.showHelp ? 1 : 0}`;
      const sig = `${modeKey}:${data.failReason || ""}:${Math.round(data.score || 0)}:${Math.round(data.campaignScore || 0)}:${data.levelIndex || 0}:${data.difficultyKey || "NORMAL"}:${data.hasNextLevel ? 1 : 0}`;
      if (uiState.overlaySignature === sig) return;
      uiState.overlaySignature = sig;
      const modeChanged = uiState.lastOverlayMode !== modeKey;
      uiState.lastOverlayMode = modeKey;

      const card = createEl("div", "overlay-card");
      card.setAttribute("role", "dialog");
      card.setAttribute("aria-modal", "true");
      if (gameState === "FINISH" && !data.showHelp) card.classList.add("is-finish");
      if (gameState === "FAILED" && !data.showHelp) card.classList.add("is-failed");

      if (data.showHelp) {
        card.appendChild(createEl("span", "overlay-badge", "CONTROLS & GUIDE"));
        card.appendChild(createEl("h2", "overlay-title", "HOW TO PLAY"));
        card.appendChild(
          createEl(
            "p",
            "overlay-subtitle",
            "Master gravity switching and cornering across all connected track lanes."
          )
        );
        card.appendChild(buildControlInstructions());

        const actions = createEl("div", "overlay-actions");
        const closeBtn = createEl("button", "overlay-btn", "BACK TO GAME");
        closeBtn.type = "button";
        closeBtn.addEventListener("click", () => onAction("closeHelp"));
        actions.appendChild(closeBtn);
        card.appendChild(actions);
      } else if (gameState === "START") {
        card.appendChild(createEl("span", "overlay-badge", "GRAVITY TRACK RACER"));
        card.appendChild(createEl("h1", "overlay-title", "GRAVTRACK"));
        card.appendChild(
          createEl(
            "p",
            "overlay-subtitle",
            data.levelSubtitle ||
              "Race to the finish gate before hull integrity or time runs out."
          )
        );

        if (Array.isArray(data.levels) && data.levels.length > 1) {
          const levelBar = createEl("div", "overlay-selector");
          for (const lvl of data.levels) {
            const isSelected = lvl.index === data.levelIndex;
            const pill = createEl(
              "button",
              `selector-pill${isSelected ? " is-active" : ""}`,
              `${lvl.label}: ${lvl.name}`
            );
            pill.type = "button";
            pill.setAttribute("aria-pressed", String(isSelected));
            pill.addEventListener("click", () => onAction("selectLevel", lvl.index));
            levelBar.appendChild(pill);
          }
          card.appendChild(levelBar);
        }

        if (Array.isArray(data.difficulties) && data.difficulties.length > 0) {
          const diffBar = createEl("div", "overlay-selector");
          for (const d of data.difficulties) {
            const isSelected = d.key === data.difficultyKey;
            const pill = createEl(
              "button",
              `selector-pill${isSelected ? " is-active" : ""}`,
              `DIFFICULTY: ${d.label}`
            );
            pill.type = "button";
            pill.setAttribute("aria-pressed", String(isSelected));
            pill.addEventListener("click", () => onAction("selectDifficulty", d.key));
            diffBar.appendChild(pill);
          }
          card.appendChild(diffBar);
        }

        card.appendChild(buildControlInstructions());

        const actions = createEl("div", "overlay-actions");
        const startBtn = createEl("button", "overlay-btn", `START ${data.levelLabel || "RACE"}`);
        startBtn.type = "button";
        startBtn.addEventListener("click", () => onAction("start"));
        actions.appendChild(startBtn);
        card.appendChild(actions);
      } else if (gameState === "PAUSED") {
        card.appendChild(createEl("span", "overlay-badge", `${data.levelLabel || "TRACK"} • PAUSED`));
        card.appendChild(createEl("h2", "overlay-title", "PAUSED"));
        card.appendChild(
          createEl(
            "p",
            "overlay-subtitle",
            "Press P or Esc to resume, or R to restart the current track."
          )
        );

        const stats = createEl("div", "overlay-stats");
        const statPairs = [
          ["PROGRESS", `${Math.round((data.progress || 0) * 100)}%`],
          ["TIME LEFT", `${Math.max(0, data.timeRemaining || 0).toFixed(1)}s`],
          ["HULL", `${Math.round(data.hull || 0)}%`],
          ["SCORE", String(Math.round(data.score || 0))]
        ];
        for (const [label, value] of statPairs) {
          const item = createEl("div", "overlay-stat");
          item.appendChild(createEl("span", "overlay-stat-label", label));
          item.appendChild(createEl("span", "overlay-stat-value", value));
          stats.appendChild(item);
        }
        card.appendChild(stats);
        card.appendChild(buildControlInstructions());

        const actions = createEl("div", "overlay-actions");
        const resumeBtn = createEl("button", "overlay-btn", "RESUME");
        resumeBtn.type = "button";
        resumeBtn.addEventListener("click", () => onAction("resume"));
        const restartBtn = createEl("button", "overlay-btn is-secondary", "RESTART");
        restartBtn.type = "button";
        restartBtn.addEventListener("click", () => onAction("restart"));
        actions.appendChild(resumeBtn);
        actions.appendChild(restartBtn);
        card.appendChild(actions);
      } else if (gameState === "FINISH") {
        const hasNext = Boolean(data.hasNextLevel);
        card.appendChild(
          createEl("span", "overlay-badge", hasNext ? "TRACK COMPLETE" : "ALL TRACKS COMPLETE")
        );
        card.appendChild(
          createEl(
            "h2",
            "overlay-title",
            hasNext ? `${data.levelLabel || "TRACK"} CLEARED!` : "CIRCUIT CHAMPION!"
          )
        );
        card.appendChild(
          createEl(
            "p",
            "overlay-subtitle",
            hasNext
              ? "Time and hull bonuses awarded. Continue to the next track layout!"
              : "You conquered every gravity track! View your campaign total or race again."
          )
        );

        const stats = createEl("div", "overlay-stats");
        const statPairs = [
          ["TRACK SCORE", String(Math.round(data.score || 0))],
          ["TOTAL SCORE", String(Math.round(data.campaignScore || data.score || 0))],
          ["RUN TIME / ROUTE", `${(data.runTime || 0).toFixed(1)}s • ${data.routeTaken || "MAIN"}`],
          ["HULL / HITS", `${Math.round(data.hull || 0)}% / ${data.collisions || 0}`]
        ];
        for (const [label, value] of statPairs) {
          const item = createEl("div", "overlay-stat");
          item.appendChild(createEl("span", "overlay-stat-label", label));
          item.appendChild(createEl("span", "overlay-stat-value", value));
          stats.appendChild(item);
        }
        card.appendChild(stats);

        const actions = createEl("div", "overlay-actions");
        if (hasNext) {
          const nextBtn = createEl("button", "overlay-btn", "NEXT TRACK");
          nextBtn.type = "button";
          nextBtn.addEventListener("click", () => onAction("nextLevel"));
          actions.appendChild(nextBtn);
        } else {
          const resetCampaignBtn = createEl("button", "overlay-btn", "PLAY FROM TRACK 1");
          resetCampaignBtn.type = "button";
          resetCampaignBtn.addEventListener("click", () => onAction("restartCampaign"));
          actions.appendChild(resetCampaignBtn);
        }
        const againBtn = createEl("button", "overlay-btn is-secondary", "REPLAY TRACK");
        againBtn.type = "button";
        againBtn.addEventListener("click", () => onAction("restart"));
        actions.appendChild(againBtn);
        card.appendChild(actions);
      } else if (gameState === "FAILED") {
        card.appendChild(createEl("span", "overlay-badge", `${data.levelLabel || "TRACK"} • FAILED`));
        card.appendChild(
          createEl("h2", "overlay-title", data.failReason || "VEHICLE DISABLED")
        );
        card.appendChild(
          createEl(
            "p",
            "overlay-subtitle",
            data.failReason === "TIME EXPIRED"
              ? "Time ran out before reaching the finish gate. Switch lanes early and keep momentum!"
              : "Hull integrity reached 0%. Flip gravity with Space to dodge barriers and stay inside the track rails."
          )
        );

        const stats = createEl("div", "overlay-stats");
        const statPairs = [
          ["PROGRESS", `${Math.round((data.progress || 0) * 100)}%`],
          ["SCORE", String(Math.round(data.score || 0))],
          ["ROUTE", data.routeTaken || "MAIN"],
          ["COLLISIONS", String(data.collisions || 0)]
        ];
        for (const [label, value] of statPairs) {
          const item = createEl("div", "overlay-stat");
          item.appendChild(createEl("span", "overlay-stat-label", label));
          item.appendChild(createEl("span", "overlay-stat-value", value));
          stats.appendChild(item);
        }
        card.appendChild(stats);

        const actions = createEl("div", "overlay-actions");
        const retryBtn = createEl("button", "overlay-btn", "TRY AGAIN");
        retryBtn.type = "button";
        retryBtn.addEventListener("click", () => onAction("restart"));
        actions.appendChild(retryBtn);
        card.appendChild(actions);
      }

      gameOverlay.replaceChildren(card);
      if (modeChanged) {
        const primaryActionBtn = card.querySelector(".overlay-btn");
        if (primaryActionBtn && typeof primaryActionBtn.focus === "function") {
          primaryActionBtn.focus({ preventScroll: true });
        }
      }
    }

    function update(vehicle, dt = 0, meta = {}) {
      if (!vehicle) return;

      if (hudLevel && meta.levelLabel) {
        hudLevel.textContent = meta.levelLabel;
      }
      if (hudDifficulty && meta.difficultyKey) {
        hudDifficulty.textContent = meta.difficultyKey;
        hudDifficulty.setAttribute("data-difficulty", meta.difficultyKey);
      }

      if (hudSpeed) {
        const absSpd = Math.round(Math.abs(vehicle.speed));
        hudSpeed.textContent = String(absSpd);
        if (vehicle.isOffTrack) {
          hudSpeed.setAttribute("data-speed", "slow");
        } else if (absSpd >= 205) {
          hudSpeed.setAttribute("data-speed", "fast");
        } else {
          hudSpeed.removeAttribute("data-speed");
        }
      }

      if (hudGravity) {
        if (uiState.lastGravity !== vehicle.gravity) {
          hudGravity.textContent = vehicle.gravity === "UP" ? "▲ UP" : "▼ DOWN";
          hudGravity.setAttribute("data-gravity", vehicle.gravity);
          if (uiState.lastGravity !== null && hudGravityItem) {
            hudGravityItem.classList.add("is-pulse");
            uiState.gravityPulseTimer = 0.24;
          }
          uiState.lastGravity = vehicle.gravity;
        }
      }

      if (uiState.gravityPulseTimer > 0) {
        uiState.gravityPulseTimer = Math.max(0, uiState.gravityPulseTimer - dt);
        if (uiState.gravityPulseTimer === 0 && hudGravityItem) {
          hudGravityItem.classList.remove("is-pulse");
        }
      }

      updateRouteDisplay(vehicle);

      const pct = Math.round(vehicle.progress * 100);
      if (hudProgress) {
        hudProgress.textContent = `${pct}%`;
      }
      if (hudProgressFill) {
        hudProgressFill.style.width = `${pct}%`;
      }

      if (hudIntegrity) {
        const hull = Math.round(vehicle.integrity);
        if (hull <= 30) {
          hudIntegrity.textContent = `!! ${hull}%`;
          hudIntegrity.setAttribute("data-integrity", "danger");
        } else if (hull <= 65) {
          hudIntegrity.textContent = `! ${hull}%`;
          hudIntegrity.setAttribute("data-integrity", "warn");
        } else {
          hudIntegrity.textContent = `${hull}%`;
          hudIntegrity.removeAttribute("data-integrity");
        }
        if (hudIntegrityItem) {
          hudIntegrityItem.classList.toggle("is-warning", vehicle.hazardFlashTimer > 0);
        }
      }

      if (hudCollisions) {
        hudCollisions.textContent = String(vehicle.collisions || 0);
        if (hudCollisionsItem) {
          hudCollisionsItem.classList.toggle(
            "is-warning",
            vehicle.isOffTrack || vehicle.hazardFlashTimer > 0
          );
        }
      }

      if (hudTime && meta.timeRemaining !== undefined) {
        const t = Math.max(0, meta.timeRemaining);
        if (t <= 7) {
          hudTime.textContent = `!! ${t.toFixed(1)}s`;
          hudTime.setAttribute("data-time", "danger");
        } else if (t <= 15) {
          hudTime.textContent = `! ${t.toFixed(1)}s`;
          hudTime.setAttribute("data-time", "warn");
        } else {
          hudTime.textContent = `${t.toFixed(1)}s`;
          hudTime.removeAttribute("data-time");
        }
      }

      if (hudScore) {
        hudScore.textContent = String(Math.max(0, Math.round(vehicle.score || 0)));
      }

      if (stageWrap) {
        stageWrap.classList.toggle("is-off-track", meta.gameState === "PLAYING" && vehicle.isOffTrack);
        stageWrap.classList.toggle(
          "is-hazard-hit",
          meta.gameState === "PLAYING" && !vehicle.isOffTrack && vehicle.hazardFlashTimer > 0
        );
      }

      if (btnPause) {
        const canPause = meta.gameState === "PLAYING" || meta.gameState === "PAUSED";
        btnPause.disabled = !canPause;
        btnPause.textContent = meta.gameState === "PAUSED" ? "RESUME" : "PAUSE";
        btnPause.setAttribute("aria-pressed", String(meta.gameState === "PAUSED"));
      }
      if (btnRestart) {
        btnRestart.disabled = meta.gameState === "START";
      }
      if (btnSound && meta.isMuted !== undefined) {
        const muted = Boolean(meta.isMuted);
        btnSound.textContent = muted ? "SOUND: OFF" : "SOUND: ON";
        btnSound.setAttribute("data-muted", String(muted));
        btnSound.setAttribute("aria-pressed", String(!muted));
      }
      if (btnHelp && meta.showHelp !== undefined) {
        btnHelp.setAttribute("aria-pressed", String(Boolean(meta.showHelp)));
        btnHelp.textContent = meta.showHelp ? "CLOSE" : "HELP";
      }

      updateToastFeedback(vehicle, dt, meta.gameState || "PLAYING", meta.routeMeta);
      uiState.wasOffTrack = vehicle.isOffTrack;
    }

    function reset() {
      uiState.lastGravity = null;
      uiState.gravityPulseTimer = 0;
      uiState.wasOffTrack = false;
      uiState.recoveryToastTimer = 0;
      uiState.overlaySignature = "";
      if (hudGravityItem) hudGravityItem.classList.remove("is-pulse");
      if (stageWrap) {
        stageWrap.classList.remove("is-off-track", "is-hazard-hit");
      }
      if (gameOverlay) {
        gameOverlay.replaceChildren();
      }
      setToast("", null);
    }

    return {
      update,
      renderOverlay,
      reset,
      setToast
    };
  }

  GravTrack.HUD = {
    createHudController
  };
})();
