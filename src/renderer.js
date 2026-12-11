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

    // Deep night-circuit radial background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, "#050912");
    bgGrad.addColorStop(0.55, "#0a1324");
    bgGrad.addColorStop(1, "#060b15");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle atmospheric glows behind the racing arena
    const glowA = ctx.createRadialGradient(w * 0.45, h * 0.28, 30, w * 0.45, h * 0.28, w * 0.52);
    glowA.addColorStop(0, "rgba(56, 189, 248, 0.11)");
    glowA.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = glowA;
    ctx.fillRect(0, 0, w, h);

    const glowB = ctx.createRadialGradient(w * 0.78, h * 0.72, 20, w * 0.78, h * 0.72, w * 0.45);
    glowB.addColorStop(0, "rgba(45, 212, 191, 0.08)");
    glowB.addColorStop(1, "rgba(45, 212, 191, 0)");
    ctx.fillStyle = glowB;
    ctx.fillRect(0, 0, w, h);

    // Seeded starfield
    const stars = track.scenery.stars;
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      const twinkle = 0.7 + 0.3 * Math.sin(time * 1.4 + star.phase);
      ctx.fillStyle = `rgba(219, 234, 254, ${(star.alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle arena telemetry grid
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

    // Distant silhouette towers
    const skyline = track.scenery.skyline;
    for (let i = 0; i < skyline.length; i++) {
      const b = skyline[i];
      const topY = horizonY - b.height;

      ctx.fillStyle = "rgba(11, 19, 36, 0.85)";
      ctx.fillRect(b.x, topY, b.width, b.height + 10);

      ctx.strokeStyle = "rgba(56, 189, 248, 0.09)";
      ctx.lineWidth = 1;
      ctx.strokeRect(b.x + 0.5, topY + 0.5, b.width - 1, b.height + 9);

      // Subtle window strips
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

    // Lower arena deck floor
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

    // Perspective deck grid lines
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
      // Anchor support column extending downward from the track ribbon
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

      // Thin glowing energy core inside pylon
      const pulse = 0.22 + 0.16 * Math.sin(time * 2 + p.beaconPhase);
      ctx.strokeStyle = `rgba(45, 212, 191, ${pulse.toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(p.x, colTopY + 12);
      ctx.lineTo(p.x, floorY - 8);
      ctx.stroke();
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

      // Post backing
      ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
      ctx.strokeStyle = "rgba(245, 158, 11, 0.65)";
      ctx.lineWidth = 1.5;
      drawRoundedRectPath(ctx, -10, -7, 20, 14, 4);
      ctx.fill();
      ctx.stroke();

      // Warning chevron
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

  function drawWindingTrack(ctx, track) {
    const samples = track.samples;
    const hw = track.halfWidth;
    const cw = track.casingWidth;

    ctx.save();

    // 1. Soft drop shadow and magnetic field underglow
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    tracePolyline(ctx, samples);
    ctx.strokeStyle = "rgba(2, 6, 14, 0.72)";
    ctx.lineWidth = (hw + cw) * 2 + 16;
    ctx.stroke();

    ctx.strokeStyle = "rgba(56, 189, 248, 0.11)";
    ctx.lineWidth = (hw + cw) * 2 + 28;
    ctx.stroke();

    // 2. Outer structural track casing
    traceRibbon(ctx, samples, hw + cw);
    ctx.fillStyle = "#16243d";
    ctx.fill();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.25)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 3. Main track surface bed
    traceRibbon(ctx, samples, hw);
    ctx.fillStyle = "#0b1323";
    ctx.fill();

    // Inner track lane shading band
    traceRibbon(ctx, samples, hw * 0.56);
    ctx.fillStyle = "rgba(22, 36, 63, 0.48)";
    ctx.fill();

    // 4. Outer corner kerbs on tight turns
    const kerbThreshold = 0.0055;
    for (let i = 0; i < samples.length - 1; i++) {
      const a = samples[i];
      const b = samples[i + 1];
      if (Math.abs(a.curvature) < kerbThreshold) continue;

      const side = a.curvature > 0 ? 1 : -1;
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

    // 5. Crisp track border rails
    const upperPts = samples.map((s) => s.upper);
    const lowerPts = samples.map((s) => s.lower);

    ctx.lineWidth = 3;
    ctx.strokeStyle = "#38bdf8";
    ctx.beginPath();
    tracePolyline(ctx, upperPts);
    ctx.stroke();

    ctx.strokeStyle = "#2dd4bf";
    ctx.beginPath();
    tracePolyline(ctx, lowerPts);
    ctx.stroke();

    // 6. Dashed centerline & directional chevrons
    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 14]);
    ctx.beginPath();
    tracePolyline(ctx, samples);
    ctx.stroke();
    ctx.restore();

    // Directional flow chevrons every ~160px along track
    for (let i = 18; i < samples.length - 16; i += 20) {
      const s = samples[i];
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.34)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6, -7);
      ctx.lineTo(3, 0);
      ctx.lineTo(-6, 7);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawGate(ctx, gate, halfWidth, label, accentColor, time) {
    ctx.save();
    ctx.translate(gate.x, gate.y);
    ctx.rotate(gate.angle);

    // Checkered line across track corridor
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

    // Twin glowing gantry pylons outside rails
    const pulse = 0.72 + 0.28 * Math.sin(time * 3);
    const pylonOffset = halfWidth + 10;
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

    // Gate label badge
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

  function renderScene(ctx, track, time = 0) {
    drawBackdrop(ctx, track, time);
    drawSkylineAndArenaFloor(ctx, track, time);
    drawSupportPylons(ctx, track, time);
    drawWindingTrack(ctx, track);
    drawCornerBeacons(ctx, track, time);
    drawGate(ctx, track.startGate, track.halfWidth, "START", "#38bdf8", time);
    drawGate(ctx, track.finishGate, track.halfWidth, "FINISH", "#2dd4bf", time);
    drawStageFrame(ctx, track.width, track.height);
  }

  GravTrack.Renderer = {
    renderScene
  };
})();
