(() => {
  "use strict";

  const GravTrack = (window.GravTrack = window.GravTrack || {});

  const SCROLL_PREVENT_CODES = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space",
    "PageUp",
    "PageDown",
    "Home",
    "End"
  ]);

  function isInteractiveElement(target) {
    if (!target || !target.tagName) return false;
    const tag = target.tagName.toUpperCase();
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
  }

  function createInputController() {
    const keyMap = new Set();
    const activePointerButtons = new Map();
    const holdSyncCallbacks = [];

    let flipQueued = false;
    let confirmQueued = false;
    let pauseQueued = false;
    let restartQueued = false;
    let soundToggleQueued = false;
    let helpToggleQueued = false;

    function isPointerCodeActive(code) {
      for (const activeCode of activePointerButtons.values()) {
        if (activeCode === code) return true;
      }
      return false;
    }

    function isCodeActive(codes) {
      for (const code of codes) {
        if (keyMap.has(code) || isPointerCodeActive(code)) {
          return true;
        }
      }
      return false;
    }

    function onKeyDown(e) {
      if (isInteractiveElement(e.target)) return;

      if (SCROLL_PREVENT_CODES.has(e.code)) {
        e.preventDefault();
      }

      if ((e.code === "Space" || e.code === "KeyG") && !e.repeat) {
        if (document.activeElement && typeof document.activeElement.blur === "function") {
          document.activeElement.blur();
        }
        flipQueued = true;
      }

      if (e.code === "Enter" && !e.repeat) {
        if (!e.target || e.target.tagName !== "BUTTON") {
          confirmQueued = true;
        }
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
      if (e.code === "KeyH" && !e.repeat) {
        helpToggleQueued = true;
      }

      keyMap.add(e.code);
    }

    function onKeyUp(e) {
      if (isInteractiveElement(e.target)) return;

      if (SCROLL_PREVENT_CODES.has(e.code)) {
        e.preventDefault();
      }
      keyMap.delete(e.code);
    }

    function clearAll() {
      keyMap.clear();
      activePointerButtons.clear();
      for (const sync of holdSyncCallbacks) {
        sync();
      }
    }

    function bindHoldButton(elementId, virtualCode) {
      const btn = document.getElementById(elementId);
      if (!btn) return;

      const localPointers = new Set();

      const syncActiveClass = () => {
        btn.classList.toggle("is-active", localPointers.size > 0);
      };

      const clearLocal = () => {
        localPointers.clear();
        syncActiveClass();
      };
      holdSyncCallbacks.push(clearLocal);

      const releasePointer = (e) => {
        if (e && e.pointerId !== undefined) {
          localPointers.delete(e.pointerId);
          activePointerButtons.delete(e.pointerId);
          if (typeof btn.releasePointerCapture === "function") {
            try {
              if (btn.hasPointerCapture && btn.hasPointerCapture(e.pointerId)) {
                btn.releasePointerCapture(e.pointerId);
              }
            } catch (_err) {
              // Ignore release errors when pointer already detached
            }
          }
        }
        syncActiveClass();
      };

      btn.addEventListener("pointerdown", (e) => {
        if (btn.disabled) return;
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.preventDefault();
        btn.blur();
        localPointers.add(e.pointerId);
        activePointerButtons.set(e.pointerId, virtualCode);
        if (typeof btn.setPointerCapture === "function") {
          try {
            btn.setPointerCapture(e.pointerId);
          } catch (_err) {
            // Ignore capture errors on synthetic events
          }
        }
        syncActiveClass();
      });

      btn.addEventListener("pointerup", releasePointer);
      btn.addEventListener("pointercancel", releasePointer);
      btn.addEventListener("lostpointercapture", releasePointer);
      btn.addEventListener("contextmenu", (e) => e.preventDefault());
    }

    function bindTapButton(elementId, onTap) {
      const btn = document.getElementById(elementId);
      if (!btn) return;

      let lastPointerDownAt = 0;

      btn.addEventListener("pointerdown", (e) => {
        if (btn.disabled) return;
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.preventDefault();
        lastPointerDownAt = Date.now();
        btn.blur();
        btn.classList.add("is-active");
        onTap();
      });

      btn.addEventListener("click", (e) => {
        if (btn.disabled) return;
        if (e.detail === 0 || Date.now() - lastPointerDownAt > 500) {
          onTap();
        }
      });

      const unpress = () => btn.classList.remove("is-active");
      btn.addEventListener("pointerup", unpress);
      btn.addEventListener("pointercancel", unpress);
      btn.addEventListener("pointerleave", unpress);
      btn.addEventListener("contextmenu", (e) => e.preventDefault());
    }

    function preventTouchScroll(element) {
      if (!element) return;
      element.addEventListener(
        "touchstart",
        (e) => {
          if (e.target === element || element.contains(e.target)) {
            e.preventDefault();
          }
        },
        { passive: false }
      );
      element.addEventListener(
        "touchmove",
        (e) => {
          e.preventDefault();
        },
        { passive: false }
      );
    }

    window.addEventListener("keydown", onKeyDown, { passive: false });
    window.addEventListener("keyup", onKeyUp, { passive: false });
    window.addEventListener("blur", clearAll);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        clearAll();
      }
    });

    bindHoldButton("btnLeft", "PointerLeft");
    bindHoldButton("btnRight", "PointerRight");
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
    bindTapButton("btnHelp", () => {
      helpToggleQueued = true;
    });

    const canvas = document.getElementById("gameCanvas");
    const controlsBar = document.getElementById("controlsBar");
    preventTouchScroll(canvas);
    preventTouchScroll(controlsBar);

    if (canvas) {
      canvas.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.preventDefault();
        flipQueued = true;
      });
    }

    return {
      getState() {
        return {
          accelerate: isCodeActive(["ArrowUp", "KeyW", "PointerAccel"]),
          brake: isCodeActive(["ArrowDown", "KeyS", "PointerBrake"]),
          left: isCodeActive(["ArrowLeft", "KeyA", "PointerLeft"]),
          right: isCodeActive(["ArrowRight", "KeyD", "PointerRight"]),
          flip: flipQueued,
          confirm: confirmQueued,
          pause: pauseQueued,
          restart: restartQueued,
          soundToggle: soundToggleQueued,
          helpToggle: helpToggleQueued
        };
      },
      consumeState() {
        const state = this.getState();
        flipQueued = false;
        confirmQueued = false;
        pauseQueued = false;
        restartQueued = false;
        soundToggleQueued = false;
        helpToggleQueued = false;
        return state;
      },
      clear() {
        clearAll();
        flipQueued = false;
        confirmQueued = false;
        pauseQueued = false;
        restartQueued = false;
        soundToggleQueued = false;
        helpToggleQueued = false;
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
