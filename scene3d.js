const LAYER_METADATA = {
  all: {
    code: "01–04",
    title: "Full-Stack to Silicon Architecture",
    summary: "Four integrated engineering layers—from edge vision, hardware, and GPU compute up through distributed real-time backends, mobile/web clients, and deterministic agentic AI.",
    tags: ["Multi-Agent & RAG", "WebRTC / RBAC", "React Native / Next.js", "Edge CV & Hardware"]
  },
  4: {
    code: "LAYER 04",
    title: "Agentic AI, Retrieval & Orchestration",
    summary: "Structure-preserving PDF indexing (PageIndex), multi-tenant vector isolation (Qdrant/Pinecone), JSON-schema tool registries, MCP servers, and DAG execution with replayable state.",
    tags: ["PageIndex", "Multi-Tenant RAG", "MCP", "DAG Swarm"]
  },
  3: {
    code: "LAYER 03",
    title: "Distributed Backends & Real-Time Streaming",
    summary: "Stateless FastAPI and Node.js services, WebRTC P2P signaling, resilient WebSocket telemetry, fine-grained RBAC, PostgreSQL/MongoDB modeling, and Dockerized CI/CD.",
    tags: ["FastAPI", "Node.js", "WebRTC", "WebSockets", "RBAC", "Docker"]
  },
  2: {
    code: "LAYER 02",
    title: "Web, Mobile & Operational Interfaces",
    summary: "High-clarity React, Next.js, and TypeScript control planes paired with production React Native (Expo), Flutter, and native Kotlin/Android applications.",
    tags: ["TypeScript", "Next.js", "React Native", "Flutter", "Kotlin"]
  },
  1: {
    code: "LAYER 01",
    title: "Edge Vision, GPU Ops & Hardware Convergence",
    summary: "Real-time multi-stream computer vision inference, hardware-software protocol bridges, normalized digital twins, Kubernetes GPU scheduling, and custom KiCad PCB engineering.",
    tags: ["OpenCV / InsightFace", "Edge Inference", "K3s GPU", "Embedded / PCB"]
  }
};

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function rotatePoint(p, yaw, pitch) {
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);

  // Rotate around Y (yaw)
  const x1 = p.x * cy - p.z * sy;
  const z1 = p.x * sy + p.z * cy;
  const y1 = p.y;

  // Rotate around X (pitch)
  const y2 = y1 * cp - z1 * sp;
  const z2 = y1 * sp + z1 * cp;

  return { x: x1, y: y2, z: z2 };
}

function projectPoint(p, cx, cy, fov = 720, dist = 560) {
  const depth = dist - p.z;
  const scale = fov / Math.max(140, depth);
  return {
    x: cx + p.x * scale,
    y: cy + p.y * scale,
    z: p.z,
    scale
  };
}

function buildBoxPolys(cx, cy, cz, w, h, d, layerId, palette) {
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;
  const v = [
    { x: cx - hw, y: cy - hh, z: cz - hd },
    { x: cx + hw, y: cy - hh, z: cz - hd },
    { x: cx + hw, y: cy + hh, z: cz - hd },
    { x: cx - hw, y: cy + hh, z: cz - hd },
    { x: cx - hw, y: cy - hh, z: cz + hd },
    { x: cx + hw, y: cy - hh, z: cz + hd },
    { x: cx + hw, y: cy + hh, z: cz + hd },
    { x: cx - hw, y: cy + hh, z: cz + hd }
  ];
  const faces = [
    { idx: [0, 1, 2, 3], fill: palette.side, stroke: palette.stroke },
    { idx: [4, 5, 6, 7], fill: palette.side, stroke: palette.stroke },
    { idx: [0, 1, 5, 4], fill: palette.top, stroke: palette.stroke },
    { idx: [2, 3, 7, 6], fill: palette.bottom, stroke: palette.stroke },
    { idx: [0, 3, 7, 4], fill: palette.sideAlt, stroke: palette.stroke },
    { idx: [1, 2, 6, 5], fill: palette.sideAlt, stroke: palette.stroke }
  ];
  return faces.map((f) => ({
    type: "poly",
    layerId,
    pts: f.idx.map((i) => v[i]),
    fill: f.fill,
    stroke: f.stroke,
    lineWidth: palette.lineWidth || 1
  }));
}

function buildOctahedronPolys(cx, cy, cz, r, layerId, angle = 0) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const rot = (x, z) => ({ x: cx + x * c - z * s, z: cz + x * s + z * c });
  const top = { x: cx, y: cy - r * 1.15, z: cz };
  const bot = { x: cx, y: cy + r * 1.15, z: cz };
  const ring = [
    { ...rot(r, 0), y: cy },
    { ...rot(0, r), y: cy },
    { ...rot(-r, 0), y: cy },
    { ...rot(0, -r), y: cy }
  ];

  const polys = [];
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    polys.push({
      type: "poly",
      layerId,
      pts: [top, ring[i], ring[next]],
      fill: i % 2 === 0 ? "rgba(29, 78, 216, 0.22)" : "rgba(59, 130, 246, 0.14)",
      stroke: "rgba(29, 78, 216, 0.78)",
      lineWidth: 1.25
    });
    polys.push({
      type: "poly",
      layerId,
      pts: [bot, ring[next], ring[i]],
      fill: i % 2 === 0 ? "rgba(15, 23, 42, 0.10)" : "rgba(29, 78, 216, 0.12)",
      stroke: "rgba(29, 78, 216, 0.55)",
      lineWidth: 1.1
    });
  }
  return polys;
}

export function getLayerMetadata(layerId) {
  return LAYER_METADATA[layerId || "all"] || LAYER_METADATA.all;
}

export function initArchitectureScene(canvasId, { onTelemetry, onLayerSelect } = {}) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;
  const ctx = canvas.getContext("2d");

  const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const DEFAULT_YAW = 0.64;
  const DEFAULT_PITCH = -0.36;

  const state = {
    width: 520,
    height: 440,
    dpr: 1,
    yaw: DEFAULT_YAW,
    pitch: DEFAULT_PITCH,
    targetYaw: DEFAULT_YAW,
    targetPitch: DEFAULT_PITCH,
    dragging: false,
    dragMoved: false,
    lastX: 0,
    lastY: 0,
    exploded: false,
    explodeProgress: 0,
    activeLayer: null,
    layerFocus: { 1: 1, 2: 1, 3: 1, 4: 1 },
    time: 0,
    rafId: null
  };

  function resize() {
    const w = Math.floor(canvas.clientWidth || canvas.parentElement.clientWidth || 0);
    const h = Math.floor(canvas.clientHeight || canvas.parentElement.clientHeight || 0);
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w < 50 || h < 50) return;
    if (w === state.width && h === state.height && dpr === state.dpr) return;
    state.width = w;
    state.height = h;
    state.dpr = dpr;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }

  const ro = new ResizeObserver(() => resize());
  ro.observe(canvas.parentElement);
  window.addEventListener("resize", resize);
  resize();

  function onPointerDown(e) {
    state.dragging = true;
    state.dragMoved = false;
    state.lastX = e.clientX;
    state.lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  }

  function onPointerMove(e) {
    if (!state.dragging) return;
    const dx = e.clientX - state.lastX;
    const dy = e.clientY - state.lastY;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) state.dragMoved = true;
    state.targetYaw += dx * 0.0085;
    state.targetPitch = clamp(state.targetPitch + dy * 0.0065, -0.95, 0.25);
    state.lastX = e.clientX;
    state.lastY = e.clientY;
  }

  function onPointerUp(e) {
    state.dragging = false;
    canvas.releasePointerCapture?.(e.pointerId);
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);

  function buildScenePrimitives() {
    const primitives = [];
    const t = state.time;
    const spacing = lerp(46, 68, state.explodeProgress);
    const centerOffset = 14;

    const layerY = {
      1: centerOffset + spacing * 1.5, // Bottom: Edge & Silicon
      2: centerOffset + spacing * 0.5, // Clients
      3: centerOffset - spacing * 0.5, // Distributed
      4: centerOffset - spacing * 1.5  // Top: Agentic AI
    };

    // Vertical interconnect pillars (between Layer 1 and Layer 4)
    const pillarCoords = [
      { x: -94, z: -94 },
      { x: 94, z: -94 },
      { x: 94, z: 94 },
      { x: -94, z: 94 }
    ];
    for (const pc of pillarCoords) {
      primitives.push({
        type: "line",
        layerId: 0,
        a: { x: pc.x, y: layerY[1], z: pc.z },
        b: { x: pc.x, y: layerY[4], z: pc.z },
        stroke: "rgba(148, 163, 184, 0.42)",
        lineWidth: 1,
        dash: [3, 4]
      });
    }

    // Animated telemetry packets traveling along the vertical pillars & core spine
    for (let i = 0; i < 6; i++) {
      const phase = ((t * 0.42 + i * 0.17) % 1);
      const yPos = lerp(layerY[1], layerY[4], i % 2 === 0 ? phase : 1 - phase);
      const coord = i < 4 ? pillarCoords[i] : { x: 0, z: 0 };
      primitives.push({
        type: "node",
        layerId: 0,
        pt: { x: coord.x, y: yPos, z: coord.z },
        r: i >= 4 ? 3.8 : 2.6,
        fill: i >= 4 ? "#1d4ed8" : "#059669",
        stroke: "#ffffff"
      });
    }

    // Build each architectural glass slab + bespoke 3D internals
    for (const lid of [1, 2, 3, 4]) {
      const y = layerY[lid];
      const isFocused = state.activeLayer === null || state.activeLayer === lid;
      const alpha = isFocused ? 1 : 0.24;
      const isSelected = state.activeLayer === lid;

      const slabPalette = {
        top: isSelected ? "rgba(239, 246, 255, 0.94)" : "rgba(255, 255, 255, 0.90)",
        bottom: "rgba(226, 232, 240, 0.78)",
        side: isSelected ? "rgba(191, 219, 254, 0.88)" : "rgba(203, 213, 225, 0.82)",
        sideAlt: isSelected ? "rgba(147, 197, 253, 0.82)" : "rgba(148, 163, 184, 0.68)",
        stroke: isSelected ? "rgba(29, 78, 216, 0.88)" : "rgba(100, 116, 139, 0.52)",
        lineWidth: isSelected ? 1.6 : 1.1
      };

      const slabPolys = buildBoxPolys(0, y, 0, 206, 10, 206, lid, slabPalette);
      for (const p of slabPolys) {
        p.alpha = alpha;
        primitives.push(p);
      }

      // Layer label anchor at front-right corner
      primitives.push({
        type: "label",
        layerId: lid,
        alpha,
        pt: { x: 112, y: y - 2, z: 96 },
        text: lid === 4 ? "04 · AI & RAG" : lid === 3 ? "03 · DISTRIBUTED" : lid === 2 ? "02 · CLIENTS" : "01 · EDGE & SILICON",
        highlight: isSelected
      });

      // Bespoke 3D layer internals
      if (lid === 1) {
        // Silicon GPU/MCU Package + PCB Traces + Edge Vision Camera Cone
        const chipPolys = buildBoxPolys(0, y - 11, 0, 56, 12, 56, 1, {
          top: "rgba(15, 17, 21, 0.85)",
          bottom: "rgba(15, 17, 21, 0.9)",
          side: "rgba(55, 65, 81, 0.85)",
          sideAlt: "rgba(31, 41, 55, 0.85)",
          stroke: "rgba(29, 78, 216, 0.65)"
        });
        for (const p of chipPolys) { p.alpha = alpha; primitives.push(p); }

        const traceDirs = [
          [-95, -55], [-95, 0], [-95, 55],
          [95, -55], [95, 0], [95, 55],
          [-55, -95], [55, -95], [-55, 95], [55, 95]
        ];
        for (const [tx, tz] of traceDirs) {
          primitives.push({
            type: "line",
            layerId: 1,
            alpha,
            a: { x: Math.sign(tx) * 28, y: y - 6, z: Math.sign(tz) * 28 },
            b: { x: tx, y: y - 6, z: tz },
            stroke: "rgba(5, 150, 105, 0.62)",
            lineWidth: 1.3
          });
          primitives.push({
            type: "node",
            layerId: 1,
            alpha,
            pt: { x: tx, y: y - 6, z: tz },
            r: 2.5,
            fill: "#059669",
            stroke: "#ffffff"
          });
        }
      } else if (lid === 2) {
        // Client Viewports (Web Browser slab + Mobile Frame)
        const webPolys = buildBoxPolys(-34, y - 16, -12, 92, 22, 62, 2, {
          top: "rgba(255, 255, 255, 0.95)",
          bottom: "rgba(226, 232, 240, 0.8)",
          side: "rgba(203, 213, 225, 0.85)",
          sideAlt: "rgba(226, 232, 240, 0.85)",
          stroke: "rgba(15, 23, 42, 0.45)"
        });
        const mobilePolys = buildBoxPolys(56, y - 18, 24, 34, 26, 54, 2, {
          top: "rgba(239, 246, 255, 0.95)",
          bottom: "rgba(219, 234, 254, 0.85)",
          side: "rgba(147, 197, 253, 0.75)",
          sideAlt: "rgba(191, 219, 254, 0.75)",
          stroke: "rgba(29, 78, 216, 0.6)"
        });
        for (const p of [...webPolys, ...mobilePolys]) { p.alpha = alpha; primitives.push(p); }
        primitives.push({
          type: "line",
          layerId: 2,
          alpha,
          a: { x: 12, y: y - 18, z: -12 },
          b: { x: 40, y: y - 18, z: 24 },
          stroke: "rgba(29, 78, 216, 0.75)",
          lineWidth: 1.5
        });
      } else if (lid === 3) {
        // Distributed Mesh + Multi-Tenant DB Prisms
        const nodes = [
          { x: -64, z: -48 },
          { x: 64, z: -48 },
          { x: 0, z: 0 },
          { x: -58, z: 54 },
          { x: 58, z: 54 }
        ];
        const edges = [[0, 2], [1, 2], [2, 3], [2, 4], [0, 1], [3, 4]];
        for (const [i, j] of edges) {
          primitives.push({
            type: "line",
            layerId: 3,
            alpha,
            a: { x: nodes[i].x, y: y - 14, z: nodes[i].z },
            b: { x: nodes[j].x, y: y - 14, z: nodes[j].z },
            stroke: "rgba(29, 78, 216, 0.55)",
            lineWidth: 1.4
          });
        }
        for (const n of nodes) {
          const box = buildBoxPolys(n.x, y - 16, n.z, 26, 20, 26, 3, {
            top: "rgba(255, 255, 255, 0.96)",
            bottom: "rgba(226, 232, 240, 0.8)",
            side: "rgba(219, 234, 254, 0.82)",
            sideAlt: "rgba(191, 219, 254, 0.78)",
            stroke: "rgba(29, 78, 216, 0.65)"
          });
          for (const p of box) { p.alpha = alpha; primitives.push(p); }
        }
      } else if (lid === 4) {
        // Faceted Octahedral AI Core + 4 Orbiting Agent/RAG Nodes
        const floatOffset = reducedMotion ? 0 : Math.sin(t * 2.1) * 4;
        const spin = reducedMotion ? 0.3 : t * 0.65;
        const octPolys = buildOctahedronPolys(0, y - 34 + floatOffset, 0, 32, 4, spin);
        for (const p of octPolys) { p.alpha = alpha; primitives.push(p); }

        for (let k = 0; k < 4; k++) {
          const ang = (reducedMotion ? 0.4 : t * 0.55) + (k * Math.PI) / 2;
          const ox = Math.cos(ang) * 76;
          const oz = Math.sin(ang) * 76;
          const oy = y - 28 + Math.sin(ang * 2) * 5;
          primitives.push({
            type: "line",
            layerId: 4,
            alpha,
            a: { x: 0, y: y - 34 + floatOffset, z: 0 },
            b: { x: ox, y: oy, z: oz },
            stroke: "rgba(29, 78, 216, 0.48)",
            lineWidth: 1.2
          });
          primitives.push({
            type: "node",
            layerId: 4,
            alpha,
            pt: { x: ox, y: oy, z: oz },
            r: 5.5,
            fill: k === 0 ? "#059669" : "#1d4ed8",
            stroke: "#ffffff"
          });
        }
      }
    }

    return primitives;
  }

  function render() {
    const { width: W, height: H, dpr } = state;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Subtle studio radial highlight on light canvas
    const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.44, 24, W * 0.5, H * 0.48, W * 0.65);
    bgGrad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
    bgGrad.addColorStop(1, "rgba(241, 245, 249, 0.45)");
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Soft architectural ground shadow ellipse
    const cx = W * 0.45;
    const cy = H * 0.54;
    const fov = Math.min(W, H) * 1.38;
    const dist = 580;
    const shadowR = Math.min(135, W * 0.28);
    const shadowGrad = ctx.createRadialGradient(cx, H * 0.88, 10, cx, H * 0.88, shadowR);
    shadowGrad.addColorStop(0, "rgba(15, 23, 42, 0.14)");
    shadowGrad.addColorStop(1, "rgba(15, 23, 42, 0)");
    ctx.fillStyle = shadowGrad;
    ctx.beginPath();
    ctx.ellipse(cx, H * 0.88, shadowR, 28, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rotate, project, and depth-sort all primitives
    const rawPrimitives = buildScenePrimitives();
    const projected = rawPrimitives.map((item) => {
      if (item.type === "poly") {
        const rotPts = item.pts.map((pt) => rotatePoint(pt, state.yaw, state.pitch));
        const projPts = rotPts.map((pt) => projectPoint(pt, cx, cy, fov, dist));
        const avgZ = rotPts.reduce((acc, p) => acc + p.z, 0) / rotPts.length;
        return { ...item, projPts, depth: avgZ };
      }
      if (item.type === "line") {
        const ra = rotatePoint(item.a, state.yaw, state.pitch);
        const rb = rotatePoint(item.b, state.yaw, state.pitch);
        return {
          ...item,
          pa: projectPoint(ra, cx, cy, fov, dist),
          pb: projectPoint(rb, cx, cy, fov, dist),
          depth: (ra.z + rb.z) / 2
        };
      }
      const rp = rotatePoint(item.pt, state.yaw, state.pitch);
      return {
        ...item,
        pp: projectPoint(rp, cx, cy, fov, dist),
        depth: rp.z
      };
    });

    // Painter's algorithm: furthest back (-z) drawn first, front (+z) drawn last
    projected.sort((a, b) => a.depth - b.depth);

    for (const item of projected) {
      ctx.save();
      if (item.alpha !== undefined) ctx.globalAlpha = item.alpha;

      if (item.type === "poly") {
        ctx.beginPath();
        item.projPts.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.closePath();
        ctx.fillStyle = item.fill;
        ctx.fill();
        ctx.strokeStyle = item.stroke;
        ctx.lineWidth = item.lineWidth || 1;
        ctx.stroke();
      } else if (item.type === "line") {
        ctx.beginPath();
        if (item.dash) ctx.setLineDash(item.dash);
        ctx.moveTo(item.pa.x, item.pa.y);
        ctx.lineTo(item.pb.x, item.pb.y);
        ctx.strokeStyle = item.stroke;
        ctx.lineWidth = item.lineWidth || 1;
        ctx.stroke();
      } else if (item.type === "node") {
        const r = item.r * Math.max(0.75, item.pp.scale * 0.78);
        ctx.beginPath();
        ctx.arc(item.pp.x, item.pp.y, r, 0, Math.PI * 2);
        ctx.fillStyle = item.fill;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = item.stroke || "#ffffff";
        ctx.stroke();
      } else if (item.type === "label") {
        ctx.font = '600 10px "SF Mono", "JetBrains Mono", ui-monospace, monospace';
        const tw = ctx.measureText(item.text).width;
        const lx = Math.min(W - tw - 18, item.pp.x + 8);
        const ly = item.pp.y;
        ctx.fillStyle = item.highlight ? "rgba(239, 246, 255, 0.94)" : "rgba(255, 255, 255, 0.88)";
        ctx.strokeStyle = item.highlight ? "rgba(29, 78, 216, 0.45)" : "rgba(209, 213, 219, 0.9)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(lx - 6, ly - 9, tw + 12, 18, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = item.highlight ? "#1d4ed8" : "#374151";
        ctx.fillText(item.text, lx, ly + 3);
      }

      ctx.restore();
    }
  }

  function tick() {
    if (!reducedMotion) {
      state.time += 0.016;
      if (!state.dragging) {
        state.targetYaw += 0.0022;
      }
    }
    state.yaw = lerp(state.yaw, state.targetYaw, 0.12);
    state.pitch = lerp(state.pitch, state.targetPitch, 0.12);
    state.explodeProgress = lerp(state.explodeProgress, state.exploded ? 1 : 0, 0.1);

    render();

    if (onTelemetry) {
      const degYaw = Math.round((((state.yaw * 180) / Math.PI) % 360 + 360) % 360);
      const degPitch = Math.round((state.pitch * 180) / Math.PI);
      onTelemetry({ yaw: degYaw, pitch: degPitch, activeLayer: state.activeLayer, exploded: state.exploded });
    }

    state.rafId = requestAnimationFrame(tick);
  }

  state.rafId = requestAnimationFrame(tick);

  return {
    setExploded(val) {
      state.exploded = Boolean(val);
    },
    setLayer(layerNum) {
      state.activeLayer = layerNum ? Number(layerNum) : null;
      if (state.activeLayer) {
        state.exploded = true;
      }
      if (onLayerSelect) onLayerSelect(getLayerMetadata(state.activeLayer));
    },
    resetCamera() {
      state.targetYaw = DEFAULT_YAW;
      state.targetPitch = DEFAULT_PITCH;
      state.exploded = false;
      state.activeLayer = null;
      if (onLayerSelect) onLayerSelect(getLayerMetadata(null));
    },
    destroy() {
      cancelAnimationFrame(state.rafId);
      ro.disconnect();
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    }
  };
}
