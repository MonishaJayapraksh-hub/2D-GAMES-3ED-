(() => {
  "use strict";

  const GravTrack = (window.GravTrack = window.GravTrack || {});

  const SCROLL_PREVENT_CODES = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space"
  ]);

  function createInputController() {
    const keyMap = new Set();
    const pointerMap = new Set();
    let flipQueued = false;
    let confirmQueued = false;
    let pauseQueued = false;
    let restartQueued = false;
    let soundToggleQueued = false;

    function isCodeActive(codes) {
      for (const code of codes) {
        if (keyMap.has(code) || pointerMap.has(code)) {
          return true;
        }
      }
      return false;
    }

    function onKeyDown(e) {
      if (SCROLL_PREVENT_CODES.has(e.code)) {
        e.preventDefault();
      }
      if (e.code === "Space" && !e.repeat) {
        flipQueued = true;
      }
      if (e.code === "Enter" && !e.repeat) {
        confirmQueued = true;
      }
      if ((e.code === "KeyP" || e.code === "Escape") && !e.repeat) {
        pauseQueued = true;
      }
      if (e.code === "KeyR" && !e.repeat) {
        restartQueued = true;
      }
      if (e.code === "KeyM" && !e.repeat) {
        soundToggleQueued = true;
      }
      keyMap.add(e.code);
    }

    function onKeyUp(e) {
      if (SCROLL_PREVENT_CODES.has(e.code)) {
        e.preventDefault();
      }
      keyMap.delete(e.code);
    }

    function clearAll() {
      keyMap.clear();
      pointerMap.clear();
    }

    function bindHoldButton(elementId, virtualCode) {
      const btn = document.getElementById(elementId);
      if (!btn) return;

      const release = () => {
        pointerMap.delete(virtualCode);
      };

      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        btn.blur();
        pointerMap.add(virtualCode);
      });
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointercancel", release);
      btn.addEventListener("pointerleave", release);
    }

    function bindTapButton(elementId, onTap) {
      const btn = document.getElementById(elementId);
      if (!btn) return;

      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        btn.blur();
        onTap();
      });
    }

    window.addEventListener("keydown", onKeyDown, { passive: false });
    window.addEventListener("keyup", onKeyUp, { passive: false });
    window.addEventListener("blur", clearAll);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        clearAll();
      }
    });

    bindHoldButton("btnAccel", "PointerAccel");
    bindHoldButton("btnBrake", "PointerBrake");
    bindTapButton("btnFlip", () => {
      flipQueued = true;
    });
    bindTapButton("btnPause", () => {
      pauseQueued = true;
    });
    bindTapButton("btnRestart", () => {
      restartQueued = true;
    });
    bindTapButton("btnSound", () => {
      soundToggleQueued = true;
    });

    return {
      getState() {
        return {
          accelerate: isCodeActive(["ArrowUp", "KeyW", "PointerAccel"]),
          brake: isCodeActive(["ArrowDown", "KeyS", "PointerBrake"]),
          left: isCodeActive(["ArrowLeft", "KeyA"]),
          right: isCodeActive(["ArrowRight", "KeyD"]),
          flip: flipQueued,
          confirm: confirmQueued,
          pause: pauseQueued,
          restart: restartQueued,
          soundToggle: soundToggleQueued
        };
      },
      consumeState() {
        const state = this.getState();
        flipQueued = false;
        confirmQueued = false;
        pauseQueued = false;
        restartQueued = false;
        soundToggleQueued = false;
        return state;
      },
      clear() {
        clearAll();
        flipQueued = false;
        confirmQueued = false;
        pauseQueued = false;
        restartQueued = false;
        soundToggleQueued = false;
      },
      destroy() {
        window.removeEventListener("keydown", onKeyDown);
        window.removeEventListener("keyup", onKeyUp);
        window.removeEventListener("blur", clearAll);
      }
    };
  }

  GravTrack.Input = {
    createInputController
  };
})();
