(() => {
  "use strict";

  const GravTrack = (window.GravTrack = window.GravTrack || {});

  const TRACK_HALF_WIDTH = 44;
  const TRACK_CASING_WIDTH = 10;
  const LANE_INNER_OFFSET = 13;
  const LANE_OUTER_OFFSET = 41;
  const LANE_CENTER_OFFSET = (LANE_INNER_OFFSET + LANE_OUTER_OFFSET) * 0.5;
  const SAMPLE_STEP = 8;

  const SEGMENT_ORDER = ["mainStart", "routeA", "routeB", "mainEnd"];

  const DIFFICULTY_PRESETS = {
    EASY: {
      key: "EASY",
      label: "EASY",
      speedMult: 0.86,
      accelMult: 0.92,
      turnMult: 1.06,
      timeMult: 1.25,
      damageMult: 0.65,
      scoreMult: 0.85,
      hazardTier: 0,
      centrifugalMult: 0.82
    },
    NORMAL: {
      key: "NORMAL",
      label: "NORMAL",
      speedMult: 1.0,
      accelMult: 1.0,
      turnMult: 1.0,
      timeMult: 1.0,
      damageMult: 1.0,
      scoreMult: 1.0,
      hazardTier: 1,
      centrifugalMult: 1.0
    },
    HARD: {
      key: "HARD",
      label: "HARD",
      speedMult: 1.18,
      accelMult: 1.14,
      turnMult: 1.08,
      timeMult: 0.84,
      damageMult: 1.35,
      scoreMult: 1.35,
      hazardTier: 2,
      centrifugalMult: 1.15
    }
  };

  const LEVEL_LAYOUTS = [
    {
      id: "track-1",
      label: "TRACK 1",
      name: "NEON CIRCUIT",
      subtitle: "Balanced twin-hairpin circuit with Ridge & Valley split.",
      parTime: 54,
      seed: 42077,
      routeNames: { A: "RIDGE", B: "VALLEY" },
      segments: {
        mainStart: [
          { x: 92, y: 585 },
          { x: 245, y: 585 },
          { x: 415, y: 560 },
          { x: 515, y: 465 },
          { x: 445, y: 335 },
          { x: 290, y: 290 },
          { x: 175, y: 205 },
          { x: 275, y: 125 },
          { x: 375, y: 125 },
          { x: 455, y: 125 }
        ],
        routeA: [
          { x: 455, y: 125 },
          { x: 510, y: 120 },
          { x: 595, y: 88 },
          { x: 710, y: 86 },
          { x: 810, y: 102 },
          { x: 855, y: 121 },
          { x: 885, y: 125 }
        ],
        routeB: [
          { x: 455, y: 125 },
          { x: 510, y: 134 },
          { x: 585, y: 232 },
          { x: 700, y: 248 },
          { x: 790, y: 222 },
          { x: 840, y: 144 },
          { x: 885, y: 125 }
        ],
        mainEnd: [
          { x: 885, y: 125 },
          { x: 955, y: 128 },
          { x: 1070, y: 225 },
          { x: 975, y: 345 },
          { x: 795, y: 375 },
          { x: 695, y: 485 },
          { x: 835, y: 585 },
          { x: 1085, y: 585 }
        ]
      },
      connectionFractions: {
        mainStart: [0.16, 0.44, 0.76],
        routeA: [0.5],
        routeB: [0.5],
        mainEnd: [0.22, 0.52, 0.8]
      },
      hazardSpecs: {
        mainStart: [
          { frac: 0.28, lane: "LOWER", type: "barrier", minTier: 0 },
          { frac: 0.6, lane: "UPPER", type: "slick", minTier: 1 },
          { frac: 0.84, lane: "UPPER", type: "barrier", minTier: 2 }
        ],
        routeA: [
          { frac: 0.3, lane: "UPPER", type: "barrier", minTier: 0 },
          { frac: 0.72, lane: "LOWER", type: "slick", minTier: 1 },
          { frac: 0.56, lane: "UPPER", type: "barrier", minTier: 2 }
        ],
        routeB: [
          { frac: 0.28, lane: "LOWER", type: "slick", minTier: 0 },
          { frac: 0.72, lane: "UPPER", type: "barrier", minTier: 1 }
        ],
        mainEnd: [
          { frac: 0.36, lane: "LOWER", type: "barrier", minTier: 0 },
          { frac: 0.66, lane: "UPPER", type: "slick", minTier: 1 },
          { frac: 0.86, lane: "LOWER", type: "barrier", minTier: 2 }
        ]
      },
      laneMarkerSpecs: [
        { segId: "mainStart", frac: 0.1 },
        { segId: "mainEnd", frac: 0.87 }
      ]
    },
    {
      id: "track-2",
      label: "TRACK 2",
      name: "SKYWAY SWITCHBACK",
      subtitle: "Descending switchbacks into an elevated Skyway & Underpass split.",
      parTime: 56,
      seed: 73119,
      routeNames: { A: "SKYWAY", B: "PASS" },
      segments: {
        mainStart: [
          { x: 95, y: 160 },
          { x: 235, y: 155 },
          { x: 300, y: 235 },
          { x: 215, y: 330 },
          { x: 140, y: 445 },
          { x: 215, y: 575 },
          { x: 385, y: 590 },
          { x: 490, y: 495 },
          { x: 465, y: 335 },
          { x: 475, y: 225 },
          { x: 530, y: 200 },
          { x: 590, y: 200 }
        ],
        routeA: [
          { x: 590, y: 200 },
          { x: 640, y: 194 },
          { x: 720, y: 125 },
          { x: 840, y: 125 },
          { x: 920, y: 194 },
          { x: 970, y: 200 }
        ],
        routeB: [
          { x: 590, y: 200 },
          { x: 640, y: 208 },
          { x: 720, y: 295 },
          { x: 840, y: 295 },
          { x: 920, y: 208 },
          { x: 970, y: 200 }
        ],
        mainEnd: [
          { x: 970, y: 200 },
          { x: 1055, y: 215 },
          { x: 1095, y: 325 },
          { x: 1020, y: 430 },
          { x: 845, y: 455 },
          { x: 695, y: 505 },
          { x: 765, y: 590 },
          { x: 955, y: 595 },
          { x: 1095, y: 590 }
        ]
      },
      connectionFractions: {
        mainStart: [0.16, 0.42, 0.7, 0.88],
        routeA: [0.5],
        routeB: [0.5],
        mainEnd: [0.22, 0.54, 0.82]
      },
      hazardSpecs: {
        mainStart: [
          { frac: 0.24, lane: "UPPER", type: "barrier", minTier: 0 },
          { frac: 0.56, lane: "LOWER", type: "slick", minTier: 1 },
          { frac: 0.79, lane: "LOWER", type: "barrier", minTier: 0 },
          { frac: 0.35, lane: "LOWER", type: "slick", minTier: 2 }
        ],
        routeA: [
          { frac: 0.3, lane: "LOWER", type: "barrier", minTier: 0 },
          { frac: 0.58, lane: "UPPER", type: "barrier", minTier: 2 },
          { frac: 0.72, lane: "UPPER", type: "slick", minTier: 1 }
        ],
        routeB: [
          { frac: 0.3, lane: "UPPER", type: "slick", minTier: 0 },
          { frac: 0.72, lane: "LOWER", type: "barrier", minTier: 1 }
        ],
        mainEnd: [
          { frac: 0.34, lane: "UPPER", type: "barrier", minTier: 0 },
          { frac: 0.68, lane: "LOWER", type: "slick", minTier: 1 },
          { frac: 0.86, lane: "UPPER", type: "barrier", minTier: 2 }
        ]
      },
      laneMarkerSpecs: [
        { segId: "mainStart", frac: 0.08 },
        { segId: "mainEnd", frac: 0.88 }
      ]
    },
    {
      id: "track-3",
      label: "TRACK 3",
      name: "APEX GAUNTLET",
      subtitle: "High-speed serpentine climb with lower Bridge & Trench split.",
      parTime: 58,
      seed: 91823,
      routeNames: { A: "BRIDGE", B: "TRENCH" },
      segments: {
        mainStart: [
          { x: 95, y: 585 },
          { x: 190, y: 585 },
          { x: 215, y: 455 },
          { x: 155, y: 315 },
          { x: 195, y: 170 },
          { x: 345, y: 125 },
          { x: 505, y: 145 },
          { x: 545, y: 260 },
          { x: 425, y: 335 },
          { x: 360, y: 445 },
          { x: 435, y: 515 },
          { x: 505, y: 515 }
        ],
        routeA: [
          { x: 505, y: 515 },
          { x: 555, y: 508 },
          { x: 635, y: 425 },
          { x: 765, y: 425 },
          { x: 850, y: 508 },
          { x: 900, y: 515 }
        ],
        routeB: [
          { x: 505, y: 515 },
          { x: 555, y: 524 },
          { x: 635, y: 600 },
          { x: 765, y: 600 },
          { x: 850, y: 524 },
          { x: 900, y: 515 }
        ],
        mainEnd: [
          { x: 900, y: 515 },
          { x: 1015, y: 510 },
          { x: 1085, y: 415 },
          { x: 1020, y: 300 },
          { x: 870, y: 275 },
          { x: 780, y: 185 },
          { x: 885, y: 125 },
          { x: 1085, y: 125 }
        ]
      },
      connectionFractions: {
        mainStart: [0.16, 0.38, 0.64, 0.86],
        routeA: [0.5],
        routeB: [0.5],
        mainEnd: [0.24, 0.54, 0.8]
      },
      hazardSpecs: {
        mainStart: [
          { frac: 0.25, lane: "LOWER", type: "barrier", minTier: 0 },
          { frac: 0.48, lane: "UPPER", type: "barrier", minTier: 1 },
          { frac: 0.75, lane: "LOWER", type: "slick", minTier: 0 },
          { frac: 0.91, lane: "UPPER", type: "slick", minTier: 2 }
        ],
        routeA: [
          { frac: 0.28, lane: "UPPER", type: "barrier", minTier: 0 },
          { frac: 0.56, lane: "LOWER", type: "slick", minTier: 2 },
          { frac: 0.72, lane: "LOWER", type: "barrier", minTier: 1 }
        ],
        routeB: [
          { frac: 0.3, lane: "LOWER", type: "slick", minTier: 0 },
          { frac: 0.72, lane: "UPPER", type: "barrier", minTier: 1 }
        ],
        mainEnd: [
          { frac: 0.36, lane: "UPPER", type: "slick", minTier: 0 },
          { frac: 0.66, lane: "LOWER", type: "barrier", minTier: 1 },
          { frac: 0.84, lane: "UPPER", type: "barrier", minTier: 2 }
        ]
      },
      laneMarkerSpecs: [
        { segId: "mainStart", frac: 0.06 },
        { segId: "mainEnd", frac: 0.88 }
      ]
    }
  ];

  function createSeededRandom(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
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

    const count = Math.max(12, Math.round(total / stepLength));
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
      const frac = clamp((targetS - segStart) / span, 0, 1);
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
      samples[i].hideUpperRail = false;
      samples[i].hideLowerRail = false;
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

  function buildSegment(id, controlPoints, progressStart, progressEnd) {
    const dense = buildDenseSpline(controlPoints, 28);
    const { samples, totalLength } = resampleUniformly(dense, SAMPLE_STEP);
    enrichTrackSamples(samples, TRACK_HALF_WIDTH);

    return {
      id,
      samples,
      totalLength,
      progressStart,
      progressEnd
    };
  }

  function minDistToSegmentSamples(x, y, otherSamples) {
    let minSq = Infinity;
    for (let i = 0; i < otherSamples.length; i++) {
      const s = otherSamples[i];
      const dx = x - s.x;
      const dy = y - s.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < minSq) {
        minSq = dSq;
      }
    }
    return Math.sqrt(minSq);
  }

  function markJunctionHiddenRails(segments) {
    const { routeA, routeB } = segments;

    for (let i = 0; i < routeA.samples.length; i++) {
      const sp = routeA.samples[i];
      if (minDistToSegmentSamples(sp.lower.x, sp.lower.y, routeB.samples) < TRACK_HALF_WIDTH + 1) {
        sp.hideLowerRail = true;
      }
    }

    for (let i = 0; i < routeB.samples.length; i++) {
      const sp = routeB.samples[i];
      if (minDistToSegmentSamples(sp.upper.x, sp.upper.y, routeA.samples) < TRACK_HALF_WIDTH + 1) {
        sp.hideUpperRail = true;
      }
    }
  }

  function findSampleIndexByFraction(samples, tFraction) {
    const clamped = clamp(tFraction, 0, 1);
    return Math.min(samples.length - 2, Math.max(1, Math.round(clamped * (samples.length - 1))));
  }

  function buildConnectionPoints(segments, connectionFractions) {
    const connectionPoints = [];
    let counter = 0;

    for (const segId of SEGMENT_ORDER) {
      const seg = segments[segId];
      const fractions = connectionFractions[segId] || [];
      for (const frac of fractions) {
        counter += 1;
        const sampleIndex = findSampleIndexByFraction(seg.samples, frac);
        const sp = seg.samples[sampleIndex];
        connectionPoints.push({
          id: `link-${counter}`,
          segmentId: segId,
          label: `S${counter}`,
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
          phase: counter * 0.85,
          activeFlash: 0
        });
      }
    }

    return connectionPoints;
  }

  function buildHazards(segments, hazardSpecs, hazardTier = 1) {
    const hazards = [];
    let counter = 0;

    for (const segId of SEGMENT_ORDER) {
      const seg = segments[segId];
      const specs = hazardSpecs[segId] || [];
      for (const spec of specs) {
        if ((spec.minTier || 0) > hazardTier) continue;
        counter += 1;
        const sampleIndex = findSampleIndexByFraction(seg.samples, spec.frac);
        const sp = seg.samples[sampleIndex];
        const laneDir = spec.lane === "UPPER" ? 1 : -1;
        const anchor = spec.lane === "UPPER" ? sp.upperCenter : sp.lowerCenter;
        const isBarrier = spec.type === "barrier";

        hazards.push({
          id: `hazard-${counter}`,
          type: spec.type,
          segmentId: segId,
          lane: spec.lane,
          laneDir,
          sampleIndex,
          s: sp.s,
          t: sp.t,
          x: anchor.x,
          y: anchor.y,
          tx: sp.tx,
          ty: sp.ty,
          nx: sp.nx,
          ny: sp.ny,
          angle: sp.angle,
          halfLength: isBarrier ? 9 : 21,
          halfWidth: isBarrier ? 12.5 : 11.5,
          phase: counter * 0.9,
          hitFlash: 0
        });
      }
    }

    return hazards;
  }

  function buildLaneMarkers(segments, markerSpecs) {
    return markerSpecs.map((spec, idx) => {
      const seg = segments[spec.segId];
      const sampleIndex = findSampleIndexByFraction(seg.samples, spec.frac);
      const sp = seg.samples[sampleIndex];
      return {
        id: `lane-marker-${idx + 1}`,
        segmentId: spec.segId,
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
  }

  function buildScenery(segments, width, height, seed) {
    const rand = createSeededRandom(seed);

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

    const pylons = [];
    const cornerBeacons = [];

    for (const segId of SEGMENT_ORDER) {
      const samples = segments[segId].samples;
      for (let i = 14; i < samples.length - 12; i += 28) {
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
    }

    return {
      stars,
      skyline,
      pylons,
      cornerBeacons
    };
  }

  function projectToSegmentRange(segment, x, y, startIdx, endIdx) {
    const samples = segment.samples;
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
          segmentId: segment.id,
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

  function projectPointOnSegment(segment, x, y, hintIndex = null) {
    const samples = segment.samples;
    const maxSeg = samples.length - 2;

    if (hintIndex !== null && hintIndex >= 0 && hintIndex <= maxSeg) {
      const start = Math.max(0, hintIndex - 16);
      const end = Math.min(maxSeg, hintIndex + 16);
      const local = projectToSegmentRange(segment, x, y, start, end);
      const maxLocalDist = TRACK_HALF_WIDTH + 28;
      if (local && local.distSq <= maxLocalDist * maxLocalDist) {
        return local;
      }
    }

    return projectToSegmentRange(segment, x, y, 0, maxSeg);
  }

  function projectPoint(track, x, y, hintSegmentId = null, hintIndex = null) {
    if (hintSegmentId && track.segments[hintSegmentId]) {
      const seg = track.segments[hintSegmentId];
      const local = projectPointOnSegment(seg, x, y, hintIndex);
      const maxLocalDist = TRACK_HALF_WIDTH + 26;
      if (local && local.distSq <= maxLocalDist * maxLocalDist) {
        return local;
      }
    }

    let bestGlobal = null;
    for (const segId of SEGMENT_ORDER) {
      const seg = track.segments[segId];
      const candidate = projectToSegmentRange(seg, x, y, 0, seg.samples.length - 2);
      if (candidate && (!bestGlobal || candidate.distSq < bestGlobal.distSq)) {
        bestGlobal = candidate;
      }
    }

    return bestGlobal;
  }

  function getGlobalProgress(track, segmentId, localT) {
    const seg = track.segments[segmentId];
    if (!seg) return 0;
    const clampedT = clamp(localT, 0, 1);
    return seg.progressStart + (seg.progressEnd - seg.progressStart) * clampedT;
  }

  function createLevel(levelIndex = 0, width = 1200, height = 720, difficultyKey = "NORMAL") {
    const safeIdx = clamp(Math.floor(levelIndex), 0, LEVEL_LAYOUTS.length - 1);
    const layout = LEVEL_LAYOUTS[safeIdx];
    const diff = DIFFICULTY_PRESETS[difficultyKey] || DIFFICULTY_PRESETS.NORMAL;

    const segStartRaw = buildDenseSpline(layout.segments.mainStart, 28);
    const segARaw = buildDenseSpline(layout.segments.routeA, 28);
    const segBRaw = buildDenseSpline(layout.segments.routeB, 28);
    const segEndRaw = buildDenseSpline(layout.segments.mainEnd, 28);

    const lenStart = resampleUniformly(segStartRaw, SAMPLE_STEP).totalLength;
    const lenA = resampleUniformly(segARaw, SAMPLE_STEP).totalLength;
    const lenB = resampleUniformly(segBRaw, SAMPLE_STEP).totalLength;
    const lenEnd = resampleUniformly(segEndRaw, SAMPLE_STEP).totalLength;

    const avgBranchLen = (lenA + lenB) * 0.5;
    const nominalTotal = lenStart + avgBranchLen + lenEnd;
    const pSplit = lenStart / nominalTotal;
    const pMerge = (lenStart + avgBranchLen) / nominalTotal;

    const segments = {
      mainStart: buildSegment("mainStart", layout.segments.mainStart, 0, pSplit),
      routeA: buildSegment("routeA", layout.segments.routeA, pSplit, pMerge),
      routeB: buildSegment("routeB", layout.segments.routeB, pSplit, pMerge),
      mainEnd: buildSegment("mainEnd", layout.segments.mainEnd, pMerge, 1)
    };

    markJunctionHiddenRails(segments);

    const connectionPoints = buildConnectionPoints(segments, layout.connectionFractions);
    const hazards = buildHazards(segments, layout.hazardSpecs, diff.hazardTier);
    const laneMarkers = buildLaneMarkers(segments, layout.laneMarkerSpecs);
    const scenery = buildScenery(segments, width, height, layout.seed);

    const forkSample = segments.mainStart.samples[segments.mainStart.samples.length - 1];
    const mergeSample = segments.mainEnd.samples[0];

    return {
      levelIndex: safeIdx,
      id: layout.id,
      label: layout.label,
      name: layout.name,
      subtitle: layout.subtitle,
      difficulty: diff,
      width,
      height,
      parTime: Math.round(layout.parTime * diff.timeMult),
      halfWidth: TRACK_HALF_WIDTH,
      casingWidth: TRACK_CASING_WIDTH,
      lanes: {
        innerOffset: LANE_INNER_OFFSET,
        outerOffset: LANE_OUTER_OFFSET,
        centerOffset: LANE_CENTER_OFFSET
      },
      totalLength: nominalTotal,
      segmentOrder: SEGMENT_ORDER,
      segments,
      samples: segments.mainStart.samples,
      forkPoint: forkSample,
      mergePoint: mergeSample,
      routeMeta: {
        mainStart: { label: "MAIN", color: "#38bdf8", speedMult: 1, gripMult: 1, scoreMult: 1 },
        routeA: {
          label: "ROUTE A",
          shortLabel: "A",
          name: layout.routeNames.A,
          trait: "EXPRESS (+SCORE)",
          color: "#38bdf8",
          speedMult: difficultyKey === "HARD" ? 1.1 : 1.07,
          gripMult: 0.92,
          scoreMult: 1.25
        },
        routeB: {
          label: "ROUTE B",
          shortLabel: "B",
          name: layout.routeNames.B,
          trait: "STEADY (+GRIP)",
          color: "#2dd4bf",
          speedMult: 0.98,
          gripMult: 1.18,
          scoreMult: 1.0
        },
        mainEnd: { label: "MAIN", color: "#2dd4bf", speedMult: 1, gripMult: 1, scoreMult: 1 }
      },
      connectionPoints,
      hazards,
      laneMarkers,
      startGate: segments.mainStart.samples[4],
      finishGate: segments.mainEnd.samples[segments.mainEnd.samples.length - 5],
      scenery
    };
  }

  function createCircuit(width = 1200, height = 720) {
    return createLevel(0, width, height);
  }

  function resetCircuitState(track) {
    if (!track) return;
    if (track.connectionPoints) {
      for (let i = 0; i < track.connectionPoints.length; i++) {
        track.connectionPoints[i].activeFlash = 0;
      }
    }
    if (track.hazards) {
      for (let i = 0; i < track.hazards.length; i++) {
        track.hazards[i].hitFlash = 0;
      }
    }
  }

  GravTrack.Track = {
    createCircuit,
    createLevel,
    getLevels: () =>
      LEVEL_LAYOUTS.map((l, index) => ({
        index,
        id: l.id,
        label: l.label,
        name: l.name,
        subtitle: l.subtitle,
        parTime: l.parTime,
        routeNames: l.routeNames
      })),
    getLevelCount: () => LEVEL_LAYOUTS.length,
    getDifficulties: () => Object.values(DIFFICULTY_PRESETS),
    getDifficultyPreset: (key) => DIFFICULTY_PRESETS[key] || DIFFICULTY_PRESETS.NORMAL,
    resetCircuitState,
    projectPoint,
    projectPointOnSegment,
    getGlobalProgress,
    TRACK_HALF_WIDTH,
    TRACK_CASING_WIDTH,
    LANE_INNER_OFFSET,
    LANE_OUTER_OFFSET,
    LANE_CENTER_OFFSET
  };
})();
