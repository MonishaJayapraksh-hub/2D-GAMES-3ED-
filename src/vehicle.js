(() => {
  "use strict";

  const GravTrack = (window.GravTrack = window.GravTrack || {});

  const VEHICLE_CONFIG = {
    length: 28,
    width: 16,
    radius: 9.5,
    maxForwardSpeed: 240,
    maxReverseSpeed: -85,
    offTrackMaxForward: 105,
    offTrackMaxReverse: -60,
    accelRate: 330,
    brakeRate: 480,
    coastDrag: 145,
    offTrackDrag: 310,
    turnRate: 3.05,
    offTrackTurnRate: 3.2,
    switchDuration: 0.22,
    laneMagnetRate: 3.6,
    centrifugalFactor: 0.14,
    apexDriftReduction: 0.25,
    screenMargin: 22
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
    const startSeg = track.segments.mainStart;
    const startIdx = Math.min(4, startSeg.samples.length - 2);
    const startSample = startSeg.samples[startIdx];
    const startPos = startSample.lowerCenter;
    const diff = track.difficulty || {
      key: "NORMAL",
      speedMult: 1,
      accelMult: 1,
      turnMult: 1,
      damageMult: 1,
      scoreMult: 1,
      centrifugalMult: 1
    };

    return {
      x: startPos.x,
      y: startPos.y,
      angle: startSample.angle,
      speed: 0,
      difficulty: diff,
      steerInput: 0,
      isAccelerating: false,
      isBraking: false,
      isWallContact: false,
      isOffTrack: false,
      offTrackTime: 0,
      collisions: 0,
      boundaryCollisions: 0,
      hazardCollisions: 0,
      integrity: 100,
      score: 0,
      maxProgress: startSample.t,
      hazardFlashTimer: 0,
      hazardStunTimer: 0,
      hazardInvulnTimer: 0,
      slickCooldownTimer: 0,
      slipTimer: 0,
      hazardToastTimer: 0,
      lastHazardType: null,
      lastHazardHitPos: null,
      boundaryFlashTimer: 0,
      lastBoundaryPos: null,
      nearestTrackPos: { x: startSample.x, y: startSample.y },
      sparks: [],
      impactRipples: [],
      screenShakeTimer: 0,
      screenShakePower: 0,
      motionStreaks: [],
      motionStreakTimer: 0,
      wheelPhase: 0,
      cornerMarks: [],
      cornerMarkTimer: 0,
      cornerLoad: 0,
      cornerDir: 0,
      cornerState: "STRAIGHT",
      cornerLean: 0,
      recommendedGravity: null,
      activeSegmentId: "mainStart",
      chosenRoute: null,
      lastBranch: "routeA",
      forkIntent: null,
      isNearSplit: false,
      routeToastTimer: 0,
      rejoinToastTimer: 0,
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
      progress: GravTrack.Track.getGlobalProgress(track, "mainStart", startSample.t),
      sampleIndex: startIdx,
      length: VEHICLE_CONFIG.length,
      width: VEHICLE_CONFIG.width,
      radius: VEHICLE_CONFIG.radius,
      exhaustPulse: 0
    };
  }

  function spawnBoundarySparks(vehicle, x, y, nx, ny, color = "#fbbf24") {
    for (let i = 0; i < 8; i++) {
      const spread = (i / 7 - 0.5) * 1.9;
      const baseAngle = Math.atan2(ny, nx) + spread;
      const speed = 45 + (i % 4) * 28;
      vehicle.sparks.push({
        x,
        y,
        vx: Math.cos(baseAngle) * speed,
        vy: Math.sin(baseAngle) * speed,
        life: 0.34 + (i % 3) * 0.08,
        maxLife: 0.45,
        color
      });
    }
    if (vehicle.sparks.length > 28) {
      vehicle.sparks.splice(0, vehicle.sparks.length - 28);
    }
  }

  function triggerImpactRipple(vehicle, x, y, color, shakePower) {
    vehicle.screenShakeTimer = 0.22;
    vehicle.screenShakePower = Math.max(vehicle.screenShakePower, shakePower);
    vehicle.impactRipples.push({
      x,
      y,
      radius: 8,
      maxRadius: 38,
      life: 0.36,
      maxLife: 0.36,
      color
    });
    if (vehicle.impactRipples.length > 6) {
      vehicle.impactRipples.shift();
    }
  }

  function detectHazardCollisions(vehicle, track) {
    if (!track.hazards || vehicle.isOffTrack) return;

    for (let i = 0; i < track.hazards.length; i++) {
      const h = track.hazards[i];
      if (h.segmentId !== vehicle.activeSegmentId) continue;

      const dx = vehicle.x - h.x;
      const dy = vehicle.y - h.y;
      const localAlong = dx * h.tx + dy * h.ty;
      const localAcross = dx * h.nx + dy * h.ny;

      if (h.type === "barrier") {
        if (vehicle.hazardInvulnTimer > 0) continue;
        const alongLimit = h.halfLength + vehicle.radius - 1;
        const acrossLimit = h.halfWidth + vehicle.radius - 2;

        if (Math.abs(localAlong) <= alongLimit && Math.abs(localAcross) <= acrossLimit) {
          const dmg = Math.round(15 * (vehicle.difficulty ? vehicle.difficulty.damageMult : 1));
          vehicle.collisions += 1;
          vehicle.hazardCollisions += 1;
          vehicle.integrity = Math.max(0, vehicle.integrity - dmg);
          vehicle.lastDamageAmount = dmg;
          vehicle.score = Math.max(0, vehicle.score - 25);
          vehicle.hazardFlashTimer = 0.5;
          vehicle.hazardStunTimer = 0.28;
          vehicle.hazardInvulnTimer = 0.9;
          vehicle.hazardToastTimer = 1.7;
          vehicle.lastHazardType = "barrier";
          vehicle.lastHazardHitPos = { x: vehicle.x, y: vehicle.y };
          h.hitFlash = 1;

          const pushSign = localAlong <= 0 ? -1 : 1;
          const safeAlong = pushSign * (alongLimit + 2.5);
          const clampedAcross = clamp(localAcross, -h.halfWidth, h.halfWidth);
          vehicle.x = h.x + h.tx * safeAlong + h.nx * clampedAcross;
          vehicle.y = h.y + h.ty * safeAlong + h.ny * clampedAcross;
          vehicle.speed = pushSign < 0 ? -24 : 24;

          spawnBoundarySparks(vehicle, vehicle.x, vehicle.y, h.tx * pushSign, h.ty * pushSign, "#fb7185");
          triggerImpactRipple(vehicle, vehicle.x, vehicle.y, "#fb7185", 4.5);
          break;
        }
      } else if (h.type === "slick") {
        if (vehicle.slickCooldownTimer > 0) continue;
        const alongLimit = h.halfLength + vehicle.radius - 2;
        const acrossLimit = h.halfWidth + vehicle.radius - 2;

        if (Math.abs(localAlong) <= alongLimit && Math.abs(localAcross) <= acrossLimit) {
          const dmg = Math.round(5 * (vehicle.difficulty ? vehicle.difficulty.damageMult : 1));
          vehicle.collisions += 1;
          vehicle.hazardCollisions += 1;
          vehicle.integrity = Math.max(0, vehicle.integrity - dmg);
          vehicle.lastDamageAmount = dmg;
          vehicle.score = Math.max(0, vehicle.score - 15);
          vehicle.hazardFlashTimer = 0.45;
          vehicle.speed *= 0.46;
          vehicle.slipTimer = 0.8;
          vehicle.slickCooldownTimer = 1.2;
          vehicle.hazardToastTimer = 1.6;
          vehicle.lastHazardType = "slick";
          vehicle.lastHazardHitPos = { x: vehicle.x, y: vehicle.y };
          h.hitFlash = 1;

          const wobbleSign = localAcross >= 0 ? -1 : 1;
          vehicle.angle = wrapAngle(vehicle.angle + wobbleSign * 0.22);
          spawnBoundarySparks(vehicle, vehicle.x, vehicle.y, -h.tx, -h.ty, "#a855f7");
          triggerImpactRipple(vehicle, vehicle.x, vehicle.y, "#c084fc", 2.5);
          break;
        }
      }
    }
  }

  function emitCornerMarks(vehicle, isApex) {
    const cos = Math.cos(vehicle.angle);
    const sin = Math.sin(vehicle.angle);
    const rearX = vehicle.x - cos * 8.5;
    const rearY = vehicle.y - sin * 8.5;
    const sideX = -sin * 6.8;
    const sideY = cos * 6.8;

    vehicle.cornerMarks.push({
      x1: rearX - sideX,
      y1: rearY - sideY,
      x2: rearX + sideX,
      y2: rearY + sideY,
      alpha: 0.55,
      isApex
    });

    if (vehicle.cornerMarks.length > 42) {
      vehicle.cornerMarks.shift();
    }
  }

  function emitMotionStreak(vehicle) {
    const cos = Math.cos(vehicle.angle);
    const sin = Math.sin(vehicle.angle);
    const tailX = vehicle.x - cos * 14;
    const tailY = vehicle.y - sin * 14;
    const flank = (vehicle.motionStreaks.length % 2 === 0 ? 1 : -1) * 6.5;

    vehicle.motionStreaks.push({
      x: tailX - sin * flank,
      y: tailY + cos * flank,
      dx: -cos * 14,
      dy: -sin * 14,
      life: 0.24,
      maxLife: 0.24,
      gravity: vehicle.gravity
    });

    if (vehicle.motionStreaks.length > 16) {
      vehicle.motionStreaks.shift();
    }
  }

  function triggerGravitySwitch(vehicle, track) {
    vehicle.gravity = vehicle.gravity === "DOWN" ? "UP" : "DOWN";
    vehicle.gravityDir = vehicle.gravity === "UP" ? 1 : -1;
    vehicle.switchCount += 1;
    vehicle.trailSampleTimer = 0;

    vehicle.flipTrail.push({
      x: vehicle.x,
      y: vehicle.y,
      alpha: 1,
      gravity: vehicle.gravity
    });

    if (!vehicle.isOffTrack) {
      vehicle.switchFromLat = vehicle.lateralOffset;
      vehicle.switchToLat = vehicle.gravityDir * track.lanes.centerOffset;
      vehicle.switchProgress = 0;
      vehicle.isSwitching = true;

      if (track.connectionPoints) {
        for (let i = 0; i < track.connectionPoints.length; i++) {
          const cp = track.connectionPoints[i];
          if (
            cp.segmentId === vehicle.activeSegmentId &&
            Math.abs(vehicle.trackS - cp.s) <= cp.width * 0.95
          ) {
            cp.activeFlash = 1;
          }
        }
      }
    } else {
      vehicle.isSwitching = false;
      vehicle.switchProgress = 1;
    }
  }

  function chooseBranchAtFork(vehicle, proj, steerDir) {
    if (steerDir < 0) return "routeA";
    if (steerDir > 0) return "routeB";
    if (vehicle.forkIntent) return vehicle.forkIntent;
    if (Math.abs(proj.lateral) > 4) return proj.lateral > 0 ? "routeA" : "routeB";
    return vehicle.gravity === "UP" ? "routeA" : "routeB";
  }

  function resolveJunctionProjection(vehicle, track, nextX, nextY, vx, vy, steerDir) {
    let seg = track.segments[vehicle.activeSegmentId] || track.segments.mainStart;
    let proj = vehicle.isOffTrack
      ? GravTrack.Track.projectPoint(track, nextX, nextY, vehicle.activeSegmentId, vehicle.sampleIndex)
      : GravTrack.Track.projectPointOnSegment(seg, nextX, nextY, vehicle.sampleIndex);

    if (!proj) return null;

    // If re-entering track globally from off-track onto another segment
    if (proj.segmentId !== vehicle.activeSegmentId) {
      const dist = Math.hypot(nextX - proj.x, nextY - proj.y);
      if (dist <= track.halfWidth - 4.5) {
        vehicle.activeSegmentId = proj.segmentId;
        if (proj.segmentId === "routeA") {
          vehicle.chosenRoute = "ROUTE A";
          vehicle.lastBranch = "routeA";
        } else if (proj.segmentId === "routeB") {
          vehicle.chosenRoute = "ROUTE B";
          vehicle.lastBranch = "routeB";
        } else if (proj.segmentId === "mainStart") {
          vehicle.chosenRoute = null;
        }
      }
    }

    const activeSeg = track.segments[vehicle.activeSegmentId];
    const tangentSpeed = vx * proj.tx + vy * proj.ty;

    // Forward transition: mainStart -> routeA / routeB at split fork
    if (
      vehicle.activeSegmentId === "mainStart" &&
      proj.sampleIndex >= activeSeg.samples.length - 2 &&
      proj.u >= 0.85 &&
      tangentSpeed >= -5
    ) {
      const branchId = chooseBranchAtFork(vehicle, proj, steerDir);
      vehicle.activeSegmentId = branchId;
      vehicle.lastBranch = branchId;
      vehicle.chosenRoute = branchId === "routeA" ? "ROUTE A" : "ROUTE B";
      vehicle.forkIntent = null;
      vehicle.isNearSplit = false;
      vehicle.routeToastTimer = 1.6;
      vehicle.rejoinToastTimer = 0;

      const branchSeg = track.segments[branchId];
      proj = GravTrack.Track.projectPointOnSegment(branchSeg, nextX, nextY, 0);
      return proj;
    }

    // Forward transition: routeA / routeB -> mainEnd at rejoin merge
    if (
      (vehicle.activeSegmentId === "routeA" || vehicle.activeSegmentId === "routeB") &&
      proj.sampleIndex >= activeSeg.samples.length - 2 &&
      proj.u >= 0.85 &&
      tangentSpeed >= -5
    ) {
      vehicle.activeSegmentId = "mainEnd";
      vehicle.rejoinToastTimer = 1.4;
      vehicle.routeToastTimer = 0;

      const endSeg = track.segments.mainEnd;
      proj = GravTrack.Track.projectPointOnSegment(endSeg, nextX, nextY, 0);
      return proj;
    }

    // Reverse transition: mainEnd -> lastBranch
    if (
      vehicle.activeSegmentId === "mainEnd" &&
      proj.sampleIndex === 0 &&
      proj.u <= 0.15 &&
      tangentSpeed < -5
    ) {
      const prevBranchId = vehicle.lastBranch || "routeA";
      vehicle.activeSegmentId = prevBranchId;
      const branchSeg = track.segments[prevBranchId];
      proj = GravTrack.Track.projectPointOnSegment(
        branchSeg,
        nextX,
        nextY,
        branchSeg.samples.length - 2
      );
      return proj;
    }

    // Reverse transition: routeA / routeB -> mainStart
    if (
      (vehicle.activeSegmentId === "routeA" || vehicle.activeSegmentId === "routeB") &&
      proj.sampleIndex === 0 &&
      proj.u <= 0.15 &&
      tangentSpeed < -5
    ) {
      vehicle.activeSegmentId = "mainStart";
      vehicle.chosenRoute = null;
      const startSeg = track.segments.mainStart;
      proj = GravTrack.Track.projectPointOnSegment(
        startSeg,
        nextX,
        nextY,
        startSeg.samples.length - 2
      );
      return proj;
    }

    return proj;
  }

  function updateVisualEffects(vehicle, track, dt) {
    const stepDt = Math.min(0.05, Math.max(0, dt));
    if (stepDt === 0 || !vehicle) return;

    if (track && track.connectionPoints) {
      for (let i = 0; i < track.connectionPoints.length; i++) {
        const cp = track.connectionPoints[i];
        if (cp.activeFlash > 0) {
          cp.activeFlash = Math.max(0, cp.activeFlash - stepDt * 1.8);
        }
      }
    }

    if (track && track.hazards) {
      for (let i = 0; i < track.hazards.length; i++) {
        const h = track.hazards[i];
        if (h.hitFlash > 0) {
          h.hitFlash = Math.max(0, h.hitFlash - stepDt * 2.2);
        }
      }
    }

    if (vehicle.boundaryFlashTimer > 0) {
      vehicle.boundaryFlashTimer = Math.max(0, vehicle.boundaryFlashTimer - stepDt);
    }
    if (vehicle.hazardFlashTimer > 0) {
      vehicle.hazardFlashTimer = Math.max(0, vehicle.hazardFlashTimer - stepDt);
    }
    if (vehicle.screenShakeTimer > 0) {
      vehicle.screenShakeTimer = Math.max(0, vehicle.screenShakeTimer - stepDt);
      if (vehicle.screenShakeTimer === 0) {
        vehicle.screenShakePower = 0;
      }
    }

    for (let i = vehicle.impactRipples.length - 1; i >= 0; i--) {
      vehicle.impactRipples[i].life -= stepDt;
      if (vehicle.impactRipples[i].life <= 0) {
        vehicle.impactRipples.splice(i, 1);
      }
    }

    for (let i = vehicle.sparks.length - 1; i >= 0; i--) {
      const sp = vehicle.sparks[i];
      sp.x += sp.vx * stepDt;
      sp.y += sp.vy * stepDt;
      sp.vx *= Math.max(0, 1 - 4 * stepDt);
      sp.vy *= Math.max(0, 1 - 4 * stepDt);
      sp.life -= stepDt;
      if (sp.life <= 0) {
        vehicle.sparks.splice(i, 1);
      }
    }

    for (let i = vehicle.cornerMarks.length - 1; i >= 0; i--) {
      vehicle.cornerMarks[i].alpha -= stepDt * 0.85;
      if (vehicle.cornerMarks[i].alpha <= 0) {
        vehicle.cornerMarks.splice(i, 1);
      }
    }

    for (let i = vehicle.flipTrail.length - 1; i >= 0; i--) {
      vehicle.flipTrail[i].alpha -= stepDt * 3.4;
      if (vehicle.flipTrail[i].alpha <= 0) {
        vehicle.flipTrail.splice(i, 1);
      }
    }

    for (let i = vehicle.motionStreaks.length - 1; i >= 0; i--) {
      vehicle.motionStreaks[i].life -= stepDt;
      if (vehicle.motionStreaks[i].life <= 0) {
        vehicle.motionStreaks.splice(i, 1);
      }
    }
  }

  function updateVehicle(vehicle, track, input, dt) {
    const stepDt = Math.min(0.05, Math.max(0, dt));
    if (stepDt === 0) return;

    updateVisualEffects(vehicle, track, stepDt);

    if (vehicle.hazardStunTimer > 0) {
      vehicle.hazardStunTimer = Math.max(0, vehicle.hazardStunTimer - stepDt);
    }
    if (vehicle.hazardInvulnTimer > 0) {
      vehicle.hazardInvulnTimer = Math.max(0, vehicle.hazardInvulnTimer - stepDt);
    }
    if (vehicle.slickCooldownTimer > 0) {
      vehicle.slickCooldownTimer = Math.max(0, vehicle.slickCooldownTimer - stepDt);
    }
    if (vehicle.slipTimer > 0) {
      vehicle.slipTimer = Math.max(0, vehicle.slipTimer - stepDt);
    }
    if (vehicle.hazardToastTimer > 0) {
      vehicle.hazardToastTimer = Math.max(0, vehicle.hazardToastTimer - stepDt);
    }
    if (vehicle.routeToastTimer > 0) {
      vehicle.routeToastTimer = Math.max(0, vehicle.routeToastTimer - stepDt);
    }
    if (vehicle.rejoinToastTimer > 0) {
      vehicle.rejoinToastTimer = Math.max(0, vehicle.rejoinToastTimer - stepDt);
    }

    if (input.flip) {
      triggerGravitySwitch(vehicle, track);
    }

    const accel = Boolean(input.accelerate) && vehicle.hazardStunTimer <= 0;
    const brake = Boolean(input.brake);
    const steerDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);

    vehicle.isAccelerating = accel && !brake;
    vehicle.isBraking = brake && vehicle.speed > 5;
    vehicle.steerInput += (steerDir - vehicle.steerInput) * Math.min(1, stepDt * 14);

    // Longitudinal speed update scaled by difficulty preset and active route profile
    const diff = vehicle.difficulty || { speedMult: 1, accelMult: 1, turnMult: 1, scoreMult: 1, centrifugalMult: 1 };
    const activeRouteMeta = (track.routeMeta && track.routeMeta[vehicle.activeSegmentId]) || {
      speedMult: 1,
      gripMult: 1,
      scoreMult: 1
    };
    const slipSpeedFactor = vehicle.slipTimer > 0 ? 0.72 : 1;
    const baseMaxFwd = VEHICLE_CONFIG.maxForwardSpeed * diff.speedMult * (activeRouteMeta.speedMult || 1);
    const maxFwd = (vehicle.isOffTrack
      ? VEHICLE_CONFIG.offTrackMaxForward
      : baseMaxFwd) * slipSpeedFactor;
    const maxRev = vehicle.isOffTrack
      ? VEHICLE_CONFIG.offTrackMaxReverse
      : VEHICLE_CONFIG.maxReverseSpeed;

    if (accel && !brake) {
      const accelGain =
        (vehicle.isOffTrack ? VEHICLE_CONFIG.accelRate * 0.65 : VEHICLE_CONFIG.accelRate) *
        diff.accelMult;
      vehicle.speed += accelGain * stepDt;
    } else if (brake && !accel) {
      const rate = vehicle.speed > 0 ? VEHICLE_CONFIG.brakeRate : VEHICLE_CONFIG.accelRate * 0.7;
      vehicle.speed -= rate * stepDt;
    } else {
      const dragRate = vehicle.isOffTrack ? VEHICLE_CONFIG.offTrackDrag : VEHICLE_CONFIG.coastDrag;
      const drag = dragRate * stepDt;
      if (Math.abs(vehicle.speed) <= drag) {
        vehicle.speed = 0;
      } else {
        vehicle.speed -= Math.sign(vehicle.speed) * drag;
      }
    }

    if (vehicle.isOffTrack && vehicle.speed > maxFwd) {
      vehicle.speed = Math.max(maxFwd, vehicle.speed - VEHICLE_CONFIG.offTrackDrag * 1.4 * stepDt);
    } else if (vehicle.isOffTrack && vehicle.speed < maxRev) {
      vehicle.speed = Math.min(maxRev, vehicle.speed + VEHICLE_CONFIG.offTrackDrag * 1.4 * stepDt);
    } else {
      vehicle.speed = clamp(vehicle.speed, maxRev, maxFwd);
    }

    // Track curvature orientation follow on active segment
    const activeSeg = track.segments[vehicle.activeSegmentId] || track.segments.mainStart;
    const currentSample = activeSeg.samples[clamp(vehicle.sampleIndex, 0, activeSeg.samples.length - 1)];
    const absSpeed = Math.abs(vehicle.speed);

    // Track fork approach steering intent
    const distToFork =
      vehicle.activeSegmentId === "mainStart" ? activeSeg.totalLength - vehicle.trackS : Infinity;
    vehicle.isNearSplit = distToFork <= 155 && !vehicle.isOffTrack;
    if (vehicle.isNearSplit) {
      if (steerDir < 0) {
        vehicle.forkIntent = "routeA";
      } else if (steerDir > 0) {
        vehicle.forkIntent = "routeB";
      }
    } else if (vehicle.activeSegmentId === "mainStart" && distToFork > 190) {
      vehicle.forkIntent = null;
    }

    if (!vehicle.isOffTrack && currentSample && absSpeed > 3) {
      const angleDiffToTrack = wrapAngle(currentSample.angle - vehicle.angle);
      const isForwardAligned = Math.cos(angleDiffToTrack) > 0.25;
      const isReverseAligned = Math.cos(angleDiffToTrack) < -0.25;

      if (isForwardAligned || isReverseAligned) {
        const tangentSpeed =
          Math.cos(vehicle.angle) * vehicle.speed * currentSample.tx +
          Math.sin(vehicle.angle) * vehicle.speed * currentSample.ty;
        const curveTurn = tangentSpeed * currentSample.curvature;

        if (steerDir === 0) {
          vehicle.angle = wrapAngle(vehicle.angle + curveTurn * 0.85 * stepDt);
          const targetAngle = isForwardAligned
            ? currentSample.angle
            : wrapAngle(currentSample.angle + Math.PI);
          const alignErr = wrapAngle(targetAngle - vehicle.angle);
          const alignRate = clamp(absSpeed / 180, 0.2, 1.3);
          vehicle.angle = wrapAngle(vehicle.angle + alignErr * Math.min(1, stepDt * 2.2 * alignRate));
        } else if (steerDir * currentSample.curvature >= 0) {
          vehicle.angle = wrapAngle(vehicle.angle + curveTurn * 0.35 * stepDt);
        }
      }
    }

    // Player steering
    if (absSpeed > 3 && steerDir !== 0) {
      const authority = clamp(absSpeed / 70, 0.28, 1);
      const reverseSign = vehicle.speed >= -1 ? 1 : -1;
      const activeTurnRate = (vehicle.isOffTrack
        ? VEHICLE_CONFIG.offTrackTurnRate
        : VEHICLE_CONFIG.turnRate) * diff.turnMult;
      vehicle.angle = wrapAngle(
        vehicle.angle + steerDir * reverseSign * activeTurnRate * authority * stepDt
      );
    }

    // Integrate motion
    const vx = Math.cos(vehicle.angle) * vehicle.speed;
    const vy = Math.sin(vehicle.angle) * vehicle.speed;
    let nextX = vehicle.x + vx * stepDt;
    let nextY = vehicle.y + vy * stepDt;

    // Keep player inside screen bounds
    const margin = VEHICLE_CONFIG.screenMargin;
    const minX = margin;
    const maxX = track.width - margin;
    const minY = margin;
    const maxY = track.height - margin;
    let hitScreenEdge = false;

    if (nextX < minX) {
      nextX = minX;
      hitScreenEdge = true;
      if (vx < 0) vehicle.angle = wrapAngle(Math.PI - vehicle.angle);
    } else if (nextX > maxX) {
      nextX = maxX;
      hitScreenEdge = true;
      if (vx > 0) vehicle.angle = wrapAngle(Math.PI - vehicle.angle);
    }

    if (nextY < minY) {
      nextY = minY;
      hitScreenEdge = true;
      if (vy < 0) vehicle.angle = wrapAngle(-vehicle.angle);
    } else if (nextY > maxY) {
      nextY = maxY;
      hitScreenEdge = true;
      if (vy > 0) vehicle.angle = wrapAngle(-vehicle.angle);
    }

    if (hitScreenEdge) {
      vehicle.speed *= 0.85;
    }

    const proj = resolveJunctionProjection(vehicle, track, nextX, nextY, vx, vy, steerDir);

    vehicle.cornerLoad = 0;
    vehicle.cornerDir = 0;
    vehicle.cornerState = "STRAIGHT";
    vehicle.recommendedGravity = null;

    if (proj) {
      const distFromTrack = Math.hypot(nextX - proj.x, nextY - proj.y);
      const enterLimit = track.halfWidth - 1.5;
      const reenterMargin = diff.key === "EASY" ? 3.0 : 4.5;
      const reenterLimit = track.halfWidth - reenterMargin;
      const wasOffTrack = vehicle.isOffTrack;
      const tangentSpeed = vx * proj.tx + vy * proj.ty;

      const isSharpBend = Math.abs(proj.curvature) > 0.004 && absSpeed > 65;
      const insideGravity = proj.curvature > 0 ? "DOWN" : "UP";
      const isApexMatch = vehicle.gravity === insideGravity;

      if (isSharpBend) {
        vehicle.recommendedGravity = insideGravity;
        vehicle.cornerDir = proj.curvature > 0 ? 1 : -1;
        vehicle.cornerLoad = clamp(
          (Math.abs(proj.curvature) / 0.01) * (absSpeed / VEHICLE_CONFIG.maxForwardSpeed),
          0,
          1.2
        );
      }

      if (vehicle.isSwitching && !wasOffTrack) {
        vehicle.switchProgress = Math.min(
          1,
          vehicle.switchProgress + stepDt / VEHICLE_CONFIG.switchDuration
        );
        const eased = easeInOutCubic(vehicle.switchProgress);
        const maxLateral = track.halfWidth - vehicle.radius;
        const switchLat = clamp(
          lerp(vehicle.switchFromLat, vehicle.switchToLat, eased),
          -maxLateral,
          maxLateral
        );
        nextX = proj.x + proj.nx * switchLat;
        nextY = proj.y + proj.ny * switchLat;

        if (steerDir === 0) {
          const forwardRef = vehicle.speed >= -1 ? proj.angle : wrapAngle(proj.angle + Math.PI);
          const angleDiff = wrapAngle(forwardRef - vehicle.angle);
          vehicle.angle = wrapAngle(vehicle.angle + angleDiff * Math.min(1, stepDt * 7.5));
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

        vehicle.isOffTrack = false;
        vehicle.isWallContact = false;
        vehicle.lateralOffset = switchLat;
        if (isSharpBend) {
          vehicle.cornerState = isApexMatch ? "APEX" : "DRIFT";
        }
      } else {
        let effectiveLateral = proj.lateral;
        if (!wasOffTrack && Math.abs(proj.curvature) > 0.0025 && absSpeed > 45) {
          const rawCentrifugal =
            tangentSpeed *
            tangentSpeed *
            proj.curvature *
            VEHICLE_CONFIG.centrifugalFactor *
            (diff.centrifugalMult / (activeRouteMeta.gripMult || 1));
          const driftScale = isApexMatch ? VEHICLE_CONFIG.apexDriftReduction : 1;
          effectiveLateral += rawCentrifugal * driftScale * stepDt;
        }

        const tangentialOffset =
          (nextX - proj.x) * proj.tx + (nextY - proj.y) * proj.ty;
        const effectiveDist = Math.hypot(tangentialOffset, effectiveLateral);

        const nowOffTrack = wasOffTrack
          ? distFromTrack > reenterLimit
          : effectiveDist > enterLimit;

        if (nowOffTrack) {
          vehicle.isOffTrack = true;
          vehicle.isWallContact = true;
          vehicle.isSwitching = false;
          vehicle.offTrackTime += stepDt;
          vehicle.lateralOffset = effectiveLateral;
          vehicle.cornerState = "OFF_TRACK";

          if (!wasOffTrack) {
            vehicle.collisions += 1;
            vehicle.boundaryCollisions += 1;
            vehicle.score = Math.max(0, vehicle.score - 15);
            vehicle.boundaryFlashTimer = 0.42;
            const offDx = nextX - proj.x;
            const offDy = nextY - proj.y;
            const offLen = Math.max(1e-4, Math.hypot(offDx, offDy));
            const outNx = offDx / offLen;
            const outNy = offDy / offLen;
            const bx = proj.x + outNx * Math.min(distFromTrack, track.halfWidth);
            const by = proj.y + outNy * Math.min(distFromTrack, track.halfWidth);
            vehicle.lastBoundaryPos = { x: bx, y: by };
            spawnBoundarySparks(vehicle, bx, by, outNx, outNy);
            triggerImpactRipple(vehicle, bx, by, "#fbbf24", 3.2);
            vehicle.speed *= 0.78;
          }
        } else {
          vehicle.isOffTrack = false;
          vehicle.isWallContact = effectiveDist > track.halfWidth - vehicle.radius;
          vehicle.offTrackTime = 0;

          if (isSharpBend) {
            vehicle.cornerState = isApexMatch ? "APEX" : "DRIFT";
          }

          // Magnetic surface hold (relaxed briefly while actively steering at the split)
          const targetLat = vehicle.gravityDir * track.lanes.centerOffset;
          let magnetRate =
            isSharpBend && isApexMatch
              ? VEHICLE_CONFIG.laneMagnetRate * 1.35
              : VEHICLE_CONFIG.laneMagnetRate;
          if (vehicle.isNearSplit && steerDir !== 0) {
            magnetRate *= 0.35;
          }
          if (vehicle.slipTimer > 0) {
            magnetRate *= 0.35;
          }

          const pulledLat =
            effectiveLateral + (targetLat - effectiveLateral) * Math.min(1, stepDt * magnetRate);

          nextX = proj.x + proj.tx * tangentialOffset + proj.nx * pulledLat;
          nextY = proj.y + proj.ty * tangentialOffset + proj.ny * pulledLat;
          vehicle.lateralOffset = pulledLat;
        }
      }

      const targetLean =
        !vehicle.isOffTrack && isSharpBend ? vehicle.cornerDir * vehicle.cornerLoad : 0;
      vehicle.cornerLean += (targetLean - vehicle.cornerLean) * Math.min(1, stepDt * 10);

      if (!vehicle.isOffTrack && vehicle.cornerLoad > 0.42) {
        vehicle.cornerMarkTimer += stepDt;
        if (vehicle.cornerMarkTimer >= 0.045) {
          vehicle.cornerMarkTimer = 0;
          emitCornerMarks(vehicle, isApexMatch);
        }
      } else {
        vehicle.cornerMarkTimer = 0;
      }

      vehicle.nearestTrackPos = { x: proj.x, y: proj.y };
      vehicle.sampleIndex = proj.sampleIndex;
      vehicle.trackS = proj.s;
      vehicle.progress = GravTrack.Track.getGlobalProgress(
        track,
        vehicle.activeSegmentId,
        proj.t
      );

      const routeScoreMult = activeRouteMeta.scoreMult || 1;
      if (vehicle.progress > vehicle.maxProgress) {
        vehicle.score +=
          (vehicle.progress - vehicle.maxProgress) * 1000 * diff.scoreMult * routeScoreMult;
        vehicle.maxProgress = vehicle.progress;
      }
      if (!vehicle.isOffTrack && vehicle.cornerState === "APEX" && absSpeed > 80) {
        vehicle.score += 18 * diff.scoreMult * routeScoreMult * stepDt;
      }

      if (vehicle.isOffTrack) {
        vehicle.lane = "OFF_TRACK";
      } else if (vehicle.lateralOffset > 6) {
        vehicle.lane = "UPPER";
      } else if (vehicle.lateralOffset < -6) {
        vehicle.lane = "LOWER";
      } else {
        vehicle.lane = "CENTER";
      }
    }

    vehicle.x = nextX;
    vehicle.y = nextY;
    detectHazardCollisions(vehicle, track);
    vehicle.exhaustPulse += stepDt * (8 + absSpeed * 0.08);
    vehicle.wheelPhase += vehicle.speed * stepDt * 0.22;

    if (!vehicle.isOffTrack && (absSpeed > 135 || (vehicle.cornerState === "APEX" && absSpeed > 85))) {
      vehicle.motionStreakTimer += stepDt;
      const interval = absSpeed > 200 ? 0.032 : 0.055;
      if (vehicle.motionStreakTimer >= interval) {
        vehicle.motionStreakTimer = 0;
        emitMotionStreak(vehicle);
      }
    } else {
      vehicle.motionStreakTimer = 0;
    }
  }

  GravTrack.Vehicle = {
    createVehicle,
    updateVehicle,
    updateVisualEffects,
    triggerGravitySwitch
  };
})();
