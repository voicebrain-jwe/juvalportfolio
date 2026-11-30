/* =========================================================
   main.js — UI, scroll journey, interactions.
   Works without GSAP / Lucide (progressive enhancement).
   ========================================================= */
(function () {
  "use strict";

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const root = document.documentElement;
  const Ocean = window.Ocean || { burst() {}, burstAt() {}, dash() {}, setDepth() {}, setEnabled() {} };
  const hasGSAP = !!(window.gsap && window.ScrollTrigger);
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const icons = () => { if (window.lucide && window.lucide.createIcons) { try { window.lucide.createIcons(); } catch (e) { /* ignore */ } } };
  icons();

  const yearEl = $("#year"); if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------------- Motion preference ---------------- */
  const stored = localStorage.getItem("ljt-motion");
  let motionOn = stored ? stored === "on" : !prefersReduced;
  const motionBtn = $("#motionToggle");

  function applyMotion() {
    root.classList.toggle("motion-off", !motionOn);
    motionBtn.setAttribute("aria-pressed", String(motionOn));
    motionBtn.setAttribute("aria-label", motionOn ? "Pause animations" : "Play animations");
    motionBtn.title = motionOn ? "Animations (on)" : "Animations (off)";
    Ocean.setEnabled(motionOn);
    if (!motionOn) $$(".reveal").forEach((el) => el.classList.add("in"));
    if (hasGSAP) ScrollTrigger.getAll().forEach((st) => (motionOn ? st.enable() : st.disable()));
    setupCursor();
    if (typeof syncVideos === "function") syncVideos();
  }
  motionBtn.addEventListener("click", () => {
    motionOn = !motionOn;
    localStorage.setItem("ljt-motion", motionOn ? "on" : "off");
    applyMotion();
    toast(motionOn ? "Animations on" : "Animations paused");
  });

  /* ---------------- Loader ---------------- */
  const loader = $("#loader");
  (function runLoader() {
    if (!loader) return;
    const bar = $("#loaderBar"), pct = $("#loaderPct");
    const imgs = $$("img").filter((i) => i.loading !== "lazy");
    let done = 0;
    const total = imgs.length + 1;
    const update = () => { const p = Math.round((done / total) * 100); bar.style.width = p + "%"; pct.textContent = p; };
    imgs.forEach((img) => {
      if (img.complete) { done++; } else { img.addEventListener("load", () => { done++; update(); }, { once: true }); img.addEventListener("error", () => { done++; update(); }, { once: true }); }
    });
    update();
    const startT = performance.now();
    let finished = false;
    const finish = () => {
      if (finished) return; finished = true;
      done = total; update();
      const wait = Math.max(0, 450 - (performance.now() - startT));
      setTimeout(() => { loader.classList.add("done"); heroIntro(); setTimeout(() => loader.remove(), 900); }, wait);
    };
    if (document.readyState === "complete") finish(); else window.addEventListener("load", finish, { once: true });
    setTimeout(finish, 2600); // never block longer than this
  })();

  /* ---------------- Hero intro ---------------- */
  function heroIntro() {
    if (!hasGSAP || !motionOn) return;
    gsap.from(".hero-anim", { y: 40, opacity: 0, duration: 1.1, ease: "power3.out", stagger: 0.12, clearProps: "all" });
    Ocean.burst();
  }

  /* ---------------- Typing effect ---------------- */
  (function typing() {
    const el = $("#typed"); if (!el) return;
    const roles = ["Full-Stack Web Developer", "Network & Systems Enthusiast", "Embedded Systems Integrator", "Accessibility Tech Builder", "Lead Developer of VoiceBrain"];
    let r = 0, i = roles[0].length, del = false;
    function tick() {
      if (!motionOn) { r = 0; i = roles[0].length; del = false; el.textContent = roles[0]; return setTimeout(tick, 1000); }
      const w = roles[r];
      if (!del) {
        if (i < w.length) { i++; el.textContent = w.slice(0, i); return setTimeout(tick, 70); }
        del = true; return setTimeout(tick, 1900);
      }
      if (i > 0) { i--; el.textContent = w.slice(0, i); return setTimeout(tick, 32); }
      del = false; r = (r + 1) % roles.length; return setTimeout(tick, 350);
    }
    setTimeout(tick, 2200);
  })();

  /* ---------------- Navigation ---------------- */
  const nav = $("#nav"), navToggle = $("#navToggle"), navLinks = $("#navLinks");
  function closeMenu() { navLinks.classList.remove("open"); navToggle.setAttribute("aria-expanded", "false"); navToggle.setAttribute("aria-label", "Open menu"); }
  navToggle.addEventListener("click", () => {
    const open = !navLinks.classList.contains("open");
    navLinks.classList.toggle("open", open);
    navToggle.setAttribute("aria-expanded", String(open));
    navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    if (open) navLinks.querySelector("a").focus();
  });
  $$("a", navLinks).forEach((a) => a.addEventListener("click", closeMenu));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && navLinks.classList.contains("open")) { closeMenu(); navToggle.focus(); } });
  document.addEventListener("click", (e) => { if (navLinks.classList.contains("open") && !nav.contains(e.target)) closeMenu(); });

  /* ---------------- Scroll journey: depth, colors, gauge ---------------- */
  const zones = $$(".zone");
  const gaugeFill = $("#gaugeFill"), gaugeMarker = $("#gaugeMarker"), depthValue = $("#depthValue"), depthZone = $("#depthZone");
  const oceanBg = $("#oceanBg"), rays = $("#rays"), glow = $("#surfaceGlow"), whale = $("#whaleWrap");
  const lumis = $("#lumis");
  const tlLine = $("#tlProgress"), timeline = $(".timeline");
  const MAX_DEPTH = 10935;
  const stops = [
    [0.00, [4, 52, 112]], [0.12, [3, 40, 94]], [0.28, [3, 30, 74]], [0.45, [2, 23, 58]],
    [0.62, [2, 17, 45]], [0.80, [1, 12, 33]], [1.00, [1, 7, 20]]
  ];
  const mix = (p) => {
    for (let k = 1; k < stops.length; k++) {
      if (p <= stops[k][0]) {
        const [p0, c0] = stops[k - 1], [p1, c1] = stops[k];
        const t = (p - p0) / (p1 - p0);
        return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * t)).join(",")})`;
      }
    }
    return "rgb(2,11,24)";
  };
  const clamp01 = (v) => Math.min(1, Math.max(0, v));

  let ticking = false;
  function onScroll() {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = window.scrollY;
      const max = Math.max(1, root.scrollHeight - window.innerHeight);
      const p = clamp01(y / max);
      nav.classList.toggle("scrolled", y > 30);

      oceanBg.style.backgroundColor = mix(p);
      const light = 1 - clamp01(p / 0.4);
      rays.style.opacity = light; glow.style.opacity = light;
      whale.style.opacity = 0.15 + 0.85 * (1 - clamp01((p - 0.05) / 0.35));
      Ocean.setDepth(p);
      if (lumis) lumis.style.opacity = 0.22 + 0.78 * clamp01((p - 0.12) / 0.4);

      gaugeFill.style.height = p * 100 + "%";
      gaugeMarker.style.top = p * 100 + "%";

      // depth in meters, interpolated between section markers
      const mid = y + window.innerHeight * 0.5;
      let meters = 0;
      for (let i = 0; i < zones.length; i++) {
        const z = zones[i], top = z.offsetTop, next = zones[i + 1];
        if (mid >= top) {
          const d0 = i === 0 ? 0 : +zones[i - 1].dataset.depth;
          const d1 = +z.dataset.depth;
          const span = (next ? next.offsetTop : root.scrollHeight) - top;
          meters = d0 + (d1 - d0) * clamp01((mid - top) / span);
        }
      }
      if (p > 0.995) meters = MAX_DEPTH;
      depthValue.textContent = Math.round(meters).toLocaleString("en-US");

      if (timeline && tlLine) {
        const r = timeline.getBoundingClientRect();
        tlLine.style.height = clamp01((window.innerHeight * 0.6 - r.top) / r.height) * 100 + "%";
      }
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  /* ---------------- Section transitions (both directions) ---------------- */
  let current = null, firstZone = true;
  const pod = $("#pod");
  function swimDolphins(reverse) {
    if (!motionOn || !pod) return;
    pod.classList.remove("swim", "reverse"); void pod.offsetWidth;
    pod.classList.toggle("reverse", !!reverse);
    pod.classList.add("swim");
  }
  pod && pod.addEventListener("animationend", (e) => { if (e.target.classList.contains("d3")) pod.classList.remove("swim"); });

  const zoneObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const z = entry.target;
      if (z === current) return;
      const goingDown = current ? zones.indexOf(z) > zones.indexOf(current) : true;
      current = z;
      depthZone.textContent = z.dataset.zone;
      $$(".nav-links a").forEach((a) => a.classList.toggle("active", a.dataset.nav === z.id));
      if (firstZone) { firstZone = false; return; }
      Ocean.burst();
      if (z.dataset.creature === "dolphins") swimDolphins(!goingDown);
      else Ocean.dash();
    });
  }, { rootMargin: "-45% 0px -54% 0px" });
  zones.forEach((z) => zoneObserver.observe(z));

  /* ---------------- Reveal on scroll ---------------- */
  if ("IntersectionObserver" in window) {
    root.classList.add("reveal-ready");
    const revealObs = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("in"); revealObs.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
    $$(".reveal").forEach((el) => {
      const sibs = Array.from(el.parentElement.children).filter((c) => c.classList.contains("reveal"));
      el.style.transitionDelay = Math.min(sibs.indexOf(el), 6) * 80 + "ms";
      revealObs.observe(el);
    });
  }

  /* ---------------- GSAP enhancements (optional) ---------------- */
  if (hasGSAP) {
    gsap.registerPlugin(ScrollTrigger);
    gsap.to(".whale", { yPercent: -45, ease: "none", scrollTrigger: { trigger: "#home", start: "top top", endTrigger: "#skills", end: "bottom top", scrub: 1 } });
    if (window.innerWidth > 960) {
      gsap.to(".p1", { y: -60, ease: "none", scrollTrigger: { trigger: ".phones", start: "top bottom", end: "bottom top", scrub: 1 } });
      gsap.to(".p3", { y: -100, ease: "none", scrollTrigger: { trigger: ".phones", start: "top bottom", end: "bottom top", scrub: 1 } });
    }
    gsap.to(".spotlight", { opacity: 1, ease: "none", scrollTrigger: { trigger: "#voicebrain", start: "top 80%", end: "top 20%", scrub: true } });
    gsap.set(".spotlight", { opacity: 0.2 });
    gsap.fromTo(".cine-video", { scale: 1.18 }, { scale: 1, ease: "none", scrollTrigger: { trigger: ".cine", start: "top bottom", end: "bottom top", scrub: true } });
    gsap.fromTo(".cine-copy", { y: 60 }, { y: -40, ease: "none", scrollTrigger: { trigger: ".cine", start: "top bottom", end: "bottom top", scrub: true } });
    gsap.to(".hero-text", { y: -80, opacity: 0.2, ease: "none", scrollTrigger: { trigger: "#home", start: "top top", end: "bottom top", scrub: true } });
  }


  /* ---------------- Real footage: play only when visible & motion is on ---------------- */
  const videos = $$("video[data-auto]");
  const visibleVideos = new Set();
  function syncVideos() {
    videos.forEach((v) => {
      if (motionOn && visibleVideos.has(v)) { const pr = v.play(); if (pr && pr.catch) pr.catch(() => {}); }
      else v.pause();
    });
  }
  if ("IntersectionObserver" in window) {
    const vObs = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) visibleVideos.add(e.target); else visibleVideos.delete(e.target); });
      syncVideos();
    }, { threshold: 0.1 });
    videos.forEach((v) => vObs.observe(v));
    const cine = $(".cine");
    if (cine) new IntersectionObserver((es) => es.forEach((e) => cine.classList.toggle("in", e.isIntersecting)), { threshold: 0.3 }).observe(cine);
  } else {
    videos.forEach((v) => visibleVideos.add(v));
  }
  document.addEventListener("visibilitychange", () => { if (document.hidden) videos.forEach((v) => v.pause()); else syncVideos(); });

  /* ---------------- Ripple + bubble bursts on click ---------------- */
  function ripple(e, el) {
    const r = el.getBoundingClientRect();
    const size = Math.max(r.width, r.height) * 2.2;
    const s = document.createElement("span");
    s.className = "ripple";
    s.style.width = s.style.height = size + "px";
    const cx = (e.clientX || r.left + r.width / 2) - r.left, cy = (e.clientY || r.top + r.height / 2) - r.top;
    s.style.left = cx - size / 2 + "px"; s.style.top = cy - size / 2 + "px";
    el.appendChild(s);
    setTimeout(() => s.remove(), 800);
  }
  function bubbleBurst(x, y, n) {
    for (let i = 0; i < n; i++) {
      const b = document.createElement("span");
      const size = 4 + Math.random() * 10;
      b.className = "click-bubble";
      b.style.width = b.style.height = size + "px";
      b.style.left = x - size / 2 + "px"; b.style.top = y - size / 2 + "px";
      b.style.setProperty("--dx", (Math.random() - 0.5) * 90 + "px");
      b.style.setProperty("--dy", -(40 + Math.random() * 110) + "px");
      b.style.setProperty("--t", 0.7 + Math.random() * 0.7 + "s");
      document.body.appendChild(b);
      setTimeout(() => b.remove(), 1500);
    }
  }
  document.addEventListener("click", (e) => {
    const el = e.target.closest(".btn, .icon-btn, .card-cta, .social");
    if (!el || !motionOn) return;
    ripple(e, el);
    const r = el.getBoundingClientRect();
    const x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2;
    bubbleBurst(x, y, el.classList.contains("resume-download-btn") ? 14 : 6);
  });

  /* ---------------- Custom cursor ---------------- */
  let cursorBuilt = false, dot, ring;
  function setupCursor() {
    const want = finePointer && motionOn;
    root.classList.toggle("has-cursor", want);
    if (!want) { if (dot) { dot.style.display = ring.style.display = "none"; } return; }
    if (cursorBuilt) { dot.style.display = ring.style.display = ""; return; }
    cursorBuilt = true;
    dot = document.createElement("div"); dot.className = "cursor-dot";
    ring = document.createElement("div"); ring.className = "cursor-ring";
    document.body.append(dot, ring);
    let mx = -100, my = -100, rx = -100, ry = -100;
    window.addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; dot.style.transform = `translate(${mx}px, ${my}px)`; }, { passive: true });
    (function loop() { rx += (mx - rx) * 0.18; ry += (my - ry) * 0.18; ring.style.transform = `translate(${rx}px, ${ry}px)`; requestAnimationFrame(loop); })();
    document.addEventListener("pointerover", (e) => { ring.classList.toggle("hover", !!e.target.closest("a, button, .project, .skill-card, .tech li")); });
    document.addEventListener("pointerleave", () => { mx = my = -100; });
  }

  /* ---------------- Copy email ---------------- */
  const toastEl = $("#toast"); let toastT;
  function toast(msg) { toastEl.textContent = msg; toastEl.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("show"), 2200); }
  const copyBtn = $("#copyEmail");
  copyBtn && copyBtn.addEventListener("click", async () => {
    const email = copyBtn.dataset.email;
    let ok = false;
    try { await navigator.clipboard.writeText(email); ok = true; }
    catch (e) {
      const ta = document.createElement("textarea"); ta.value = email; ta.setAttribute("readonly", ""); ta.style.position = "fixed"; ta.style.opacity = "0";
      document.body.appendChild(ta); ta.select(); try { ok = document.execCommand("copy"); } catch (_) { ok = false; } ta.remove();
    }
    const label = copyBtn.querySelector("span");
    if (ok) { label.textContent = "Copied!"; toast("Email copied to clipboard"); setTimeout(() => (label.textContent = "Copy email"), 2000); }
    else toast("Copy failed. Email: " + email);
  });

  /* ---------------- Back to surface ---------------- */
  $("#backToSurface").addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: motionOn ? "smooth" : "auto" });
    Ocean.burst(40);
  });

  /* ---------------- Modals ---------------- */
  const modal = $("#modal"), modalBody = $("#modalBody");
  let lastFocus = null;
  const VB = "assets/images/voicebrain/";
  const projects = {
    voicebrain: `
      <p class="m-kind">Featured Project · Android Accessibility App</p>
      <h3 id="modalTitle">VoiceBrain</h3>
      <p>An AI voice assistant for blind and visually impaired users. Object detection, navigation, OCR, and a voice assistant, all controlled by voice, online or offline, in Filipino and English.</p>
      <h4>Screenshots</h4>
      <div class="m-gallery">
        <figure><img src="${VB}slide1.webp" alt="Voice assistant screen" loading="lazy" width="480" height="1010"><figcaption>Voice Assistant</figcaption></figure>
        <figure><img src="${VB}slide2.webp" alt="Object detection screen" loading="lazy" width="480" height="1010"><figcaption>Object Detection</figcaption></figure>
        <figure><img src="${VB}slide3.webp" alt="Obstacle and guidance screen" loading="lazy" width="480" height="1010"><figcaption>Obstacle &amp; Guidance</figcaption></figure>
        <figure><img src="${VB}slide5.webp" alt="Text reader screen" loading="lazy" width="480" height="1010"><figcaption>Text Reader</figcaption></figure>
        <figure><img src="${VB}slide7.webp" alt="Money detection screen" loading="lazy" width="480" height="1010"><figcaption>Money Detection</figcaption></figure>
        <figure><img src="${VB}slide8.webp" alt="Help signal screen" loading="lazy" width="480" height="1010"><figcaption>Help Signal</figcaption></figure>
      </div>
      <h4>My Contribution: Lead Developer, System Architect &amp; AI</h4>
      <ul>
        <li>Engineered an offline-first Android accessibility platform combining real-time computer vision with TF-Luna LiDAR distance telemetry for hands-free obstacle detection.</li>
        <li>Integrated text-to-speech, audio processing, and communication features for interactive hardware environments and automated responses.</li>
        <li>Designed and fabricated custom wearable MagSafe enclosures using PETG HF filament for impact resistance and thermal durability.</li>
      </ul>
      <h4>Privacy by Design</h4>
      <p>No accounts, no ads, and no analytics SDKs. Most processing happens on the device.</p>
      <h4>Team</h4>
      <p>Louis Juval Tabernero (Lead Developer), Armi Charisma Rayos (Web Developer, UI/UX), Jhon Erick Recaro (Machine Learning Engineer).</p>
      <div class="actions" style="margin-top:20px">
        <a class="btn btn-primary" href="https://voicebrain.online" target="_blank" rel="noopener"><i data-lucide="external-link"></i>Visit Official Website</a>
        <a class="btn btn-glass" href="https://github.com/voicebrain-jwe/voicebrain/releases" target="_blank" rel="noopener"><i data-lucide="download"></i>Releases (Android APK)</a>
      </div>`,
    mediserve: `
      <p class="m-kind">Web System</p>
      <h3 id="modalTitle">MediServe</h3>
      <p>A medical scheduling and clinic management system.</p>
      <ul>
        <li>Built on an MVC architecture using PHP and MySQL, with SMTP email verification.</li>
        <li>Implemented role-based authentication, an administrative dashboard, automated email notifications, and clinic appointment tracking.</li>
      </ul>
      <ul class="badges"><li>PHP</li><li>MySQL</li><li>MVC</li><li>SMTP</li><li>Role-based auth</li></ul>`,
    todamax: `
      <p class="m-kind">Business &amp; Product Concept</p>
      <h3 id="modalTitle">TodaMax</h3>
      <p>A digital transit optimization platform concept for regional transit management.</p>
      <ul>
        <li>Developed market analysis and operational metrics for the regional digital transit concept.</li>
        <li>Modeled revenue commission structures and Serviceable Obtainable Market (SOM) estimates.</li>
      </ul>
      <ul class="badges"><li>Market Analysis</li><li>Revenue Modeling</li><li>SOM Estimation</li></ul>`,
    netlabs: `
      <p class="m-kind">Academic Systems Work · Mindoro State University</p>
      <h3 id="modalTitle">Virtualized Network Labs</h3>
      <ul>
        <li>Configured virtualized network environments and automated MySQL database backups using VMware Workstation.</li>
        <li>Diagnosed network-domain configuration and Active Directory issues in simulated system deployments.</li>
      </ul>
      <ul class="badges"><li>VMware Workstation</li><li>Active Directory DS</li><li>TCP/IP</li><li>DNS</li><li>DHCP</li><li>Linux</li><li>MySQL</li></ul>`
  };

  function openModal(html, trigger) {
    lastFocus = trigger || document.activeElement;
    modalBody.innerHTML = html;
    icons();
    if (typeof modal.showModal === "function") modal.showModal(); else modal.setAttribute("open", "");
    document.body.style.overflow = "hidden";
    $("#modalClose").focus();
  }
  function closeModal() {
    if (modal.open && typeof modal.close === "function") modal.close(); else modal.removeAttribute("open");
  }
  modal.addEventListener("close", () => { document.body.style.overflow = ""; modalBody.innerHTML = ""; if (lastFocus) lastFocus.focus(); });
  $("#modalClose").addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });
  $$("[data-modal]").forEach((btn) => btn.addEventListener("click", () => openModal(projects[btn.dataset.modal], btn)));

  // Certificates: a preview button appears for any cert that has an image path
  $$(".cert").forEach((c) => {
    const src = c.dataset.certImg;
    if (!src) return;
    const title = c.querySelector("b").textContent;
    const b = document.createElement("button");
    b.type = "button"; b.className = "cert-preview"; b.textContent = "Preview";
    b.setAttribute("aria-label", "Preview certificate: " + title);
    b.addEventListener("click", () => openModal(`<p class="m-kind">Certificate</p><h3 id="modalTitle">${title}</h3><img src="${src}" alt="Certificate: ${title}" style="border-radius:14px;margin-top:14px">`, b));
    c.appendChild(b);
  });

  /* ---------------- Ocean ambience (Web Audio, muted by default) ---------------- */
  const soundBtn = $("#soundToggle");
  let audio = null, soundOn = false;
  function buildAudio() {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    const ac = new AC();
    const len = ac.sampleRate * 4, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; lastOut = (lastOut + 0.02 * w) / 1.02; d[i] = lastOut * 3.2; } // brown noise
    const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 420;
    const gain = ac.createGain(); gain.gain.value = 0;
    const lfo = ac.createOscillator(); lfo.frequency.value = 0.08;
    const lfoGain = ac.createGain(); lfoGain.gain.value = 160;
    lfo.connect(lfoGain).connect(lp.frequency);
    src.connect(lp).connect(gain).connect(ac.destination);
    src.start(); lfo.start();
    let blipT = null;
    const blip = () => { // occasional soft bubble sound
      if (!soundOn) return;
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
      o.type = "sine"; o.frequency.setValueAtTime(300 + Math.random() * 300, t); o.frequency.exponentialRampToValueAtTime(900 + Math.random() * 500, t + 0.12);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.04, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.2);
      blipT = setTimeout(blip, 1800 + Math.random() * 4000);
    };
    return { ac, gain, blip, stopBlip: () => clearTimeout(blipT) };
  }
  soundBtn.addEventListener("click", async () => {
    soundOn = !soundOn;
    if (soundOn && !audio) audio = buildAudio();
    if (!audio) { toast("Audio isn't supported in this browser"); soundOn = false; return; }
    if (audio.ac.state === "suspended") await audio.ac.resume();
    const t = audio.ac.currentTime;
    audio.gain.gain.cancelScheduledValues(t);
    audio.gain.gain.setTargetAtTime(soundOn ? 0.22 : 0, t, 0.6);
    if (soundOn) audio.blip(); else audio.stopBlip();
    soundBtn.setAttribute("aria-pressed", String(soundOn));
    soundBtn.setAttribute("aria-label", soundOn ? "Turn ocean ambience off" : "Turn ocean ambience on");
    soundBtn.title = soundOn ? "Ocean ambience (on)" : "Ocean ambience (off)";
  });

  applyMotion();
})();
