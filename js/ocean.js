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
    jellies = Array.from({ length: m ? 3 : 6 }, (_, i) => newJelly(i, true));
  }

  function newBubble(anyY) {
    return { x: rand(0, W), y: anyY ? rand(0, H) : H + rand(10, 80), r: rand(1.5, 4.5), vy: rand(0.35, 0.9), ph: rand(0, 6.28), amp: rand(0.2, 0.7) };
  }

  function newSchool(i, fast) {
    const dir = Math.random() > 0.5 ? 1 : -1;
    const n = isMobile() ? 9 : 14;
    const size = fast ? rand(0.8, 1.1) : rand(0.6, 1.0);
    return {
      dir, x: dir > 0 ? -rand(100, 600) : W + rand(100, 600),
      baseY: rand(H * 0.15, H * 0.85), speed: fast ? rand(3.2, 4.2) : rand(0.5, 1.0), fast: !!fast,
      ph: rand(0, 6.28), size, life: 1,
      fish: Array.from({ length: n }, () => ({ ox: rand(-90, 90), oy: rand(-36, 36), ph: rand(0, 6.28), s: rand(0.75, 1.25) }))
    };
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

  function drawFish(x, y, s, dir, wig, color) {
    ctx.save();
    ctx.translate(x, y); ctx.scale(dir * s, s);
    ctx.fillStyle = color;
    ctx.beginPath(); // body
    ctx.moveTo(10, 0);
    ctx.quadraticCurveTo(3, -4.2, -6, -1.2);
    ctx.lineTo(-6, 1.2);
    ctx.quadraticCurveTo(3, 4.2, 10, 0);
    ctx.fill();
    ctx.save(); // tail
    ctx.translate(-6, 0); ctx.rotate(wig);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-5, -3.6); ctx.lineTo(-4, 0); ctx.lineTo(-5, 3.6); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  function drawSchools(t) {
    const shallow = 1 - smooth(0.55, 0.95, depth);
    for (let i = schools.length - 1; i >= 0; i--) {
      const sc = schools[i];
      sc.x += sc.speed * sc.dir;
      const y0 = sc.baseY + Math.sin(t * 0.0005 + sc.ph) * 40;
      const off = sc.dir > 0 ? sc.x > W + 250 : sc.x < -250;
      if (off) {
        if (sc.fast) { schools.splice(i, 1); continue; }
        Object.assign(sc, newSchool(i));
        continue;
      }
      const alpha = sc.fast ? 0.75 : 0.18 + shallow * 0.32;
      const color = `rgba(170, 230, 255, ${alpha})`;
      for (const f of sc.fish) {
        const fx = sc.x + f.ox + Math.sin(t * 0.0012 + f.ph) * 8;
        const fy = y0 + f.oy + Math.cos(t * 0.0015 + f.ph) * 6;
        const wig = Math.sin(t * (sc.fast ? 0.03 : 0.012) + f.ph) * 0.45;
        drawFish(fx, fy, sc.size * f.s * 1.25, sc.dir, wig, color);
      }
    }
  }

  function drawJelly(j, t, vis) {
    const pulse = Math.sin(t * 0.0022 + j.ph);
    const sx = j.s * (1 + pulse * 0.07), sy = j.s * (0.82 - pulse * 0.08);
    const x = j.x + Math.sin(t * 0.0006 + j.ph) * 14, y = j.y;
    const c = `hsla(${j.hue}, 100%, 72%,`;

    // halo
    const halo = ctx.createRadialGradient(x, y, 0, x, y, j.s * 2.6);
    halo.addColorStop(0, c + (0.28 * vis) + ")"); halo.addColorStop(1, c + "0)");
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
  }

  function drawJellies(t) {
    const vis = smooth(0.25, 0.6, depth);
    if (vis <= 0.01) return;
    for (const j of jellies) {
      j.y -= j.vy * (1 + Math.max(0, Math.sin(t * 0.0022 + j.ph)) * 1.4);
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

  document.addEventListener("visibilitychange", start);
  let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(resize, 150); });
  resize();
  start();
})();
