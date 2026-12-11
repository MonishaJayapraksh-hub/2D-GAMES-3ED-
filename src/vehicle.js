(() => {
  "use strict";

  const GravTrack = (window.GravTrack = window.GravTrack || {});

  const VEHICLE_CONFIG = {
    length: 28,
    width: 16,
    radius: 9.5,
    maxForwardSpeed: 240,
    maxReverseSpeed: -85,
    accelRate: 330,
    brakeRate: 480,
    coastDrag: 145,
    turnRate: 2.95,
    wallFrictionRate: 1.6,
    switchDuration: 0.22,
    laneMagnetRate: 3.6
  };

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function wrapAngle(angle) {
    let a = angle;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function createVehicle(track) {
    const startIdx = Math.min(4, track.samples.length - 2);
    const startSample = track.samples[startIdx];
    const startPos = startSample.lowerCenter;

    return {
      x: startPos.x,
      y: startPos.y,
      angle: startSample.angle,
      speed: 0,
      steerInput: 0,
      isAccelerating: false,
      isBraking: false,
      isWallContact: false,
      gravity: "DOWN",
      gravityDir: -1,
      isSwitching: false,
      switchProgress: 1,
      switchFromLat: -track.lanes.centerOffset,
      switchToLat: -track.lanes.centerOffset,
      switchCount: 0,
      flipTrail: [],
      trailSampleTimer: 0,
      lateralOffset: -track.lanes.centerOffset,
      lane: "LOWER",
      trackS: startSample.s,
      progress: startSample.t,
      sampleIndex: startIdx,
      length: VEHICLE_CONFIG.length,
      width: VEHICLE_CONFIG.width,
      radius: VEHICLE_CONFIG.radius,
      exhaustPulse: 0
    };
  }

  function triggerGravitySwitch(vehicle, track) {
    vehicle.gravity = vehicle.gravity === "DOWN" ? "UP" : "DOWN";
    vehicle.gravityDir = vehicle.gravity === "UP" ? 1 : -1;
    vehicle.switchFromLat = vehicle.lateralOffset;
    vehicle.switchToLat = vehicle.gravityDir * track.lanes.centerOffset;
    vehicle.switchProgress = 0;
    vehicle.isSwitching = true;
    vehicle.switchCount += 1;
    vehicle.trailSampleTimer = 0;

    vehicle.flipTrail.push({
      x: vehicle.x,
      y: vehicle.y,
      alpha: 1,
      gravity: vehicle.gravity
    });

    if (track.connectionPoints) {
      for (let i = 0; i < track.connectionPoints.length; i++) {
        const cp = track.connectionPoints[i];
        if (Math.abs(vehicle.trackS - cp.s) <= cp.width * 0.95) {
          cp.activeFlash = 1;
        }
      }
    }
  }

  function updateVehicle(vehicle, track, input, dt) {
    const stepDt = Math.min(0.05, Math.max(0, dt));
    if (stepDt === 0) return;

    if (track.connectionPoints) {
      for (let i = 0; i < track.connectionPoints.length; i++) {
        const cp = track.connectionPoints[i];
        if (cp.activeFlash > 0) {
          cp.activeFlash = Math.max(0, cp.activeFlash - stepDt * 1.8);
        }
      }
    }

    // Decay existing gravity switch wake trail
    for (let i = vehicle.flipTrail.length - 1; i >= 0; i--) {
      vehicle.flipTrail[i].alpha -= stepDt * 3.4;
      if (vehicle.flipTrail[i].alpha <= 0) {
        vehicle.flipTrail.splice(i, 1);
      }
    }

    if (input.flip) {
      triggerGravitySwitch(vehicle, track);
    }

    const accel = Boolean(input.accelerate);
    const brake = Boolean(input.brake);
    const steerDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    vehicle.isAccelerating = accel && !brake;
    vehicle.isBraking = brake && vehicle.speed > 5;
    vehicle.steerInput += (steerDir - vehicle.steerInput) * Math.min(1, stepDt * 14);

    // Longitudinal speed update
    if (accel && !brake) {
      vehicle.speed += VEHICLE_CONFIG.accelRate * stepDt;
    } else if (brake && !accel) {
      const rate = vehicle.speed > 0 ? VEHICLE_CONFIG.brakeRate : VEHICLE_CONFIG.accelRate * 0.7;
      vehicle.speed -= rate * stepDt;
    } else {
      const drag = VEHICLE_CONFIG.coastDrag * stepDt;
      if (Math.abs(vehicle.speed) <= drag) {
        vehicle.speed = 0;
      } else {
        vehicle.speed -= Math.sign(vehicle.speed) * drag;
      }
    }

    vehicle.speed = clamp(
      vehicle.speed,
      VEHICLE_CONFIG.maxReverseSpeed,
      VEHICLE_CONFIG.maxForwardSpeed
    );

    // Speed-sensitive steering
    const absSpeed = Math.abs(vehicle.speed);
    if (absSpeed > 3 && steerDir !== 0) {
      const authority = clamp(absSpeed / 75, 0.25, 1);
      const reverseSign = vehicle.speed >= -1 ? 1 : -1;
      vehicle.angle = wrapAngle(
        vehicle.angle + steerDir * reverseSign * VEHICLE_CONFIG.turnRate * authority * stepDt
      );
    }

    // Integrate forward/steered motion
    const vx = Math.cos(vehicle.angle) * vehicle.speed;
    const vy = Math.sin(vehicle.angle) * vehicle.speed;
    let nextX = vehicle.x + vx * stepDt;
    let nextY = vehicle.y + vy * stepDt;

    // Project onto winding track
    const proj = GravTrack.Track.projectPoint(track, nextX, nextY, vehicle.sampleIndex);
    vehicle.isWallContact = false;

    if (proj) {
      const maxLateral = track.halfWidth - vehicle.radius;
      let clampedLat = proj.lateral;

      if (vehicle.isSwitching) {
        vehicle.switchProgress = Math.min(
          1,
          vehicle.switchProgress + stepDt / VEHICLE_CONFIG.switchDuration
        );
        const eased = easeInOutCubic(vehicle.switchProgress);
        clampedLat = clamp(
          lerp(vehicle.switchFromLat, vehicle.switchToLat, eased),
          -maxLateral,
          maxLateral
        );
        nextX = proj.x + proj.nx * clampedLat;
        nextY = proj.y + proj.ny * clampedLat;

        // Gently keep chassis aligned with surface tangent when not actively steering
        if (steerDir === 0) {
          const angleDiff = wrapAngle(proj.angle - vehicle.angle);
          vehicle.angle = wrapAngle(vehicle.angle + angleDiff * Math.min(1, stepDt * 5));
        }

        vehicle.trailSampleTimer += stepDt;
        if (vehicle.trailSampleTimer >= 0.025) {
          vehicle.trailSampleTimer = 0;
          vehicle.flipTrail.push({
            x: nextX,
            y: nextY,
            alpha: 0.95,
            gravity: vehicle.gravity
          });
          if (vehicle.flipTrail.length > 14) {
            vehicle.flipTrail.shift();
          }
        }

        if (vehicle.switchProgress >= 1) {
          vehicle.isSwitching = false;
        }
      } else {
        // Magnetic surface hold toward active gravity lane without fighting turns
        const targetLat = vehicle.gravityDir * track.lanes.centerOffset;
        clampedLat += (targetLat - clampedLat) * Math.min(1, stepDt * VEHICLE_CONFIG.laneMagnetRate);

        if (Math.abs(clampedLat) > maxLateral) {
          clampedLat = clamp(clampedLat, -maxLateral, maxLateral);
          vehicle.isWallContact = true;

          const normalSpeed = vx * proj.nx + vy * proj.ny;
          if (normalSpeed * Math.sign(proj.lateral) > 0) {
            const tangentSpeed = vx * proj.tx + vy * proj.ty;
            const travelDir = vehicle.speed >= 0 ? 1 : -1;
            const alignedSign = tangentSpeed * travelDir >= 0 ? 1 : -1;
            const targetAngle = alignedSign >= 0 ? proj.angle : wrapAngle(proj.angle + Math.PI);
            const angleDiff = wrapAngle(targetAngle - vehicle.angle);
            vehicle.angle = wrapAngle(vehicle.angle + angleDiff * Math.min(1, stepDt * 10));
            vehicle.speed *= Math.max(0.5, 1 - VEHICLE_CONFIG.wallFrictionRate * stepDt);
          }
        }

        nextX = proj.x + proj.nx * clampedLat;
        nextY = proj.y + proj.ny * clampedLat;
      }

      // Clamp longitudinal start/finish bounds so vehicle stays on the track strip
      const minS = track.samples[2].s;
      const maxS = track.samples[track.samples.length - 3].s;
      if (proj.s < minS) {
        const startClamp = track.samples[2];
        nextX = startClamp.x + startClamp.nx * clampedLat;
        nextY = startClamp.y + startClamp.ny * clampedLat;
        if (vx * startClamp.tx + vy * startClamp.ty < 0) {
          vehicle.speed = 0;
        }
      } else if (proj.s > maxS) {
        const endClamp = track.samples[track.samples.length - 3];
        nextX = endClamp.x + endClamp.nx * clampedLat;
        nextY = endClamp.y + endClamp.ny * clampedLat;
        if (vx * endClamp.tx + vy * endClamp.ty > 0) {
          vehicle.speed = 0;
        }
      }

      vehicle.sampleIndex = proj.sampleIndex;
      vehicle.lateralOffset = clampedLat;
      vehicle.trackS = clamp(proj.s, minS, maxS);
      vehicle.progress = clamp(vehicle.trackS / track.totalLength, 0, 1);

      if (clampedLat > 6) {
        vehicle.lane = "UPPER";
      } else if (clampedLat < -6) {
        vehicle.lane = "LOWER";
      } else {
        vehicle.lane = "CENTER";
      }
    }

    vehicle.x = nextX;
    vehicle.y = nextY;
    vehicle.exhaustPulse += stepDt * (8 + absSpeed * 0.08);
  }

  GravTrack.Vehicle = {
    createVehicle,
    updateVehicle,
    triggerGravitySwitch
  };
})();
