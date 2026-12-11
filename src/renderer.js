(() => {
  "use strict";

  const GravTrack = (window.GravTrack = window.GravTrack || {});

  function tracePolyline(ctx, points) {
    if (!points || points.length === 0) return;
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
  }

  function traceRibbon(ctx, samples, offsetHalfWidth) {
    if (!samples || samples.length < 2) return;
    ctx.beginPath();
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const px = s.x + s.nx * offsetHalfWidth;
      const py = s.y + s.ny * offsetHalfWidth;
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    for (let i = samples.length - 1; i >= 0; i--) {
      const s = samples[i];
      const px = s.x - s.nx * offsetHalfWidth;
      const py = s.y - s.ny * offsetHalfWidth;
      ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function traceOffsetBand(ctx, samples, offsetA, offsetB) {
    if (!samples || samples.length < 2) return;
    ctx.beginPath();
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const px = s.x + s.nx * offsetA;
      const py = s.y + s.ny * offsetA;
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    for (let i = samples.length - 1; i >= 0; i--) {
      const s = samples[i];
      const px = s.x + s.nx * offsetB;
      const py = s.y + s.ny * offsetB;
      ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function traceOffsetLine(ctx, samples, offset) {
    if (!samples || samples.length === 0) return;
    ctx.beginPath();
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      const px = s.x + s.nx * offset;
      const py = s.y + s.ny * offset;
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
  }

  function drawRoundedRectPath(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width * 0.5, height * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function drawBackdrop(ctx, track, time) {
    const w = track.width;
    const h = track.height;
    const levelIdx = track.levelIndex || 0;
    const themeGlow =
      levelIdx === 1
        ? ["99, 102, 241", "45, 212, 191"]
        : levelIdx === 2
          ? ["245, 158, 11", "56, 189, 248"]
          : ["56, 189, 248", "45, 212, 191"];

    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, "#050912");
    bgGrad.addColorStop(0.55, "#0a1324");
    bgGrad.addColorStop(1, "#060b15");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    const glowA = ctx.createRadialGradient(w * 0.45, h * 0.28, 30, w * 0.45, h * 0.28, w * 0.52);
    glowA.addColorStop(0, `rgba(${themeGlow[0]}, 0.12)`);
    glowA.addColorStop(1, `rgba(${themeGlow[0]}, 0)`);
    ctx.fillStyle = glowA;
    ctx.fillRect(0, 0, w, h);

    const glowB = ctx.createRadialGradient(w * 0.78, h * 0.72, 20, w * 0.78, h * 0.72, w * 0.45);
    glowB.addColorStop(0, `rgba(${themeGlow[1]}, 0.09)`);
    glowB.addColorStop(1, `rgba(${themeGlow[1]}, 0)`);
    ctx.fillStyle = glowB;
    ctx.fillRect(0, 0, w, h);

    // Subtle orbital horizon arc behind track arena
    ctx.save();
    ctx.strokeStyle = `rgba(${themeGlow[0]}, 0.11)`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(w * 0.52, h * 1.18, h * 0.96, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    ctx.restore();

    const stars = track.scenery.stars;
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      const twinkle = 0.7 + 0.3 * Math.sin(time * 1.4 + star.phase);
      ctx.fillStyle = `rgba(219, 234, 254, ${(star.alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = "rgba(56, 189, 248, 0.055)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 60; x < w; x += 60) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
    }
    for (let y = 60; y < h; y += 60) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
    }
    ctx.stroke();
  }

  function drawSkylineAndArenaFloor(ctx, track, time) {
    const w = track.width;
    const h = track.height;
    const horizonY = h - 74;

    const skyline = track.scenery.skyline;
    for (let i = 0; i < skyline.length; i++) {
      const b = skyline[i];
      const topY = horizonY - b.height;

      ctx.fillStyle = "rgba(11, 19, 36, 0.85)";
      ctx.fillRect(b.x, topY, b.width, b.height + 10);

      ctx.strokeStyle = "rgba(56, 189, 248, 0.09)";
      ctx.lineWidth = 1;
      ctx.strokeRect(b.x + 0.5, topY + 0.5, b.width - 1, b.height + 9);

      ctx.fillStyle = "rgba(56, 189, 248, 0.1)";
      for (let row = 0; row < b.windowRows; row++) {
        const wy = topY + 12 + row * 16;
        if (wy < horizonY - 12) {
          ctx.fillRect(b.x + 7, wy, b.width - 14, 4);
        }
      }

      if (b.hasSpire) {
        const spireX = b.x + b.width * 0.5;
        ctx.strokeStyle = "rgba(148, 163, 184, 0.24)";
        ctx.beginPath();
        ctx.moveTo(spireX, topY);
        ctx.lineTo(spireX, topY - b.spireHeight);
        ctx.stroke();

        const pulse = 0.45 + 0.55 * Math.sin(time * 2.2 + b.beaconOffset);
        ctx.fillStyle = `rgba(45, 212, 191, ${pulse.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(spireX, topY - b.spireHeight, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    const floorGrad = ctx.createLinearGradient(0, horizonY, 0, h);
    floorGrad.addColorStop(0, "rgba(12, 22, 42, 0.92)");
    floorGrad.addColorStop(1, "rgba(5, 9, 18, 0.98)");
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, horizonY, w, h - horizonY);

    ctx.strokeStyle = "rgba(45, 212, 191, 0.2)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(w, horizonY);
    ctx.stroke();

    ctx.strokeStyle = "rgba(56, 189, 248, 0.08)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = -120; x <= w + 120; x += 80) {
      ctx.moveTo(x, horizonY);
      ctx.lineTo(w * 0.5 + (x - w * 0.5) * 1.45, h);
    }
    ctx.stroke();
  }

  function drawSupportPylons(ctx, track, time) {
    const pylons = track.scenery.pylons;
    const floorY = track.height - 16;

    for (let i = 0; i < pylons.length; i++) {
      const p = pylons[i];
      const colTopY = p.y + 8;
      if (colTopY >= floorY - 12) continue;

      ctx.save();
      const grad = ctx.createLinearGradient(p.x, colTopY, p.x, floorY);
      grad.addColorStop(0, "rgba(30, 48, 82, 0.72)");
      grad.addColorStop(1, "rgba(9, 15, 29, 0.25)");

      ctx.strokeStyle = grad;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(p.x, colTopY);
      ctx.lineTo(p.x, floorY);
      ctx.stroke();

      const pulse = 0.22 + 0.16 * Math.sin(time * 2 + p.beaconPhase);
      ctx.strokeStyle = `rgba(45, 212, 191, ${pulse.toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(p.x, colTopY + 12);
      ctx.lineTo(p.x, floorY - 8);
      ctx.stroke();

      // Anchor footing bracket on arena floor
      ctx.fillStyle = "rgba(30, 48, 82, 0.7)";
      ctx.fillRect(p.x - 9, floorY - 4, 18, 4);
      ctx.restore();
    }
  }

  function drawCornerBeacons(ctx, track, time) {
    const beacons = track.scenery.cornerBeacons;
    for (let i = 0; i < beacons.length; i++) {
      const b = beacons[i];
      const pulse = 0.55 + 0.45 * Math.sin(time * 3.4 + b.phase);

      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle);

      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      ctx.strokeStyle = "rgba(245, 158, 11, 0.65)";
      ctx.lineWidth = 1.5;
      drawRoundedRectPath(ctx, -10, -7, 20, 14, 4);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = `rgba(251, 191, 36, ${pulse.toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-4, -3);
      ctx.lineTo(2, 0);
      ctx.lineTo(-4, 3);
      ctx.stroke();

      ctx.restore();
    }
  }

  function traceClippedOffsetLine(ctx, samples, offset, hideFlag) {
    if (!samples || samples.length === 0) return;
    ctx.beginPath();
    let penDown = false;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (hideFlag && s[hideFlag]) {
        penDown = false;
        continue;
      }
      const px = s.x + s.nx * offset;
      const py = s.y + s.ny * offset;
      if (!penDown) {
        ctx.moveTo(px, py);
        penDown = true;
      } else {
        ctx.lineTo(px, py);
      }
    }
  }

  function traceClippedRail(ctx, samples, pointKey, hideFlag) {
    if (!samples || samples.length === 0) return;
    ctx.beginPath();
    let penDown = false;
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      if (hideFlag && s[hideFlag]) {
        penDown = false;
        continue;
      }
      const pt = s[pointKey];
      if (!penDown) {
        ctx.moveTo(pt.x, pt.y);
        penDown = true;
      } else {
        ctx.lineTo(pt.x, pt.y);
      }
    }
  }

  function drawWindingTrackAndLanes(ctx, track, vehicle = null, time = 0) {
    const hw = track.halfWidth;
    const cw = track.casingWidth;
    const { innerOffset, outerOffset, centerOffset } = track.lanes;
    const activeGravity = vehicle ? vehicle.gravity : null;
    const segments = track.segmentOrder.map((id) => track.segments[id]);

    ctx.save();

    // 1. Soft drop shadow and magnetic field underglow across all connected segments
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const seg of segments) {
      ctx.beginPath();
      tracePolyline(ctx, seg.samples);
      ctx.strokeStyle = "rgba(2, 6, 14, 0.76)";
      ctx.lineWidth = (hw + cw) * 2 + 16;
      ctx.stroke();

      ctx.strokeStyle = "rgba(56, 189, 248, 0.11)";
      ctx.lineWidth = (hw + cw) * 2 + 28;
      ctx.stroke();
    }

    // 2. Outer structural track casing across all segments
    for (const seg of segments) {
      traceRibbon(ctx, seg.samples, hw + cw);
      ctx.fillStyle = "#16243d";
      ctx.fill();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // 3. Recessed central gravity transition channel across all segments
    for (const seg of segments) {
      traceRibbon(ctx, seg.samples, hw);
      ctx.fillStyle = "#070d18";
      ctx.fill();
    }

    // 4. Upper and Lower connected driving surface lanes
    for (const seg of segments) {
      const samples = seg.samples;
      const isSelectedBranch =
        vehicle && (vehicle.activeSegmentId === seg.id ||
          (vehicle.chosenRoute === "ROUTE A" && seg.id === "routeA") ||
          (vehicle.chosenRoute === "ROUTE B" && seg.id === "routeB"));
      const boost = isSelectedBranch ? 0.05 : 0;

      traceOffsetBand(ctx, samples, innerOffset, outerOffset);
      ctx.fillStyle =
        activeGravity === "UP"
          ? `rgba(24, 54, 94, ${(0.94 + boost).toFixed(2)})`
          : "rgba(20, 42, 74, 0.92)";
      ctx.fill();

      traceOffsetBand(ctx, samples, -innerOffset, -outerOffset);
      ctx.fillStyle =
        activeGravity === "DOWN"
          ? `rgba(17, 58, 72, ${(0.94 + boost).toFixed(2)})`
          : "rgba(15, 45, 58, 0.92)";
      ctx.fill();

      traceOffsetBand(ctx, samples, innerOffset + 3, outerOffset - 3);
      ctx.fillStyle =
        activeGravity === "UP"
          ? `rgba(56, 189, 248, ${(0.22 + boost).toFixed(2)})`
          : "rgba(56, 189, 248, 0.12)";
      ctx.fill();

      traceOffsetBand(ctx, samples, -(innerOffset + 3), -(outerOffset - 3));
      ctx.fillStyle =
        activeGravity === "DOWN"
          ? `rgba(45, 212, 191, ${(0.22 + boost).toFixed(2)})`
          : "rgba(45, 212, 191, 0.12)";
      ctx.fill();
    }

    // 5. Inner channel curbs, corner kerbs, outer rails, and lane chevrons per segment
    const kerbThreshold = 0.0055;
    for (const seg of segments) {
      const samples = seg.samples;

      ctx.lineWidth = 2;
      ctx.strokeStyle = "rgba(56, 189, 248, 0.58)";
      traceClippedOffsetLine(ctx, samples, innerOffset, "hideUpperRail");
      ctx.stroke();

      ctx.strokeStyle = "rgba(45, 212, 191, 0.58)";
      traceClippedOffsetLine(ctx, samples, -innerOffset, "hideLowerRail");
      ctx.stroke();

      for (let i = 0; i < samples.length - 1; i++) {
        const a = samples[i];
        const b = samples[i + 1];
        if (Math.abs(a.curvature) < kerbThreshold) continue;

        const side = a.curvature > 0 ? 1 : -1;
        if ((side > 0 && a.hideUpperRail) || (side < 0 && a.hideLowerRail)) continue;

        const innerR = hw - 1;
        const outerR = hw + 7;

        ctx.beginPath();
        ctx.moveTo(a.x + a.nx * side * innerR, a.y + a.ny * side * innerR);
        ctx.lineTo(b.x + b.nx * side * innerR, b.y + b.ny * side * innerR);
        ctx.lineTo(b.x + b.nx * side * outerR, b.y + b.ny * side * outerR);
        ctx.lineTo(a.x + a.nx * side * outerR, a.y + a.ny * side * outerR);
        ctx.closePath();

        const stripe = Math.floor(i / 2) % 2 === 0;
        ctx.fillStyle = stripe ? "rgba(245, 158, 11, 0.85)" : "rgba(226, 232, 240, 0.82)";
        ctx.fill();
      }

      ctx.lineWidth = 3.5;
      ctx.strokeStyle = "#38bdf8";
      traceClippedRail(ctx, samples, "upper", "hideUpperRail");
      ctx.stroke();

      ctx.strokeStyle = "#2dd4bf";
      traceClippedRail(ctx, samples, "lower", "hideLowerRail");
      ctx.stroke();

      ctx.save();
      ctx.strokeStyle = "rgba(148, 163, 184, 0.22)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 12]);
      ctx.lineDashOffset = -time * 28;
      ctx.beginPath();
      tracePolyline(ctx, samples);
      ctx.stroke();
      ctx.restore();

      for (let i = 10; i < samples.length - 10; i += 14) {
        const s = samples[i];
        const wave = 0.38 + 0.34 * Math.sin(time * 5.2 - i * 0.45);
        ctx.save();
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);

        // Upper lane chevron (local -Y is +N) + upper guide dot
        ctx.strokeStyle = `rgba(125, 211, 252, ${wave.toFixed(3)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-4, -centerOffset - 4);
        ctx.lineTo(3, -centerOffset);
        ctx.lineTo(-4, -centerOffset + 4);
        ctx.stroke();

        // Lower lane chevron + distinct transverse grip tick (local +Y is -N)
        ctx.strokeStyle = `rgba(94, 234, 212, ${wave.toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(-4, centerOffset - 4);
        ctx.lineTo(3, centerOffset);
        ctx.lineTo(-4, centerOffset + 4);
        ctx.moveTo(-7, centerOffset - 6);
        ctx.lineTo(-7, centerOffset + 6);
        ctx.stroke();

        ctx.restore();
      }
    }

    ctx.restore();
  }

  function drawSplitAndRejoinMarkers(ctx, track, vehicle, time) {
    const fork = track.forkPoint;
    const merge = track.mergePoint;
    const pulse = 0.65 + 0.35 * Math.sin(time * 3.5);

    ctx.save();

    // Fork entry directional guidance painted on approach to split
    if (fork) {
      ctx.save();
      ctx.translate(fork.x - 16, fork.y);
      ctx.rotate(fork.angle);

      // Left / Upper Route A arrow
      const aActive =
        vehicle && (vehicle.forkIntent === "routeA" || vehicle.chosenRoute === "ROUTE A");
      ctx.strokeStyle = aActive ? "#7dd3fc" : "rgba(56, 189, 248, 0.72)";
      ctx.lineWidth = aActive ? 2.8 : 2;
      ctx.beginPath();
      ctx.moveTo(-14, -6);
      ctx.lineTo(4, -14);
      ctx.lineTo(-2, -19);
      ctx.moveTo(4, -14);
      ctx.lineTo(-3, -10);
      ctx.stroke();

      // Right / Lower Route B arrow
      const bActive =
        vehicle && (vehicle.forkIntent === "routeB" || vehicle.chosenRoute === "ROUTE B");
      ctx.strokeStyle = bActive ? "#5eead4" : "rgba(45, 212, 191, 0.72)";
      ctx.lineWidth = bActive ? 2.8 : 2;
      ctx.beginPath();
      ctx.moveTo(-14, 6);
      ctx.lineTo(4, 14);
      ctx.lineTo(-2, 19);
      ctx.moveTo(4, 14);
      ctx.lineTo(-3, 10);
      ctx.stroke();

      ctx.restore();
    }

    // Glowing V-divider nose between Route A and Route B
    const routeASamples = track.segments.routeA.samples;
    const routeBSamples = track.segments.routeB.samples;
    const splitA = routeASamples.find((s) => !s.hideLowerRail);
    const splitB = routeBSamples.find((s) => !s.hideUpperRail);
    if (splitA && splitB) {
      const noseX = (splitA.lower.x + splitB.upper.x) * 0.5;
      const noseY = (splitA.lower.y + splitB.upper.y) * 0.5;
      ctx.fillStyle = "#f59e0b";
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.moveTo(noseX - 10, noseY);
      ctx.lineTo(splitA.lower.x + 6, splitA.lower.y);
      ctx.lineTo(splitB.upper.x + 6, splitB.upper.y);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Route A & Route B badges centered in the clear island between the two branches
    const midA = routeASamples[Math.floor(routeASamples.length * 0.5)];
    const midB = routeBSamples[Math.floor(routeBSamples.length * 0.5)];
    if (midA && midB) {
      const islandX = (midA.x + midB.x) * 0.5;
      const islandCenterY = (midA.y + midB.y) * 0.5;
      const boxA_Y = islandCenterY - 21;
      const boxB_Y = islandCenterY + 3;
      const routeAName =
        (track.routeMeta && track.routeMeta.routeA && track.routeMeta.routeA.name) || "RIDGE";
      const routeBName =
        (track.routeMeta && track.routeMeta.routeB && track.routeMeta.routeB.name) || "VALLEY";
      const routeAActive =
        vehicle && (vehicle.activeSegmentId === "routeA" || vehicle.chosenRoute === "ROUTE A");
      const routeBActive =
        vehicle && (vehicle.activeSegmentId === "routeB" || vehicle.chosenRoute === "ROUTE B");

      // Route A badge
      drawRoundedRectPath(ctx, islandX - 66, boxA_Y, 132, 18, 6);
      ctx.fillStyle = routeAActive ? "rgba(12, 42, 74, 0.96)" : "rgba(8, 14, 28, 0.9)";
      ctx.strokeStyle = routeAActive ? "#7dd3fc" : "#38bdf8";
      ctx.lineWidth = routeAActive ? 2 : 1.3;
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#e0f2fe";
      ctx.font = "800 10px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`◄ ROUTE A • ${routeAName}`, islandX, boxA_Y + 9.5);

      // Route B badge
      drawRoundedRectPath(ctx, islandX - 66, boxB_Y, 132, 18, 6);
      ctx.fillStyle = routeBActive ? "rgba(13, 52, 60, 0.96)" : "rgba(8, 14, 28, 0.9)";
      ctx.strokeStyle = routeBActive ? "#5eead4" : "#2dd4bf";
      ctx.lineWidth = routeBActive ? 2 : 1.3;
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#ccfbf1";
      ctx.fillText(`► ROUTE B • ${routeBName}`, islandX, boxB_Y + 9.5);
    }

    // Rejoin merge badge
    if (merge) {
      const mx = merge.x;
      const my = merge.y - track.halfWidth - 20;
      drawRoundedRectPath(ctx, mx - 34, my - 9, 68, 18, 5);
      ctx.fillStyle = "rgba(8, 14, 28, 0.92)";
      ctx.strokeStyle = "rgba(148, 163, 184, 0.6)";
      ctx.lineWidth = 1.2;
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "800 9.5px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("REJOIN", mx, my + 0.5);
    }

    ctx.restore();
  }

  function drawConnectionPoints(ctx, track, time) {
    const connections = track.connectionPoints;
    const hw = track.halfWidth;
    const { centerOffset } = track.lanes;

    for (let i = 0; i < connections.length; i++) {
      const cp = connections[i];
      const flash = cp.activeFlash || 0;
      const pulse = Math.min(1, 0.62 + 0.38 * Math.sin(time * 3.1 + cp.phase) + flash * 0.45);

      ctx.save();
      ctx.translate(cp.x, cp.y);
      ctx.rotate(cp.angle);

      // Cross-lane magnetic bridge deck connecting Upper (-Y) and Lower (+Y) lanes
      const bridgeW = cp.width;
      const bridgeGrad = ctx.createLinearGradient(0, -hw + 2, 0, hw - 2);
      bridgeGrad.addColorStop(0, flash > 0.1 ? "rgba(56, 189, 248, 0.52)" : "rgba(56, 189, 248, 0.28)");
      bridgeGrad.addColorStop(0.5, flash > 0.1 ? "rgba(248, 250, 252, 0.45)" : "rgba(226, 232, 240, 0.22)");
      bridgeGrad.addColorStop(1, flash > 0.1 ? "rgba(45, 212, 191, 0.52)" : "rgba(45, 212, 191, 0.28)");

      ctx.fillStyle = bridgeGrad;
      drawRoundedRectPath(ctx, -bridgeW * 0.5, -(hw - 3), bridgeW, (hw - 3) * 2, 7);
      ctx.fill();

      ctx.strokeStyle = `rgba(224, 242, 254, ${(0.45 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Glowing vertical energy link connecting both driving surfaces
      const beamGrad = ctx.createLinearGradient(0, -centerOffset, 0, centerOffset);
      beamGrad.addColorStop(0, "#38bdf8");
      beamGrad.addColorStop(0.5, "#f8fafc");
      beamGrad.addColorStop(1, "#2dd4bf");
      ctx.strokeStyle = beamGrad;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -centerOffset);
      ctx.lineTo(0, centerOffset);
      ctx.stroke();

      // Anchor node on Upper Lane (-centerOffset)
      ctx.fillStyle = "#081224";
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -centerOffset, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#7dd3fc";
      ctx.beginPath();
      ctx.arc(0, -centerOffset, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Anchor node on Lower Lane (+centerOffset)
      ctx.fillStyle = "#081224";
      ctx.strokeStyle = "#2dd4bf";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, centerOffset, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#5eead4";
      ctx.beginPath();
      ctx.arc(0, centerOffset, 2.2, 0, Math.PI * 2);
      ctx.fill();

      // Central switch-zone diamond hub with bi-directional arrows
      ctx.fillStyle = "rgba(8, 15, 29, 0.94)";
      ctx.strokeStyle = `rgba(248, 250, 252, ${(0.65 + 0.3 * pulse).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(9, 0);
      ctx.lineTo(0, 10);
      ctx.lineTo(-9, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Upward chevron toward Upper Lane (-Y)
      ctx.strokeStyle = "#38bdf8";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-3.5, -2);
      ctx.lineTo(0, -6);
      ctx.lineTo(3.5, -2);
      ctx.stroke();

      // Downward chevron toward Lower Lane (+Y)
      ctx.strokeStyle = "#2dd4bf";
      ctx.beginPath();
      ctx.moveTo(-3.5, 2);
      ctx.lineTo(0, 6);
      ctx.lineTo(3.5, 2);
      ctx.stroke();

      // Outer rail connection terminal markers
      for (const side of [-1, 1]) {
        const railY = side * hw;
        ctx.fillStyle = side < 0 ? "#38bdf8" : "#2dd4bf";
        drawRoundedRectPath(ctx, -6, railY - 3, 12, 6, 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  function drawHazards(ctx, track, time) {
    const hazards = track.hazards;
    if (!hazards || hazards.length === 0) return;

    for (let i = 0; i < hazards.length; i++) {
      const h = hazards[i];
      const pulse = 0.68 + 0.32 * Math.sin(time * 4.5 + h.phase);
      const flash = h.hitFlash || 0;

      ctx.save();
      ctx.translate(h.x, h.y);
      ctx.rotate(h.angle);

      if (h.type === "barrier") {
        // Outer warning glow
        ctx.fillStyle = `rgba(251, 113, 133, ${(0.22 + flash * 0.35).toFixed(3)})`;
        drawRoundedRectPath(
          ctx,
          -h.halfLength - 3,
          -h.halfWidth - 2,
          (h.halfLength + 3) * 2,
          (h.halfWidth + 2) * 2,
          5
        );
        ctx.fill();

        // Barrier body frame
        ctx.fillStyle = "#2b0f1b";
        ctx.strokeStyle = flash > 0.1 ? "#ffffff" : "#fb7185";
        ctx.lineWidth = 1.6;
        drawRoundedRectPath(ctx, -h.halfLength, -h.halfWidth, h.halfLength * 2, h.halfWidth * 2, 3);
        ctx.fill();
        ctx.stroke();

        // Diagonal amber caution stripes
        ctx.fillStyle = `rgba(245, 158, 11, ${(0.78 * pulse).toFixed(3)})`;
        for (let sy = -h.halfWidth + 3; sy < h.halfWidth - 4; sy += 7) {
          ctx.fillRect(-h.halfLength + 2.5, sy, h.halfLength * 2 - 5, 3);
        }

        // Laser core bar
        ctx.strokeStyle = `rgba(254, 205, 211, ${(0.65 + 0.35 * pulse).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -h.halfWidth + 2);
        ctx.lineTo(0, h.halfWidth - 2);
        ctx.stroke();

        // Endcap emitter nodes
        ctx.fillStyle = "#fb7185";
        ctx.beginPath();
        ctx.arc(0, -h.halfWidth, 3, 0, Math.PI * 2);
        ctx.arc(0, h.halfWidth, 3, 0, Math.PI * 2);
        ctx.fill();

        // High-contrast X caution glyph (readable without color)
        ctx.strokeStyle = "#f8fafc";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-3.5, -3.5);
        ctx.lineTo(3.5, 3.5);
        ctx.moveTo(3.5, -3.5);
        ctx.lineTo(-3.5, 3.5);
        ctx.stroke();
      } else {
        // Slippery cryo-gel / oil patch
        ctx.fillStyle = `rgba(168, 85, 247, ${(0.28 + flash * 0.25).toFixed(3)})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, h.halfLength + 2, h.halfWidth + 2, 0, 0, Math.PI * 2);
        ctx.fill();

        const slickGrad = ctx.createLinearGradient(-h.halfLength, -h.halfWidth, h.halfLength, h.halfWidth);
        slickGrad.addColorStop(0, "rgba(126, 34, 206, 0.85)");
        slickGrad.addColorStop(0.55, "rgba(192, 132, 252, 0.72)");
        slickGrad.addColorStop(1, "rgba(56, 189, 248, 0.68)");

        ctx.fillStyle = slickGrad;
        ctx.strokeStyle = flash > 0.1 ? "#ffffff" : "rgba(216, 180, 254, 0.72)";
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.ellipse(-4, -1.5, h.halfLength * 0.75, h.halfWidth * 0.82, 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(6, 1.5, h.halfLength * 0.62, h.halfWidth * 0.72, -0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Shimmering double wavy slip lines (distinct pattern without color)
        ctx.strokeStyle = `rgba(243, 232, 255, ${(0.55 + 0.35 * pulse).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-11, -3);
        ctx.quadraticCurveTo(-4, -7, 2, -2);
        ctx.quadraticCurveTo(8, 3, 14, -2);
        ctx.moveTo(-10, 3);
        ctx.quadraticCurveTo(-3, -1, 3, 4);
        ctx.quadraticCurveTo(9, 8, 13, 3);
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  function drawLaneMarkerBadge(ctx, pos, anchorX, anchorY, text, arrowDir, color) {
    ctx.save();

    // Subtle leader line connecting marker badge to its lane rail
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.5;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(anchorX, anchorY);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    ctx.globalAlpha = 1;

    const badgeW = 72;
    const badgeH = 20;
    ctx.fillStyle = "rgba(8, 14, 28, 0.92)";
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    drawRoundedRectPath(ctx, pos.x - badgeW * 0.5, pos.y - badgeH * 0.5, badgeW, badgeH, 6);
    ctx.fill();
    ctx.stroke();

    // Directional triangle icon inside pill
    const iconX = pos.x - 23;
    const iconY = pos.y;
    ctx.fillStyle = color;
    ctx.beginPath();
    if (arrowDir < 0) {
      ctx.moveTo(iconX, iconY - 4);
      ctx.lineTo(iconX + 4, iconY + 3);
      ctx.lineTo(iconX - 4, iconY + 3);
    } else {
      ctx.moveTo(iconX, iconY + 4);
      ctx.lineTo(iconX + 4, iconY - 3);
      ctx.lineTo(iconX - 4, iconY - 3);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#e8f1ff";
    ctx.font = "800 10px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(text, pos.x - 14, pos.y + 0.5);

    ctx.restore();
  }

  function drawLaneMarkers(ctx, track) {
    const markers = track.laneMarkers;
    const hw = track.halfWidth;

    for (let i = 0; i < markers.length; i++) {
      const m = markers[i];
      const upperRailX = m.x + m.nx * hw;
      const upperRailY = m.y + m.ny * hw;
      const lowerRailX = m.x - m.nx * hw;
      const lowerRailY = m.y - m.ny * hw;

      drawLaneMarkerBadge(ctx, m.upperLabelPos, upperRailX, upperRailY, "UPPER", -1, "#38bdf8");
      drawLaneMarkerBadge(ctx, m.lowerLabelPos, lowerRailX, lowerRailY, "LOWER", 1, "#2dd4bf");
    }
  }

  function drawLaneLegend(ctx) {
    ctx.save();
    const x = 28;
    const y = 24;
    const w = 348;
    const h = 30;

    ctx.fillStyle = "rgba(8, 14, 28, 0.88)";
    ctx.strokeStyle = "rgba(56, 189, 248, 0.28)";
    ctx.lineWidth = 1.2;
    drawRoundedRectPath(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.font = "700 10px system-ui, -apple-system, sans-serif";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    // Upper lane swatch (triangle UP)
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.moveTo(x + 16, y + h * 0.5 - 4.5);
    ctx.lineTo(x + 20.5, y + h * 0.5 + 3.5);
    ctx.lineTo(x + 11.5, y + h * 0.5 + 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f1f5f9";
    ctx.fillText("UPPER LANE", x + 26, y + h * 0.5 + 0.5);

    // Lower lane swatch (triangle DOWN)
    ctx.fillStyle = "#2dd4bf";
    ctx.beginPath();
    ctx.moveTo(x + 122, y + h * 0.5 + 4.5);
    ctx.lineTo(x + 126.5, y + h * 0.5 - 3.5);
    ctx.lineTo(x + 117.5, y + h * 0.5 - 3.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#f1f5f9";
    ctx.fillText("LOWER LANE", x + 132, y + h * 0.5 + 0.5);

    // Switch link diamond icon
    const lx = x + 236;
    const ly = y + h * 0.5;
    ctx.strokeStyle = "#f8fafc";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(lx, ly - 5);
    ctx.lineTo(lx + 5, ly);
    ctx.lineTo(lx, ly + 5);
    ctx.lineTo(lx - 5, ly);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = "#cbd5e1";
    ctx.fillText("SWITCH LINK", x + 247, y + h * 0.5 + 0.5);

    ctx.restore();
  }

  function drawGate(ctx, gate, halfWidth, label, accentColor, time) {
    ctx.save();
    ctx.translate(gate.x, gate.y);
    ctx.rotate(gate.angle);

    const squares = 8;
    const cellH = (halfWidth * 2) / squares;
    const stripW = 12;
    for (let r = 0; r < squares; r++) {
      for (let c = 0; c < 2; c++) {
        const isLight = (r + c) % 2 === 0;
        ctx.fillStyle = isLight ? "rgba(241, 245, 249, 0.9)" : "rgba(15, 23, 42, 0.95)";
        ctx.fillRect(-stripW * 0.5 + c * (stripW * 0.5), -halfWidth + r * cellH, stripW * 0.5, cellH);
      }
    }

    const pulse = 0.72 + 0.28 * Math.sin(time * 3);
    const pylonOffset = halfWidth + 10;

    // Subtle laser gantry beam spanning between gate pylons
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = 0.24 * pulse;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -pylonOffset);
    ctx.lineTo(0, pylonOffset);
    ctx.stroke();
    ctx.globalAlpha = 1;

    for (const dir of [-1, 1]) {
      ctx.fillStyle = "#16243d";
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 2;
      drawRoundedRectPath(ctx, -7, dir * pylonOffset - 7, 14, 14, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = accentColor;
      ctx.globalAlpha = pulse;
      ctx.beginPath();
      ctx.arc(0, dir * pylonOffset, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.rotate(-gate.angle);
    const badgeW = 62;
    const badgeH = 20;
    const badgeY = -halfWidth - 30;
    ctx.fillStyle = "rgba(8, 14, 28, 0.92)";
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.5;
    drawRoundedRectPath(ctx, -badgeW * 0.5, badgeY - badgeH * 0.5, badgeW, badgeH, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e8f1ff";
    ctx.font = "800 10px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 0, badgeY + 0.5);

    ctx.restore();
  }

  function drawStageFrame(ctx, width, height) {
    ctx.save();
    ctx.strokeStyle = "rgba(45, 212, 191, 0.36)";
    ctx.lineWidth = 2;
    const inset = 18;
    const arm = 22;

    const corners = [
      [inset, inset, 1, 1],
      [width - inset, inset, -1, 1],
      [inset, height - inset, 1, -1],
      [width - inset, height - inset, -1, -1]
    ];

    for (const [x, y, sx, sy] of corners) {
      ctx.beginPath();
      ctx.moveTo(x, y + sy * arm);
      ctx.lineTo(x, y);
      ctx.lineTo(x + sx * arm, y);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMotionStreaks(ctx, vehicle) {
    const streaks = vehicle.motionStreaks;
    if (!streaks || streaks.length === 0) return;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineWidth = 1.8;
    for (let i = 0; i < streaks.length; i++) {
      const st = streaks[i];
      const alpha = Math.max(0, st.life / st.maxLife) * 0.52;
      const rgb = st.gravity === "UP" ? "56, 189, 248" : "45, 212, 191";
      ctx.strokeStyle = `rgba(${rgb}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(st.x + st.dx, st.y + st.dy);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWheelPod(ctx, x, y, steerAngle, wheelPhase = 0) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(steerAngle);
    ctx.fillStyle = "#0b1120";
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1;
    drawRoundedRectPath(ctx, -3.5, -1.8, 7, 3.6, 1.2);
    ctx.fill();
    ctx.stroke();

    const treadX = (((wheelPhase % 4) + 4) % 4) - 2;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.65)";
    ctx.beginPath();
    ctx.moveTo(treadX, -1.2);
    ctx.lineTo(treadX, 1.2);
    ctx.stroke();
    ctx.restore();
  }

  function drawCornerMarks(ctx, vehicle) {
    const marks = vehicle.cornerMarks;
    if (!marks || marks.length === 0) return;

    ctx.save();
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";

    for (let i = 1; i < marks.length; i++) {
      const prev = marks[i - 1];
      const curr = marks[i];
      const gapSq = (curr.x1 - prev.x1) ** 2 + (curr.y1 - prev.y1) ** 2;
      if (gapSq > 400) continue;

      const alpha = Math.min(prev.alpha, curr.alpha);
      ctx.strokeStyle = curr.isApex
        ? `rgba(45, 212, 191, ${(alpha * 0.65).toFixed(3)})`
        : `rgba(245, 158, 11, ${(alpha * 0.65).toFixed(3)})`;

      ctx.beginPath();
      ctx.moveTo(prev.x1, prev.y1);
      ctx.lineTo(curr.x1, curr.y1);
      ctx.moveTo(prev.x2, prev.y2);
      ctx.lineTo(curr.x2, curr.y2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawUpcomingCornerApexHint(ctx, track, vehicle, time) {
    if (!vehicle || vehicle.isOffTrack || !vehicle.recommendedGravity) return;

    const activeSeg =
      track.segments && vehicle.activeSegmentId
        ? track.segments[vehicle.activeSegmentId]
        : null;
    const samples = activeSeg ? activeSeg.samples : track.samples;
    const startIdx = Math.max(0, vehicle.sampleIndex);
    const endIdx = Math.min(samples.length - 1, startIdx + 12);
    if (endIdx - startIdx < 3) return;

    const insideSign = vehicle.recommendedGravity === "UP" ? 1 : -1;
    const laneOffset = track.lanes.centerOffset * insideSign;
    const pulse = 0.45 + 0.35 * Math.sin(time * 8);
    const color = vehicle.recommendedGravity === "UP" ? "56, 189, 248" : "45, 212, 191";

    ctx.save();
    ctx.strokeStyle = `rgba(${color}, ${pulse.toFixed(3)})`;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    for (let i = startIdx; i <= endIdx; i++) {
      const s = samples[i];
      const px = s.x + s.nx * laneOffset;
      const py = s.y + s.ny * laneOffset;
      if (i === startIdx) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawFlipTrail(ctx, vehicle) {
    const trail = vehicle.flipTrail;
    if (!trail || trail.length === 0) return;

    ctx.save();
    for (let i = 0; i < trail.length; i++) {
      const pt = trail[i];
      const color = pt.gravity === "UP" ? "56, 189, 248" : "45, 212, 191";
      ctx.fillStyle = `rgba(${color}, ${(pt.alpha * 0.45).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4.5 + pt.alpha * 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBoundaryFeedback(ctx, vehicle, time) {
    ctx.save();

    if (vehicle.impactRipples && vehicle.impactRipples.length > 0) {
      for (let i = 0; i < vehicle.impactRipples.length; i++) {
        const rp = vehicle.impactRipples[i];
        const progress = 1 - Math.max(0, rp.life / rp.maxLife);
        const radius = rp.radius + (rp.maxRadius - rp.radius) * progress;
        const alpha = (1 - progress) * 0.8;
        ctx.strokeStyle = rp.color || "#fb7185";
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 2.4 * (1 - progress * 0.5);
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    if (vehicle.boundaryFlashTimer > 0 && vehicle.lastBoundaryPos) {
      const flashAlpha = Math.min(1, vehicle.boundaryFlashTimer / 0.42);
      const radius = 10 + (1 - flashAlpha) * 22;
      ctx.strokeStyle = `rgba(251, 113, 133, ${(flashAlpha * 0.85).toFixed(3)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(vehicle.lastBoundaryPos.x, vehicle.lastBoundaryPos.y, radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (vehicle.sparks && vehicle.sparks.length > 0) {
      for (let i = 0; i < vehicle.sparks.length; i++) {
        const sp = vehicle.sparks[i];
        const alpha = Math.max(0, sp.life / sp.maxLife);
        ctx.fillStyle = sp.color || "#fbbf24";
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    if (vehicle.isOffTrack && vehicle.nearestTrackPos) {
      const pulse = 0.55 + 0.45 * Math.sin(time * 9);
      const target = vehicle.nearestTrackPos;

      // Dashed recovery guide line back to the nearest point on the track
      ctx.strokeStyle = `rgba(251, 113, 133, ${(0.5 + 0.3 * pulse).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(vehicle.x, vehicle.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Target beacon dot on the track centerline
      ctx.fillStyle = "#2dd4bf";
      ctx.beginPath();
      ctx.arc(target.x, target.y, 4.5, 0, Math.PI * 2);
      ctx.fill();

      // Caution pulse ring around the off-track vehicle
      ctx.strokeStyle = `rgba(251, 113, 133, ${(0.55 + 0.35 * pulse).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(vehicle.x, vehicle.y, 19 + pulse * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawVehicle(ctx, vehicle, time) {
    drawCornerMarks(ctx, vehicle);
    drawMotionStreaks(ctx, vehicle);
    drawFlipTrail(ctx, vehicle);
    drawBoundaryFeedback(ctx, vehicle, time);

    const polarityAccent = vehicle.isOffTrack
      ? "#fb7185"
      : vehicle.slipTimer > 0
        ? "#c084fc"
        : vehicle.gravity === "UP"
          ? "#38bdf8"
          : "#2dd4bf";
    const speedRatio = Math.min(1, Math.abs(vehicle.speed) / 240);
    const switchArc = vehicle.isSwitching ? Math.sin(Math.PI * vehicle.switchProgress) : 0;
    const bobOffset = Math.sin((vehicle.wheelPhase || 0) * 0.65) * 0.45 * speedRatio;
    const hopScale = 1 + 0.24 * switchArc;
    const leanShift = (vehicle.cornerLean || 0) * 1.8;
    const invulnBlink =
      vehicle.hazardInvulnTimer > 0 && Math.floor(vehicle.hazardInvulnTimer * 18) % 2 === 1;

    ctx.save();
    ctx.translate(vehicle.x, vehicle.y + bobOffset);
    ctx.rotate(vehicle.angle + (vehicle.cornerLean || 0) * 0.08);
    ctx.scale(hopScale, hopScale);
    if (invulnBlink) {
      ctx.globalAlpha = 0.65;
    }

    // Cornering grip / drift energy arc around chassis during turns
    if (!vehicle.isOffTrack && (vehicle.cornerState === "APEX" || vehicle.cornerState === "DRIFT")) {
      const isApex = vehicle.cornerState === "APEX";
      const arcColor = isApex ? "#2dd4bf" : "#f59e0b";
      const insideSide = vehicle.cornerDir >= 0 ? 1 : -1;
      const flankSide = isApex ? insideSide : -insideSide;
      const startAngle = flankSide < 0 ? -Math.PI * 0.85 : Math.PI * 0.15;
      const endAngle = flankSide < 0 ? -Math.PI * 0.15 : Math.PI * 0.85;
      ctx.save();
      ctx.strokeStyle = arcColor;
      ctx.globalAlpha = Math.min(0.85, 0.35 + (vehicle.cornerLoad || 0) * 0.45);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, flankSide * 2, isApex ? 16 : 17, startAngle, endAngle);
      ctx.stroke();
      ctx.restore();
    }

    // Subtle ground shadow (offsets slightly during gravity switch arc)
    ctx.fillStyle = `rgba(2, 6, 14, ${(0.58 - switchArc * 0.2).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(-1, 2 + switchArc * 3.5 + leanShift * 0.4, 16, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle magnetic hover underglow
    ctx.fillStyle = polarityAccent;
    ctx.globalAlpha = 0.2 + speedRatio * 0.14 + switchArc * 0.24;
    ctx.beginPath();
    ctx.ellipse(0, 0, 17, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    if (vehicle.isSwitching) {
      ctx.strokeStyle = polarityAccent;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.85 * switchArc;
      ctx.beginPath();
      ctx.ellipse(0, 0, 19, 12.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Headlight cones
    const beamAlpha = 0.08 + speedRatio * 0.09;
    const beamGrad = ctx.createLinearGradient(12, 0, 48, 0);
    beamGrad.addColorStop(0, `rgba(224, 242, 254, ${beamAlpha.toFixed(3)})`);
    beamGrad.addColorStop(1, "rgba(224, 242, 254, 0)");
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(12, -4);
    ctx.lineTo(48, -12);
    ctx.lineTo(48, 12);
    ctx.lineTo(12, 4);
    ctx.closePath();
    ctx.fill();

    // Rear thruster flames when accelerating or cruising fast
    if (vehicle.isAccelerating || vehicle.speed > 35) {
      const flicker = 0.8 + 0.25 * Math.sin(vehicle.exhaustPulse * 2.2 + time * 20);
      const flameLen = (vehicle.isAccelerating ? 11 + speedRatio * 7 : 4 + speedRatio * 5) * flicker;
      for (const nozzleY of [-3.2, 3.2]) {
        const flameGrad = ctx.createLinearGradient(-13, nozzleY, -13 - flameLen, nozzleY);
        flameGrad.addColorStop(0, "#f8fafc");
        flameGrad.addColorStop(0.4, polarityAccent);
        flameGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = flameGrad;
        ctx.beginPath();
        ctx.moveTo(-13, nozzleY - 2);
        ctx.lineTo(-13 - flameLen, nozzleY);
        ctx.lineTo(-13, nozzleY + 2);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Four wheels / magnetic pods (front pair steers visually)
    const steerVis = vehicle.steerInput * 0.36;
    const wheelPhase = vehicle.wheelPhase || 0;
    drawWheelPod(ctx, 7.5, -7.2, steerVis, wheelPhase);
    drawWheelPod(ctx, 7.5, 7.2, steerVis, wheelPhase);
    drawWheelPod(ctx, -8, -7.4, 0, wheelPhase);
    drawWheelPod(ctx, -8, 7.4, 0, wheelPhase);

    // Sculpted aerodynamic vehicle body
    const bodyGrad = ctx.createLinearGradient(-14, -8, 14, 8);
    bodyGrad.addColorStop(0, "#475569");
    bodyGrad.addColorStop(0.45, "#e2e8f0");
    bodyGrad.addColorStop(1, "#cbd5e1");

    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = vehicle.isOffTrack
      ? "#fb7185"
      : vehicle.isWallContact
        ? "#f59e0b"
        : "#0f172a";
    ctx.lineWidth = vehicle.isOffTrack || vehicle.isWallContact ? 1.8 : 1.2;
    ctx.beginPath();
    ctx.moveTo(14.5, 0);
    ctx.lineTo(9.5, -5.2);
    ctx.lineTo(1.5, -6.8);
    ctx.lineTo(-10.5, -6.5);
    ctx.lineTo(-13.5, -4.4);
    ctx.lineTo(-13.5, 4.4);
    ctx.lineTo(-10.5, 6.5);
    ctx.lineTo(1.5, 6.8);
    ctx.lineTo(9.5, 5.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Racing center stripe
    ctx.fillStyle = polarityAccent;
    ctx.beginPath();
    ctx.moveTo(12.5, 0);
    ctx.lineTo(4, -2);
    ctx.lineTo(-10, -1.6);
    ctx.lineTo(-10, 1.6);
    ctx.lineTo(4, 2);
    ctx.closePath();
    ctx.fill();

    // Rear spoiler wing + accent endplates
    ctx.fillStyle = "#1e293b";
    ctx.strokeStyle = polarityAccent;
    ctx.lineWidth = 1;
    drawRoundedRectPath(ctx, -14.2, -7.5, 3.6, 15, 1.2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = polarityAccent;
    ctx.fillRect(-14.2, -7.8, 3.6, 1.6);
    ctx.fillRect(-14.2, 6.2, 3.6, 1.6);

    // Subtle side-pod specular edge highlights
    ctx.strokeStyle = "rgba(248, 250, 252, 0.35)";
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(9, -4.4);
    ctx.lineTo(-9, -5.6);
    ctx.moveTo(9, 4.4);
    ctx.lineTo(-9, 5.6);
    ctx.stroke();

    // Tinted glass cockpit canopy
    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.ellipse(0.5, 0, 5.8, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(186, 230, 253, 0.75)";
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(1.2, -0.5, 3.5, -Math.PI * 0.85, -Math.PI * 0.15);
    ctx.stroke();

    // High-contrast polarity arrow on hood (UP = ▲ pointing -Y, DOWN = ▼ pointing +Y)
    const dirY = vehicle.gravity === "UP" ? -1 : 1;
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.moveTo(8.5, dirY * 2.5);
    ctx.lineTo(6.5, -dirY * 1.4);
    ctx.lineTo(10.5, -dirY * 1.4);
    ctx.closePath();
    ctx.fill();

    // Front headlights
    ctx.fillStyle = "#f8fafc";
    ctx.fillRect(10.8, -4.2, 2.2, 1.6);
    ctx.fillRect(10.8, 2.6, 2.2, 1.6);

    // Rear brake / tail lights
    ctx.fillStyle = vehicle.isBraking ? "#fb7185" : "rgba(251, 113, 133, 0.55)";
    ctx.fillRect(-13.8, -4.6, 1.8, 2.2);
    ctx.fillRect(-13.8, 2.4, 1.8, 2.2);

    if (vehicle.isBraking) {
      ctx.fillStyle = "rgba(251, 113, 133, 0.35)";
      ctx.beginPath();
      ctx.arc(-14, -3.5, 4.2, 0, Math.PI * 2);
      ctx.arc(-14, 3.5, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function renderScene(ctx, track, time = 0, vehicle = null) {
    const hasShake = vehicle && vehicle.screenShakeTimer > 0 && vehicle.screenShakePower > 0;
    let shakeX = 0;
    let shakeY = 0;
    if (hasShake) {
      const decay = Math.min(1, vehicle.screenShakeTimer / 0.22);
      const amp = vehicle.screenShakePower * decay;
      shakeX = Math.sin(time * 78) * amp;
      shakeY = Math.cos(time * 94) * amp;
    }

    drawBackdrop(ctx, track, time);

    ctx.save();
    if (hasShake) {
      ctx.translate(shakeX, shakeY);
    }
    drawSkylineAndArenaFloor(ctx, track, time);
    drawSupportPylons(ctx, track, time);
    drawWindingTrackAndLanes(ctx, track, vehicle, time);
    drawSplitAndRejoinMarkers(ctx, track, vehicle, time);
    drawConnectionPoints(ctx, track, time);
    drawHazards(ctx, track, time);
    if (vehicle) {
      drawUpcomingCornerApexHint(ctx, track, vehicle, time);
    }
    drawLaneMarkers(ctx, track);
    drawCornerBeacons(ctx, track, time);
    drawGate(ctx, track.startGate, track.halfWidth, "START", "#38bdf8", time);
    drawGate(ctx, track.finishGate, track.halfWidth, "FINISH", "#2dd4bf", time);
    if (vehicle) {
      drawVehicle(ctx, vehicle, time);
    }
    ctx.restore();

    drawStageFrame(ctx, track.width, track.height);
    drawLaneLegend(ctx);
  }

  GravTrack.Renderer = {
    renderScene
  };
})();
