/* Crawlspace website — no dependencies. Everything here is progressive enhancement: the page reads fine without it. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

  $("#yr").textContent = new Date().getFullYear();

  /* ---- header: background on scroll, mobile menu, active section ---- */
  const nav = $("#nav"), links = $("#links"), menuBtn = $("#menubtn");
  const onScroll = () => nav.classList.toggle("scrolled", scrollY > 12);
  onScroll(); addEventListener("scroll", onScroll, { passive: true });
  menuBtn.addEventListener("click", () => { const o = links.classList.toggle("open"); menuBtn.setAttribute("aria-expanded", o); });
  $$("a", links).forEach((a) => a.addEventListener("click", () => { links.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); }));
  const secs = $$("main section[id]");
  const spy = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) $$("a", links).forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id));
  }), { rootMargin: "-45% 0px -50% 0px" });
  secs.forEach((s) => spy.observe(s));

  /* ---- reveal on scroll ---- */
  if ("IntersectionObserver" in window && !reduce) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
    $$(".reveal").forEach((el) => io.observe(el));
  } else $$(".reveal").forEach((el) => el.classList.add("in"));

  /* ---- hero tilt + feature-card spotlight (mouse only) ---- */
  if (finePointer && !reduce) {
    const hv = $("#heroVisual"), tilt = $("#tilt");
    hv.addEventListener("mousemove", (e) => {
      const r = hv.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      tilt.style.transform = `rotateX(${(-y * 4).toFixed(2)}deg) rotateY(${(x * 5).toFixed(2)}deg)`;
    });
    hv.addEventListener("mouseleave", () => { tilt.style.transform = ""; });
    $$(".card").forEach((c) => c.addEventListener("mousemove", (e) => {
      const r = c.getBoundingClientRect(); c.style.setProperty("--mx", (e.clientX - r.left) + "px"); c.style.setProperty("--my", (e.clientY - r.top) + "px");
    }));
  }

  /* ---- demo player ---- */
  const clips = {
    dashboard: ["Dashboard", "every site, trend and tool in one view."],
    crawl: ["Start a crawl", "paste any URL — even one with a path — and watch it crawl live."],
    issues: ["Find what matters", "issues by category, most serious first, down to the exact URL."],
    structure: ["Site structure", "explore your URL tree and expand any branch."],
    lighthouse: ["Lighthouse", "Core Web Vitals with lab and field data."],
    links: ["Outgoing links", "scan a page; every link sorted into OK, redirect, restricted or broken."],
    searchconsole: ["Search Console", "real traffic beside your crawl — fix what costs clicks first."],
    workspace: ["Built for speed", "command palette, page search and a sidebar that gets out of the way."],
  };
  const tabs = $$(".tab"), vid = $("#vid"), src = $("#vsrc"), player = $("#player"), screen = $("#screen");
  const names = tabs.map((t) => t.dataset.clip);
  let cur = 0, userPaused = reduce, inView = false;
  const setPaused = (p) => { player.classList.toggle("paused", p); const b = $("#pbtn"); b.setAttribute("aria-label", p ? "Play demo" : "Pause demo"); $("span", b).textContent = p ? "Play" : "Pause"; };
  const play = () => { const p = vid.play(); if (p) p.then(() => setPaused(false)).catch(() => setPaused(true)); };
  function select(i, autoplay = true) {
    cur = (i + names.length) % names.length; const n = names[cur];
    tabs.forEach((t, k) => { t.setAttribute("aria-selected", k === cur); t.style.setProperty("--p", "0%"); t.tabIndex = k === cur ? 0 : -1; });
    src.src = `assets/clips/${n}.mp4`; vid.poster = `assets/clips/${n}.webp`; vid.load();
    $("#cap-t").textContent = clips[n][0]; $("#cap-d").textContent = clips[n][1];
    const t = tabs[cur]; if (t.scrollIntoView && getComputedStyle($("#tabs")).flexDirection === "row") t.scrollIntoView({ block: "nearest", inline: "center", behavior: reduce ? "auto" : "smooth" });
    if (autoplay && !userPaused) play(); else setPaused(true);
  }
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => { userPaused = false; select(i); });
    t.addEventListener("keydown", (e) => {
      const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!k) return;
      e.preventDefault(); userPaused = false; select(cur + k); tabs[cur].focus();
    });
  });
  vid.addEventListener("timeupdate", () => { if (vid.duration) tabs[cur].style.setProperty("--p", (vid.currentTime / vid.duration * 100).toFixed(1) + "%"); });
  vid.addEventListener("ended", () => select(cur + 1));
  vid.addEventListener("error", () => setPaused(true));
  const toggle = () => { if (vid.paused) { userPaused = false; play(); } else { userPaused = true; vid.pause(); setPaused(true); } };
  screen.addEventListener("click", toggle);
  $("#pbtn").addEventListener("click", (e) => { e.stopPropagation(); toggle(); });
  $("#bigplay").addEventListener("click", (e) => { e.stopPropagation(); toggle(); });
  new IntersectionObserver((es) => es.forEach((e) => {
    inView = e.isIntersecting;
    if (inView && !userPaused && vid.paused) play(); else if (!inView && !vid.paused) { vid.pause(); setPaused(true); }
  }), { threshold: 0.45 }).observe(player);
  tabs.forEach((t, i) => { t.tabIndex = i === 0 ? 0 : -1; });

  /* ---- screenshot lightbox ---- */
  const lb = $("#lb"), lbimg = $("#lbimg"), lbcap = $("#lbcap"), shots = $$(".shot"); let li = 0, lastFocus = null;
  const show = (i) => { li = (i + shots.length) % shots.length; const s = shots[li]; lbimg.src = s.dataset.src; lbimg.alt = $("img", s).alt; lbcap.textContent = s.dataset.cap; };
  const openLb = (i) => { lastFocus = document.activeElement; show(i); lb.classList.add("open"); document.body.style.overflow = "hidden"; $(".x", lb).focus(); };
  const closeLb = () => { lb.classList.remove("open"); document.body.style.overflow = ""; if (lastFocus) lastFocus.focus(); };
  shots.forEach((s, i) => s.addEventListener("click", () => openLb(i)));
  $(".x", lb).addEventListener("click", closeLb); $(".prev", lb).addEventListener("click", () => show(li - 1)); $(".next", lb).addEventListener("click", () => show(li + 1));
  lb.addEventListener("click", (e) => { if (e.target === lb) closeLb(); });

  /* ---- copy button ---- */
  const cp = $("#copy");
  cp.addEventListener("click", async () => {
    const text = cp.dataset.copy; let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (_) {
      const ta = document.createElement("textarea"); ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0"; document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand("copy"); } catch (_) {} ta.remove();
    }
    const label = $("span", cp); label.textContent = ok ? "Copied" : "Press Ctrl+C"; cp.classList.toggle("done", ok);
    setTimeout(() => { label.textContent = "Copy"; cp.classList.remove("done"); }, 1800);
  });

  /* ---- quick-navigation palette (Ctrl/Cmd+K or "/") — a nod to the app's own command palette ---- */
  const REPO = "https://github.com/Siddarthan999/Crawlspace";
  const items = [
    ["Sections", "Watch the demo", "#demo"], ["Sections", "Features", "#features"], ["Sections", "Screenshots", "#screens"], ["Sections", "How it works", "#how"],
    ["Sections", "Integrations", "#integrations"], ["Sections", "Quick start", "#quickstart"], ["Sections", "FAQ", "#faq"],
    ["Project", "GitHub repository", REPO], ["Project", "In-depth documentation", REPO + "/blob/HEAD/docs/ADVANCED.md"], ["Project", "Report an issue", REPO + "/issues"], ["Project", "MIT license", REPO + "/blob/HEAD/LICENSE"],
  ];
  const pal = $("#pal"), q = $("#palq"), list = $("#pallist"); let shown = [], on = 0;
  const arrow = $("#palbtn svg").outerHTML;
  function render() {
    const s = q.value.trim().toLowerCase(); shown = items.filter((i) => !s || i[1].toLowerCase().includes(s) || i[0].toLowerCase().includes(s)); on = Math.min(on, Math.max(shown.length - 1, 0));
    let g = "", html = "";
    shown.forEach((it, k) => { if (it[0] !== g) { g = it[0]; html += `<div class="pal-g">${g}</div>`; } html += `<div class="pal-i${k === on ? " on" : ""}" data-k="${k}" role="option">${arrow}<span>${it[1]}</span><em>${it[2].startsWith("#") ? it[2] : "↗"}</em></div>`; });
    list.innerHTML = html || `<div class="pal-g">No matches</div>`;
    const a = $(".pal-i.on", list); if (a) a.scrollIntoView({ block: "nearest" });
  }
  const go = (it) => { closePal(); if (!it) return; if (it[2].startsWith("#")) { location.hash = it[2]; } else window.open(it[2], "_blank", "noopener"); };
  function openPal() { pal.classList.add("open"); q.value = ""; on = 0; render(); q.focus(); }
  function closePal() { pal.classList.remove("open"); }
  $("#palbtn").addEventListener("click", openPal);
  pal.addEventListener("click", (e) => { if (e.target === pal) closePal(); const i = e.target.closest(".pal-i"); if (i) go(shown[+i.dataset.k]); });
  list.addEventListener("mousemove", (e) => { const i = e.target.closest(".pal-i"); if (i && +i.dataset.k !== on) { on = +i.dataset.k; $$(".pal-i", list).forEach((x, k) => x.classList.toggle("on", k === on)); } });
  q.addEventListener("input", () => { on = 0; render(); });
  q.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); on = Math.min(on + 1, shown.length - 1); render(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); on = Math.max(on - 1, 0); render(); }
    else if (e.key === "Enter") { e.preventDefault(); go(shown[on]); }
  });

  /* ---- global keys ---- */
  addEventListener("keydown", (e) => {
    const typing = /^(INPUT|TEXTAREA)$/.test((e.target.tagName || "")) || e.target.isContentEditable;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); pal.classList.contains("open") ? closePal() : openPal(); }
    else if (e.key === "/" && !typing && !pal.classList.contains("open")) { e.preventDefault(); openPal(); }
    else if (e.key === "Escape") { if (pal.classList.contains("open")) closePal(); else if (lb.classList.contains("open")) closeLb(); }
    else if (lb.classList.contains("open") && e.key === "ArrowLeft") show(li - 1);
    else if (lb.classList.contains("open") && e.key === "ArrowRight") show(li + 1);
  });
  select(0, false);
})();
