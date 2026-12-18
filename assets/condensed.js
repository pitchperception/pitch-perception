/* Pitch Perception: condensed player view (STAGED 2026-12-18 in event_model/player_condensed_stage; not on the site).
   Owner, 2026-12-18: an option on every player page to see everything on one screen, beside the full profile, which
   stays the default and is not changed; plus a downloadable image of the profile (PNG or JPEG) carrying the site's
   logo and address. The layout follows the owner's mockup ("A · Combined", 2026-12-18).

   - The reader picks Full profile or Condensed on the player page; the choice is remembered on this device
     (localStorage pp-player-layout). #player-<id>-<year>-cv opens the condensed view directly.
   - Outfield seasons with a rating only; keepers keep the full profile (no switch is shown for them).
   - Regular season only, like the rating. Percentiles need 900 minutes; under that the circles are empty.
   - "Download image" draws the same card on a canvas at 3200 x 1800 (2x of 1600 x 900), from the page's own data,
     with a footer on the card's own ground carrying the logo, pitchperception.app and the data credit (Opta event data only).
   - Owner, later 12-18: the headshot (club-color ring) and crests in the header, and each season's point on the
     "By season" chart is his club's crest in a ring colored by the sign; the image does the same.
   player.js calls PP.condensed.layoutFor, ok, render, switcher and bindSwitch. */
(function(){
"use strict";
const {$, $$, S, esc, sgn, short, full} = PP;
const KEY = "pp-player-layout";
const BALL = ["passing","setpiece","carrying","dribbling","shooting","receiving","security"];
const GROUP = ["winning_ball","interceptions","tackles","recoveries"], REST = ["clearances","blocks","aerials","high_regains"];
const SUBS = new Set(["interceptions","tackles","recoveries"]);
const NAME = {passing:"Passing", setpiece:"Set-piece delivery", carrying:"Carrying", dribbling:"Dribbling", shooting:"Shot selection",
  receiving:"Receiving", security:"Ball security", winning_ball:"Winning the ball", interceptions:"Interceptions", tackles:"Tackles",
  recoveries:"Loose-ball recoveries", clearances:"Clearances", blocks:"Blocks", aerials:"Aerials won", high_regains:"High regains"};
// "−2.13 vs. typical DP" (contract type, never "slot")
const VS = {DP:"DP", U22:"U22 Initiative player", "TAM/GAM":"TAM / GAM player", Senior:"senior-roster player", Supplemental:"supplemental-roster player", Homegrown:"Homegrown player"};
const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
// the color follows the number shown: 60 (0.598 rounded) is in the 60-80 step
const band = p => Math.min(5, Math.floor(Math.round(p * 100) / 20) + 1);
const pnum = p => Math.max(1, Math.min(99, Math.round(p * 100)));
const pctWords = p => p >= 0.995 ? "Top 1%" : p < 0.005 ? "Bottom 1%" : `${PP.ord(Math.round(p * 100))} percentile`;
const posPl = pos => PP.POSPL[pos] || "players at his position";
const fileSlug = t => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
let canShare = false;
try{ canShare = !!(navigator.canShare && navigator.share && navigator.canShare({files: [new File([""], "x.png", {type: "image/png"})]})); }catch(e){ canShare = false; }

/* ---------- facts shared by the page and the image ---------- */
function facts(ST){
  const {rec, s, year} = ST, c = s.conv || {}, keys = ST.peers.components.map(x => x.key), NOISE = ST.peers.noise_below;
  const age = rec.age != null ? rec.age - ((rec.age_year || year) - year) : null;
  const goals = c.goals != null ? Math.round(c.goals) : null;
  const others = rec.seasons.filter(x => x.year === year && x !== s && x.mins > 0);
  const meta = [full(s.team), PP.POS[s.pos] || s.pos, age != null ? `Age ${age}` : null,
    `${PP.int(s.mins)} min${c.starts != null ? ` (${c.starts} starts)` : ""}`, goals != null ? `${goals} goal${goals === 1 ? "" : "s"}` : null,
    others.length ? `also ${others.map(x => `${PP.int(x.mins)} min at ${short(x.team)}`).join(", ")}` : null].filter(Boolean);
  const skill = k => { const r = (s.skills || [])[keys.indexOf(k)] || [null, null, null]; return {k, p: r[0], raw: r[1], noise: r[2] != null && r[2] < NOISE}; };
  const seasons = ST.years.map(y => ST.byYear[y]).filter(x => x && x.rating != null && x.pos !== "GK");
  const pay = s.pay_at ? s.pay_season : s.comp;
  const ms = s.matches || [], mv = ms.map(m => m[5]);
  return {age, meta, skill, seasons, pay, ms, best: mv.length ? Math.max(...mv) : null, worst: mv.length ? Math.min(...mv) : null,
    role: PP.roleFor(rec.id, year, s.team, s.pos), pct: s.pct ? s.pct.model : null,
    similar: (s.similar || []).slice(0, 3)};
}

/* ---------- the switch (also on the full profile) ---------- */
const dlControls = () => `<div class="cv-dl" role="group" aria-label="Download this profile as an image">
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8M4.5 6.8 8 10.3l3.5-3.5M2.5 12.5v1.2h11v-1.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
  <span>Download image</span><button type="button" class="btn btn-secondary" data-f="png">PNG</button><button type="button" class="btn btn-secondary" data-f="jpeg">JPEG</button>${canShare ? `<button type="button" class="btn btn-secondary" data-f="share">Share</button>` : ""}<span class="cv-toast" aria-live="polite"></span></div>`;
const layoutSeg = l => `<div class="seg cv-layout" role="group" aria-label="Page layout">${[["full", "Full profile"], ["condensed", "Condensed"]].map(([v, t]) => `<button type="button" data-l="${v}" aria-pressed="${l === v}">${t}</button>`).join("")}</div>`;

const ok = ST => { const s = ST && ST.s; return !!s && s.pos !== "GK" && s.rating != null && Array.isArray(s.skills); };
function layoutFor(bits){
  if(bits.includes("cv")) return "condensed";
  try{ return localStorage.getItem(KEY) === "condensed" ? "condensed" : "full"; }catch(e){ return "full"; }
}
function setLayout(ST, l, rerender){
  try{ localStorage.setItem(KEY, l); }catch(e){}
  ST.layout = l;
  const h = location.hash.replace(/-cv$/, "");
  history.replaceState(null, "", l === "condensed" ? h + "-cv" : h);
  rerender(); window.scrollTo(0, 0);
}
function bindSwitch(main, ST, rerender){
  $$(".cv-layout button", main).forEach(b => b.addEventListener("click", () => { if(b.dataset.l !== ST.layout) setLayout(ST, b.dataset.l, rerender); }));
  $$(".cv-dl button", main).forEach(b => b.addEventListener("click", () => exportImage(ST, b.dataset.f, b.closest(".cv-dl"))));
}
const switcher = ST => (cur = ST, ok(ST)) ? `<div class="cv-switch">${layoutSeg("full")}${dlControls()}</div>` : "";

/* ---------- the condensed page ---------- */
let ro = null, cur = null;
function render(main, ST, COMP, rerender){
  cur = ST;
  const {rec, s, year} = ST, f = facts(ST);
  const yrs = f.seasons.map(x => x.year);
  const bar = `<div class="cv-bar">${layoutSeg("condensed")}
    ${yrs.length > 1 ? `<div class="seg cv-season" role="group" aria-label="Season">${yrs.map(y => `<button type="button" data-y="${y}" aria-pressed="${y === year}">${y}</button>`).join("")}</div>` : ""}
    ${dlControls()}</div>`;
  const roleChip = f.role ? (f.role.href ? `<a class="cv-style" href="${f.role.href}" data-tip="${esc(f.role.tip)}">${esc(f.role.label)}</a>` : `<span class="cv-style" data-tip="${esc(f.role.tip)}">${esc(f.role.label)}</span>`) : "";
  // the club in the meta line carries its crest; the headshot sits in a ring of the club's color (the crest when there is no photo)
  const metaHtml = f.meta.map((t, i) => i === 0 ? `<a class="cv-club" href="#team-${PP.slug(s.team)}">${PP.crestImg(s.team, 20)}${esc(t)}</a>` : esc(t)).join(" · ");
  const crest = PP.crestImg(s.team, 40);
  const hs = ST.photo ? `<span class="hshot cv-hs" style="--c:${PP.kit(s.team)}"><img src="${ST.photo}" alt="" decoding="async"></span>`
    : crest ? `<span class="hshot ph-none cv-hs" style="--c:${PP.kit(s.team)}">${crest}</span>` : "";
  const head = `<header class="cv-head${hs ? " has-hs" : ""}">${hs}<div class="cv-id"><div class="cv-nrow"><h1 class="cv-name" id="pname">${esc(rec.name)}</h1>${roleChip}</div><p class="cv-meta">${metaHtml}</p></div>
    ${s.slot || f.pay ? `<div class="cv-pay">${esc(PP.SLOT[s.slot] || s.slot || "")}${f.pay ? `<b>${PP.money(f.pay)}</b>` : ""}</div>` : ""}</header>`;

  // left: the value, where it comes from, by season
  const b = f.pct != null ? band(f.pct) : null;
  const pill = f.pct != null ? `<span class="cv-pill" style="--c:var(--cv-${b}t);--bg:var(--cv-${b}bg)" data-tip="Per 90 minutes, among ${esc(posPl(s.pos))} with 900+ minutes in ${year}">${pctWords(f.pct)} per 90</span>`
    : `<span class="cv-vs">No percentile under 900 minutes</span>`;
  const vs = s.slot_value != null && s.slot ? `<span class="cv-vs" data-tip="Against a typical ${esc(PP.SLOT[s.slot] || s.slot)} season at his position (${sgn(s.benchmark)} goals)">${sgn(s.slot_value)} vs. typical ${esc(VS[s.slot] || s.slot)}</span>` : "";
  const a = s.attack, d = s.defence, lo = Math.min(0, a, d), hi = Math.max(0, a, d), span = (hi - lo) || 1, z = -lo / span * 100;
  const srow = (l, v, tip) => { const w = Math.abs(v) / span * 100, left = v >= 0 ? z : z - w;
    return `<div class="cv-srow" data-tip="${esc(tip)}"><span>${l}</span><span class="cv-strk" aria-hidden="true"><b style="left:${left}%;width:${Math.max(.8, w)}%;background:var(${v >= 0 ? "--cv-pos" : "--cv-neg"})"></b><i style="left:${z}%"></i></span><span class="v">${sgn(v)}</span></div>`; };
  const value = `<section class="cv-panel cv-val" aria-label="Value above replacement">
    <h2 class="cv-h">Value above replacement</h2>
    <div class="cv-big" data-tip="${esc(`<b>${sgn(s.rating)} goals</b> above a replacement-level ${(PP.POS[s.pos] || "player").toLowerCase()} in the same minutes<br>90% range ${PP.num(s.lo)} to ${PP.num(s.hi)}`)}">${sgn(s.rating)}</div>
    <p class="cv-unit">goals vs. a replacement-level ${esc((PP.POS[s.pos] || "player").toLowerCase())}</p>
    <div class="cv-pills">${pill}${vs}</div>
    <hr class="cv-hr">
    <h3 class="cv-h">Where it comes from</h3>
    <div class="cv-split">${srow("With the ball", a, "Value added with the ball: passing, carrying, dribbling, shooting and the rest, above replacement")}${srow("Winning it back", d, "Value added by winning the ball back, valued by the danger removed, above replacement")}</div>
    <hr class="cv-hr">
    <h3 class="cv-h">By season</h3>
    <div class="cv-chart cv-seasons" id="cv-seasons"></div>
  </section>`;

  // skills
  const row = k => { const x = f.skill(k), na = x.p == null, bb = na ? 3 : band(x.p);
    const tip = `<b>${NAME[k]}</b><br>${na ? "No percentile under 900 minutes" : `Better per 90 than ${Math.round(x.p * 100)}% of ${posPl(s.pos)}`}${x.noise ? "<br>Mostly noise at his minutes (outlined circle)" : ""}${COMP[k] ? `<br>${COMP[k][1]}` : ""}`;
    return `<div class="cv-row${SUBS.has(k) ? " sub" : ""}${k === "winning_ball" ? " top" : ""}${x.noise ? " noise" : ""}${na ? " na" : ""}" data-tip="${esc(tip)}">
      <span class="l">${NAME[k]}</span><span class="cv-trk"><i></i><b class="cv-dot" style="--p:${na ? .5 : x.p};--c:var(--cv-${bb});--on:var(--cv-${bb}-on);--t:var(--cv-${bb}t)">${na ? "–" : pnum(x.p)}</b></span></div>`; };
  const sim = f.similar.length ? ` Most similar skill profiles: ${f.similar.map(x => `<a href="#player-${x[0]}-${year}">${esc(x[1])}</a>`).join(", ")}` : "";
  const skills = `<section class="cv-panel cv-skills" aria-label="Skills">
    <div class="cv-ph"><h2 class="cv-h2">Skills <span>· percentile per 90 among ${esc(posPl(s.pos))}</span></h2>
      <div class="cv-key" aria-hidden="true">Poor ${[1,2,3,4,5].map(i => `<i style="--c:var(--cv-${i})"></i>`).join("")} Great <u></u> Mostly noise</div></div>
    <div class="cv-cols">
      <div class="cv-col"><h3 class="cv-colh">With the ball</h3><div class="cv-rows">${BALL.map(row).join("")}</div></div>
      <div class="cv-col"><h3 class="cv-colh">Winning it back</h3><div class="cv-rows"><div class="cv-grp">${GROUP.map(row).join("")}</div>${REST.map(row).join("")}</div></div>
    </div>
    <p class="cv-note">Center line = 50th percentile.${sim}</p>
  </section>`;

  const matches = `<section class="cv-panel cv-mt" aria-label="Match by match">
    <div class="cv-ph"><h2 class="cv-h2">Match by match</h2>${f.ms.length ? `<span class="cv-sub">${f.ms.length} matches · best ${sgn(f.best)} · worst ${sgn(f.worst)}</span>` : ""}</div>
    <div class="cv-chart" id="cv-matches"></div>
  </section>`;

  main.innerHTML = `<div class="wrap cv-page">${bar}<section class="cv" aria-labelledby="pname">${head}<div class="cv-grid">${value}${skills}${matches}</div></section></div>`;
  bindSwitch(main, ST, rerender);
  $$(".cv-season button", main).forEach(x => x.addEventListener("click", () => { location.hash = `#player-${rec.id}-${x.dataset.y}-cv`; }));
  PP.bindTips($(".cv", main));
  const charts = [[$("#cv-seasons", main), el => drawSeasons(el, ST, f)], [$("#cv-matches", main), el => drawMatches(el, ST, f)]];
  if(ro) ro.disconnect();
  ro = new ResizeObserver(es => es.forEach(e => { const c = charts.find(x => x[0] === e.target), k = `${e.target.clientWidth}x${e.target.clientHeight}`;
    if(c && e.target.isConnected && e.target.dataset.sz !== k){ e.target.dataset.sz = k; c[1](e.target); } }));
  charts.forEach(([el, fn]) => { el.dataset.sz = `${el.clientWidth}x${el.clientHeight}`; fn(el); ro.observe(el); });
}

const svgIn = (el, label) => { const W = el.clientWidth, H = el.clientHeight; el.innerHTML = "";
  return [S("svg", {width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": label}, el), W, H]; };
const T = (svg, x, y, s, at = {}) => { const {class: cls = "", ...rest} = at; return PP.text(svg, x, y, s, cls, rest); };

function drawSeasons(el, ST, f){
  const pts = f.seasons; if(!pts.length || !el.clientHeight){ el.innerHTML = ""; return; }
  const [svg, W, H] = svgIn(el, `Value above replacement by season: ${pts.map(x => `${x.year} ${sgn(x.rating, 1)}`).join(", ")}`);
  const n = pts.length, axis = 20;
  const lo = Math.min(0, ...pts.map(x => x.rating)), hi = Math.max(0, ...pts.map(x => x.rating)), span = (hi - lo) || 1;
  // room for a value label above the highest point and, when a season is negative, below the lowest one
  const x0_ = n === 1 ? W : (W - 40) / (n - 1), rr = Math.max(8, Math.min(14, x0_ / 2 - 3, (H - 50) / 4)), pad = Math.max(20, rr + 6), top = rr + 26, below = rr + 8 + (lo < 0 ? 16 : 0);
  const y0 = top, y1 = H - axis - below, y = v => y0 + (hi - v) / span * (y1 - y0);
  const x = i => n === 1 ? W / 2 : pad + i * (W - 2 * pad) / (n - 1), step = n === 1 ? W : (W - 2 * pad) / (n - 1);
  S("line", {x1: 0, x2: W, y1: y(0), y2: y(0), stroke: "var(--cv-tick)", "stroke-dasharray": "4 4"}, svg);
  if(n > 1) S("path", {d: pts.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.rating)}`).join(""), fill: "none", stroke: "var(--cv-line)", "stroke-width": 2, "stroke-linejoin": "round"}, svg);
  pts.forEach((p, i) => { const cur = p.year === ST.year, cx = x(i), cy = y(p.rating), col = p.rating >= 0 ? "var(--cv-pos)" : "var(--cv-neg)";
    // each season's point is his club's crest in a ring colored by the sign (owner, 2026-12-18); a plain dot if the club has no crest
    const r = PP.crestURL(p.team) ? rr + (cur ? 3 : 0) : cur ? 7.5 : 5.5;
    if(PP.crestURL(p.team)){ S("circle", {cx, cy, r, fill: "var(--raised)", stroke: col, "stroke-width": cur ? 3 : 2.2}, svg); const cs = r * 1.4; PP.svgCrest(svg, p.team, cx - cs / 2, cy - cs / 2, cs); }
    else S("circle", {cx, cy, r, fill: col, stroke: "var(--raised)", "stroke-width": 2}, svg);
    if(cur || step >= 44) T(svg, Math.max(16, Math.min(W - 16, cx)), p.rating >= 0 ? cy - r - 6 : cy + r + 15, sgn(p.rating, 1), {class: (cur ? "cur" : "lab") + " halo", "text-anchor": "middle"});
    if(cur || step >= 30 || i % 2 === (n - 1) % 2) T(svg, cx, H - 4, "’" + String(p.year).slice(2), {class: cur ? "cur" : "", "text-anchor": "middle"});
    S("rect", {x: cx - step / 2, y: 0, width: step, height: H, fill: "transparent",
      "data-tip": `<b>${p.year}, ${esc(full(p.team))}</b><br>${sgn(p.rating)} goals above replacement (90% range ${PP.num(p.lo)} to ${PP.num(p.hi)})<br>${PP.int(p.mins)} minutes, ${esc((PP.POS[p.pos] || "").toLowerCase())}`}, svg); });
}

function drawMatches(el, ST, f){
  const ms = f.ms; if(!ms.length || !el.clientHeight){ el.innerHTML = ms.length ? "" : `<p class="cv-sub">No matches this season.</p>`; return; }
  const [svg, W, H] = svgIn(el, `${ms.length} matches: best ${sgn(f.best)}, worst ${sgn(f.worst)} goals above replacement`);
  const axis = 22, mx = Math.max(0, f.best), mn = Math.min(0, f.worst), span = (mx - mn) || 1, ph = H - axis - 4, y = v => 2 + (mx - v) / span * ph;
  const bw = W / ms.length; let lastMon = -1, lastX = -99;
  ms.forEach((m, i) => { const [md, opp, home, score, mins, v] = m, x0 = i * bw, h = Math.max(1, Math.abs(y(v) - y(0)));
    const [hg, ag] = String(score || "").split(":").map(Number), us = home ? hg : ag, them = home ? ag : hg, res = us > them ? "W" : us < them ? "L" : "D";
    const mon = +md.slice(0, 2) - 1, opp_ = ST.teams[opp] || "";
    S("rect", {x: x0 + bw * .1, y: v >= 0 ? y(0) - h : y(0), width: Math.max(1, bw * .8), height: h, rx: Math.min(3, bw * .12), fill: v >= 0 ? "var(--cv-pos)" : "var(--cv-neg)"}, svg);
    S("rect", {x: x0, y: 0, width: bw, height: H - axis, fill: "transparent",
      "data-tip": `<b>${MON[mon]} ${+md.slice(3)}, ${home ? "vs." : "at"} ${esc(short(opp_))}</b>${isFinite(us) && isFinite(them) ? `<br>${res} ${us}–${them}` : ""} · ${PP.int(mins)} min<br>${sgn(v)} goals above replacement`}, svg);
    if(mon !== lastMon){ if(x0 - lastX >= 46){ T(svg, x0 + bw * .1, H - 4, MON[mon], {}); lastX = x0; } lastMon = mon; } });
  S("line", {x1: 0, x2: W, y1: y(0), y2: y(0), stroke: "var(--cv-tick)"}, svg);
}

/* ---------- the image: the same card on a canvas, 1600 x 900 at 2x ---------- */
const loadImg = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error(`${src} did not load`)); im.src = src; });
/* the site's logo (white eye, for dark grounds) for the image's ground, cropped to its drawn pixels. On a light ground
   it is recolored as on the light blog charts (_logo_navy, 2026-12-10): white -> navy #00205B, the green kept, the
   soft haze inside the eye dropped. There is no light-ground logo file. */
function logoFor(im, dark){
  const W = im.naturalWidth, H = im.naturalHeight, c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d"); x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, W, H), p = d.data;
  if(!dark){
    // the recipe keeps pixels within 3 px of solid ones on the 1774 px master; the site's file is about a tenth of that
    const solid = new Uint8Array(W * H), keep = new Uint8Array(W * H), R = Math.max(1, Math.round(3 * W / 1774));
    for(let i = 0; i < W * H; i++) solid[i] = p[i * 4 + 3] >= 230 ? 1 : 0;
    for(let y = 0; y < H; y++) for(let xx = 0; xx < W; xx++){ let k = 0;
      for(let dy = -R; dy <= R && !k; dy++){ const yy = y + dy; if(yy < 0 || yy >= H) continue;
        for(let dx = -R; dx <= R; dx++){ const x2 = xx + dx; if(x2 >= 0 && x2 < W && solid[yy * W + x2]){ k = 1; break; } } }
      keep[y * W + xx] = k; }
    const nv = [0, 32, 91];
    for(let i = 0; i < W * H; i++){ const r = p[i * 4] / 255, gg = p[i * 4 + 1] / 255, b = p[i * 4 + 2] / 255;
      let w = Math.min(1, Math.max(0, (Math.min(r, b) - .35) / .55)); if(gg - r > .25) w = 0;
      p[i * 4] = r * 255 * (1 - w) + nv[0] * w; p[i * 4 + 1] = gg * 255 * (1 - w) + nv[1] * w; p[i * 4 + 2] = b * 255 * (1 - w) + nv[2] * w;
      if(!keep[i]) p[i * 4 + 3] = 0; }
    x.putImageData(d, 0, 0);
  }
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for(let y = 0; y < H; y++) for(let xx = 0; xx < W; xx++) if(p[(y * W + xx) * 4 + 3] > 20){ if(xx < x0) x0 = xx; if(xx > x1) x1 = xx; if(y < y0) y0 = y; if(y > y1) y1 = y; }
  if(x1 < 0) return null;
  const o = document.createElement("canvas"); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
  o.getContext("2d").drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
  return o;
}
async function drawCard(ST){
  const {rec, s, year} = ST, f = facts(ST), Wd = 1600, Ht = 900, K = 2;
  await Promise.all(["800 100px Archivo", "750 22px Archivo", "600 16px Archivo", "400 16px Archivo"].map(x => document.fonts.load(x).catch(() => null)));
  // the logo, the headshot and the crests (data URIs from the site's own files, so the canvas stays exportable)
  const img = src => src ? loadImg(src).catch(() => null) : Promise.resolve(null);
  const teams = [...new Set([s.team, ...f.seasons.map(p => p.team)])];
  const [logo, photo, ...crestIms] = await Promise.all([img("assets/logo-reversed-v2.png"), img(ST.photo), ...teams.map(t => img(PP.crestURL(t)))]);
  const CREST = Object.fromEntries(teams.map((t, i) => [t, crestIms[i]]));
  const cv = document.createElement("canvas"); cv.width = Wd * K; cv.height = Ht * K;
  const g = cv.getContext("2d"); g.scale(K, K);
  const C = n => PP.tok(n) || "#888";
  const FF = `Archivo, "Helvetica Neue", Arial, sans-serif`, font = (w, px) => `${w} ${px}px ${FF}`;
  const tx = (str, x, y, o = {}) => { g.font = font(o.w || 400, o.px || 16); g.fillStyle = o.c || C("--ink"); g.textAlign = o.a || "left"; g.textBaseline = o.b || "alphabetic";
    if("letterSpacing" in g) g.letterSpacing = o.ls || "0px";
    let t = String(str); if(o.max){ while(g.measureText(t).width > o.max && t.length > 2) t = t.slice(0, -2) + "…"; }
    if(o.halo){ g.strokeStyle = o.halo; g.lineWidth = 4; g.lineJoin = "round"; g.strokeText(t, x, y); } g.fillText(t, x, y); return g.measureText(t).width; };
  const tw = (str, w, px) => { g.font = font(w, px); if("letterSpacing" in g) g.letterSpacing = "0px"; return g.measureText(String(str)).width; };
  const rr = (x, y, w, h, r) => { g.beginPath(); if(g.roundRect) g.roundRect(x, y, w, h, r); else { g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); } };
  const panel = (x, y, w, h) => { rr(x, y, w, h, 16); g.fillStyle = C("--raised"); g.fill(); g.lineWidth = 1.5; g.strokeStyle = C("--rule"); g.stroke(); };
  const line = (x1, y1, x2, y2, col, lw = 1, dash) => { g.beginPath(); g.setLineDash(dash || []); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = col; g.lineWidth = lw; g.stroke(); g.setLineDash([]); };
  const dot = (x, y, r, fill, stroke, lw = 2, dash) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); if(fill){ g.fillStyle = fill; g.fill(); } if(stroke){ g.setLineDash(dash || []); g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); g.setLineDash([]); } };
  const pos = C("--cv-pos"), neg = C("--cv-neg"), ink = C("--ink"), ink2 = C("--ink-2"), ink3 = C("--ink-3");
  // crests get the site's thin light halo on a dark ground (--crest-halo), so dark crests still read
  const darkGround = (() => { const h = C("--paper").replace("#", ""); return h.length === 6 && (parseInt(h.slice(0, 2), 16) * .3 + parseInt(h.slice(2, 4), 16) * .59 + parseInt(h.slice(4, 6), 16) * .11) < 90; })();
  const crestAt = (t, x, y, size) => { const im = CREST[t]; if(!im) return false; const sc = Math.min(size / im.naturalWidth, size / im.naturalHeight), w = im.naturalWidth * sc, h = im.naturalHeight * sc;
    g.save(); if(darkGround){ g.shadowColor = "rgba(255,255,255,.55)"; g.shadowBlur = K; } g.drawImage(im, x + (size - w) / 2, y + (size - h) / 2, w, h); g.restore(); return true; };

  g.fillStyle = C("--paper"); g.fillRect(0, 0, Wd, Ht);

  // header: headshot (or crest) in a ring of the club's color, name and playing style, crest + facts, contract type and pay
  const HS = 100, hcx = 48 + HS / 2, hcy = 84;
  let nx = 48;
  if(photo || CREST[s.team]){
    dot(hcx, hcy, HS / 2 + 2.5, null, PP.kit(s.team), 5);
    g.save(); g.beginPath(); g.arc(hcx, hcy, HS / 2, 0, Math.PI * 2); g.clip(); g.fillStyle = C("--well") || C("--raised"); g.fillRect(hcx - HS / 2, hcy - HS / 2, HS, HS);
    if(photo){ const sc = Math.max(HS / photo.naturalWidth, HS / photo.naturalHeight); g.drawImage(photo, hcx - photo.naturalWidth * sc / 2, hcy - HS / 2, photo.naturalWidth * sc, photo.naturalHeight * sc); }
    g.restore();
    if(!photo) crestAt(s.team, hcx - HS * .33, hcy - HS * .33, HS * .66);
    nx = 48 + HS + 30;
  }
  const payW = Math.max(tw(PP.SLOT[s.slot] || s.slot || "", 400, 16), f.pay ? tw(PP.money(f.pay), 800, 28) : 0);
  const chipW = f.role ? tw(f.role.label, 650, 15) + 28 : 0;
  let npx = 56; while(npx > 36 && tw(rec.name, 800, npx) > Wd - 48 - nx - payW - 40 - (chipW ? chipW + 20 : 0)) npx -= 2;
  const nw = tx(rec.name, nx, 82, {w: 800, px: npx});
  if(f.role){ const cx = nx + nw + 20; rr(cx, 82 - npx * .36 - 14, chipW, 28, 14); g.fillStyle = C("--cv-chip-bg"); g.fill(); tx(f.role.label, cx + 14, 82 - npx * .36 + 5, {w: 650, px: 15, c: C("--cv-chip-fg")}); }
  if(s.slot) tx(PP.SLOT[s.slot] || s.slot, Wd - 48, 60, {a: "right", c: ink2, px: 16});
  if(f.pay) tx(PP.money(f.pay), Wd - 48, 92, {a: "right", w: 800, px: 28});
  const mx0 = crestAt(s.team, nx, 106, 26) ? nx + 34 : nx;
  tx(f.meta.join("  ·  "), mx0, 126, {c: ink2, px: 19, max: Wd - 48 - mx0});

  // left panel
  const L = {x: 48, y: 156, w: 472, h: 660}, lx = L.x + 32, lr = L.x + L.w - 32;
  panel(L.x, L.y, L.w, L.h);
  tx("Value above replacement", lx, L.y + 48, {w: 600, px: 17, c: ink2});
  tx(sgn(s.rating), lx - 4, L.y + 148, {w: 800, px: 104});
  tx(`goals vs. a replacement-level ${(PP.POS[s.pos] || "player").toLowerCase()}`, lx, L.y + 188, {px: 19, c: ink2, max: L.w - 64});
  // top to bottom with a cursor, so a wrapped "vs. typical" line pushes the rest down instead of crowding it
  let py = L.y + 212, bot = py + 34;
  const vt = s.slot_value != null && s.slot ? `${sgn(s.slot_value)} vs. typical ${VS[s.slot] || s.slot}` : null;
  if(f.pct != null){ const b = band(f.pct), t = `${pctWords(f.pct)} per 90`, w = tw(t, 650, 16) + 28;
    rr(lx, py, w, 34, 17); g.fillStyle = C(`--cv-${b}bg`); g.fill(); tx(t, lx + 14, py + 23, {w: 650, px: 16, c: C(`--cv-${b}t`)});
    if(vt){ if(lx + w + 16 + tw(vt, 400, 16) <= lr) tx(vt, lx + w + 16, py + 23, {px: 16, c: ink2}); else { tx(vt, lx, py + 60, {px: 16, c: ink2}); bot = py + 66; } } }
  else { tx("No percentile under 900 minutes", lx, py + 23, {px: 16, c: ink2}); if(vt){ tx(vt, lx, py + 51, {px: 16, c: ink2}); bot = py + 57; } }
  let cy = bot + 26;
  line(lx, cy, lr, cy, C("--rule"), 1.5);
  tx("Where it comes from", lx, cy + 38, {w: 600, px: 17, c: ink2});
  { const a = s.attack, d = s.defence, lo = Math.min(0, a, d), hi = Math.max(0, a, d), span = (hi - lo) || 1, bx0 = lx + 158, bx1 = lr - 76, bxz = bx0 + (-lo / span) * (bx1 - bx0);
    [["With the ball", a], ["Winning it back", d]].forEach(([t, v], i) => { const yy = cy + 80 + i * 40, w = Math.max(2, Math.abs(v) / span * (bx1 - bx0));
      tx(t, lx, yy + 6, {px: 18}); rr(v >= 0 ? bxz : bxz - w, yy - 7, w, 14, 3); g.fillStyle = v >= 0 ? pos : neg; g.fill();
      line(bxz, yy - 12, bxz, yy + 12, C("--cv-tick"), 1.5); tx(sgn(v), lr, yy + 6, {w: 750, px: 18, a: "right"}); }); }
  cy += 150;
  line(lx, cy, lr, cy, C("--rule"), 1.5);
  tx("By season", lx, cy + 38, {w: 600, px: 17, c: ink2});
  { const pts = f.seasons, n = pts.length, X0 = lx + 24, X1 = lr - 24, step = n > 1 ? (X1 - X0) / (n - 1) : X1 - X0;
    const R = Math.max(9, Math.min(16, step / 2 - 4)), RC = R + 3, yrY = L.y + L.h - 22;
    const lo = Math.min(0, ...pts.map(p => p.rating)), hi = Math.max(0, ...pts.map(p => p.rating)), span = (hi - lo) || 1;
    // room for a value label above the highest point and, when a season is negative, below the lowest one
    const Y0 = cy + 38 + 34 + RC, Y1 = yrY - 22 - RC - (lo < 0 ? 30 : 0);
    const yv = v => Y0 + (hi - v) / span * (Y1 - Y0), xv = i => n === 1 ? (X0 + X1) / 2 : X0 + i * step;
    line(lx, yv(0), lr, yv(0), C("--cv-tick"), 1.5, [5, 5]);
    if(n > 1){ g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(xv(i), yv(p.rating)) : g.moveTo(xv(i), yv(p.rating))); g.strokeStyle = C("--cv-line"); g.lineWidth = 2.5; g.lineJoin = "round"; g.stroke(); }
    pts.forEach((p, i) => { const cur = p.year === year, x = xv(i), y = yv(p.rating), col = p.rating >= 0 ? pos : neg;
      // his club's crest in a ring colored by the sign, as on the page
      const r = CREST[p.team] ? R + (cur ? 3 : 0) : cur ? 8 : 6;
      if(CREST[p.team]){ dot(x, y, r, C("--raised"), col, cur ? 3.5 : 2.5); const cs = r * 1.4; crestAt(p.team, x - cs / 2, y - cs / 2, cs); }
      else dot(x, y, r, col, C("--raised"), 2);
      if(cur || step >= 44){ const o = {px: cur ? 18 : 15, w: cur ? 750 : 600, c: cur ? ink : ink2, halo: C("--raised")};
        tx(sgn(p.rating, 1), Math.max(lx + 14, Math.min(lr - 14, x)), p.rating >= 0 ? y - r - 9 : y + r + 20, {...o, a: "center"}); }
      if(cur || step >= 30 || i % 2 === (n - 1) % 2) tx("’" + String(p.year).slice(2), x, L.y + L.h - 22, {a: "center", px: 16, w: cur ? 750 : 400, c: cur ? ink : ink3}); }); }

  // skills panel
  const P = {x: 544, y: 156, w: 1008, h: 444};
  panel(P.x, P.y, P.w, P.h);
  const tW = tx("Skills", P.x + 32, P.y + 48, {w: 750, px: 22});
  tx(` · percentile per 90 among ${posPl(s.pos)}`, P.x + 32 + tW, P.y + 48, {px: 17, c: ink2});
  { let kx = P.x + P.w - 32; kx -= tw("Mostly noise", 400, 15); tx("Mostly noise", kx, P.y + 47, {px: 15, c: ink2}); dot(kx - 14, P.y + 42, 6, null, ink3, 2);
    kx -= 40; kx -= tw("Great", 400, 15); tx("Great", kx, P.y + 47, {px: 15, c: ink2});
    for(let i = 5; i >= 1; i--){ kx -= 18; dot(kx + 2, P.y + 42, 6.5, C(`--cv-${i}`)); }
    kx -= 12; tx("Poor", kx, P.y + 47, {px: 15, c: ink2, a: "right"}); }
  const cols = [{keys: BALL, lab: P.x + 214, t0: P.x + 230, t1: P.x + 474, head: "WITH THE BALL"},
                {keys: GROUP.concat(REST), lab: P.x + 718, t0: P.x + 734, t1: P.x + 976, head: "WINNING IT BACK"}];
  cols.forEach((c, ci) => {
    tx(c.head, c.t0, P.y + 90, {w: 700, px: 13, c: ink3, ls: "1.5px"});
    const ys = ci === 0 ? BALL.map((_, i) => 128 + i * 38) : [128, 162, 196, 230, 272, 310, 348, 386];
    if(ci === 1){ rr(c.lab - 188, P.y + 106, c.t1 + 10 - (c.lab - 188), 142, 12); g.fillStyle = C("--cv-group"); g.fill(); }
    c.keys.forEach((k, ki) => { const yy = P.y + ys[ki]; const x = f.skill(k), sub = SUBS.has(k), na = x.p == null, bb = na ? 3 : band(x.p), r = sub ? 11.5 : 14.5;
      tx(NAME[k], c.lab, yy + 6, {a: "right", px: sub ? 16 : 18, w: k === "winning_ball" ? 700 : 400, c: sub ? ink2 : x.noise ? ink3 : ink});
      line(c.t0, yy, c.t1, yy, C("--cv-track"), 2); line((c.t0 + c.t1) / 2, yy - 10, (c.t0 + c.t1) / 2, yy + 10, C("--cv-tick"), 1.5);
      const cx = c.t0 + 15 + (na ? .5 : x.p) * (c.t1 - c.t0 - 30);
      if(na) dot(cx, yy, r, C("--raised"), ink3, 1.5, [3, 3]);
      else if(x.noise) dot(cx, yy, r - 1, C("--raised"), C(`--cv-${bb}`), 2.2);
      else dot(cx, yy, r, C(`--cv-${bb}`));
      tx(na ? "–" : pnum(x.p), cx, yy + 0.5, {a: "center", b: "middle", w: 750, px: sub ? 11.5 : 13.5, c: na ? ink3 : x.noise ? C(`--cv-${bb}t`) : C(`--cv-${bb}-on`)});
    });
  });
  { const simT = f.similar.length ? ` Most similar skill profiles: ${f.similar.map(x => x[1]).join(", ")}` : "";
    tx(`Center line = 50th percentile.${simT}`, P.x + 32, P.y + P.h - 22, {px: 15, c: ink2, max: P.w - 64}); }

  // match by match
  const M = {x: 544, y: 616, w: 1008, h: 200}, ms = f.ms;
  panel(M.x, M.y, M.w, M.h);
  tx("Match by match", M.x + 32, M.y + 46, {w: 750, px: 22});
  if(ms.length){ tx(`${ms.length} matches · best ${sgn(f.best)} · worst ${sgn(f.worst)}`, M.x + M.w - 32, M.y + 46, {a: "right", px: 16, c: ink2});
    const X0 = M.x + 32, X1 = M.x + M.w - 32, Y0 = M.y + 70, Y1 = M.y + M.h - 40, mx = Math.max(0, f.best), mn = Math.min(0, f.worst), span = (mx - mn) || 1;
    const yv = v => Y0 + (mx - v) / span * (Y1 - Y0), bw = (X1 - X0) / ms.length; let lastMon = -1, lastX = -99;
    ms.forEach((m, i) => { const v = m[5], x0 = X0 + i * bw, h = Math.max(1, Math.abs(yv(v) - yv(0)));
      rr(x0 + bw * .1, v >= 0 ? yv(0) - h : yv(0), Math.max(1, bw * .8), h, Math.min(3, bw * .12, h / 2)); g.fillStyle = v >= 0 ? pos : neg; g.fill();
      const mon = +m[0].slice(0, 2) - 1; if(mon !== lastMon){ if(x0 - lastX >= 50){ tx(MON[mon], x0 + bw * .1, M.y + M.h - 14, {px: 15, c: ink3}); lastX = x0; } lastMon = mon; } });
    line(X0, yv(0), X1, yv(0), C("--cv-tick"), 1.5); }

  // the footer sits on the card's own ground, like the header (owner, 2026-12-18: the navy band did not fit the card):
  // the logo and wordmark at the left, the season, data credit and address at the right, level with the panels' edges
  const FY = Ht - 42;
  let bx = 48;
  const lg = logo ? logoFor(logo, darkGround) : null;
  if(lg){ const lh = 36, lw = lg.width / lg.height * lh; g.drawImage(lg, bx, FY - lh / 2, lw, lh); bx += lw + 12; }
  tx("Pitch Perception", bx, FY + 7, {w: 800, px: 21, c: ink});
  const uw = tx("pitchperception.app", Wd - 48, FY + 7, {a: "right", w: 750, px: 20, c: ink});
  tx(`${year} regular season · Opta event data`, Wd - 48 - uw - 28, FY + 6, {a: "right", px: 16, c: ink2});
  return cv;
}

async function exportImage(ST, fmt, box){
  const toast = box && box.querySelector(".cv-toast"), say = t => { if(toast) toast.textContent = t; };
  say("Drawing the image…");
  try{
    const cv = await drawCard(ST), type = fmt === "jpeg" ? "image/jpeg" : "image/png";
    const blob = await new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error("the browser returned no image")), type, 0.92));
    const name = `${fileSlug(ST.rec.name)}-${ST.year}-pitch-perception.${fmt === "jpeg" ? "jpg" : "png"}`;
    if(fmt === "share"){ await navigator.share({files: [new File([blob], name, {type})], title: `${ST.rec.name}, ${ST.year}`, text: "pitchperception.app"}); say(""); return; }
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000);
    say(`Saved ${name}`);
  }catch(e){ say(e && e.name === "AbortError" ? "" : `The image could not be made: ${e && e.message}`); }
}

PP.condensed = {layoutFor, ok, render, switcher, bindSwitch, drawCard, state: () => cur};
})();
