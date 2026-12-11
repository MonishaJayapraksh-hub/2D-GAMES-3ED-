(() => {
  "use strict";

  const GravTrack = (window.GravTrack = window.GravTrack || {});

  const TRACK_HALF_WIDTH = 44;
  const TRACK_CASING_WIDTH = 10;
  const LANE_INNER_OFFSET = 13;
  const LANE_OUTER_OFFSET = 41;
  const LANE_CENTER_OFFSET = (LANE_INNER_OFFSET + LANE_OUTER_OFFSET) * 0.5;
  const SAMPLE_STEP = 8;

  const CONTROL_POINTS = [
    { x: 92, y: 585 },
    { x: 245, y: 585 },
    { x: 415, y: 560 },
    { x: 515, y: 465 },
    { x: 445, y: 335 },
    { x: 290, y: 290 },
    { x: 175, y: 205 },
    { x: 290, y: 120 },
    { x: 500, y: 125 },
    { x: 725, y: 135 },
    { x: 935, y: 125 },
    { x: 1070, y: 225 },
    { x: 975, y: 345 },
    { x: 795, y: 375 },
    { x: 695, y: 485 },
    { x: 835, y: 585 },
    { x: 1085, y: 585 }
  ];

  const CONNECTION_FRACTIONS = [0.12, 0.25, 0.37, 0.46, 0.61, 0.73, 0.86];
  const LANE_MARKER_FRACTIONS = [0.055, 0.54, 0.925];

  function createSeededRandom(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function knotDist(a, b, alpha) {
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    return Math.max(1e-4, Math.pow(d, alpha));
  }

  function lerpPoint(p0, p1, t) {
    return {
      x: p0.x + (p1.x - p0.x) * t,
      y: p0.y + (p1.y - p0.y) * t
    };
  }

  function evalCentripetalCatmullRom(p0, p1, p2, p3, u) {
    const alpha = 0.5;
    const t0 = 0;
    const t1 = t0 + knotDist(p0, p1, alpha);
    const t2 = t1 + knotDist(p1, p2, alpha);
    const t3 = t2 + knotDist(p2, p3, alpha);
    const t = t1 + (t2 - t1) * u;

    const a1 = lerpPoint(p0, p1, (t - t0) / (t1 - t0));
    const a2 = lerpPoint(p1, p2, (t - t1) / (t2 - t1));
    const a3 = lerpPoint(p2, p3, (t - t2) / (t3 - t2));

    const b1 = lerpPoint(a1, a2, (t - t0) / (t2 - t0));
    const b2 = lerpPoint(a2, a3, (t - t1) / (t3 - t1));

    return lerpPoint(b1, b2, (t - t1) / (t2 - t1));
  }

  function wrapAngle(angle) {
    let a = angle;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function buildDenseSpline(points, subdivisionsPerSegment) {
    const n = points.length;
    const startGhost = {
      x: 2 * points[0].x - points[1].x,
      y: 2 * points[0].y - points[1].y
    };
    const endGhost = {
      x: 2 * points[n - 1].x - points[n - 2].x,
      y: 2 * points[n - 1].y - points[n - 2].y
    };

    const padded = [startGhost, ...points, endGhost];
    const dense = [];

    for (let i = 1; i < padded.length - 2; i++) {
      const p0 = padded[i - 1];
      const p1 = padded[i];
      const p2 = padded[i + 1];
      const p3 = padded[i + 2];

      const steps = i === padded.length - 3 ? subdivisionsPerSegment + 1 : subdivisionsPerSegment;
      for (let s = 0; s < steps; s++) {
        const u = s / subdivisionsPerSegment;
        dense.push(evalCentripetalCatmullRom(p0, p1, p2, p3, Math.min(1, u)));
      }
    }

    return dense;
  }

  function resampleUniformly(dense, stepLength) {
    const cumLengths = [0];
    let total = 0;

    for (let i = 1; i < dense.length; i++) {
      total += Math.hypot(dense[i].x - dense[i - 1].x, dense[i].y - dense[i - 1].y);
      cumLengths.push(total);
    }

    const count = Math.max(20, Math.round(total / stepLength));
    const samples = [];
    let cursor = 0;

    for (let i = 0; i <= count; i++) {
      const targetS = (i / count) * total;
      while (cursor < cumLengths.length - 2 && cumLengths[cursor + 1] < targetS) {
        cursor++;
      }

      const segStart = cumLengths[cursor];
      const segEnd = cumLengths[cursor + 1];
      const span = Math.max(1e-6, segEnd - segStart);
      const frac = Math.max(0, Math.min(1, (targetS - segStart) / span));
      const pt = lerpPoint(dense[cursor], dense[cursor + 1], frac);

      samples.push({
        x: pt.x,
        y: pt.y,
        s: targetS,
        t: i / count
      });
    }

    return { samples, totalLength: total };
  }

  function enrichTrackSamples(samples, halfWidth) {
    const count = samples.length;

    for (let i = 0; i < count; i++) {
      const prev = samples[Math.max(0, i - 1)];
      const next = samples[Math.min(count - 1, i + 1)];
      const dx = next.x - prev.x;
      const dy = next.y - prev.y;
      const len = Math.max(1e-6, Math.hypot(dx, dy));

      const tx = dx / len;
      const ty = dy / len;
      // Normal (+nx, +ny) points toward Upper Lane; (-nx, -ny) points toward Lower Lane
      const nx = ty;
      const ny = -tx;

      let curvature = 0;
      if (i > 0 && i < count - 1) {
        const a0 = Math.atan2(samples[i].y - prev.y, samples[i].x - prev.x);
        const a1 = Math.atan2(next.y - samples[i].y, next.x - samples[i].x);
        const segLen = Math.max(1e-4, samples[i + 1].s - samples[i].s);
        curvature = wrapAngle(a1 - a0) / segLen;
      }

      samples[i].tx = tx;
      samples[i].ty = ty;
      samples[i].nx = nx;
      samples[i].ny = ny;
      samples[i].angle = Math.atan2(ty, tx);
      samples[i].curvature = curvature;
      samples[i].upper = {
        x: samples[i].x + nx * halfWidth,
        y: samples[i].y + ny * halfWidth
      };
      samples[i].lower = {
        x: samples[i].x - nx * halfWidth,
        y: samples[i].y - ny * halfWidth
      };
      samples[i].upperCenter = {
        x: samples[i].x + nx * LANE_CENTER_OFFSET,
        y: samples[i].y + ny * LANE_CENTER_OFFSET
      };
      samples[i].lowerCenter = {
        x: samples[i].x - nx * LANE_CENTER_OFFSET,
        y: samples[i].y - ny * LANE_CENTER_OFFSET
      };
    }

    return samples;
  }

  function findSampleIndexByFraction(samples, tFraction) {
    const clamped = Math.max(0, Math.min(1, tFraction));
    return Math.min(samples.length - 2, Math.max(1, Math.round(clamped * (samples.length - 1))));
  }

  function buildLaneFeatures(samples) {
    const connectionPoints = CONNECTION_FRACTIONS.map((frac, idx) => {
      const sampleIndex = findSampleIndexByFraction(samples, frac);
      const sp = samples[sampleIndex];
      return {
        id: `link-${idx + 1}`,
        label: `S${idx + 1}`,
        sampleIndex,
        s: sp.s,
        t: sp.t,
        x: sp.x,
        y: sp.y,
        tx: sp.tx,
        ty: sp.ty,
        nx: sp.nx,
        ny: sp.ny,
        angle: sp.angle,
        width: 34,
        upperAnchor: { ...sp.upperCenter },
        lowerAnchor: { ...sp.lowerCenter },
        phase: idx * 0.85
      };
    });

    const laneMarkers = LANE_MARKER_FRACTIONS.map((frac, idx) => {
      const sampleIndex = findSampleIndexByFraction(samples, frac);
      const sp = samples[sampleIndex];
      return {
        id: `lane-marker-${idx + 1}`,
        sampleIndex,
        x: sp.x,
        y: sp.y,
        nx: sp.nx,
        ny: sp.ny,
        angle: sp.angle,
        upperLabelPos: {
          x: sp.x + sp.nx * (TRACK_HALF_WIDTH + 24),
          y: sp.y + sp.ny * (TRACK_HALF_WIDTH + 24)
        },
        lowerLabelPos: {
          x: sp.x - sp.nx * (TRACK_HALF_WIDTH + 24),
          y: sp.y - sp.ny * (TRACK_HALF_WIDTH + 24)
        }
      };
    });

    return {
      connectionPoints,
      laneMarkers
    };
  }

  function buildScenery(samples, width, height) {
    const rand = createSeededRandom(42077);

    // Distant starfield / ambient light specks
    const stars = [];
    for (let i = 0; i < 85; i++) {
      stars.push({
        x: rand() * width,
        y: rand() * (height * 0.72),
        radius: 0.7 + rand() * 1.4,
        alpha: 0.18 + rand() * 0.45,
        phase: rand() * Math.PI * 2
      });
    }

    // Background skyline silhouettes (dark futuristic circuit towers)
    const skyline = [];
    let sx = -10;
    while (sx < width + 20) {
      const bw = 38 + Math.floor(rand() * 54);
      const bh = 65 + Math.floor(rand() * 115);
      const hasSpire = rand() > 0.55;
      skyline.push({
        x: sx,
        width: bw,
        height: bh,
        hasSpire,
        spireHeight: hasSpire ? 18 + Math.floor(rand() * 28) : 0,
        beaconOffset: rand() * Math.PI * 2,
        windowRows: 2 + Math.floor(rand() * 4)
      });
      sx += bw + 10 + Math.floor(rand() * 18);
    }

    // Structural support pylons anchored at regular intervals along the winding ribbon
    const pylons = [];
    for (let i = 16; i < samples.length - 14; i += 28) {
      const sp = samples[i];
      pylons.push({
        x: sp.x,
        y: sp.y,
        nx: sp.nx,
        ny: sp.ny,
        angle: sp.angle,
        beaconPhase: i * 0.25
      });
    }

    // Corner warning beacons where curvature exceeds threshold (placed on outside of turn)
    const cornerBeacons = [];
    let lastBeaconIdx = -24;
    for (let i = 8; i < samples.length - 8; i++) {
      if (Math.abs(samples[i].curvature) > 0.0085 && i - lastBeaconIdx >= 24) {
        const sp = samples[i];
        const outsideSide = sp.curvature > 0 ? 1 : -1;
        cornerBeacons.push({
          x: sp.x + sp.nx * outsideSide * (TRACK_HALF_WIDTH + 22),
          y: sp.y + sp.ny * outsideSide * (TRACK_HALF_WIDTH + 22),
          angle: sp.angle,
          side: outsideSide,
          phase: i * 0.4
        });
        lastBeaconIdx = i;
      }
    }

    return {
      stars,
      skyline,
      pylons,
      cornerBeacons
    };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function projectToSegmentRange(samples, x, y, startIdx, endIdx) {
    let bestDistSq = Infinity;
    let bestResult = null;

    for (let i = startIdx; i <= endIdx; i++) {
      const a = samples[i];
      const b = samples[i + 1];
      const segDx = b.x - a.x;
      const segDy = b.y - a.y;
      const lenSq = segDx * segDx + segDy * segDy;
      const u = lenSq > 1e-6 ? clamp(((x - a.x) * segDx + (y - a.y) * segDy) / lenSq, 0, 1) : 0;

      const px = a.x + segDx * u;
      const py = a.y + segDy * u;
      const dx = x - px;
      const dy = y - py;
      const distSq = dx * dx + dy * dy;

      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        const txRaw = a.tx + (b.tx - a.tx) * u;
        const tyRaw = a.ty + (b.ty - a.ty) * u;
        const tLen = Math.max(1e-6, Math.hypot(txRaw, tyRaw));
        const tx = txRaw / tLen;
        const ty = tyRaw / tLen;
        const nx = ty;
        const ny = -tx;

        bestResult = {
          sampleIndex: i,
          u,
          x: px,
          y: py,
          tx,
          ty,
          nx,
          ny,
          angle: Math.atan2(ty, tx),
          s: a.s + (b.s - a.s) * u,
          t: a.t + (b.t - a.t) * u,
          curvature: a.curvature + (b.curvature - a.curvature) * u,
          lateral: dx * nx + dy * ny,
          distSq
        };
      }
    }

    return bestResult;
  }

  function projectPoint(track, x, y, hintIndex = null) {
    const samples = track.samples;
    const maxSeg = samples.length - 2;

    if (hintIndex !== null && hintIndex >= 0 && hintIndex <= maxSeg) {
      const start = Math.max(0, hintIndex - 16);
      const end = Math.min(maxSeg, hintIndex + 16);
      const local = projectToSegmentRange(samples, x, y, start, end);
      const maxLocalDist = track.halfWidth + 28;
      if (local && local.distSq <= maxLocalDist * maxLocalDist) {
        return local;
      }
    }

    return projectToSegmentRange(samples, x, y, 0, maxSeg);
  }

  function createCircuit(width = 1200, height = 720) {
    const dense = buildDenseSpline(CONTROL_POINTS, 28);
    const { samples, totalLength } = resampleUniformly(dense, SAMPLE_STEP);
    enrichTrackSamples(samples, TRACK_HALF_WIDTH);
    const { connectionPoints, laneMarkers } = buildLaneFeatures(samples);
    const scenery = buildScenery(samples, width, height);

    return {
      width,
      height,
      halfWidth: TRACK_HALF_WIDTH,
      casingWidth: TRACK_CASING_WIDTH,
      lanes: {
        innerOffset: LANE_INNER_OFFSET,
        outerOffset: LANE_OUTER_OFFSET,
        centerOffset: LANE_CENTER_OFFSET
      },
      totalLength,
      samples,
      connectionPoints,
      laneMarkers,
      startGate: samples[4],
      finishGate: samples[samples.length - 5],
      scenery
    };
  }

  GravTrack.Track = {
    createCircuit,
    projectPoint,
    TRACK_HALF_WIDTH,
    TRACK_CASING_WIDTH,
    LANE_INNER_OFFSET,
    LANE_OUTER_OFFSET,
    LANE_CENTER_OFFSET
  };
})();
