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
      keyMap.add(e.code);
    }

    function onKeyUp(e) {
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
        pointerMap.add(virtualCode);
      });
      btn.addEventListener("pointerup", release);
      btn.addEventListener("pointercancel", release);
      btn.addEventListener("pointerleave", release);
    }

    window.addEventListener("keydown", onKeyDown, { passive: false });
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearAll);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        clearAll();
      }
    });

    bindHoldButton("btnAccel", "PointerAccel");
    bindHoldButton("btnBrake", "PointerBrake");

    return {
      getState() {
        return {
          accelerate: isCodeActive(["ArrowUp", "KeyW", "PointerAccel"]),
          brake: isCodeActive(["ArrowDown", "KeyS", "PointerBrake"]),
          left: isCodeActive(["ArrowLeft", "KeyA"]),
          right: isCodeActive(["ArrowRight", "KeyD"])
        };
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
