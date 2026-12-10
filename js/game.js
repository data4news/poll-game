/* Bulls-eye! — a betting game about reading election polls. */
(() => {
  "use strict";

  const DATA = window.GAME_DATA;
  const RACES = DATA.races.slice().sort((a, b) => a.round - b.round);
  const DOMAIN = 20;            // ± points shown on the board
  const START = 100;            // purse at the start of every round
  const PAYOUT = 1.5;           // a win returns 1.5× the wager
  const CLOSE_CALL = 1;         // |margin| below this → abstention bonus
  const CLOSE_BONUS = 100;

  const app = document.getElementById("app");
  const tip = document.getElementById("tooltip");
  const progressEl = document.getElementById("progress");
  const purseEl = document.getElementById("purse");

  const state = { screen: "start", i: 0, phase: "bet", rounds: [], t: DATA.window_days };

  // ---------- helpers ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const last = (name) => name.split(" ").slice(-1)[0];
  const money = (n) => (n < 0 ? "−$" : "$") + Math.abs(Math.round(n)).toLocaleString();
  const signed = (n) => (n > 0 ? "+" : n < 0 ? "−" : "±") + money(Math.abs(n)).replace("−", "");
  const fmt1 = (n) => (Math.round(Math.abs(n) * 10) / 10).toFixed(1).replace(/\.0$/, "");
  const lead = (m, race) => m === 0 ? "Tied" : m < 0 ? `${last(race.dem)} +${fmt1(m)}` : `${last(race.rep)} +${fmt1(m)}`;
  const leadParty = (m) => m === 0 ? "Even" : m < 0 ? `D+${fmt1(m)}` : `R+${fmt1(m)}`;
  const date = (iso) => iso ? new Date(iso + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";
  const hash = (s) => {
    let h = 2166136261;
    for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return (h >>> 0) / 4294967295;
  };
  const link = (key) => { const l = LINKS[key]; return l.url ? `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.text)}</a>` : esc(l.text); };
  const race = () => RACES[state.i];
  const cur = () => state.rounds[state.i];

  function net(r) {
    if (!r || !r.locked) return 0;
    return r.betDelta + r.bonus - r.penalty;
  }

  // ---------- chrome ----------
  function renderChrome() {
    progressEl.innerHTML = RACES.map((r, i) => {
      const done = state.rounds[i]?.done;
      const now = state.screen === "round" && i === state.i;
      return `<li class="${done ? "done" : ""} ${now ? "now" : ""}" aria-current="${now ? "step" : "false"}"><span class="sr">Round </span>${i + 1}</li>`;
    }).join("");
    if (state.screen === "start") { purseEl.innerHTML = ""; return; }
    const total = state.rounds.reduce((s, r) => s + (r?.done ? net(r) : 0), 0);
    const r = cur();
    const roundPurse = state.screen === "round" ? START + (r?.locked && state.phase !== "bet" ? net(r) : 0) : null;
    purseEl.innerHTML =
      (roundPurse !== null ? `<span><small>This round</small><b>${money(roundPurse)}</b></span>` : "") +
      `<span><small>Winnings</small><b class="${total > 0 ? "pos" : total < 0 ? "neg" : ""}">${signed(total)}</b></span>`;
  }

  // ---------- start ----------
  function renderStart() {
    state.screen = "start";
    renderChrome();
    app.innerHTML = `
      <section class="hero wrap">
        <p class="kicker">Las Vegas’ new hit game</p>
        <h1>Bulls-eye! <span aria-hidden="true">🎯</span></h1>
        <p class="lede">Several archers are shooting at a moving target. You’re betting on their performance, but you <em>cannot see the target</em>. All you can see is where the arrows landed.</p>
        <div class="rules">
          <h2>Rules</h2>
          <ul>
            <li>You start each round with <b>$100</b>.</li>
            <li>Is the target to the <b>left</b> or <b>right</b> of the center line? Bet more if you’re confident, less if you’re not.</li>
            <li>Or <b>stand</b>: abstain this round and walk away with your $100. That’s the best play if you think the target is close to the center.</li>
            <li>Only horizontal position matters. Vertical position doesn’t.</li>
          </ul>
          <h3>Payouts</h3>
          <dl class="payouts">
            <div><dt>Win</dt><dd>You get back 1.5× your wager. Bet $50, get $75: <b class="pos">+$25</b></dd></div>
            <div><dt>Lose</dt><dd>You lose whatever you wagered. Bet $50: <b class="neg">−$50</b></dd></div>
            <div><dt>Stand</dt><dd>You keep your $100: <b>+$0</b></dd></div>
          </dl>
          <p class="note">In later rounds you’ll also write a headline about what you see.</p>
        </div>
        <button class="btn primary big" id="go">Start round 1</button>
      </section>`;
    document.getElementById("go").onclick = () => startRound(0);
  }

  // ---------- round ----------
  function startRound(i) {
    state.screen = "round";
    state.i = i;
    state.phase = "bet";
    state.rounds[i] = { side: null, amount: 50, headline: "", grade: null, locked: false, done: false, betDelta: 0, bonus: 0, penalty: 0 };
    const cfg = ROUNDS[race().id];
    app.innerHTML = `
      <section class="round wrap">
        <div class="round-head">
          <p class="kicker">Round ${i + 1} of ${RACES.length}${cfg.headline ? " · this time you must also write a headline" : ""}</p>
          <h1 id="round-title">Is the target <span class="l">left</span> or <span class="r">right</span> of the center line?</h1>
        </div>
        <figure class="board-wrap">
          <div class="board" id="board"></div>
          <div class="timebar">
            <p class="time-out" id="time-out" aria-live="polite"></p>
            <div class="time-row">
              <button class="btn small" id="play" type="button">▶ Play</button>
              <span class="time-end">First</span>
              <input type="range" id="time" min="0" max="${DATA.window_days}" step="1" value="${DATA.window_days}" aria-label="Show arrows that landed up to this day">
              <span class="time-end">Last</span>
            </div>
          </div>
          <figcaption id="board-cap" class="cap">Each <span class="arrow-key" aria-hidden="true"></span> is where one archer’s arrow landed.</figcaption>
        </figure>
        <div id="panel" class="panel"></div>
      </section>`;
    stopPlay();
    state.t = DATA.window_days;
    buildBoard();
    bindTime();
    renderBet();
    renderChrome();
    window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
  }

  // ---------- board (SVG) ----------
  let board = null;
  function buildBoard() {
    const r = race();
    const host = document.getElementById("board");
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-labelledby", "board-cap");
    const cfg = ROUNDS[r.id];
    const sideL = cfg.headline ? "Candidate 1" : "LEFT";
    const sideR = cfg.headline ? "Candidate 2" : "RIGHT";
    svg.innerHTML = `
      <defs>
        <radialGradient id="tg" cx="50%" cy="50%" r="50%">
          <stop offset="0" stop-color="var(--gold)"/><stop offset="1" stop-color="var(--gold-deep)"/>
        </radialGradient>
        <clipPath id="lane-clip"><rect class="lane-clip" rx="14"/></clipPath>
      </defs>
      <rect class="lane" rx="14"/>
      <g clip-path="url(#lane-clip)"><rect class="half dem-half"/><rect class="half rep-half"/></g>
      <g class="grid"></g>
      <g class="ticks"></g>
      <line class="center"/>
      <text class="center-lab">CENTER</text>
      <text class="side-lab sl">← ${esc(sideL)}</text>
      <text class="side-lab sr">${esc(sideR)} →</text>
      <g class="ylabs"><text class="ylab top">21 days out</text><text class="ylab bot">Election day</text></g>
      <g class="avg"><line/><text></text></g>
      <g class="result"><line/><text></text></g>
      <g class="arrows"></g>
      <g class="target">
        <circle r="26" class="ring r1"/><circle r="18" class="ring r2"/><circle r="10" class="ring r3"/><circle r="4" class="ring r4"/>
      </g>`;
    host.innerHTML = "";
    host.appendChild(svg);

    const arrows = svg.querySelector(".arrows");
    r.polls.forEach((p, k) => {
      const g = document.createElementNS(ns, "g");
      g.setAttribute("class", "arrow");
      g.dataset.k = k;
      const tilt = (hash(p.poll_id + "t") - 0.5) * 30;
      g.innerHTML = `<g style="transform: rotate(${tilt}deg)">
          <line class="shaft" x1="0" y1="0" x2="-20" y2="-20"/>
          <path class="fletch" d="M-20,-20 l-7,1 l3,3 z M-20,-20 l1,-7 l3,3 z"/>
          <circle class="tip" r="4.5"/></g>`;
      arrows.appendChild(g);
    });
    board = { svg, r };
    layoutBoard();
    bindTooltips();
  }

  function layoutBoard() {
    if (!board) return;
    const { svg, r } = board;
    const host = svg.parentNode;
    const W = Math.max(300, host.clientWidth);
    const narrow = W < 560;
    const H = Math.round(Math.min(400, Math.max(280, W * 0.42)));
    const padX = narrow ? 18 : 36, top = 44, bot = 46;
    const x = (m) => W / 2 + (Math.max(-DOMAIN, Math.min(DOMAIN, m)) / DOMAIN) * (W / 2 - padX);
    const unmasked = state.phase === "polls";
    const yJitter = (p) => top + 14 + hash(p.poll_id) * (H - top - bot - 28);
    const yDays = (p) => top + 10 + (1 - p.days_out / DATA.window_days) * (H - top - bot - 20);
    board.x = x;

    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("width", W);
    svg.setAttribute("height", H);
    svg.classList.toggle("unmasked", unmasked);
    svg.classList.toggle("narrow", narrow);
    const lane = svg.querySelector(".lane");
    const laneBox = { x: 4, y: top - 18, width: W - 8, height: H - top - bot + 36 };
    [lane, svg.querySelector(".lane-clip")].forEach((el) => Object.entries(laneBox).forEach(([k, v]) => el.setAttribute(k, v)));
    // Unmasked: tint the Democratic half blue and the Republican half red, split at Even.
    const halves = { ".dem-half": [laneBox.x, x(0)], ".rep-half": [x(0), laneBox.x + laneBox.width] };
    Object.entries(halves).forEach(([sel, [x0, x1]]) => {
      const h = svg.querySelector(sel);
      Object.entries({ x: x0, y: laneBox.y, width: x1 - x0, height: laneBox.height }).forEach(([k, v]) => h.setAttribute(k, v));
    });

    const step = narrow ? 10 : 5;
    let grid = "", ticks = "";
    for (let m = -DOMAIN; m <= DOMAIN; m += step) {
      if (m === 0) continue;
      grid += `<line x1="${x(m)}" x2="${x(m)}" y1="${top - 10}" y2="${H - bot + 8}"/>`;
      ticks += `<text x="${x(m)}" y="${H - bot + 26}">${m < 0 ? "D" : "R"}+${Math.abs(m)}</text>`;
    }
    ticks += `<text x="${x(0)}" y="${H - bot + 26}" class="even">Even</text>`;
    svg.querySelector(".grid").innerHTML = grid;
    svg.querySelector(".ticks").innerHTML = ticks;

    const c = svg.querySelector(".center");
    c.setAttribute("x1", x(0)); c.setAttribute("x2", x(0));
    c.setAttribute("y1", top - 12); c.setAttribute("y2", H - bot + 10);
    const cl = svg.querySelector(".center-lab");
    cl.setAttribute("x", x(0)); cl.setAttribute("y", top - 24);
    const sl = svg.querySelector(".side-lab.sl"), sr = svg.querySelector(".side-lab.sr");
    sl.setAttribute("x", 14); sl.setAttribute("y", top - 24);
    sr.setAttribute("x", W - 14); sr.setAttribute("y", top - 24);
    if (unmasked) {
      sl.textContent = `← ${last(r.dem)} (D) ahead`;
      sr.textContent = `${last(r.rep)} (R) ahead →`;
    }
    const yl = svg.querySelector(".ylabs");
    yl.querySelector(".top").setAttribute("x", W - 14); yl.querySelector(".top").setAttribute("y", top + 14);
    yl.querySelector(".bot").setAttribute("x", W - 14); yl.querySelector(".bot").setAttribute("y", H - bot - 2);

    const cut = DATA.window_days - state.t;           // polls this many days out (or more) have landed
    const scrubbing = state.t < DATA.window_days;
    svg.querySelectorAll(".arrow").forEach((g) => {
      const p = r.polls[g.dataset.k];
      const px = x(p.margin), py = unmasked ? yDays(p) : yJitter(p);
      const future = p.days_out < cut;
      // Arrows that haven't landed yet wait up-and-left, so they fly in along their shaft.
      g.style.transform = future ? `translate(${px - 60}px, ${py - 60}px)` : `translate(${px}px, ${py}px)`;
      g.classList.toggle("future", future);
      g.classList.toggle("fresh", scrubbing && !future && p.days_out <= cut + 2);
      g.classList.toggle("dem", unmasked && p.margin < 0);
      g.classList.toggle("rep", unmasked && p.margin > 0);
      if (unmasked) {
        g.setAttribute("tabindex", future ? "-1" : "0");
        g.setAttribute("role", "button");
        g.setAttribute("aria-label", `${p.pollster}, ${date(p.mid_date)}: ${lead(p.margin, r)}`);
      }
    });

    const showTarget = state.phase !== "bet";
    const t = svg.querySelector(".target");
    t.style.transform = `translate(${x(r.result.margin)}px, ${top + (H - top - bot) / 2}px) scale(${showTarget ? 1 : 0.2})`;
    t.classList.toggle("on", showTarget);

    const res = svg.querySelector(".result");
    res.classList.toggle("on", showTarget);
    const rl = res.querySelector("line");
    rl.setAttribute("x1", x(r.result.margin)); rl.setAttribute("x2", x(r.result.margin));
    rl.setAttribute("y1", top - 12); rl.setAttribute("y2", H - bot + 10);
    const rt = res.querySelector("text");
    rt.textContent = unmasked ? `Result: ${leadParty(r.result.margin)}` : "Target";
    rt.setAttribute("x", x(r.result.margin)); rt.setAttribute("y", H - bot + 42);

    // Average of the polls that have landed so far (all of them when the slider is at the end).
    const landed = r.polls.filter((p) => p.days_out >= cut);
    const avgVal = scrubbing
      ? (landed.length ? Math.round(100 * landed.reduce((s, p) => s + p.margin, 0) / landed.length) / 100 : null)
      : r.poll_average;
    const avg = svg.querySelector(".avg");
    avg.classList.toggle("on", unmasked && avgVal !== null);
    const ax = x(avgVal ?? 0);
    const al = avg.querySelector("line");
    al.setAttribute("x1", ax); al.setAttribute("x2", ax);
    al.setAttribute("y1", top - 12); al.setAttribute("y2", H - bot + 10);
    const at = avg.querySelector("text");
    at.textContent = `${scrubbing ? "Avg so far" : "Poll avg"}: ${leadParty(avgVal ?? 0)}`;
    const leftOf = (avgVal ?? 0) < r.result.margin;
    at.setAttribute("x", ax + (leftOf ? -6 : 6));
    at.setAttribute("text-anchor", leftOf ? "end" : "start");
    at.setAttribute("y", top + 2);
  }

  // ---------- time slider ----------
  let playT = null;
  const shiftDate = (iso, d) => { const t = new Date(iso + "T12:00:00"); t.setDate(t.getDate() + d); return t.toISOString().slice(0, 10); };
  function stopPlay() {
    clearInterval(playT);
    playT = null;
    const b = document.getElementById("play");
    if (b) b.textContent = "▶ Play";
  }
  function updateTimebar() {
    const out = document.getElementById("time-out");
    if (!out || !board) return;
    const full = DATA.window_days;
    const cut = full - state.t;
    const n = board.r.polls.filter((p) => p.days_out >= cut).length;
    let when;
    if (state.phase === "polls") {
      // Unmasked: speak in real dates.
      when = (cut === 0 ? "Election day" : `${cut} day${cut === 1 ? "" : "s"} before the election`) +
        ` · ${date(shiftDate(race().election_date, -cut))}`;
    } else {
      // Still archers: don't give away that this is an election.
      when = state.t === full ? "All arrows" : `Day ${state.t} of ${full}`;
    }
    out.innerHTML = `<b>${esc(when)}</b> · ${n} of ${board.r.polls.length} arrows landed` +
      (state.t < full && n ? ` · <span class="fresh-key" aria-hidden="true"></span> newest` : "");
    document.getElementById("time").value = state.t;
  }
  function setTime(t) {
    state.t = Math.max(0, Math.min(DATA.window_days, t));
    hideTip();
    layoutBoard();
    updateTimebar();
  }
  function bindTime() {
    const s = document.getElementById("time");
    const b = document.getElementById("play");
    s.oninput = () => { stopPlay(); setTime(+s.value); };
    b.onclick = () => {
      if (playT) return stopPlay();
      if (state.t >= DATA.window_days) setTime(0);
      b.textContent = "❚❚ Pause";
      playT = setInterval(() => {
        if (state.t >= DATA.window_days) return stopPlay();
        setTime(state.t + 1);
      }, 450);
    };
    updateTimebar();
  }

  // ---------- miss chart: poll average → actual result on one margin scale ----------
  function drawMissChart() {
    const host = document.getElementById("miss-chart");
    if (!host) return;
    const rc = race();
    const avg = rc.poll_average, res = rc.result.margin;
    // Same x scale as the board above (±DOMAIN, same padding), so positions line up.
    const W = Math.max(300, host.clientWidth), H = 96;
    const narrow = W < 560;
    const padX = narrow ? 18 : 36;
    const x = (m) => W / 2 + (Math.max(-DOMAIN, Math.min(DOMAIN, m)) / DOMAIN) * (W / 2 - padX);
    const trackY = 40, trackH = 22, cy = trackY + trackH / 2;
    const step = narrow ? 10 : 5;
    let ticks = "";
    for (let m = -DOMAIN; m <= DOMAIN; m += step) {
      if (m === 0) continue;
      ticks += `<line class="miss-grid" x1="${x(m)}" x2="${x(m)}" y1="${trackY}" y2="${trackY + trackH}"/>` +
        `<text class="miss-tick minor" x="${x(m)}" y="${trackY + trackH + 16}">${m < 0 ? "D" : "R"}+${Math.abs(m)}</text>`;
    }
    const right = res > avg;                     // which way the miss points
    const gap = 12;                              // keep the arrow clear of the markers
    const ax0 = x(avg) + (right ? gap : -gap), ax1 = x(res) + (right ? -gap : gap);
    const showArrow = Math.abs(x(res) - x(avg)) > gap * 2 + 8;
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.setAttribute("width", W);
    svg.setAttribute("height", H);
    svg.innerHTML = `
      <defs><marker id="miss-head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0,0 L10,5 L0,10 z" class="miss-head"/></marker></defs>
      <rect class="miss-d" x="4" y="${trackY}" width="${x(0) - 4}" height="${trackH}" rx="4"/>
      <rect class="miss-r" x="${x(0)}" y="${trackY}" width="${W - 4 - x(0)}" height="${trackH}" rx="4"/>
      ${ticks}
      <line class="miss-even" x1="${x(0)}" x2="${x(0)}" y1="${trackY - 4}" y2="${trackY + trackH + 4}"/>
      <text class="miss-tick" x="${x(0)}" y="${trackY + trackH + 16}">Even</text>
      ${showArrow ? `<line class="miss-arrow" x1="${ax0}" x2="${ax1}" y1="${cy}" y2="${cy}" marker-end="url(#miss-head)"/>` : ""}
      <circle class="miss-avg" cx="${x(avg)}" cy="${cy}" r="8"><title>Simple poll average: ${esc(lead(avg, rc))}</title></circle>
      <circle class="miss-res" cx="${x(res)}" cy="${cy}" r="9"><title>Actual result: ${esc(lead(res, rc))}</title></circle>
      <text class="miss-lab avg" y="${trackY - 12}">Polls: ${esc(lead(avg, rc))}</text>
      <text class="miss-lab res" y="${trackY - 12}">Result: ${esc(lead(res, rc))}</text>`;
    host.innerHTML = "";
    host.appendChild(svg);

    // Labels point away from each other, then get clamped inside the chart.
    const place = (el, cx, anchorEnd) => {
      el.setAttribute("x", cx);
      el.setAttribute("text-anchor", anchorEnd ? "end" : "start");
      const b = el.getBBox();
      let shift = 0;
      if (b.x < 4) shift = 4 - b.x;
      if (b.x + b.width > W - 4) shift = W - 4 - (b.x + b.width);
      el.setAttribute("x", cx + shift);
    };
    place(svg.querySelector(".miss-lab.avg"), x(avg) + (right ? 6 : -6), right);
    place(svg.querySelector(".miss-lab.res"), x(res) + (right ? -6 : 6), !right);
  }

  let resizeT;
  window.addEventListener("resize", () => { clearTimeout(resizeT); resizeT = setTimeout(() => { layoutBoard(); drawMissChart(); }, 80); });

  // ---------- tooltips ----------
  function pollHTML(p, r) {
    const dates = p.start_date ? `${date(p.start_date)} – ${date(p.end_date)}` : `Median field date ${date(p.mid_date)}`;
    const flags = [p.partisan && `Partisan sponsor: ${p.partisan === "DEM" ? "Democratic" : "Republican"}`, p.tracking && "Tracking poll"].filter(Boolean);
    return `<b>${esc(p.pollster)}</b>${p.sponsors ? `<span class="muted"> for ${esc(p.sponsors)}</span>` : ""}<br>
      ${esc(dates)} · ${p.days_out} days out<br>
      ${esc(last(r.dem))} ${p.dem_pct}% · ${esc(last(r.rep))} ${p.rep_pct}% → <b>${esc(lead(p.margin, r))}</b><br>
      <span class="muted">${p.sample_size ? `n=${p.sample_size.toLocaleString()} ` : ""}${esc(p.population)}${p.methodology ? ` · ${esc(p.methodology)}` : ""}</span>
      ${flags.length ? `<br><span class="flag">${esc(flags.join(" · "))}</span>` : ""}`;
  }
  function showTip(el) {
    if (state.phase !== "polls") return;
    const p = board.r.polls[el.dataset.k];
    tip.innerHTML = pollHTML(p, board.r);
    tip.hidden = false;
    const b = el.getBoundingClientRect();
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let left = b.left + b.width / 2 - tw / 2;
    left = Math.max(8, Math.min(window.innerWidth - tw - 8, left));
    let topY = b.top - th - 10;
    if (topY < 8) topY = b.bottom + 10;
    tip.style.left = left + "px";
    tip.style.top = topY + "px";
    board.svg.querySelectorAll(".arrow.hot").forEach((a) => a.classList.remove("hot"));
    el.classList.add("hot");
  }
  function hideTip() {
    tip.hidden = true;
    board?.svg.querySelectorAll(".arrow.hot").forEach((a) => a.classList.remove("hot"));
  }
  function bindTooltips() {
    board.svg.querySelectorAll(".arrow").forEach((g) => {
      g.addEventListener("mouseenter", () => showTip(g));
      g.addEventListener("mouseleave", hideTip);
      g.addEventListener("focus", () => showTip(g));
      g.addEventListener("blur", hideTip);
      g.addEventListener("click", (e) => { e.stopPropagation(); showTip(g); });
    });
  }
  document.addEventListener("click", hideTip);
  window.addEventListener("scroll", hideTip, { passive: true });

  // ---------- phase 1: bet ----------
  function renderBet() {
    const cfg = ROUNDS[race().id];
    const r = cur();
    const panel = document.getElementById("panel");
    panel.innerHTML = `
      <div class="bet">
        <fieldset class="sides">
          <legend>Your call</legend>
          <button class="side" data-side="L" aria-pressed="false"><span aria-hidden="true">←</span> Left</button>
          <button class="side stand" data-side="S" aria-pressed="false">Stand <small>keep $100</small></button>
          <button class="side" data-side="R" aria-pressed="false">Right <span aria-hidden="true">→</span></button>
        </fieldset>
        <div class="wager" id="wager">
          <label for="amt">Wager <output id="amt-out">${money(r.amount)}</output></label>
          <input type="range" id="amt" min="10" max="100" step="10" value="${r.amount}">
          <div class="chips">${[10, 20, 50, 100].map((v) => `<button class="chip" data-v="${v}">$${v}</button>`).join("")}</div>
          <p class="hint" id="payout-hint"></p>
        </div>
        ${cfg.headline ? `
        <div class="headline-in">
          <label for="hl">Write a headline about this race</label>
          <input id="hl" type="text" maxlength="140" placeholder="e.g. “Candidate 1 holds narrow lead in final weeks”" autocomplete="off">
        </div>` : ""}
        <button class="btn primary big" id="lock" disabled>Lock in my bet</button>
      </div>`;

    const sides = panel.querySelectorAll(".side");
    const amt = panel.querySelector("#amt");
    const lock = panel.querySelector("#lock");
    const hl = panel.querySelector("#hl");
    const update = () => {
      sides.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.side === r.side)));
      panel.querySelector("#wager").classList.toggle("disabled", r.side === "S");
      amt.disabled = r.side === "S";
      panel.querySelector("#amt-out").textContent = money(r.amount);
      panel.querySelectorAll(".chip").forEach((c) => { c.disabled = r.side === "S"; c.classList.toggle("on", +c.dataset.v === r.amount); });
      panel.querySelector("#payout-hint").innerHTML = r.side === "S"
        ? "Standing: you walk away with your $100 no matter what."
        : `Win: <b class="pos">+${money(r.amount * (PAYOUT - 1))}</b> · Lose: <b class="neg">−${money(r.amount)}</b>`;
      lock.disabled = !r.side || (cfg.headline && r.headline.trim().length < 4);
    };
    sides.forEach((b) => (b.onclick = () => { r.side = b.dataset.side; update(); }));
    amt.oninput = () => { r.amount = +amt.value; update(); };
    panel.querySelectorAll(".chip").forEach((c) => (c.onclick = () => { r.amount = +c.dataset.v; amt.value = r.amount; update(); }));
    if (hl) hl.oninput = () => { r.headline = hl.value; update(); };
    lock.onclick = lockIn;
    update();
  }

  function lockIn() {
    const r = cur(), rc = race();
    const m = rc.result.margin;
    const truth = m < 0 ? "L" : "R";
    r.locked = true;
    r.truth = truth;
    if (r.side === "S") { r.betDelta = 0; r.amount = 0; }
    else r.betDelta = r.side === truth ? r.amount * (PAYOUT - 1) : -r.amount;
    r.bonus = r.side === "S" && Math.abs(m) < CLOSE_CALL ? CLOSE_BONUS : 0;
    state.phase = "target";
    stopPlay();
    state.t = DATA.window_days;   // show every arrow when the target appears
    layoutBoard();
    updateTimebar();
    renderTarget();
    renderChrome();
  }

  // ---------- phase 2: where was the target? ----------
  function renderTarget() {
    const r = cur(), rc = race();
    const close = Math.abs(rc.result.margin) < CLOSE_CALL;
    const sideWord = r.truth === "L" ? "left" : "right";
    let verdict;
    if (r.side === "S") {
      verdict = r.bonus
        ? `<p class="big-verdict gold">CLOSE CALL! <span>$${CLOSE_BONUS} abstention bonus!</span></p><p>You stood, and the target was almost dead center. You walk away with <b>${money(START + r.bonus)}</b>.</p>`
        : `<p class="big-verdict">You stood.</p><p>You walk away with your <b>$100</b> (+$0).</p>`;
    } else if (r.side === r.truth) {
      verdict = `<p class="big-verdict pos">You won!</p><p>You bet ${money(r.amount)} on ${sideWord}: ${money(r.amount)} (your wager) + ${money(r.amount * (PAYOUT - 1))} (your winnings) = <b class="pos">+${money(r.betDelta)}</b>.</p>`;
    } else {
      verdict = `<p class="big-verdict neg">You lost.</p><p>You bet ${money(r.amount)} on ${r.side === "L" ? "left" : "right"}: <b class="neg">−${money(r.amount)}</b>.</p>`;
    }
    if (close && r.side !== "S") verdict += `<p class="note">This one was a near coin-flip. Players who stood got a $${CLOSE_BONUS} bonus.</p>`;

    document.getElementById("round-title").innerHTML = `The target was <span class="${r.truth === "L" ? "l" : "r"}">${sideWord}</span> of center${close ? " … barely" : ""}.`;
    document.getElementById("panel").innerHTML = `
      <div class="verdict">${verdict}</div>
      <button class="btn primary big" id="next">${state.i === 0 ? "Wait… who are these archers?" : "Which race was it?"}</button>`;
    document.getElementById("next").onclick = () => { state.phase = "polls"; layoutBoard(); updateTimebar(); renderPolls(); };
    document.getElementById("round-title").focus?.();
  }

  // ---------- phase 3: unmask the polls ----------
  function renderPolls() {
    const r = cur(), rc = race(), cfg = ROUNDS[rc.id];
    const res = rc.result;
    const winnerIsRep = res.margin > 0;
    const sgn = Math.sign(res.margin);
    const winnerLed = rc.polls.filter((p) => Math.sign(p.margin) === sgn).length;
    const tied = rc.polls.filter((p) => p.margin === 0).length;
    const miss = res.margin - rc.poll_average;          // + → polls underestimated the Republican
    const missToward = miss > 0 ? `${last(rc.dem)} (D)` : `${last(rc.rep)} (R)`;

    document.getElementById("round-title").innerHTML = esc(cfg.unmaskTitle);
    const lede = document.createElement("p");
    lede.className = "lede head-lede";
    lede.textContent = cfg.unmaskLede;
    document.getElementById("round-title").after(lede);
    document.getElementById("board-cap").innerHTML =
      `Each arrow is one poll, plotted by its margin (left/right) and how many days before the election it was taken (top/bottom). ` +
      `Hover or tap an arrow for details. Blue side: ${esc(last(rc.dem))} (D) ahead; red side: ${esc(last(rc.rep))} (R) ahead; they meet at Even. ` +
      `Dotted line: simple average of these polls. Gold: the actual result.`;

    const src = rc.sources;
    const pollRows = rc.polls.map((p) => `<tr>
        <td>${esc(p.pollster)}${p.partisan ? ` <span class="flag" title="Partisan sponsor">${p.partisan[0]}</span>` : ""}</td>
        <td>${esc(p.start_date ? `${date(p.start_date)} – ${date(p.end_date)}` : date(p.mid_date))}</td>
        <td class="num">${p.sample_size ? p.sample_size.toLocaleString() : "—"}</td>
        <td>${esc(p.population || "—")}</td>
        <td class="num">${p.dem_pct}</td><td class="num">${p.rep_pct}</td>
        <td class="num ${p.margin < 0 ? "d" : p.margin > 0 ? "r" : ""}">${esc(leadParty(p.margin))}</td>
        <td>${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">link</a>` : ""}</td></tr>`).join("");

    const gradeBlock = cfg.headline ? `
      <section class="grade" aria-labelledby="grade-h">
        <h2 id="grade-h">Grade your headline</h2>
        <p>Your headline:</p>
        <blockquote class="your-hl">“${esc(r.headline)}”</blockquote>
        <p>Was your headline…</p>
        <div class="grades">${HEADLINE_GRADES.map((g) => `<button class="grade-btn" data-g="${g.id}" aria-pressed="false">${esc(g.label)}</button>`).join("")}</div>
        <p class="grade-out" id="grade-out" aria-live="polite"></p>
      </section>` : "";

    document.getElementById("panel").innerHTML = `
      <section class="miss">
        <h2 class="miss-h">${esc(cfg.outcome)}</h2>
        <p class="miss-sub">The polls overestimated ${esc(missToward)} by ${fmt1(miss)} points · ${rc.polls.length} polls in the final ${DATA.window_days} days, ${winnerLed} with ${esc(last(winnerIsRep ? rc.rep : rc.dem))} ahead${tied ? `, ${tied} tied` : ""}</p>
        <div id="miss-chart" class="miss-chart" role="img"
          aria-label="Simple poll average ${esc(lead(rc.poll_average, rc))}; actual result ${esc(lead(res.margin, rc))}; a miss of ${fmt1(miss)} points."></div>
        <p class="miss-votes">Final vote: ${esc(rc.dem)} ${res.dem_pct}% · ${esc(rc.rep)} ${res.rep_pct}%</p>
      </section>

      ${gradeBlock}

      <section class="headlines">
        <h2>Some headlines about polls of this race</h2>
        <ul>${cfg.headlines.map((h) => `<li>${esc(h)}</li>`).join("")}</ul>
      </section>

      ${cfg.lesson ? `<section class="lesson">
        <h2>${esc(cfg.lesson.title)}</h2>
        ${(cfg.lesson.quotes || []).map((q) => `<blockquote>${esc(q.text)}<cite>— ${esc(q.cite)}</cite></blockquote>`).join("")}
        <p>${esc(cfg.lesson.body)}</p>
        ${cfg.lesson.links.length ? `<p class="links">Read more: ${cfg.lesson.links.map(link).join(" · ")}</p>` : ""}
      </section>` : ""}

      <details class="poll-table">
        <summary>See all ${rc.polls.length} polls</summary>
        <div class="scroll"><table>
          <thead><tr><th>Pollster</th><th>Dates</th><th class="num">n</th><th>Pop.</th><th class="num">${esc(last(rc.dem))} %</th><th class="num">${esc(last(rc.rep))} %</th><th class="num">Margin</th><th>Source</th></tr></thead>
          <tbody>${pollRows}</tbody>
        </table></div>
        <p class="note">One question per poll: likely voters preferred over registered voters or adults, and the full-ballot version when a pollster asked more than one. Partisan polls are marked D or R. A simple, unweighted average is used here, not FiveThirtyEight’s weighted average.</p>
      </details>

      <footer class="sources">
        <h2>Sources for this round</h2>
        <p><b>Polls:</b> <a href="${esc(src.polls.url)}" target="_blank" rel="noopener">${esc(src.polls.title)}</a>, ${esc(src.polls.publisher)}. Listed at <a href="${esc(src.polls.listed_at)}" target="_blank" rel="noopener">${esc(src.polls.listed_at.replace("https://", ""))}</a>. ${esc(src.polls.note)} Extract: <a href="${esc(src.polls.raw_extract)}">${esc(src.polls.raw_extract)}</a>.</p>
        <p><b>Result:</b> <a href="${esc(src.results.url)}" target="_blank" rel="noopener">${esc(src.results.publisher)}, <i>${esc(src.results.title)}</i></a>, sheet “${esc(src.results.sheet)}.” ${esc(rc.dem)}: ${res.dem_votes.toLocaleString()} votes; ${esc(rc.rep)}: ${res.rep_votes.toLocaleString()}; total ${res.total_votes.toLocaleString()}.</p>
      </footer>

      ${cfg.afterword ? `<p class="afterword">${esc(cfg.afterword)}</p>` : ""}
      <button class="btn primary big" id="next" ${cfg.headline ? "disabled" : ""}>${state.i < RACES.length - 1 ? `On to round ${state.i + 2}` : "See how you did"}</button>`;

    if (cfg.headline) {
      const btns = document.querySelectorAll(".grade-btn");
      btns.forEach((b) => (b.onclick = () => {
        const g = HEADLINE_GRADES.find((x) => x.id === b.dataset.g);
        r.grade = g.id;
        r.penalty = g.penalty;
        btns.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
        document.getElementById("grade-out").innerHTML = g.penalty
          ? `If you picked inaccurate… you lose <b class="neg">$${g.penalty}</b>.`
          : g.id === "accurate" ? "Nice. Accurate, and hopefully informative too." : "No penalty, but your readers deserve better. Try again next round.";
        document.getElementById("next").disabled = false;
        renderChrome();
      }));
    }
    drawMissChart();
    document.getElementById("next").onclick = () => {
      r.done = true;
      if (state.i < RACES.length - 1) startRound(state.i + 1);
      else renderFinal();
    };
    renderChrome();
  }

  // ---------- final ----------
  function renderFinal() {
    state.screen = "final";
    stopPlay();
    hideTip();
    board = null;
    renderChrome();
    const total = state.rounds.reduce((s, r) => s + net(r), 0);
    const rows = RACES.map((rc, i) => {
      const r = state.rounds[i];
      const call = r.side === "S" ? "Stood" : `${money(r.amount)} on ${r.side === "L" ? "left" : "right"}`;
      const n = net(r);
      return `<tr><td>${i + 1}</td><td>${esc(rc.state)} ${rc.cycle}</td><td>${esc(call)}</td><td>${esc(lead(rc.result.margin, rc))}</td>
        <td class="num ${n > 0 ? "pos" : n < 0 ? "neg" : ""}">${signed(n)}</td></tr>`;
    }).join("");

    // Correlated error: how far, and which way, did each race's average miss?
    const misses = RACES.map((rc) => ({ rc, miss: rc.result.margin - rc.poll_average }));
    const allRep = misses.every((m) => m.miss > 0), allDem = misses.every((m) => m.miss < 0);
    const maxMiss = Math.max(...misses.map((m) => Math.abs(m.miss)), 1);
    const missBars = misses.map(({ rc, miss }) => `
      <div class="mb-row">
        <span class="mb-lab">${esc(rc.state)} ${rc.cycle}</span>
        <span class="mb-track"><span class="mb-zero"></span><span class="mb-bar ${miss > 0 ? "r" : "d"}" style="--w:${(Math.abs(miss) / maxMiss) * 50}%"></span></span>
        <span class="mb-val">${miss > 0 ? "R" : "D"} underestimated by ${fmt1(miss)}</span>
      </div>`).join("");

    app.innerHTML = `
      <section class="final wrap">
        <p class="kicker">Thanks for playing Bulls-eye!</p>
        <h1>You finished ${total >= 0 ? "up" : "down"} <span class="${total > 0 ? "pos" : total < 0 ? "neg" : ""}">${money(Math.abs(total))}</span></h1>
        <div class="scroll"><table class="score">
          <thead><tr><th>#</th><th>Race</th><th>Your call</th><th>Result</th><th class="num">Net</th></tr></thead>
          <tbody>${rows}</tbody>
        </table></div>

        <section>
          <h2>Polling errors are correlated</h2>
          <p>The gap between each race’s simple poll average and the actual result:</p>
          <div class="missbars" role="img" aria-label="Polling miss by race">${missBars}</div>
          <p>${allRep ? "In every race in this game, the polls underestimated the Republican candidate." : allDem ? "In every race in this game, the polls underestimated the Democratic candidate." : "The misses didn’t all point the same way."} When the wind blows, it blows on every archer.</p>
          <blockquote>Polling aggregation is simply not capable of capturing changing dynamics of bias and adjusting for them. If all the data you are collecting are biased in the same direction, the forecast will have no choice but to be biased too. Models of polls cannot be that much wiser than the data they take in.<cite>— G. Elliott Morris, Strength in Numbers (p. 119)</cite></blockquote>
        </section>

        <section>
          <h2>Why might an archer miss the mark?</h2>
          <div class="scroll"><table class="analogy">
            <thead><tr><th>The archer…</th><th>The poll…</th></tr></thead>
            <tbody>${ANALOGY.map(([a, b]) => `<tr><td>${esc(a)}</td><td>${esc(b)}</td></tr>`).join("")}</tbody>
          </table></div>
        </section>

        <section class="crystal">
          <h2>Polls are not a crystal ball <span aria-hidden="true">🔮</span></h2>
          <p>They’re one piece of information that can help you better understand the state of a race.</p>
          <p class="mantra">Don’t ignore them. Don’t worship them.</p>
        </section>

        <section>
          <h2>Selected readings</h2>
          <ul class="readings">${READINGS.map((k) => `<li>${link(k)}</li>`).join("")}<li>${link("morris")}</li></ul>
        </section>

        <section class="sources">
          <h2>Data sources</h2>
          <ol class="src-list">${RACES.map((rc) => `<li>
              <b>${esc(rc.state)} Senate ${rc.cycle}</b>
              <span>Polls: <a href="${esc(rc.sources.polls.url)}" target="_blank" rel="noopener">${esc(rc.sources.polls.title)}</a> (${rc.polls.length} polls; <a href="${esc(rc.sources.polls.raw_extract)}">extract</a>)</span>
              <span>Result: <a href="${esc(rc.sources.results.url)}" target="_blank" rel="noopener">FEC, <i>${esc(rc.sources.results.title)}</i></a>, sheet “${esc(rc.sources.results.sheet)}”</span>
            </li>`).join("")}
          </ol>
          <p class="note">Polls: FiveThirtyEight data, CC BY 4.0. <code>senate_polls_historical.csv</code> is read from the <a href="https://web.archive.org/web/20250306125405/https://projects.fivethirtyeight.com/polls-page/data/senate_polls_historical.csv" target="_blank" rel="noopener">Internet Archive snapshot of 6 March 2025</a> because its original URL now redirects to ABC News. Results: Federal Election Commission, compiled from official state certifications. Retrieved ${esc(DATA.generated)}. Adapted from “Polling Data: A primer for a midterm election year,” Prof. Dhrumil Mehta, Columbia University.</p>
        </section>

        <button class="btn primary big" id="again">Play again</button>
      </section>`;
    document.getElementById("again").onclick = () => { state.rounds = []; renderStart(); };
    window.scrollTo(0, 0);
  }

  renderStart();
})();
