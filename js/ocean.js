/* =========================================================
   ocean.js — canvas layer: marine snow, bubbles, fish schools,
   bioluminescent jellyfish. Exposes window.Ocean.
   ========================================================= */
(function () {
  "use strict";

  const noop = () => {};
  const Ocean = { burst: noop, dash: noop, setDepth: noop, setEnabled: noop };
  window.Ocean = Ocean;

  const canvas = document.getElementById("oceanCanvas");
  if (!canvas || !canvas.getContext) return;
  const ctx = canvas.getContext("2d");

  const isMobile = () => window.innerWidth < 760;
  let W = 0, H = 0, DPR = 1;
  let depth = 0;          // 0 (surface) .. 1 (ocean floor)
  let enabled = true;
  let rafId = null;
  let last = 0;

  const rand = (a, b) => a + Math.random() * (b - a);
  const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  let snow = [], bubbles = [], burst = [], schools = [], jellies = [];

  function build() {
    const m = isMobile();
    snow = Array.from({ length: m ? 45 : 110 }, () => ({
      x: rand(0, W), y: rand(0, H), r: rand(0.4, 1.8), vx: rand(-0.08, 0.08), vy: rand(0.04, 0.22), a: rand(0.15, 0.6), ph: rand(0, 6.28)
    }));
    bubbles = Array.from({ length: m ? 12 : 26 }, () => newBubble(true));
    schools = Array.from({ length: m ? 2 : 4 }, (_, i) => newSchool(i));
    for (let k = 0; k < (m ? 1 : 2); k++) schools.push(newSchool(0, false, true));
    jellies = Array.from({ length: m ? 3 : 6 }, (_, i) => newJelly(i, true));
  }

  function newBubble(anyY) {
    return { x: rand(0, W), y: anyY ? rand(0, H) : H + rand(10, 80), r: rand(1.5, 4.5), vy: rand(0.35, 0.9), ph: rand(0, 6.28), amp: rand(0.2, 0.7) };
  }

  /* Realistic palettes: dark countershaded back, silver belly */
  const PALETTES = [
    { back: [20, 52, 96], mid: [70, 110, 150], belly: [212, 228, 240], fin: [40, 80, 125] },   // sardine / herring
    { back: [14, 40, 84], mid: [55, 95, 140], belly: [190, 210, 230], fin: [30, 65, 110] },    // anchovy / scad
    { back: [26, 60, 104], mid: [92, 130, 168], belly: [225, 236, 246], fin: [60, 100, 140] }  // silverside
  ];
  const SOLO = { back: [12, 34, 70], mid: [48, 84, 128], belly: [175, 198, 220], fin: [196, 168, 70] }; // yellowfin-like
  const WATER = [6, 30, 72];

  function newSchool(i, fast, solo) {
    const dir = Math.random() > 0.5 ? 1 : -1;
    const z = fast ? rand(0.8, 1) : solo ? rand(0.6, 0.95) : rand(0.4, 1); // nearness (1 = close)
    const n = solo ? 1 : (isMobile() ? 10 : 18);
    const len = (solo ? rand(46, 70) : fast ? rand(18, 24) : rand(13, 21)) * (0.55 + z * 0.45);
    const speed = (solo ? rand(0.45, 0.75) : fast ? rand(3, 4) : rand(0.7, 1.25)) * (0.6 + z * 0.4);
    const cx = dir > 0 ? -rand(120, 520) : W + rand(120, 520);
    const cy = rand(H * 0.15, H * 0.85);
    const spreadX = rand(80, 130), spreadY = rand(28, 48);
    const fish = Array.from({ length: n }, () => {
      const ox = solo ? 0 : rand(-spreadX, spreadX), oy = solo ? 0 : rand(-spreadY, spreadY);
      return { ox, oy, x: cx + ox, y: cy + oy, vx: dir * speed, vy: 0, ph: rand(0, 6.28), s: rand(0.85, 1.15), j: rand(0, 6.28) };
    });
    return { dir, cx, cy, z, len, speed, fast: !!fast, solo: !!solo, ph: rand(0, 6.28), pal: solo ? SOLO : PALETTES[(Math.random() * PALETTES.length) | 0], fish };
  }

  function newJelly(i, anyY) {
    const big = Math.random() < 0.3;
    return {
      x: rand(W * 0.05, W * 0.95), y: anyY ? rand(0, H) : H + rand(60, 200),
      s: big ? rand(34, 52) : rand(14, 28), ph: rand(0, 6.28), vy: rand(0.12, 0.3),
      hue: Math.random() < 0.6 ? 190 : (Math.random() < 0.5 ? 210 : 280), drift: rand(-0.12, 0.12)
    };
  }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    build();
    if (!enabled) drawStatic();
  }

  /* ---------- drawing ---------- */
  function drawSnow(t) {
    const vis = 0.45 + depth * 0.55;
    ctx.fillStyle = "#cdefff";
    for (const p of snow) {
      p.x += p.vx + Math.sin(t * 0.0004 + p.ph) * 0.08; p.y += p.vy;
      if (p.y > H + 4) { p.y = -4; p.x = rand(0, W); }
      if (p.x < -4) p.x = W + 4; else if (p.x > W + 4) p.x = -4;
      ctx.globalAlpha = p.a * vis * (0.6 + 0.4 * Math.sin(t * 0.002 + p.ph));
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function bubbleShape(x, y, r, a) {
    ctx.globalAlpha = a;
    ctx.strokeStyle = "rgba(220,245,255,.75)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.55)";
    ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, Math.max(0.6, r * 0.28), 0, 6.283); ctx.fill();
  }

  function drawBubbles(t) {
    for (const b of bubbles) {
      b.y -= b.vy; const x = b.x + Math.sin(t * 0.002 + b.ph) * 6 * b.amp;
      if (b.y < -10) Object.assign(b, newBubble(false));
      bubbleShape(x, b.y, b.r, 0.55);
    }
    for (let i = burst.length - 1; i >= 0; i--) {
      const b = burst[i];
      b.vy *= 1.004; b.y -= b.vy; b.life -= 0.004;
      const x = b.x + Math.sin(t * 0.003 + b.ph) * 10;
      if (b.y < -20 || b.life <= 0) { burst.splice(i, 1); continue; }
      bubbleShape(x, b.y, b.r, Math.min(1, b.life * 1.4) * 0.8);
    }
    ctx.globalAlpha = 1;
  }

  const tint = (c, k) => c.map((v, i) => Math.round(v + (WATER[i] - v) * k));
  const rgb = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  // One fish: undulating spine, countershaded body, fins, forked tail, gill and eye.
  function drawFish(x, y, L, ang, ph, pal, alpha, haze, amp, flash) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    if (Math.cos(ang) < 0) ctx.scale(1, -1); // keep the back up when swimming left
    ctx.globalAlpha = alpha;

    const back = tint(pal.back, haze), mid = tint(pal.mid, haze), belly = tint(pal.belly, haze), fin = tint(pal.fin, haze);
    const N = 8, W0 = L * 0.15, nose = L * 0.5, bodyLen = L * 0.8;
    const top = [], bot = [], spine = [];
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const sx = nose - t * bodyLen;
      const sy = Math.sin(ph - t * 2.8) * amp * L * t * t;
      let w = t < 0.32 ? Math.sin((t / 0.32) * Math.PI / 2) : 1 - ((t - 0.32) / 0.68) * 0.8;
      w = W0 * Math.max(0.14, w);
      spine.push([sx, sy]); top.push([sx, sy - w * 1.05]); bot.push([sx, sy + w * 0.95]);
    }
    const tx = spine[N][0], ty = spine[N][1];

    // forked tail, beating
    ctx.save();
    ctx.translate(tx, ty);
    ctx.rotate(Math.sin(ph - 3.2) * amp * 5);
    ctx.fillStyle = rgb(fin, 0.95);
    ctx.beginPath();
    ctx.moveTo(L * 0.02, 0);
    ctx.quadraticCurveTo(-L * 0.08, -L * 0.05, -L * 0.2, -L * 0.17);
    ctx.quadraticCurveTo(-L * 0.12, -L * 0.03, -L * 0.13, 0);
    ctx.quadraticCurveTo(-L * 0.12, L * 0.03, -L * 0.2, L * 0.17);
    ctx.quadraticCurveTo(-L * 0.08, L * 0.05, L * 0.02, 0);
    ctx.fill();
    ctx.restore();

    // dorsal + pelvic fins
    ctx.fillStyle = rgb(fin, 0.85);
    const d0 = top[3], d1 = top[5];
    ctx.beginPath(); ctx.moveTo(d0[0], d0[1] + 0.5); ctx.quadraticCurveTo(d0[0] - L * 0.04, d0[1] - W0 * 0.9, d1[0] - L * 0.02, d1[1] - W0 * 0.45); ctx.lineTo(d1[0], d1[1] + 0.5); ctx.fill();
    const p0 = bot[4], p1 = bot[5];
    ctx.beginPath(); ctx.moveTo(p0[0], p0[1] - 0.5); ctx.lineTo(p1[0] - L * 0.03, p1[1] + W0 * 0.45); ctx.lineTo(p1[0], p1[1] - 0.5); ctx.fill();

    // body
    const g = ctx.createLinearGradient(0, -W0, 0, W0);
    g.addColorStop(0, rgb(back, 1)); g.addColorStop(0.42, rgb(mid, 1)); g.addColorStop(0.62, rgb(belly, 1)); g.addColorStop(1, rgb(belly, 0.9));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(nose + L * 0.03, spine[0][1]);
    for (let i = 0; i <= N; i++) ctx.lineTo(top[i][0], top[i][1]);
    for (let i = N; i >= 0; i--) ctx.lineTo(bot[i][0], bot[i][1]);
    ctx.closePath();
    ctx.fill();

    // silver flash as the fish turns
    if (flash > 0.02) { ctx.fillStyle = `rgba(235,248,255,${flash * 0.55})`; ctx.fill(); }

    if (L > 11) {
      ctx.strokeStyle = `rgba(235,248,255,${0.18 + flash * 0.3})`; ctx.lineWidth = Math.max(0.5, L * 0.012);
      ctx.beginPath(); ctx.moveTo(spine[1][0], spine[1][1] - W0 * 0.15);
      for (let i = 2; i < N; i++) ctx.lineTo(spine[i][0], spine[i][1] - W0 * 0.1);
      ctx.stroke();
      ctx.strokeStyle = rgb(back, 0.5); ctx.lineWidth = Math.max(0.5, L * 0.015);
      ctx.beginPath(); ctx.arc(nose - L * 0.2, spine[1][1], W0 * 0.75, -1, 1); ctx.stroke();
      ctx.fillStyle = "rgba(8,14,24,.95)";
      ctx.beginPath(); ctx.arc(nose - L * 0.1, spine[0][1] - W0 * 0.2, Math.max(0.8, L * 0.035), 0, 6.283); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.8)";
      ctx.beginPath(); ctx.arc(nose - L * 0.095, spine[0][1] - W0 * 0.26, Math.max(0.3, L * 0.012), 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }

  function drawSchools(t) {
    const shallow = 1 - smooth(0.55, 0.95, depth);
    for (let i = schools.length - 1; i >= 0; i--) {
      const sc = schools[i];
      sc.ph += 0.0035;
      const heading = Math.sin(sc.ph) * 0.22;
      const svx = Math.cos(heading) * sc.speed * sc.dir, svy = Math.sin(heading) * sc.speed * 0.5;
      sc.cx += svx; sc.cy += svy;
      if (sc.cy < H * 0.1) sc.cy += 0.6; else if (sc.cy > H * 0.9) sc.cy -= 0.6;

      const off = sc.dir > 0 ? sc.cx > W + 320 : sc.cx < -320;
      if (off) {
        if (sc.fast) { schools.splice(i, 1); continue; }
        schools[i] = newSchool(0, false, sc.solo);
        continue;
      }

      const vis = sc.fast ? 0.95 : (0.35 + shallow * 0.65);
      const alpha = (0.35 + sc.z * 0.6) * vis;
      const haze = (1 - sc.z) * 0.6 + depth * 0.2;
      for (const f of sc.fish) {
        const tx = sc.cx + f.ox + Math.sin(t * 0.0008 + f.j) * 12;
        const ty = sc.cy + f.oy + Math.cos(t * 0.001 + f.j) * 9;
        const pull = sc.scared ? 0.0006 : 0.0025;
        f.vx += (tx - f.x) * pull + (svx - f.vx) * 0.04;
        f.vy += (ty - f.y) * pull + (svy - f.vy) * 0.04;
        f.x += f.vx; f.y += f.vy;
        const sp = Math.hypot(f.vx, f.vy);
        f.ph += 0.08 + sp * (sc.solo ? 0.05 : 0.09);
        const ang = Math.atan2(f.vy, f.vx);
        const flash = sc.solo ? 0 : Math.pow(Math.max(0, Math.sin(t * 0.0015 + f.j * 3 + f.x * 0.004)), 12);
        drawFish(f.x, f.y, sc.len * f.s, ang, f.ph, sc.pal, alpha, haze, sc.solo ? 0.045 : 0.06, flash);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawJelly(j, t, vis) {
    const pulse = Math.sin(t * 0.0022 + j.ph);
    const sx = j.s * (1 + pulse * 0.07), sy = j.s * (0.82 - pulse * 0.08);
    const x = j.x + Math.sin(t * 0.0006 + j.ph) * 14, y = j.y;
    const c = `hsla(${j.hue}, 100%, 72%,`;

    ctx.globalCompositeOperation = "lighter";
    // halo
    const halo = ctx.createRadialGradient(x, y, 0, x, y, j.s * 2.6);
    halo.addColorStop(0, c + (0.38 * vis) + ")"); halo.addColorStop(1, c + "0)");
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, j.s * 2.6, 0, 6.283); ctx.fill();

    // tentacles
    ctx.lineCap = "round";
    const n = 7;
    for (let k = 0; k < n; k++) {
      const tx = x - sx * 0.8 + (k / (n - 1)) * sx * 1.6;
      const len = j.s * (2.2 + (k % 3) * 0.6);
      ctx.strokeStyle = c + (0.35 * vis) + ")"; ctx.lineWidth = k % 2 ? 0.8 : 1.4;
      ctx.beginPath(); ctx.moveTo(tx, y + 2);
      for (let seg = 1; seg <= 4; seg++) {
        const yy = y + (len / 4) * seg;
        const xx = tx + Math.sin(t * 0.002 + j.ph + k + seg * 0.9) * (3 + seg * 2.2);
        ctx.lineTo(xx, yy);
      }
      ctx.stroke();
    }
    // oral arms (frilly)
    ctx.strokeStyle = c + (0.5 * vis) + ")"; ctx.lineWidth = 2.4;
    for (let k = -1; k <= 1; k += 2) {
      ctx.beginPath(); ctx.moveTo(x + k * sx * 0.2, y);
      ctx.bezierCurveTo(x + k * sx * 0.4 + Math.sin(t * 0.0018 + j.ph) * 6, y + j.s * 0.8, x - k * sx * 0.2, y + j.s * 1.2, x + k * sx * 0.1 + Math.sin(t * 0.002 + k) * 8, y + j.s * 1.7);
      ctx.stroke();
    }

    // bell
    const bell = ctx.createRadialGradient(x, y - sy * 0.5, sy * 0.1, x, y, sx * 1.1);
    bell.addColorStop(0, `rgba(240, 252, 255, ${0.75 * vis})`);
    bell.addColorStop(0.45, c + (0.45 * vis) + ")");
    bell.addColorStop(1, c + (0.08 * vis) + ")");
    ctx.fillStyle = bell;
    ctx.beginPath();
    ctx.moveTo(x - sx, y);
    ctx.bezierCurveTo(x - sx, y - sy * 1.35, x + sx, y - sy * 1.35, x + sx, y);
    const sc = 6; // scalloped rim
    for (let k = sc; k >= 0; k--) {
      const px = x - sx + (k / sc) * sx * 2;
      ctx.quadraticCurveTo(px + sx / sc, y + 4 + pulse * 1.5, px, y);
    }
    ctx.fill();
    ctx.strokeStyle = `rgba(230, 250, 255, ${0.5 * vis})`; ctx.lineWidth = 1;
    ctx.stroke();
    ctx.globalCompositeOperation = "source-over";
  }

  function drawJellies(t) {
    const vis = smooth(0.25, 0.6, depth);
    if (vis <= 0.01) return;
    for (const j of jellies) {
      const boost = j.boost || 0;
      j.y -= j.vy * (1 + Math.max(0, Math.sin(t * (0.0022 + boost * 0.002) + j.ph)) * 1.4) * (1 + boost);
      if (boost) j.boost = boost > 0.05 ? boost * 0.985 : 0;
      j.x += j.drift;
      if (j.y < -j.s * 4) Object.assign(j, newJelly(0, false));
      drawJelly(j, t, vis);
    }
  }

  function frame(t) {
    rafId = null;
    if (!enabled || document.hidden) return;
    ctx.clearRect(0, 0, W, H);
    drawSnow(t);
    drawSchools(t);
    drawJellies(t);
    drawBubbles(t);
    last = t;
    rafId = requestAnimationFrame(frame);
  }

  function drawStatic() {
    ctx.clearRect(0, 0, W, H);
    const t = last || 0;
    ctx.fillStyle = "#cdefff";
    for (const p of snow) { ctx.globalAlpha = p.a * 0.6; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill(); }
    ctx.globalAlpha = 1;
    const vis = smooth(0.25, 0.6, depth);
    if (vis > 0.01) jellies.forEach((j) => drawJelly(j, t, vis));
  }

  function start() { if (rafId == null && enabled && !document.hidden) rafId = requestAnimationFrame(frame); }

  /* ---------- public API ---------- */
  Ocean.setDepth = (d) => {
    depth = Math.min(1, Math.max(0, d));
    if (!enabled) drawStatic();
  };
  Ocean.setEnabled = (on) => {
    enabled = !!on;
    if (enabled) start();
    else { if (rafId) cancelAnimationFrame(rafId); rafId = null; drawStatic(); }
  };
  Ocean.burst = (count) => {
    if (!enabled) return;
    const n = count || (isMobile() ? 10 : 22);
    for (let i = 0; i < n; i++) {
      burst.push({ x: rand(W * 0.05, W * 0.95), y: H + rand(0, 160), r: rand(3, 11), vy: rand(1.6, 3.4), ph: rand(0, 6.28), life: 1 });
    }
  };
  Ocean.burstAt = (x, y, count) => {
    if (!enabled) return;
    for (let i = 0; i < (count || 8); i++) burst.push({ x: x + rand(-20, 20), y: y + rand(-6, 6), r: rand(2, 6), vy: rand(1.2, 2.6), ph: rand(0, 6.28), life: 0.8 });
  };
  Ocean.dash = () => { if (enabled) schools.push(newSchool(0, true)); };

  // ----- click interaction: frighten fish / jellyfish under the pointer -----
  function findHit(x, y) {
    const shallow = 1 - smooth(0.55, 0.95, depth);
    for (const sc of schools) {
      if (!sc.fast && 0.35 + shallow * 0.65 < 0.45) continue;
      for (const f of sc.fish) {
        if (Math.hypot(f.x - x, f.y - y) < sc.len * f.s * 0.9 + 12) return { type: "school", sc };
      }
    }
    if (smooth(0.25, 0.6, depth) > 0.15) {
      for (const j of jellies) {
        const jx = j.x + Math.sin(performance.now() * 0.0006 + j.ph) * 14;
        if (Math.hypot(jx - x, (j.y + j.s * 0.6) - y) < j.s * 1.7) return { type: "jelly", j };
      }
    }
    return null;
  }
  Ocean.hitTest = (x, y) => enabled && !!findHit(x, y);
  Ocean.poke = (x, y) => {
    if (!enabled) return false;
    const h = findHit(x, y);
    if (!h) return false;
    if (h.type === "school") {
      const sc = h.sc;
      if (!sc.scared) { sc.scared = true; sc.speed = Math.max(sc.speed * 4.5, 4.5); }
      for (const f of sc.fish) {
        const dx = f.x - x, dy = f.y - y, d = Math.max(20, Math.hypot(dx, dy));
        f.vx += sc.dir * rand(3, 6) + (dx / d) * rand(1, 3);
        f.vy += (dy / d) * rand(2, 4);
      }
    } else {
      h.j.boost = 9;
    }
    Ocean.burstAt(x, y, 10);
    return true;
  };

  document.addEventListener("visibilitychange", start);
  let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(resize, 150); });
  resize();
  start();
})();
