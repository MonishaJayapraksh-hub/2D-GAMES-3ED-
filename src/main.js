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

  const hudSpeed = document.getElementById("hudSpeed");
  const hudGravity = document.getElementById("hudGravity");
  const hudGravityItem = hudGravity ? hudGravity.closest(".hud-item") : null;
  const hudRoute = document.getElementById("hudRoute");
  const hudRouteItem = hudRoute ? hudRoute.closest(".hud-item") : null;
  const hudIntegrity = document.getElementById("hudIntegrity");
  const hudIntegrityItem = hudIntegrity ? hudIntegrity.closest(".hud-item") : null;
  const hudProgress = document.getElementById("hudProgress");
  const hudProgressFill = document.getElementById("hudProgressFill");
  const hudToast = document.getElementById("hudToast");

  const GravTrack = (window.GravTrack = window.GravTrack || {});
  const track = GravTrack.Track
    ? GravTrack.Track.createCircuit(LOGICAL_WIDTH, LOGICAL_HEIGHT)
    : null;
  const inputController = GravTrack.Input ? GravTrack.Input.createInputController() : null;
  const vehicle = track && GravTrack.Vehicle ? GravTrack.Vehicle.createVehicle(track) : null;

  const state = {
    logicalWidth: LOGICAL_WIDTH,
    logicalHeight: LOGICAL_HEIGHT,
    dpr: 1,
    displayWidth: LOGICAL_WIDTH,
    displayHeight: LOGICAL_HEIGHT,
    elapsedTime: 0,
    lastFrameMs: 0,
    rafId: 0,
    lastGravityLabel: null,
    gravityPulseTimer: 0,
    wasOffTrack: false,
    recoveryToastTimer: 0
  };

  function fitCanvasToStage() {
    if (stageWrap.clientWidth <= 4 || stageWrap.clientHeight <= 4) {
      window.requestAnimationFrame(fitCanvasToStage);
      return;
    }

    const availW = stageWrap.clientWidth - 4;
    const availH = stageWrap.clientHeight - 4;
    const scale = Math.min(availW / LOGICAL_WIDTH, availH / LOGICAL_HEIGHT);

    const displayW = Math.floor(LOGICAL_WIDTH * scale);
    const displayH = Math.floor(LOGICAL_HEIGHT * scale);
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

  function syncRouteHud() {
    if (!hudRoute || !vehicle) return;

    if (vehicle.isOffTrack) {
      hudRoute.textContent = "OFF TRACK";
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
      hudRoute.textContent = "ROUTE A";
      hudRoute.setAttribute("data-route", "ROUTE_A");
    } else if (vehicle.activeSegmentId === "routeB") {
      hudRoute.textContent = "ROUTE B";
      hudRoute.setAttribute("data-route", "ROUTE_B");
    } else if (vehicle.activeSegmentId === "mainEnd" && vehicle.chosenRoute) {
      const tag = vehicle.chosenRoute === "ROUTE A" ? "A" : "B";
      hudRoute.textContent = `MAIN • ${tag}`;
      hudRoute.setAttribute("data-route", vehicle.chosenRoute === "ROUTE A" ? "ROUTE_A" : "ROUTE_B");
    } else {
      hudRoute.textContent = "MAIN";
      hudRoute.setAttribute("data-route", "MAIN");
    }
  }

  function syncTelemetry(dt = 0) {
    if (!vehicle) return;

    if (hudSpeed) {
      hudSpeed.textContent = String(Math.round(Math.abs(vehicle.speed)));
    }

    if (hudGravity) {
      const gravityLabel = vehicle.gravity === "UP" ? "▲ UP" : "▼ DOWN";
      if (state.lastGravityLabel !== vehicle.gravity) {
        hudGravity.textContent = gravityLabel;
        hudGravity.setAttribute("data-gravity", vehicle.gravity);
        if (state.lastGravityLabel !== null && hudGravityItem) {
          hudGravityItem.classList.add("is-pulse");
          state.gravityPulseTimer = 0.24;
        }
        state.lastGravityLabel = vehicle.gravity;
      }
    }

    if (state.gravityPulseTimer > 0) {
      state.gravityPulseTimer = Math.max(0, state.gravityPulseTimer - dt);
      if (state.gravityPulseTimer === 0 && hudGravityItem) {
        hudGravityItem.classList.remove("is-pulse");
      }
    }

    stageWrap.classList.toggle("is-off-track", vehicle.isOffTrack);
    syncRouteHud();

    if (hudIntegrity) {
      const hull = Math.round(vehicle.integrity);
      hudIntegrity.textContent = `${hull}%`;
      if (hull <= 30) {
        hudIntegrity.setAttribute("data-integrity", "danger");
      } else if (hull <= 65) {
        hudIntegrity.setAttribute("data-integrity", "warn");
      } else {
        hudIntegrity.removeAttribute("data-integrity");
      }
      if (hudIntegrityItem) {
        hudIntegrityItem.classList.toggle("is-warning", vehicle.hazardToastTimer > 0.9);
      }
    }

    if (vehicle.isOffTrack) {
      state.recoveryToastTimer = 0;
      if (hudToast) {
        hudToast.textContent = "OFF TRACK! STEER BACK TO TRACK";
        clearToastClasses();
        hudToast.classList.add("is-warning");
      }
    } else {
      if (state.wasOffTrack) {
        state.recoveryToastTimer = 1.1;
      }
      if (state.recoveryToastTimer > 0) {
        state.recoveryToastTimer = Math.max(0, state.recoveryToastTimer - dt);
        if (hudToast) {
          clearToastClasses();
          if (state.recoveryToastTimer > 0) {
            hudToast.textContent = "BACK ON TRACK";
            hudToast.classList.add("is-recovery");
          } else {
            hudToast.textContent = "";
          }
        }
      } else if (vehicle.hazardToastTimer > 0) {
        if (hudToast) {
          clearToastClasses();
          if (vehicle.lastHazardType === "barrier") {
            hudToast.textContent = "BARRIER HIT! FLIP GRAVITY (SPACE) TO DODGE";
            hudToast.classList.add("is-warning");
          } else {
            hudToast.textContent = "SLIPPERY PATCH! TRACTION REDUCED";
            hudToast.classList.add("is-hazard-slick");
          }
        }
      } else if (vehicle.routeToastTimer > 0) {
        if (hudToast) {
          clearToastClasses();
          hudToast.textContent =
            vehicle.chosenRoute === "ROUTE A"
              ? "ROUTE A SELECTED: RIDGE"
              : "ROUTE B SELECTED: VALLEY";
          hudToast.classList.add("is-route-choice");
        }
      } else if (vehicle.rejoinToastTimer > 0) {
        if (hudToast) {
          clearToastClasses();
          hudToast.textContent = "REJOINED MAIN TRACK";
          hudToast.classList.add("is-recovery");
        }
      } else if (vehicle.isNearSplit) {
        if (hudToast) {
          clearToastClasses();
          if (vehicle.forkIntent === "routeA") {
            hudToast.textContent = "SPLIT: TAKING ROUTE A (LEFT)";
          } else if (vehicle.forkIntent === "routeB") {
            hudToast.textContent = "SPLIT: TAKING ROUTE B (RIGHT)";
          } else {
            hudToast.textContent = "SPLIT AHEAD — STEER LEFT (A) OR RIGHT (D)";
          }
          hudToast.classList.add("is-route-choice");
        }
      } else if (vehicle.cornerState === "APEX" || vehicle.cornerState === "DRIFT") {
        if (hudToast) {
          const isApex = vehicle.cornerState === "APEX";
          clearToastClasses();
          hudToast.textContent = isApex ? "APEX GRIP" : "CORNER DRIFT — FLIP FOR APEX";
          hudToast.classList.add(isApex ? "is-corner-apex" : "is-corner-drift");
        }
      } else if (hudToast && hudToast.textContent !== "") {
        hudToast.textContent = "";
        clearToastClasses();
      }
    }
    state.wasOffTrack = vehicle.isOffTrack;

    const pct = Math.round(vehicle.progress * 100);
    if (hudProgress) {
      hudProgress.textContent = `${pct}%`;
    }
    if (hudProgressFill) {
      hudProgressFill.style.width = `${pct}%`;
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
    state.elapsedTime += dt;

    if (track && vehicle && inputController && GravTrack.Vehicle) {
      const inputState = inputController.consumeState();
      GravTrack.Vehicle.updateVehicle(vehicle, track, inputState, dt);
      syncTelemetry(dt);
    }

    renderFrame();
    state.rafId = window.requestAnimationFrame(stepScene);
  }

  window.addEventListener("resize", fitCanvasToStage);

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
      dpr: state.dpr
    }),
    getTrack: () => track,
    getVehicle: () => vehicle,
    redraw: renderFrame
  };

  fitCanvasToStage();
  syncTelemetry(0);
  state.rafId = window.requestAnimationFrame(stepScene);
})();
