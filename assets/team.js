/* Pitch Perception: team pages and the Teams index. Data: data/teams/<slug>.json, data/league.json. */
(function(){
"use strict";
const {$, $$, S, text, esc, sgn, num, pct, pctShort, pctile, money, short, full, chip, clubTag} = PP;
const surname = n => PP.surname(n);
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const cache = {};
let leagueP = null;
const loadTeam = slug => cache[slug] || (cache[slug] = fetch(`data/teams/${slug}.json`).then(r => { if(!r.ok) throw new Error(`data/teams/${slug}.json returned ${r.status}`); return r.json(); }));
let stylesP = null;   // where the chances come from and "plays most like" (145_site_styles.py)
const loadStyles = () => stylesP || (stylesP = fetch("data/team_styles.json").then(r => r.ok ? r.json() : null).catch(() => null));
const loadLeague = () => leagueP || (leagueP = fetch("data/league.json").then(r => { if(!r.ok) throw new Error(`league.json returned ${r.status}`); return r.json(); }));
const COMPL = {passing:"Passing",setpiece:"Set-piece delivery",carrying:"Carrying",dribbling:"Dribbling",shooting:"Shot selection",receiving:"Receiving",security:"Ball security",
  interceptions:"Interceptions",tackles:"Tackles",recoveries:"Loose-ball recoveries",clearances:"Clearances",blocks:"Blocks",aerials:"Aerials won",high_regains:"High regains",not_beaten:"Not dribbled past",fouls:"Fouls"};
const POSG = {GK:"Goalkeepers",CB:"Defense",FB:"Defense",CM_DM:"Midfield",AM:"Midfield",W:"Attack",ST:"Attack"};
const STAKE = (s, conf) => ({"top 7":"a top-seven finish","playoffs":"the playoffs","1st in conference":`first place in the ${conf}`,"Supporters' Shield":"the Supporters' Shield","MLS Cup":"MLS Cup"}[s] || s);
let T = null;

// what the Strength column is (owner, 2026-10-10): the production rating of matchmodel.py (rating "blend"), in plain words
function strengthNote(race){
  const r = race.filter(t => t.elo != null).sort((a,b) => b.elo - a.elo); if(!r.length) return "";
  const hi = r[0], lo = r[r.length-1], exp = d => 1 / (1 + Math.pow(10, -d/400));
  return `<div><button class="btn-text why" type="button" data-disc aria-expanded="false" aria-controls="why-strength">What strength means</button>
    <div class="disc" id="why-strength" aria-hidden="true"><div><div class="why-body" style="max-width:64ch">
      <p class="r-small" style="font-size:var(--t-13);color:var(--ink-2)"><b>What it represents.</b> How good each club is right now, on a scale where the league average is about 1,500. It works like an Elo rating in chess: a club gains points when it does better than expected and loses them when it does worse. Today it runs from ${PP.int(hi.elo)} (${esc(short(hi.team))}) to ${PP.int(lo.elo)} (${esc(short(lo.team))}). Before each match the two ratings, with 60 points added for the home side, set the result each side is expected to get: a 100-point edge means the stronger side is expected to take ${Math.round(exp(100)*100)}% of the result on offer, counting a draw as half a win.</p>
      <p class="r-small" style="font-size:var(--t-13);color:var(--ink-2)"><b>How it moves.</b> After each match, a club's result is counted half as what actually happened (win, draw or loss, and the margin) and half as what the chances would usually produce, from both sides' expected goals. A lucky win therefore earns less than a deserved one, and an unlucky defeat costs less. The bigger the surprise, the bigger the move, and wider margins count a little more. Each new season every rating moves a third of the way back to 1,500, because squads change; expansion clubs start at 1,450.</p>
      <p class="r-small" style="font-size:var(--t-13);color:var(--ink-2)"><b>How it is used.</b> Every match forecast and every simulation of the rest of the season starts from it; lineup news and the league's availability report then adjust each match. It replaced a rating built on results alone on October 7, 2026, after a test fixed in advance showed it predicted the 2021&ndash;25 matches slightly better. The <a href="#method">Method</a> page has the details.</p>
    </div></div></div></div>`;
}

/* ---------------- Teams index ---------------- */
PP.pages.teams = async main => {
  main.innerHTML = `<div class="wrap"><section class="pid"><h1 class="r-name">Teams</h1><p class="r-small">Loading.</p></section></div>`;
  let L, TR = null, PO = null; try { [L, TR, , PO] = await Promise.all([loadLeague(), fetch("data/trends.json").then(r => r.ok ? r.json() : null).catch(() => null), PP.loadImages(), PP.loadPlayoffs ? PP.loadPlayoffs() : null]); } catch(e){ main.innerHTML = `<div class="wrap"><section class="holding"><h1 class="r-title">The league data did not load</h1><p>${esc(e.message)}</p></section></div>`; return; }
  const race = ((PP.data.home||{}).race||{teams:[]}).teams, byT = Object.fromEntries(race.map(t => [t.team, t]));
  const fp = PO && PO.phase && PO.phase !== "regular" && PO.final_pos;   // the final places after tiebreakers (172, 2026-11-08)
  const col = c => race.filter(t => t.conference === c).sort((a,b) => fp ? (fp[a.team] || 99) - (fp[b.team] || 99) : b.points - a.points || a.played - b.played);
  // from the playoff phase on (owner, 2026-10-29) the last column is each club's playoff status, not the regular-season chance
  const poT = PO && PO.phase && PO.phase !== "regular" ? Object.fromEntries((PO.teams || []).map(x => [x.team, x])) : null;
  const OUT = {wild_card:"Out, wild card", round_one:"Out, Round One", conf_semi:"Out, semifinal", conf_final:"Out, conference final", cup:"Runners-up"};
  const poCell = x => `<span class="num">${!x ? "Missed" : x.status === "champion" ? "Champions" : x.status === "out" ? OUT[x.out_in] || "Out" : "Still in"}</span>`;
  const rows = arr => arr.map((t,i) => `<a class="trow" href="#team-${PP.slug(t.team)}"><span class="rk">${i+1}</span><span class="nm">${PP.crestOr(t.team, 22)}<span class="nmt"><span class="nm-full">${esc(full(t.team))}</span><span class="nm-short">${esc(short(t.team))}</span></span></span>
    <span class="num">${t.points}<span class="tpts"> pts</span><span class="tpl">, ${t.played} played</span></span><span class="num"><span class="sr">Strength </span>${PP.int(t.elo)}</span><span class="tp">${poT ? poCell(poT[t.team]) : `<span class="pbar1"><i style="width:${Math.max(1,t.p_playoffs*100)}%"></i></span><span class="num">${pctShort(t.p_playoffs)}</span>`}</span></a>`).join("");
  main.innerHTML = `<div class="wrap"><section class="pid"><h1 class="r-name">Teams</h1><p class="r-note" style="max-width:62ch">Every club's page: how strong the model thinks they are, how they play, who carries them and what is left of their season. ${poT ? "Ordered by regular-season points; the last column is each club's playoff status." : "Ordered by points; the bar is the chance of reaching the playoffs."}</p><a class="btn-text" href="#managers">The managers: style, shapes and results against their squads</a>
      ${strengthNote(race)}</section>
    <div class="tindex">${["East","West"].map(c => `<section><h2 class="r-title">${c}ern Conference</h2><div class="thead"><span></span><span>Club</span><span><span class="hfull">Points</span><span class="hshort">Pts</span></span><span>Strength</span><span>Playoffs</span></div>${rows(col(c))}</section>`).join("")}</div></div>
    <section class="band" id="lstyle"><div class="wrap"><div class="band-head"><h2 class="r-title">How the league plays</h2><p>Every club of 2026 by the chances it creates and allows per match, from our shot model. Up and to the right is better at both ends; the diagonal lines mark equal expected-goal difference.<span class="phone-only"> The clubs at the edges are named; tap a crest for any club.</span></p></div>
      <div class="chart" id="lscatter"></div></div></section>
    ${TR ? `<section class="band" id="ltrends"><div class="wrap"><div class="band-head"><h2 class="r-title">The league over time</h2><p>Goals and expected goals per match, and how results split between home wins, draws and away wins, every regular season since ${TR.seasons[0].year}. ${TR.seasons[TR.seasons.length-1].year} is in progress.</p></div>
      <div class="trajwrap"><figure class="tfig"><div class="fig-cap"><span class="r-label">Goals per match</span></div><div class="chart" id="lgoals"></div><div class="legend"><span><i class="lg-line" style="--c:var(--ink)"></i>Goals</span><span><i class="lg-line" style="--c:var(--signal)"></i>Expected goals (2020 on)</span></div></figure>
      <figure class="tfig"><div class="fig-cap"><span class="r-label">Results</span></div><div class="chart" id="lres"></div><div class="legend"><span><i style="width:10px;height:10px;background:var(--signal);display:inline-block;border-radius:2px"></i>Home win</span><span><i style="width:10px;height:10px;background:var(--mid);display:inline-block;border-radius:2px"></i>Draw</span><span><i style="width:10px;height:10px;background:var(--ink-3);display:inline-block;border-radius:2px"></i>Away win</span></div></figure></div></div></section>` : ""}`;
  const L26 = (L.seasons["2026"] || []).map(r => Object.fromEntries(L.cols.map((k,i) => [k, r[i]])));
  PP.chart($("#lscatter"), el => drawLeague(el, L26)); PP.bindTips($("#lscatter"));
  PP.bindDisclosures(main);
  if(TR){ PP.chart($("#lgoals"), el => drawGoals(el, TR.seasons)); PP.chart($("#lres"), el => drawRes(el, TR.seasons)); ["#lgoals","#lres"].forEach(q => PP.bindTips($(q))); }
};
function drawLeague(el, rows){
  const W = Math.min(el.clientWidth, 980); if(!W || !rows.length) return; const H = Math.round(Math.min(520, Math.max(320, W*0.6))); el.innerHTML = "";
  const svg = S("svg",{width:W,height:H,viewBox:`0 0 ${W} ${H}`,role:"img","aria-label":"Expected goals created against allowed per match, every club"},el);
  const m = {l:46,r:18,t:14,b:40}, iw = W-m.l-m.r, ih = H-m.t-m.b, xs = rows.map(r => r.xgf_pg), ys = rows.map(r => r.xga_pg);
  const x0 = Math.floor((Math.min(...xs)-0.05)*10)/10, x1 = Math.ceil((Math.max(...xs)+0.05)*10)/10, y0 = Math.floor((Math.min(...ys)-0.05)*10)/10, y1 = Math.ceil((Math.max(...ys)+0.05)*10)/10;
  const sx = v => m.l + (v-x0)/(x1-x0)*iw, sy = v => m.t + (v-y0)/(y1-y0)*ih;     // fewer allowed is higher on the chart
  for(let v = Math.ceil(x0*5)/5; v <= x1+1e-9; v += 0.2) text(svg, sx(v), H-m.b+16, v.toFixed(1), "t-axis", {"text-anchor":"middle"});
  for(let v = Math.ceil(y0*5)/5; v <= y1+1e-9; v += 0.2){ S("line",{x1:m.l,x2:m.l+iw,y1:sy(v),y2:sy(v),class:"g-line"},svg); text(svg, m.l-8, sy(v)+4, v.toFixed(1), "t-axis", {"text-anchor":"end"}); }
  const narrow = W < 520, xgd = rows.map(r => r.xgf_pg - r.xga_pg).sort((a,b) => a-b), lab = r => !narrow || r.xgf_pg - r.xga_pg >= xgd[xgd.length-4] || r.xgf_pg - r.xga_pg <= xgd[3];
  [-0.5, 0, 0.5, 1].forEach(d => { const p = []; for(let x = x0; x <= x1+1e-9; x += 0.01){ const y = x - d; if(y >= y0 && y <= y1) p.push([sx(x), sy(y)]); } if(p.length > 1){ S("path",{d:p.map((q,i) => (i?"L":"M")+q[0]+","+q[1]).join(""),fill:"none",stroke:d===0?"var(--rule-strong)":"var(--rule)","stroke-dasharray":"4 4"},svg); const q = p[p.length-1]; if(!narrow) text(svg, q[0]-4, q[1]+12, `${d>0?"+":d<0?"\u2212":""}${Math.abs(d).toFixed(1)}`, "t-axis", {"text-anchor":"end"}); } });
  text(svg, m.l+iw, H-4, "Expected goals created per match", "t-axis", {"text-anchor":"end"});
  text(svg, m.l+4, m.t+4, "Expected goals allowed per match (fewer is higher)", "t-axis", {"dominant-baseline":"hanging"});
  const labs = [];
  rows.forEach(r => { const cx = sx(r.xgf_pg), cy = sy(r.xga_pg);
    const a = S("a",{href:`#team-${PP.slug(r.team)}`},svg), cr = PP.svgCrest(a, r.team, cx-11, cy-11, 22);   // the crest, or a dot without one
    if(!cr) S("circle",{cx,cy,r:6,fill:"var(--dot)",stroke:"var(--paper)","stroke-width":2},a);
    if(lab(r)) labs.push({r, cx, cy, t: text(a, cx+(cr?14:9), cy+4, PP.short(r.team), "t-lab2 halo", {}), off: cr ? 14 : 9});   // phones: the four best and worst only (2026-11-03: 25 labels piled up)
    S("circle",{cx,cy,r:11,class:"hit","data-tip":`<b>${esc(full(r.team))}</b><br>${num(r.xgf_pg,2)} created, ${num(r.xga_pg,2)} allowed per match<br>${sgn(r.xgd_pg,2)} difference, ${num(r.pts_pg,2)} points per match`},svg); });
  // a label stays on the chart and off other crests and labels: right of its crest, else left, above, below; else (phones
  // only) left out, the crest still tappable
  const dots = rows.map(r => [sx(r.xgf_pg), sy(r.xga_pg), r.team]), placed = [];
  const hits = (x0_, x1_, y_, me) => x0_ < 2 || x1_ > W - 2 || y_ < m.t + 14 || y_ > m.t + ih
    || dots.some(([dx, dy, t]) => t !== me && dx + 11 > x0_ && dx - 11 < x1_ && Math.abs(dy - (y_ - 4)) < 15)
    || placed.some(([a0, a1, ay]) => a0 < x1_ + 4 && a1 > x0_ - 4 && Math.abs(ay - y_) < 13);
  labs.forEach(({r, cx, cy, t, off}) => { const w = t.getComputedTextLength();
    const opts = [[cx + off, cy + 4, "start", cx + off, cx + off + w], [cx - off, cy + 4, "end", cx - off - w, cx - off],
                  [cx, cy - 15, "middle", cx - w/2, cx + w/2], [cx, cy + 24, "middle", cx - w/2, cx + w/2]];
    const ok = opts.find(([, y_, , a, b]) => !hits(a, b, y_, r.team));
    if(ok){ t.setAttribute("x", ok[0]); t.setAttribute("y", ok[1]); t.setAttribute("text-anchor", ok[2]); placed.push([ok[3], ok[4], ok[1]]); }
    else if(narrow) t.remove();
    else { if(cx + off + w > W - 2){ t.setAttribute("x", cx - off); t.setAttribute("text-anchor", "end"); } } });
}
function drawGoals(el, ss){
  const W = el.clientWidth; if(!W) return; const H = 220; el.innerHTML = "";
  const svg = S("svg",{width:W,height:H,viewBox:`0 0 ${W} ${H}`,role:"img","aria-label":"Goals and expected goals per match by season"},el);
  const m = {l:38,r:14,t:12,b:26}, iw = W-m.l-m.r, ih = H-m.t-m.b, n = ss.length, sx = i => m.l + i/(n-1)*iw, y0 = 2.4, y1 = 3.4, sy = v => m.t + ih - (v-y0)/(y1-y0)*ih;
  for(let v = y0; v <= y1+1e-9; v += 0.2){ S("line",{x1:m.l,x2:m.l+iw,y1:sy(v),y2:sy(v),class:"g-line"},svg); text(svg, m.l-8, sy(v)+4, v.toFixed(1), "t-axis", {"text-anchor":"end"}); }
  ss.forEach((s,i) => { if((n-1-i) % 2 === 0) text(svg, sx(i), H-6, s.year, "t-axis", {"text-anchor":"middle"}); });
  S("path",{d:ss.map((s,i) => (i?"L":"M")+sx(i)+","+sy(s.goals_pm)).join(""),fill:"none",stroke:"var(--ink)","stroke-width":2},svg);
  const xi = ss.map((s,i) => [s,i]).filter(([s]) => s.xg_pm != null);
  S("path",{d:xi.map(([s,i],k) => (k?"L":"M")+sx(i)+","+sy(s.xg_pm)).join(""),fill:"none",stroke:"var(--signal)","stroke-width":2},svg);
  ss.forEach((s,i) => S("rect",{x:sx(i)-iw/(2*(n-1)),y:m.t,width:iw/(n-1),height:ih,class:"hit","data-tip":`<b>${s.year}</b>${s.year===2026?" (so far)":""}<br>${s.goals_pm.toFixed(2)} goals per match${s.xg_pm!=null?`<br>${s.xg_pm.toFixed(2)} expected goals`:""}<br>${PP.int(s.matches)} matches`},svg));
}
function drawRes(el, ss){
  const W = el.clientWidth; if(!W) return; const H = 220; el.innerHTML = "";
  const svg = S("svg",{width:W,height:H,viewBox:`0 0 ${W} ${H}`,role:"img","aria-label":"Home wins, draws and away wins by season"},el);
  const m = {l:38,r:14,t:12,b:26}, iw = W-m.l-m.r, ih = H-m.t-m.b, n = ss.length, bw = iw/n;
  [0,0.25,0.5,0.75,1].forEach(v => text(svg, m.l-8, m.t + ih - v*ih + 4, Math.round(v*100)+"%", "t-axis", {"text-anchor":"end"}));
  ss.forEach((s,i) => { let y = m.t + ih; [[s.home_win,"var(--signal)"],[s.draw,"var(--mid)"],[s.away_win,"var(--ink-3)"]].forEach(([p,c]) => { const h = p*ih; S("rect",{x:m.l+i*bw+1,y:y-h,width:bw-2,height:Math.max(0,h-1),fill:c},svg); y -= h; });
    if((n-1-i) % 2 === 0) text(svg, m.l+i*bw+bw/2, H-6, s.year, "t-axis", {"text-anchor":"middle"});
    S("rect",{x:m.l+i*bw,y:m.t,width:bw,height:ih,class:"hit","data-tip":`<b>${s.year}</b><br>Home wins ${pct(s.home_win)}<br>Draws ${pct(s.draw)}<br>Away wins ${pct(s.away_win)}`},svg); });
}

/* ---------------- team page ---------------- */
PP.pages.team = async (main, h) => {
  const bits = h.slice(5).split("-"), last = bits[bits.length-1], year = /^\d{4}$/.test(last) ? +last : null, slug = (year ? bits.slice(0,-1) : bits).join("-");
  const team = PP.teamBySlug(slug);
  if(!team){ main.innerHTML = `<div class="wrap"><section class="holding"><h1 class="r-title">No club with this link</h1><p>Pick a club from the Teams list.</p><a class="btn-text" href="#teams">All teams</a></section></div>`; return; }
  main.innerHTML = `<div class="wrap"><section class="pid"><div class="r-label">${clubTag(team)}</div><h1 class="r-name">${esc(full(team))}</h1><p class="r-small">Loading the model's view of this club.</p></section></div>`;
  let D, L, SY, PO; try { [D, L, , , SY, , PO] = await Promise.all([loadTeam(slug), loadLeague(), PP.loadArch(), PP.loadImages(), loadStyles(), PP.loadInjuries(), PP.loadPlayoffs ? PP.loadPlayoffs() : null]); }
  catch(e){ main.innerHTML = `<div class="wrap"><section class="holding"><h1 class="r-title">${team ? "This club's data did not load" : "No club with this link"}</h1><p>${team ? esc(e.message)+". Reload the page; if it persists, the site needs republishing." : "Pick a club from the Teams list."}</p><a class="btn-text" href="#teams">All teams</a></section></div>`; return; }
  if(location.hash.slice(1) !== h) return;
  const seasons = D.seasons.slice().sort((a,b) => a.year - b.year), years = seasons.map(s => s.year), y = year && years.includes(year) ? year : years[years.length-1];
  const view = T && T.D && T.D.team === D.team && T.year === y ? T.view : "reg", poRep = T && T.poRep;
  T = {D, L, SY, PO, seasons, years, year: y, s: seasons.find(s => s.year === y), zoneMode: "create", view, poRep};
  render(main);
};

function lg(){ const L = T.L, rows = L.seasons[String(T.year)] || [], c = L.cols; return rows.map(r => Object.fromEntries(c.map((k,i) => [k, r[i]]))); }
function rankOf(key, hiGood=true){ const rows = lg().filter(r => r[key] != null), me = rows.find(r => r.team === T.D.team); if(!me) return null; const sorted = rows.slice().sort((a,b) => hiGood ? b[key]-a[key] : a[key]-b[key]); return {rank: sorted.indexOf(me)+1, of: rows.length}; }
// injury status (160) for this club's own players only; an injured player missing from recent matchday squads has not left
function injHere(id){ const st = PP.injStatus(id, T.year); return st && st.t === T.D.team ? st : null; }
function confRank(){ const fp = poOn() && T.PO.final_pos; if(fp && fp[T.D.team]) return {rank: fp[T.D.team], of: 15};   // the final place after tiebreakers (172, 2026-11-08)
  const conf = T.D.conference, east = new Set(T.L.east), rows = lg().filter(r => (east.has(r.team) ? "East" : "West") === conf).map(r => ({team:r.team, pts:(r.pts_pg||0)*(r.games||0), g:r.games})); rows.sort((a,b) => b.pts - a.pts || a.g - b.g); return {rank: rows.findIndex(r => r.team === T.D.team)+1, of: rows.length}; }

function bindHead(main){
  $$(".tseason button", main).forEach(b => b.addEventListener("click", () => { location.hash = `#team-${T.D.slug}-${b.dataset.y}`; }));
  $$(".tview button", main).forEach(b => b.addEventListener("click", () => { if(T.view === b.dataset.v) return; T.view = b.dataset.v; render(main); }));
}
function render(main){
  if(T.view === "po" && poPlayed().length) return renderPo(main);
  const s = T.s, cur = s.year === 2026 && s.forecast;
  main.innerHTML = identity() + plate() + `<div id="tmgr"></div>` + piecesSection() + injSection() + playSection() + resultsSection() + (cur ? (poOn() ? poSection() : runinSection()) : "") + rankSection() + moneySection() + detailSection();
  if(PP.managerCard) PP.managerCard(T.D.team, T.year).then(html => { const el = $("#tmgr"); if(el) el.outerHTML = html; });
  PP.bindDisclosures(main);
  bindHead(main);
  PP.chart($("#tstrength"), drawStrength);
  PP.chart($("#tzones"), drawZones);
  $$(".tzmode button").forEach(b => b.addEventListener("click", () => { T.zoneMode = b.dataset.m; $$(".tzmode button").forEach(x => x.setAttribute("aria-pressed", String(x === b))); drawZones($("#tzones")); }));
  PP.chart($("#txi"), drawXI);
  $$(".txmode button").forEach(b => b.addEventListener("click", () => { T.xiMode = b.dataset.m; $$(".txmode button").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
    $("#txilab").textContent = xiLabel(); $("#txicap").textContent = xiCap(); drawXI($("#txi")); }));
  PP.chart($("#tresults"), drawResults);
  if($("#televo")) PP.chart($("#televo"), drawElo);
  if($("#tseeds")) PP.chart($("#tseeds"), drawSeeds);
  $$(".cstrip").forEach(el => PP.chart(el, drawStrip));
  ["#tstrength","#tzones","#txi","#tresults","#televo","#tseeds",".cstrips","#tsquad",".tstyle","#tdetail","#tinj","#runin"].forEach(q => $$(q).forEach(PP.bindTips));
}

/* identity */
function identity(){
  const {D, s, years, year} = T, cr = confRank(), el = s.elo ? rankOf("elo") : null, played = poPlayed(), pv = T.view === "po" && played.length;
  const seed = pv ? ((T.PO.teams || []).find(x => x.team === D.team) || {}).seed : null;
  const facts = pv ? [["Playoffs", poRecord(played).text], seed ? ["Seed", `${PP.ord(seed)} in the ${D.conference}`] : null, ["Regular season", `${s.w}–${s.d}–${s.l}, ${s.pts} points`]].filter(Boolean)
    : [["Record", `${s.w}–${s.d}–${s.l}`], ["Points", `${s.pts} from ${s.games}`], cr.rank ? ["Conference", `${PP.ord(cr.rank)} in the ${D.conference} on points`] : null,
    s.formation ? ["Shape", `${s.formation}${s.formation_share ? `, ${Math.round(s.formation_share*100)}% of matches` : ""}`] : null].filter(Boolean);
  const crest = PP.crestImg(D.team, 112);
  return `<div class="wrap"><section class="pid${crest ? " has-ph" : ""}" aria-labelledby="tname">
    ${crest ? `<div class="pid-ph pid-crest">${crest}</div>` : ""}
    <span class="r-label">${chip(D.team)} ${D.conference}ern Conference</span>
    <h1 class="r-name" id="tname">${esc(full(D.team))}</h1>
    <dl class="pfacts">${facts.map(([k,v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
    ${years.length > 1 ? `<div class="seg pseason tseason" role="group" aria-label="Season">${years.map(y => `<button type="button" data-y="${y}" aria-pressed="${y===year}">${y}</button>`).join("")}</div>` : ""}
    ${played.length ? `<div class="seg pview tview" role="group" aria-label="Which matches">${[["reg", "Regular season"], ["po", "Playoffs"]].map(([v, l]) => `<button type="button" data-v="${v}" aria-pressed="${(pv ? "po" : "reg") === v}">${l}</button>`).join("")}</div>` : ""}
  </section></div>`;
}

/* plate: strength */
function whyTeam(){
  const s = T.s, nm = short(T.D.team), xr = rankOf("xgd_pg"), pr = rankOf("pts_pg");
  if(!xr || !pr) return "";
  const gd = s.gf - s.ga, xgd = s.xgf - s.xga, gap = gd - xgd;
  let t = `${esc(nm)} has ${s.pts} points from ${s.games} matches (${PP.ord(pr.rank)} in MLS per match) and an expected-goal difference of ${sgn(s.xgd_pg,2)} per match (${PP.ord(xr.rank)}).`;
  if(Math.abs(pr.rank - xr.rank) >= 6) t += pr.rank < xr.rank ? ` Their results are running well ahead of their chances: a goal difference of ${sgn(gd,0)} from chances worth ${sgn(xgd,1)}.` : ` Their results are lagging their chances: a goal difference of ${sgn(gd,0)} from chances worth ${sgn(xgd,1)}.`;
  else t += ` Their results and their chances tell the same story (goal difference ${sgn(gd,0)}, expected ${sgn(xgd,1)}).`;
  return t;
}
function plate(){
  const s = T.s, cur = s.year === 2026 && s.elo, er = cur ? rankOf("elo") : null, sv = rankOf("squad_value"), F = s.forecast || {};
  const hist = s.history || [], n = hist.length, eloMove = cur && s.elo_traj && s.elo_traj.length > 4 ? s.elo - (hist.length >= 5 ? hist[n-5][3] : s.elo_traj[0][1]) : null, poMove = n >= 5 ? hist[n-1][1] - hist[n-5][1] : null;
  const left = cur ? `<span class="r-label">Team strength, ${PP.dateLong(PP.data.home.as_of)}</span>
      <span class="r-figure">${PP.int(s.elo)}</span>
      <div class="sub-fig"><span>${PP.ord(er.rank)} strongest of ${er.of} clubs</span><span>The rating every match forecast starts from, built half from results and half from chances (expected goals), with home advantage and margin.</span></div>`
    : `<span class="r-label">Points per match, ${s.year}</span><span class="r-figure">${num(s.pts_pg,2)}</span><div class="sub-fig"><span>${PP.ord(rankOf("pts_pg").rank)} of ${rankOf("pts_pg").of} clubs</span><span>Team strength ratings are shown for the current season only.</span></div>`;
  return `<div class="wrap"><section class="plate pplate" aria-label="Team strength">
    <div class="pp-left">${left}
      <div class="sig-cap"><span class="r-label">${cur ? "Every club's strength" : "Every club's points per match"}</span><span class="r-small">${cur ? "Strength rating, today" : s.year}</span></div>
      <div class="chart" id="tstrength"></div>
      <div class="indicators">
        <div class="ind"><span class="r-label">Chances</span><span class="v num">${sgn(s.xgd_pg,2)} xG per match</span><span class="r-small">${PP.ord(rankOf("xgd_pg").rank)} in MLS: ${num(s.xgf_pg,2)} created, ${num(s.xga_pg,2)} allowed per match.</span></div>
        ${cur ? `${poOn() ? poIndicator() : `<div class="ind"><span class="r-label">Outlook</span><span class="v">${pct(F.p_playoffs)} playoffs</span><span class="r-small">${pct(F.p_champion)} to win MLS Cup; ${Math.round(F.proj_points)} points projected (${Math.round(F.points_p10)} to ${Math.round(F.points_p90)}).</span></div>`}
        <div class="ind"><span class="r-label">Movement, four weeks</span>${eloMove!=null ? `<span class="v"><span class="tri ${eloMove>=0?"up":"down"}" aria-hidden="true"></span><span class="num">${sgn(eloMove,0)} strength</span></span>` : `<span class="v">–</span>`}<span class="r-small">${poMove!=null && !poOn() ? `Playoff chance ${PP.pp(poMove)} points (${pctShort(hist[n-5][1])} to ${pctShort(hist[n-1][1])}).` : ""}</span></div>`
        : `<div class="ind"><span class="r-label">Squad value</span><span class="v num">${sgn(s.squad_value,1)} goals</span><span class="r-small">${sv ? `${PP.ord(sv.rank)} of ${sv.of} clubs.` : ""}</span></div>`}
      </div>
    </div>
    <div class="pp-right">
      <div class="fig-cap"><span class="r-label">Where they play, per match</span>
        <div class="seg tzmode zmode" role="group" aria-label="Which value"><button type="button" data-m="create" aria-pressed="true">Creating</button><button type="button" data-m="win" aria-pressed="false">Winning it</button><button type="button" data-m="concede" aria-pressed="false">Conceding</button></div></div>
      <div class="chart" id="tzones"></div>
      <div id="tzleg" class="zleg"></div>
      <p class="r-small" id="tzcap"></p>
      <p class="r-note pp-why">${whyTeam()}</p>
    </div>
  </section></div>`;
}
function drawStrength(el){
  const s = T.s, cur = s.year === 2026 && s.elo, key = cur ? "elo" : "pts_pg", rows = lg().filter(r => r[key] != null), W = el.clientWidth; if(!W || !rows.length) return;
  const H = 70; el.innerHTML = "";
  const svg = S("svg",{width:W,height:H,viewBox:`0 0 ${W} ${H}`,role:"img","aria-label":`Every club's ${cur?"strength rating":"points per match"}`},el);
  const vals = rows.map(r => r[key]), lo = Math.min(...vals), hi = Math.max(...vals), pad = (hi-lo)*0.06, sx = v => 10 + (v-lo+pad)/(hi-lo+2*pad)*(W-20), ay = 34;
  S("line",{x1:10,x2:W-10,y1:ay,y2:ay,class:"g-line"},svg);
  const mean = vals.reduce((a,b)=>a+b)/vals.length; S("line",{x1:sx(mean),x2:sx(mean),y1:ay-12,y2:ay+12,stroke:"var(--mid)","stroke-width":2},svg); text(svg, sx(mean), ay-16, "league average", "t-axis", {"text-anchor":"middle"});
  rows.forEach((r,i) => { if(r.team === T.D.team) return; S("circle",{cx:sx(r[key]),cy:ay+((i%3)-1)*4,r:4,fill:"var(--dot)",stroke:"var(--raised)","stroke-width":1,"data-tip":`<b>${esc(full(r.team))}</b><br>${cur?`Strength ${PP.int(r[key])}`:`${num(r[key],2)} points per match`}`},svg); });
  const v = cur ? s.elo : s.pts_pg;
  S("rect",{x:sx(v)-6.5,y:ay-6.5,width:13,height:13,fill:"var(--signal)",stroke:"var(--raised)","stroke-width":2,transform:`rotate(45 ${sx(v)} ${ay})`,"data-tip":`<b>${esc(full(T.D.team))}</b><br>${cur?`Strength ${PP.int(v)}`:`${num(v,2)} points per match`}`},svg);
  text(svg, sx(v), ay+24, short(T.D.team), "t-lab", {"text-anchor": sx(v) > W-50 ? "end" : sx(v) < 50 ? "start" : "middle"});
  [lo, hi].forEach((x,k) => { if(Math.abs(sx(x) - sx(v)) > 70) text(svg, k ? W-10 : 10, H-4, cur ? PP.int(x) : num(x,2), "t-axis", {"text-anchor": k ? "end" : "start"}); });
}
function drawZones(el){
  const z = T.s.zones || {}, m = T.zoneMode, arr = z[m];
  const cap = {create:"Value of their own possessions, by where each action happened.", win:"Value of winning the ball back, by where they won it.", concede:"Value opponents created against them, drawn as if attacking their goal on the left. Red is danger they allowed."}[m];
  $("#tzcap") && ($("#tzcap").textContent = cap);
  if(!arr){ el.innerHTML = `<div class="missing"><b>Not available</b><span>No located actions for this season.</span></div>`; return; }
  const zmax = m === "win" ? 0.25 : 0.06, cells = arr.map(v => (m === "concede" ? -v : v) / 1e4);
  PP.zoneMap(el, cells, {maxW:640, zmax, unit:"goals per match", whose:"their", label:`${full(T.D.team)}: where they ${m === "create" ? "create" : m === "win" ? "win the ball back" : "concede"}`});
  PP.zoneLegend($("#tzleg"), zmax, "goals per match");
}

/* pieces: XI on the pitch, squad value, run-in value */
function piecesSection(){
  const s = T.s, ros = s.roster || [], sv = rankOf("squad_value"), out = new Set(s.out || []), squad = s.squad ? new Set(s.squad) : null;
  const groups = {}; ros.forEach(p => { const g = POSG[p.pos] || "Position not recorded"; (groups[g] = groups[g] || []).push(p); });
  const val = p => p.pos === "GK" ? p.skill : p.rating;          // keepers by shot-stopping (owner, 2026-10-17)
  const all = ros.map(val).filter(v => v != null), M = Math.max(1, ...all.map(Math.abs));
  const row = p => { const v = val(p), hurt = injHere(p.id), gone = squad && !squad.has(p.id) && !hurt, off = out.has(p.id);
    return `<a class="sqrow${gone?" gone":""}" href="#player-${p.id}-${s.year}" data-tip="${esc(`<b>${esc(p.name)}</b><br>${PP.POS[p.pos]||"Position not recorded"}, ${PP.int(p.mins)} minutes<br>${p.pos==="GK"?`${sgn(p.skill,1)} goals of shot-stopping`:`${sgn(p.rating)} goals above replacement`}${p.lo!=null?` (range ${num(p.lo,1)} to ${num(p.hi,1)})`:""}${p.pos==="GK"&&p.gp!=null?`<br>${sgn(p.gp,1)} goals prevented this season`:""}<br>${PP.SLOT[p.slot]||p.slot||"No contract type on record"}${p.comp?`, ${money(p.comp)}`:""}`)}">
      <span class="nm">${esc(p.name)}${PP.badgeMini(PP.badgesFor(p.id, s.year, T.D.team))}${hurt?PP.injMark(p.id, s.year):""}${off&&!hurt?` <span class="tag">out</span>`:""}${gone?` <span class="tag">left</span>`:""}</span><span class="r-small">${PP.int(p.mins)} min</span>
      <span class="dz"><span class="z"></span>${v!=null?`<span class="b ${v>=0?"pos":"neg"}" style="${v>=0?`left:50%;width:${v/M*50}%`:`left:${50+v/M*50}%;width:${-v/M*50}%`}"></span>`:""}</span><span class="num v">${v!=null?sgn(v,2):"–"}</span></a>`; };
  const order = ["Goalkeepers","Defense","Midfield","Attack","Position not recorded"];
  const sq = order.filter(g => groups[g]).map(g => { const tot = groups[g].map(val).filter(v => v != null).reduce((a,b)=>a+b,0);
    const main = groups[g].filter(p => p.mins >= 450), rest = groups[g].filter(p => p.mins >= 1 && p.mins < 450);
    return `<div class="sqgroup"><div class="sqhead"><span>${g}</span><span class="num">${sgn(tot,1)}</span></div>${main.map(row).join("")}${rest.length ? `<details class="sqmore"><summary>${rest.length} more under 450 minutes</summary>${rest.map(row).join("")}</details>` : ""}</div>`; }).join("");
  const po = s.year === 2026 && poOn(), poIn = po && poStatus().state === "in";
  const imp = po && !poIn ? [] : s.impact || [];
  const impH = imp.length ? `<div class="impact"><h3 class="r-heading">Who they can least afford to lose</h3><p class="r-small">The rest of the ${po ? "playoffs" : "season"} re-simulated with each of their four most valuable outfield players replaced by a replacement-level player. Computed ${PP.dateLong(s.impact_date)} with the earlier lineup model (Elo plus lineup strength).</p>
      <div class="tbl-wrap"><table class="dtable"><thead><tr><th>Without</th>${po ? "" : `<th class="n">Points</th><th class="n">Playoffs</th>`}<th class="n">MLS Cup</th></tr></thead><tbody>${imp.map(p => `<tr><td><a href="#player-${p.id}">${esc(p.name)}</a></td>${po ? "" : `<td class="n">${sgn(p.d_points,1)}</td><td class="n">${PP.pp(p.d_playoffs)} pts</td>`}<td class="n">${PP.pp(p.d_cup)} pts</td></tr>`).join("")}</tbody></table></div></div>` : "";
  return `<section class="band" id="pieces" aria-labelledby="pieces-h"><div class="wrap">
    <div class="band-head"><h2 class="r-title" id="pieces-h">How the pieces fit together</h2><p>Their starting eleven of ${s.year} (${(s.elevens||{}).current ? "lately, most used, or as a depth chart" : "most used, or as a depth chart"}), each player drawn by the value he adds above a replacement at his position, and every player's share of the squad's total. Keepers count by shot-stopping: goals prevented, allowing for luck, against an average keeper.</p>${ros.some(p => injHere(p.id)) ? `<p class="r-small injkey"><span class="injm out" aria-hidden="true">${PP.INJ_SVG}</span> out (injury or illness), <span class="injm q" aria-hidden="true">${PP.INJ_SVG}</span> questionable: hover or tap for details (Transfermarkt; MLS availability report).</p>` : ""}</div>
    <div class="pieces">
      <div class="pleft"><figure class="tfig"><div class="fig-cap"><span class="r-label" id="txilab">${xiLabel()}</span>${xiModes().length > 1 ? `<div class="seg txmode" role="group" aria-label="Which eleven">${xiModes().map(([k, l]) => `<button type="button" data-m="${k}" aria-pressed="${k === T.xiMode}">${l}</button>`).join("")}</div>` : ""}</div><div class="chart" id="txi"></div><p class="r-small" id="txicap">${xiCap()}</p></figure>${impH}</div>
      <aside class="aside" id="tsquad">
        <div class="sqtotal"><span class="r-label">Squad value above replacement</span><span class="r-figure" style="font-size:var(--t-36)">${sgn(s.squad_value,1)}</span><span class="r-small">goals${sv?`, ${PP.ord(sv.rank)} of ${sv.of} clubs`:""}</span></div>
        ${sq}
      </aside>
    </div>
  </div></section>`;
}
/* the elevens (199, owner 2026-11-03): current (latest season), most-used, depth chart */
const PP_WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const XIM = [["current", "Current"], ["season", "Most-used"], ["depth", "Depth chart"]];
function xiModes(){ const E = T.s.elevens || {}; return XIM.filter(([k]) => E[k]); }
function xiView(){ const E = T.s.elevens || {}; if(!T.xiMode || !E[T.xiMode]) T.xiMode = E.current ? "current" : "season"; return E[T.xiMode]; }
function xiLabel(){ const v = xiView(), f = v ? v.formation : T.s.formation;
  return `${{current: "Current eleven", season: "Most-used eleven", depth: "Depth chart"}[T.xiMode]}${f ? `, ${f}` : ""}`; }
function xiCap(){ const v = xiView(), y = T.s.year; if(!v) return `Size and color: value added in ${y}.`;
  if(T.xiMode === "current") return `Recent matches count most: each match counts half as much as the one ${PP_WORDS[v.half_life] || v.half_life} matches later. A player's minutes count toward the nearest positions, whatever the formation. Size and color: value added in ${y}.`;
  if(T.xiMode === "season") return `Every ${y} regular-season minute counts the same, toward the nearest positions of the most-used formation (${Math.round((v.formation_share || 0) * 100)}% of minutes). Size and color: value added in ${y}.`;
  return `At each position: its player in the ${v.base === "current" ? "current" : "most-used"} eleven, then the players who started there most in ${y}, with their starts at that position (of ${v.n} matches). Color: value added in ${y}.`; }
const dShort = iso => new Date(iso.slice(0,10)+"T12:00:00Z").toLocaleDateString("en-US",{day:"numeric",month:"short",timeZone:"UTC"});
function drawXI(el){
  const s = T.s, v = xiView(), depth = T.xiMode === "depth", xi = depth ? [] : (v ? v.lineup : s.lineup) || [], W = Math.min(el.clientWidth, 760); if(!W) return;
  if(!(depth ? v && v.slots.length : xi.length)){ el.innerHTML = `<div class="missing"><b>Not available</b><span>No starting lineups on record for this season.</span></div>`; return; }
  const portrait = W < 520, H = portrait ? Math.round(W*105/68) : Math.round(W*68/105); el.innerHTML = "";
  const svg = S("svg",{width:W,height:H,viewBox:`0 0 ${W} ${H}`,role:"img","aria-label":`${xiLabel()} of ${full(T.D.team)}${depth ? "" : " with each player's value"}`},el);
  let sx, sy;
  if(portrait){                                                            // attack runs up the screen
    const px = (L, Wd) => ({x: Wd/68*W, y: H - L/105*H});
    sx = (L, Wd) => Wd/68*W; sy = L => H - L/105*H;
    S("rect",{x:0,y:0,width:W,height:H,rx:4,class:"pitch-ground"},svg);
    const R = (L0, W0, l, w) => S("rect",{x:W0/68*W,y:H-(L0+l)/105*H,width:w/68*W,height:l/105*H,class:"pitch-line"},svg);
    R(0,0,105,68); S("line",{x1:0,x2:W,y1:H/2,y2:H/2,class:"pitch-line"},svg); S("circle",{cx:W/2,cy:H/2,r:9.15/68*W,class:"pitch-line"},svg);
    R(0,13.84,16.5,40.32); R(88.5,13.84,16.5,40.32); R(0,24.84,5.5,18.32); R(99.5,24.84,5.5,18.32);
  } else { const b = PP.pitchBase(svg, W, H, false); PP.pitchLines(svg, b.sx, b.sy); sx = b.sx; sy = b.sy; }
  // lineup x: 0 = left flank, 1 = right flank; y: 1 = own goal. Attacking right, the right flank is at the bottom.
  const at = p => { const L = 6 + (1 - p.y) * 88; return portrait ? {cx: (6 + p.x * 56)/68*W, cy: H - L/105*H} : {cx: sx(L), cy: sy(6 + (1 - p.x) * 56)}; };
  const vlab = p => `${p.pos==="GK"?"Shot-stopping":"Value above replacement"}: ${sgn(p.value,2)}`;
  const injAt = (g, p, c, rr) => { const st = injHere(p.ws_player_id); if(!st) return;
    const m = S("g",{transform:`translate(${c.cx + rr*0.55},${c.cy - rr*0.55 - 14})`,class:"xi-inj","data-tip":esc(PP.injTip(st))},g);
    S("rect",{width:13,height:13,rx:3,style:`fill:${st.s === "q" ? "#B07A00" : "var(--flare)"}`,stroke:"var(--paper)","stroke-width":1.5},m);
    S("path",{d:"M3.6 .8h2.8v2.8h2.8v2.8H6.4v2.8H3.6V6.4H.8V3.6h2.8z",transform:"translate(1.5,1.5)",fill:"#fff"},m); };
  const link = (p, parent) => p.ws_player_id != null ? S("a",{href:`#player-${p.ws_player_id}-${s.year}`,class:"xi-link","aria-label":`${p.player}: open his page`},parent) : parent;
  if(depth){
    const fs = portrait ? 10 : 11;
    v.slots.forEach(sl => { const c = at(sl), p0 = sl.players[0], f = PP.valueFill(p0.value||0, 5), rr = portrait ? 7 : 8;
      sl.players.forEach((p, i) => { const g = link(p, svg);
        const tip = `<b>${esc(p.player)}</b><br>${PP.POS[p.pos]||""}, ${p.starts_here} start${p.starts_here === 1 ? "" : "s"} in this position, ${p.starts} of ${v.n} in all${p.last_start ? `<br>Last start ${dShort(p.last_start)}` : ""}<br>${vlab(p)}`;
        if(i === 0){ S("circle",{cx:c.cx,cy:c.cy,r:rr,fill:f,stroke:"var(--paper)","stroke-width":2,"data-tip":tip},g); injAt(g, p, c, rr); }
        text(g, c.cx, c.cy + rr + 12 + i*(fs+3), `${surname(p.player)} ${p.starts_here}`, `${i ? "t-lab2" : "t-lab"} halo-w`, {"text-anchor":"middle","data-tip":tip,style:`font-size:${fs}px`}); }); });
    return;
  }
  xi.forEach(p => { const c = at(p), val = p.value, rr = Math.max(portrait ? 13 : 9, Math.min(W/(portrait?18:26), 9 + Math.abs(val||0) * 3.2)), f = PP.valueFill(val||0, 5);
    const g = link(p, svg);
    const used = T.xiMode === "current" ? `started ${p.last5} of the last 5 matches, ${p.starts} of ${v.n} in all${p.last_start ? `<br>Last start ${dShort(p.last_start)}` : ""}`
      : v ? `${p.starts} starts of ${v.n}, ${p.starts_here} in this position` : `started ${Math.round((p.share||0)*100)}% of matches`;
    S("circle",{cx:c.cx,cy:c.cy,r:rr,fill:f,stroke:"var(--paper)","stroke-width":2,"data-tip":`<b>${esc(p.player)}</b><br>${PP.POS[p.pos]||""}, ${used}<br>${vlab(p)}<br>${PP.SLOT[p.contract]||p.contract||""}`},g);
    injAt(g, p, c, rr);
    text(g, c.cx, c.cy+4, sgn(val,1), "t-axis", {"text-anchor":"middle",style:`fill:${PP.inkOn(f)};font-weight:650;font-size:${portrait?10:11}px`});
    text(g, c.cx, c.cy+rr+13, surname(p.player), "t-lab halo-w", {"text-anchor":"middle"});
  });
}

/* injuries (160): league games the club's players missed through injury, as Transfermarkt records them */
function injSection(){
  const I = PP.data.inj, s = T.s, y = String(s.year), tm = I && ((I.teams || {})[T.D.team] || {})[y];
  if(!tm) return "";                                                   // only club-seasons whose histories cover 80%+ of minutes
  const dm = iso => new Date(iso.slice(0,10)+"T12:00:00Z").toLocaleDateString("en-US",{day:"numeric",month:"short",timeZone:"UTC"})
      + (iso.slice(0,4) === y ? "" : " " + iso.slice(0,4));          // the year, for dates outside the season shown
  const rows = (s.roster || []).map(p => { const sp = ((I.history || {})[p.id] || []).filter(x => x[4] === s.year && x[5] === T.D.team).sort((a,b) => a[0] < b[0] ? -1 : 1);
      return {p, sp, n: ((I.missed || {})[p.id] || {})[y] || 0}; }).filter(r => r.sp.length && (r.n || injHere(r.p.id))).sort((a,b) => b.n - a.n || (a.sp[0][0] < b.sp[0][0] ? -1 : 1));
  const now = (s.roster || []).filter(p => injHere(p.id));
  const all = Object.values(I.teams).map(v => v[y]).filter(Boolean), clubs = lg().length;
  const above = all.filter(v => v.g > tm.g).length, tied = all.filter(v => v.g === tm.g).length > 1;
  const rank = all.length === clubs && clubs ? `: the ${tied ? "joint " : ""}${above ? PP.ord(above + 1) + " " : ""}most of ${clubs} clubs` : "";
  const M = Math.max(1, ...rows.map(r => r.n));
  const spells = sp => sp.map(x => `${esc(cap(x[2]))} <span class="r-small">${dm(x[0])} to ${x[1] ? dm(x[1]) : "now"}</span>`).join("<br>");
  const tr = rows.map(r => `<tr><td><a href="#player-${r.p.id}-${s.year}">${esc(r.p.name)}</a>${injHere(r.p.id) ? PP.injMark(r.p.id, s.year) : ""}</td><td>${spells(r.sp)}</td><td class="n">${PP.int(r.p.mins)}</td>
      <td><span class="ibar"><span style="width:${r.n/M*100}%"></span></span></td><td class="n">${r.n}</td></tr>`).join("");
  return `<section class="band" id="tinj" aria-labelledby="tinj-h"><div class="wrap">
    <div class="band-head"><h2 class="r-title" id="tinj-h">Injuries</h2><p>${esc(short(T.D.team))}'s players missed ${PP.int(tm.g)} league game${tm.g === 1 ? "" : "s"} through injury or illness in ${s.year}${rank}.${now.length ? ` Out or questionable now: ${now.map(p => `<a href="#player-${p.id}-${s.year}">${esc(p.name)}</a>${PP.injMark(p.id, s.year)}`).join(", ")}.` : ""}</p></div>
    ${rows.length ? `<div class="tbl-wrap"><table class="dtable injtable"><thead><tr><th>Player</th><th>Injury</th><th class="n">Minutes played</th><th></th><th class="n">League games missed</th></tr></thead><tbody>${tr}</tbody></table></div>` : `<p>No league games missed through injury recorded for the club's players this season.</p>`}
    <p class="r-small injfoot">A league game counts once per player, however many injuries overlap it: regular-season games the club played while the player was injured and did not play. Injuries are listed under the club the player played most for that season. Covers players with ${Math.round(tm.cov*100)}% of the club's ${s.year} minutes.${s.year < 2023 ? " Transfermarkt records fewer injuries before 2023; compare clubs within a season, not across seasons." : ""} Injuries: Transfermarkt${s.year === (I.season || 0) ? "; out and questionable now also from the MLS availability report" : ""}.</p>
  </div></section>`;
}

/* how they play */
function playSection(){
  const s = T.s, P = s.poss || {}, f = P.for || {}, a = P.against || {}, comps = T.L.components;
  const rk = (key, hiGood=true) => { const r = rankOf(key, hiGood); return r ? `${PP.ord(r.rank)} of ${r.of}` : ""; };
  const rkLow = key => { const r = rankOf(key, false); return r ? (r.rank === 1 ? "the lowest in MLS" : `${PP.ord(r.rank)} lowest of ${r.of}`) : ""; };
  const met = (label, v, sub) => `<div class="metric"><span class="r-label">${label}</span><span class="mv num">${v}</span><span class="r-small">${sub}</span></div>`;
  const metrics = f.per_match ? `<div class="metrics m4">
      ${met("Actions per possession", f.length.toFixed(1), `Opponents: ${(a.length||0).toFixed(1)}. Longer means more patient build-up.`)}
      ${met("Reach the attacking third", Math.round(f.f3*100)+"%", `${rk("poss_f3")} in MLS. Opponents: ${Math.round((a.f3||0)*100)}%`)}
      ${met("End in a shot", Math.round(f.shot*100)+"%", `Opponents: ${Math.round((a.shot||0)*100)}%`)}
      ${met("Value per possession", sgn(f.value,4), `${rk("poss_value")} in MLS. Opponents: ${sgn(a.value||0,4)}, ${rkLow("poss_value_against")}`)}
    </div>` : "";
  const st = s.style, nClubs = lg().length;
  const bar = k => { const i = comps.indexOf(k); if(!st || i < 0 || !st[i] || st[i][1] == null) return ""; const [v, p] = st[i], band = Math.min(5, Math.floor(p*5-1e-9)+1), pos = nClubs - Math.round(p*nClubs) + 1;
    return `<div class="sk" data-tip="${esc(`<b>${COMPL[k]}</b><br>${sgn(v,4)} goals per match from the whole squad (raw possession value)<br>${PP.ord(pos)} of ${nClubs} clubs`)}"><span class="lbl">${COMPL[k]}</span><span class="track"><span class="fill" style="width:${Math.max(2,p*100)}%;background:var(--pct-${band})"></span></span><span class="p${pos<=3?" top":""}">${PP.ord(pos)}</span></div>`; };
  const attK = ["passing","setpiece","carrying","dribbling","shooting","receiving","security"], defK = ["interceptions","tackles","recoveries","clearances","blocks","aerials","high_regains"];
  return `<section class="band" id="play" aria-labelledby="play-h"><div class="wrap">
    <div class="band-head"><h2 class="r-title" id="play-h">How they play</h2><p>Their possessions, and the squad's skills added together, ranked among the ${lg().length} clubs. The pitch map above shows where all of it happens.</p></div>
    ${metrics}
    ${st ? `<div class="tstyle"><h3 class="r-heading">The squad's skills, per match</h3><p class="r-small">Each bar is the club's rank among MLS clubs (higher is better) for the value its players add with each skill, per match.</p>
      <div class="skills2"><div class="sk-group"><span class="r-label">With the ball</span>${attK.map(bar).join("")}</div><div class="sk-group"><span class="r-label">Winning it back</span>${defK.map(bar).join("")}</div></div></div>` : ""}
    ${styleBlocks()}
  </div></section>`;
}
// where the chances come from (one source per shot) and the clubs' seasons it plays most like (145)
const SRC_C = ["var(--signal)", "var(--flare)", "var(--turf)", "var(--pct-5)", "var(--mid)"];
function styleBlocks(){
  const SY = T.SY, me = SY && (SY.teams[T.D.team] || {})[String(T.year)], lgv = SY && SY.league[String(T.year)];
  if(!me) return "";
  const nm = esc(short(T.D.team)), labs = SY.sources.map(x => x[1]);
  const row = (who, v) => `<div class="srow"><span class="lbl">${who}</span><span class="sbar" role="img" aria-label="${esc(who)}: ${labs.map((l, i) => `${l} ${Math.round(v[i]*100)}%`).join(", ")}">${v.map((x, i) => `<i style="width:${x*100}%;background:${SRC_C[i]}" data-tip="${esc(`<b>${labs[i]}</b><br>${who}: ${Math.round(x*100)}% of non-penalty expected goals`)}"></i>`).join("")}</span></div>`;
  const ch = SY.check, like = me.like.map(([t, y]) => `<li><a href="#team-${PP.slug(t)}-${y}">${PP.crestOr(t, 18)}<span>${esc(full(t))} <span class="num">${y}</span></span></a></li>`).join("");
  return ballScale(me) + `<div class="tstyle tsrc"><h3 class="r-heading">Where their chances come from</h3>
      <p class="r-small">Each shot's expected goals counted once, by how the move began: a set piece; a counter-attack from the ball won in their own half (the shot within 20 seconds); the ball won high, in the attacking third; a long possession of eight or more actions; or anything else in open play. Penalties are left out.</p>
      ${row(nm, me.src)}${lgv ? row("MLS average", lgv) : ""}
      <div class="legend">${labs.map((l, i) => `<span><i style="width:10px;height:10px;background:${SRC_C[i]};display:inline-block;border-radius:2px"></i>${esc(l)}</span>`).join("")}</div></div>
    <div class="tstyle tlike"><h3 class="r-heading">Plays most like</h3>
      <p class="r-small">The three other clubs' seasons since 2020 nearest to ${nm} in ${T.year} on twelve measures of style: how much of the ball they have and how long they keep it, how direct and how long their passing is, how hard and how high they press, how often they win the ball straight back, how often they counter, how many chances come from long moves and from crosses, how wide they attack, and how often goal kicks go short. Each measure is taken against that season's league average. A check that it means something: a club that keeps its manager usually looks like its own previous season (the median of ${ch.n} such seasons is nearer than ${Math.round(100 - ch.median_pct)}% of all others).</p>
      <ol class="likes">${like}</ol></div>`;
}

// with the ball, from direct to possession (98's axis, tested in 99; owner 2026-10-15: a scale, not labels)
function ballScale(me){
  const SY = T.SY, B = SY.ball, yr = String(T.year);
  if(!me.ball || !B) return "";
  const pc = v => PP.ord(Math.round(v*100)), pos = v => `${(2 + v*96).toFixed(2)}%`;
  const where = r => { const f = r >= 0.5 ? r : 1 - r, end = r >= 0.5 ? "possession" : "direct";
    return `nearer the ${end} end than ${f >= 0.995 ? "every other MLS club season" : `${Math.round(f*100)}% of other MLS club seasons`} since 2020`; };
  const tip = (t, y, b) => esc(`<b>${full(t)} ${y}</b><br>Possession: ${Math.round(b[2]*100)}% of passes (${pc(b[4])} percentile)<br>Directness: ${num(b[3],1)} m forward per completed pass (${pc(b[5])} percentile)<br>${cap(where(b[0]))}`);
  const others = Object.entries(SY.teams).filter(([t, v]) => t !== T.D.team && v[yr] && v[yr].ball)
    .map(([t, v]) => `<i class="bdot" style="left:${pos(v[yr].ball[0])}" data-tip="${tip(t, yr, v[yr].ball)}"></i>`).join("");
  const mine = Object.entries(SY.teams[T.D.team]).filter(([, e]) => e.ball).sort((a, b) => a[0] === yr ? -1 : b[0] === yr ? 1 : b[0] - a[0]);
  const shown = [];
  const own = mine.map(([y, e]) => { const x = e.ball[0], lab = shown.every(z => Math.abs(z - x) > 0.13); if(lab) shown.push(x);
    return `<i class="bdot${y === yr ? " me" : " past"}${x < 0.1 ? " lo" : x > 0.9 ? " hi" : ""}" style="left:${pos(x)}" data-tip="${tip(T.D.team, y, e.ball)}">${lab ? `<b>${y === yr ? y : "’" + y.slice(2)}</b>` : ""}</i>`; }).join("");
  const r = me.ball[0], nm = esc(short(T.D.team));
  return `<div class="tstyle tball"><h3 class="r-heading">With the ball: direct or possession</h3>
      <p class="r-small">${nm} in ${T.year}: ${where(r)}. One end plays forward quickly; the other keeps the ball and passes short.</p>
      <div class="bscale"><div class="bends"><span>Direct</span><span>Possession</span></div>
        <div class="brow"><span class="lbl">${T.year} clubs</span><span class="btrack">${others}<i class="bdot me" style="left:${pos(r)}" data-tip="${tip(T.D.team, yr, me.ball)}"></i></span></div>
        <div class="brow"><span class="lbl">${nm} by season</span><span class="btrack">${own}</span></div></div>
      <p class="r-small">Where a team sits combines two numbers: its share of the passes, and how far forward each completed pass goes. Each is taken against that season's league average, so league-wide changes since 2020 don't move a team along the scale, and the scale ranks all ${B.n} club seasons since 2020 with ${B.matches_min}+ matches. It is a steady trait: over a season possession repeats at ${num(B.rel_poss,2)} and directness at ${num(B.rel_fwd,2)}, and next season it carries over at ${num(B.next_same_mgr,2)} when the manager stays (${num(B.next_new_mgr,2)} when the manager changes). It says little about how good a team is (correlation ${num(B.r_quality,2)} with expected-goal difference). And it shows up in the chances: teams nearer the possession end in one half of a season get more of their chances from long possessions in the other (correlation ${num(B.r_long,2)}).</p></div>`;
}

/* results and chances */
function resultsSection(){
  const s = T.s, cur = s.year === 2026 && s.elo_traj;
  const ms = s.matches || [];
  let pts = 0, xp = 0; ms.forEach(m => { pts += m[3] > m[4] ? 3 : m[3] === m[4] ? 1 : 0; if(m[5] != null && m[6] != null) xp += xpts(m[5], m[6]); });
  return `<section class="band" id="results" aria-labelledby="res-h"><div class="wrap">
    <div class="band-head"><h2 class="r-title" id="res-h">Results against chances</h2><p>Every match of ${s.year}: the expected-goal difference from our shot model as a bar, the result above it, and the running points total against the points those chances would usually earn (${pts} against ${xp.toFixed(1)} so far).</p></div>
    <figure class="tfig"><div class="chart" id="tresults"></div><div class="legend"><span><i class="lg-line" style="--c:var(--ink)"></i>Points</span><span><i class="lg-line" style="--c:var(--signal)"></i>Points the chances would usually earn</span><span><i style="width:10px;height:10px;background:var(--turf);display:inline-block;border-radius:2px"></i>Created more</span><span><i style="width:10px;height:10px;background:var(--flare);display:inline-block;border-radius:2px"></i>Allowed more</span></div></figure>
    ${cur ? `<figure class="tfig" style="margin-top:var(--s-6)"><div class="fig-cap"><span class="r-label">Team strength through ${s.year}</span><span class="r-small">Strength rating after each match (half results, half chances); the shaded band is the middle half of the league</span></div><div class="chart" id="televo"></div></figure>` : ""}
  </div></section>`;
}
function pois(k, l){ let p = Math.exp(-l); for(let i=1;i<=k;i++) p *= l/i; return p; }
function xpts(a, b){ let w=0, d=0; for(let i=0;i<10;i++) for(let j=0;j<10;j++){ const p = pois(i,a)*pois(j,b); if(i>j) w+=p; else if(i===j) d+=p; } return 3*w + d; }
function drawResults(el){
  const ms = T.s.matches || [], W = el.clientWidth; if(!W || !ms.length) return; const H = 300; el.innerHTML = "";
  const svg = S("svg",{width:W,height:H,viewBox:`0 0 ${W} ${H}`,role:"img","aria-label":"Expected-goal difference and results for every match, with running points against expected points"},el);
  const n = ms.length, m = {l:34,r:40,t:24,b:28}, iw = W-m.l-m.r, band = iw/n, top = 160, mid = m.t + top/2;
  let pts = 0, xp = 0; const P = [], X = [];
  ms.forEach(x => { pts += x[3] > x[4] ? 3 : x[3] === x[4] ? 1 : 0; if(x[5] != null) xp += xpts(x[5], x[6]); P.push(pts); X.push(xp); });
  // upper panel: running points vs expected points
  const pmax = Math.max(P[n-1], X[n-1], 3), py = v => m.t + top - v/pmax*top;
  const pst = pmax > 40 ? 20 : pmax > 16 ? 10 : 5; for(let v = 0; v <= pmax; v += pst){ S("line",{x1:m.l,x2:m.l+iw,y1:py(v),y2:py(v),class:v===0?"g-base":"g-line"},svg); text(svg, m.l-8, py(v)+4, v, "t-axis", {"text-anchor":"end"}); }
  const line = (arr, c) => S("path",{d:arr.map((v,i) => (i?"L":"M")+(m.l+band*i+band/2)+","+py(v)).join(""),fill:"none",stroke:c,"stroke-width":2,"stroke-linejoin":"round"},svg);
  line(X, "var(--signal)"); line(P, "var(--ink)");
  text(svg, m.l+iw+4, py(P[n-1])+4, P[n-1], "t-lab", {}); text(svg, m.l+iw+4, py(X[n-1])+4, X[n-1].toFixed(0), "t-lab2", {style:"fill:var(--signal)"});
  // lower panel: xG difference bars and results
  const by = m.t + top + 34, bh = H - m.b - by, xd = ms.map(x => (x[5]??0) - (x[6]??0)), M = Math.max(1, ...xd.map(Math.abs)), bz = by + bh/2, bs = v => v/M*bh/2;
  S("line",{x1:m.l,x2:m.l+iw,y1:bz,y2:bz,class:"g-base"},svg);
  text(svg, m.l-8, by+6, "xG", "t-axis", {"text-anchor":"end"});
  const bw = Math.max(2, Math.min(14, band*0.6));
  ms.forEach((x,i) => { const cx = m.l+band*i+band/2, v = xd[i], res = x[3] > x[4] ? "W" : x[3] === x[4] ? "D" : "L";
    S("rect",{x:cx-bw/2,y:v>=0?bz-bs(v):bz,width:bw,height:Math.max(1,Math.abs(bs(v))),fill:v>=0?"var(--turf)":"var(--flare)",rx:1.5},svg);
    const cy = by - 12; S("circle",{cx,cy,r:Math.min(5, band*0.35),fill:res==="W"?"var(--ink)":res==="D"?"var(--paper)":"var(--paper)",stroke:res==="L"?"var(--ink-3)":"var(--ink)","stroke-width":res==="L"?1.5:1.5,"stroke-dasharray":res==="L"?"2 1.5":""},svg);
    S("rect",{x:cx-band/2,y:m.t,width:band,height:H-m.t-m.b,class:"hit","data-tip":`<b>${new Date(x[0]+"T12:00:00Z").toLocaleDateString("en-US",{day:"numeric",month:"short",timeZone:"UTC"})}, ${x[2]?"vs.":"at"} ${esc(short(x[1]))}</b><br>${x[3]}–${x[4]} (${res==="W"?"won":res==="D"?"drew":"lost"})<br>xG ${num(x[5],2)} to ${num(x[6],2)}<br>Points ${P[i]}, chances worth ${X[i].toFixed(1)}`},svg); });
  text(svg, m.l, H-8, "Match 1", "t-axis", {}); text(svg, m.l+iw, H-8, `Match ${n}`, "t-axis", {"text-anchor":"end"});
  const lg2 = S("g",{},svg); [["W","won",""],["D","drew",""],["L","lost","2 1.5"]].forEach(([k,l,da],i) => { const x0 = m.l + i*58; S("circle",{cx:x0+5,cy:m.t-12,r:4.5,fill:k==="W"?"var(--ink)":"var(--paper)",stroke:k==="L"?"var(--ink-3)":"var(--ink)","stroke-width":1.5,"stroke-dasharray":da},lg2); text(lg2, x0+14, m.t-8, cap(l), "t-axis", {}); });
}
function drawElo(el){
  const s = T.s, tr = s.elo_traj || [], W = el.clientWidth; if(!W || tr.length < 2) return; const H = 220; el.innerHTML = "";
  const svg = S("svg",{width:W,height:H,viewBox:`0 0 ${W} ${H}`,role:"img","aria-label":"Strength rating after each match"},el);
  const m = {l:44,r:56,t:12,b:24}, iw = W-m.l-m.r, ih = H-m.t-m.b, day = d => (new Date(d+"T12:00:00Z") - new Date(tr[0][0]+"T12:00:00Z"))/864e5, D1 = day(tr[tr.length-1][0]) || 1;
  const hist = s.history || [], allE = lg().map(r => r.elo).filter(Boolean).sort((a,b) => a-b), q1 = allE[Math.floor(allE.length*0.25)], q3 = allE[Math.floor(allE.length*0.75)];
  const vals = tr.map(x => x[1]).concat([q1, q3]), y0 = Math.floor((Math.min(...vals)-10)/20)*20, y1 = Math.ceil((Math.max(...vals)+10)/20)*20, sy = v => m.t + ih - (v-y0)/(y1-y0)*ih, sx = d => m.l + d/D1*iw;
  S("rect",{x:m.l,y:sy(q3),width:iw,height:Math.max(1,sy(q1)-sy(q3)),fill:"var(--well)"},svg);
  for(let v = y0; v <= y1; v += (y1-y0 > 120 ? 40 : 20)){ S("line",{x1:m.l,x2:m.l+iw,y1:sy(v),y2:sy(v),class:"g-line"},svg); text(svg, m.l-8, sy(v)+4, PP.int(v), "t-axis", {"text-anchor":"end"}); }
  S("path",{d:tr.map((x,i) => (i?"L":"M")+sx(day(x[0]))+","+sy(x[1])).join(""),fill:"none",stroke:"var(--ink)","stroke-width":2,"stroke-linejoin":"round"},svg);
  const L = tr[tr.length-1]; S("circle",{cx:sx(day(L[0])),cy:sy(L[1]),r:4.5,fill:"var(--ink)",stroke:"var(--paper)","stroke-width":2},svg);
  text(svg, sx(day(L[0]))+8, sy(L[1])+4, PP.int(L[1]), "t-lab", {});
  [["03-01","Mar"],["05-01","May"],["07-01","Jul"],["09-01","Sep"]].forEach(([d,l]) => { const dd = day(`${s.year}-${d}`); if(dd > 0 && dd < D1) text(svg, sx(dd), H-6, l, "t-axis", {"text-anchor":"middle"}); });
  tr.forEach((x,i) => { const nx = tr[i+1], w = nx ? sx(day(nx[0])) - sx(day(x[0])) : 12; S("rect",{x:sx(day(x[0]))-Math.min(w,12)/2,y:m.t,width:Math.max(4,Math.min(w,12)),height:ih,class:"hit","data-tip":`<b>${new Date(x[0]+"T12:00:00Z").toLocaleDateString("en-US",{day:"numeric",month:"short",timeZone:"UTC"})}</b><br>Strength ${PP.int(x[1])}`},svg); });
}

/* the playoffs on a club's page (owner, 2026-10-29: "Reword once playoffs begin"). From the playoff phase on
   (data/playoffs.json, 172; the matchday refresh keeps it current) the page shows the club's playoff status instead of the
   regular-season chance: still in (the next match, the chance of each round to come), knocked out (the round, and by whom),
   or missed the playoffs (the final place). The regular-season run-in comes back only for earlier seasons' pages. */
const PO_RN = {wild_card:"the wild card", round_one:"Round One", conf_semi:"the conference semifinals", conf_final:"the conference final", cup:"MLS Cup"};
const poOn = () => T.year === 2026 && !!(T.PO && T.PO.phase && T.PO.phase !== "regular");
function poStatus(){
  const P = T.PO, t = T.D.team, x = (P.teams || []).find(y => y.team === t);
  if(!x) return {state: "missed"};
  const ms = (P.matches || []).filter(m => m.home === t || m.away === t);
  if(x.status === "champion") return {state: "champion", x, ms};
  if(x.status === "out"){
    const rm = ms.filter(m => m.round === x.out_in), last = rm[rm.length - 1], opp = last ? (last.home === t ? last.away : last.home) : null;
    return {state: "out", x, ms, round: x.out_in, last, opp, w: rm.filter(m => m.winner === t).length, l: rm.filter(m => m.winner && m.winner !== t).length};
  }
  const M = Object.fromEntries((P.matches || []).map(m => [m.id, m]));
  return {state: "in", x, ms, next: (P.next || []).map(id => M[id]).find(m => m && (m.home === t || m.away === t))};
}
const poScore = (m, t) => {      // a result from the club's side: "won 2-1", "lost 1-1 on penalties (3-4)"
  const us = m.home === t, g = us ? [m.g_home, m.g_away] : [m.g_away, m.g_home], won = m.winner === t;
  const pen = m.pen_home != null ? (us ? [m.pen_home, m.pen_away] : [m.pen_away, m.pen_home]) : null;
  return `${won ? "won" : "lost"} ${g[0]}–${g[1]}${pen ? ` on penalties (${pen[0]}–${pen[1]})` : m.et ? " after extra time" : ""}`;
};
const poGame = m => m.round === "round_one" ? `Round One, game ${m.game}` : cap(PO_RN[m.round].replace(/^the /, ""));
const nextOpp = (m, t) => { const o = m.home === t ? m.away : m.home; return o ? `${m.home === t ? "vs." : "at"} ${esc(short(o))}` : "opponent to be decided"; };
function poIndicator(){
  const S_ = poStatus(), t = T.D.team, x = S_.x, conf = T.D.conference;
  const kick = m => { if(!m.time_confirmed) return "date to be confirmed"; const k = PP.kick(m.kickoff_utc); return k ? `${k.day}, ${k.time}` : ""; };
  const [v, small] = S_.state === "missed" ? ["Missed the playoffs", `Finished ${PP.ord(confRank().rank)} in the ${conf}; the top nine qualify.`]
    : S_.state === "champion" ? ["MLS Cup winners", `The ${PP.ord(x.seed)} seed in the ${conf}.`]
    : S_.state === "out" ? [S_.round === "cup" ? "MLS Cup runners-up" : `Out in ${PO_RN[S_.round]}`, S_.opp ? (S_.round === "round_one" ? `Lost the series ${S_.w}–${S_.l} to ${esc(short(S_.opp))}.` : `Beaten by ${esc(short(S_.opp))}${S_.round === "cup" ? " in the final" : ""}: ${poScore(S_.last, t)}.`) : ""]
    : [`In the playoffs, ${PP.ord(x.seed)} seed`, `${S_.next ? `Next: ${poGame(S_.next)}, ${nextOpp(S_.next, t)}, ${kick(S_.next)}. ` : ""}${pct(x.p_champion)} to win MLS Cup.`];
  return `<div class="ind"><span class="r-label">Playoffs</span><span class="v">${v}</span><span class="r-small">${small}</span></div>`;
}
function poSection(){
  const S_ = poStatus(), P = T.PO, t = T.D.team, x = S_.x, T_ = esc(short(t)), conf = T.D.conference + "ern Conference";
  const rows = (S_.ms || []).map(m => m.status === "final" || m.status === "final_pending" ? PP.poPastRow(m, P) : PP.poUpRow(m, P)).join("");
  const REACH = [["p_round1", "Round One"], ["p_semis", "Conference semifinals"], ["p_conf_final", "Conference final"], ["p_cup_final", "MLS Cup final"], ["p_champion", "Win MLS Cup"]];
  let lead, funnel = "";
  if(S_.state === "missed") lead = `${T_} finished ${PP.ord(confRank().rank)} in the ${conf} and missed the playoffs: the top nine in each conference qualify.`;
  else if(S_.state === "champion") lead = `${T_} won MLS Cup, from the ${PP.ord(x.seed)} seed in the ${conf}.`;
  else if(S_.state === "out" && S_.round === "cup") lead = `${T_} reached MLS Cup and lost the final${S_.opp ? ` to ${esc(short(S_.opp))}: they ${poScore(S_.last, t)}` : ""}.`;
  else if(S_.state === "out") lead = `${T_} went out in ${PO_RN[S_.round]}${S_.opp ? (S_.round === "round_one" ? `, losing the series ${S_.w}–${S_.l} to ${esc(short(S_.opp))}` : `: they ${poScore(S_.last, t)} against ${esc(short(S_.opp))}`) : ""}.`;
  else {
    lead = `${T_} are in the playoffs as the ${PP.ord(x.seed)} seed in the ${conf}. Every match still to come is played out ${PP.int(P.sims || 20000)} times from team strength, with every result so far held fixed; these are the shares of simulations.`;
    funnel = REACH.filter(([k]) => x[k] != null && x[k] < 1).map(([k, l]) => `<div class="fn"><span>${l}</span><span class="tr"><i style="width:${Math.max(0.5, x[k] * 100)}%"></i></span><span class="num">${pct(x[k])}</span></div>`).join("");
  }
  return `<section class="band well" id="runin" aria-labelledby="runin-h"><div class="wrap">
    <div class="band-head"><h2 class="r-title" id="runin-h">The playoffs</h2><p>${lead}</p></div>
    <div class="runin">
      <div class="rcol">${funnel ? `<h3 class="r-heading">How far they go</h3><div class="funnel">${funnel}</div>` : ""}
        <p class="r-small"><a class="btn-text" href="#race">The bracket and every club's chances</a></p></div>
      <div class="rcol">${rows ? `<h3 class="r-heading">${S_.state === "in" ? "Their playoff matches" : "Their playoffs"}</h3><div class="fixtures">${rows}</div>` : `<h3 class="r-heading">The regular season</h3><p class="r-small">${T_} finished with ${T.s.pts} points from ${T.s.games} matches.</p>`}</div>
    </div>
  </div></section>`;
}

/* ---------------- the playoffs as a view of the page (owner, 2026-12-01: "add playoff data for the current set of playoffs
   to the player and team pages (i.e. a filter to look at playoff stats only)") ----------------
   Regular season (default, the page as it is) / Playoffs, for 2026 once the club has played a playoff match, as the player
   pages do. Results and status from 172 (data/playoffs.json); each match's expected goals from 175's report on the event
   data (data/playoff_matches.json, extra time included, the shoot-out never); the players' playoff values from
   data/playoff_players.json (175, the player pages' playoff view, checked by 87). Nothing here is in the season figures.
   Both files load only when the view is opened. Per 90 is shown from the file's ranking minimum (180 playoff minutes). */
const poPlayed = () => poOn() ? (T.PO.matches || []).filter(m => (m.home === T.D.team || m.away === T.D.team) && (m.status === "final" || m.status === "final_pending")).sort((a, b) => a.kickoff_utc < b.kickoff_utc ? -1 : 1) : [];
const poDay = m => new Date(m.kickoff_utc).toLocaleDateString("en-US", {month: "short", day: "numeric", timeZone: "America/New_York"});
function poRecord(ms){
  const t = T.D.team, w = ms.filter(m => m.winner === t).length, l = ms.filter(m => m.winner && m.winner !== t).length;
  const pw = ms.filter(m => m.pen_home != null && m.winner === t).length, pl = ms.filter(m => m.pen_home != null && m.winner && m.winner !== t).length;
  const pens = pw || pl ? ` (${[pw ? `won ${pw}` : "", pl ? `lost ${pl}` : ""].filter(Boolean).join(", ")} on penalties)` : "";
  return {w, l, text: `Won ${w}, lost ${l}${pens}`};
}
function poFunnel(){
  const S_ = poStatus(), x = S_.x; if(S_.state !== "in" || !x) return "";
  const REACH = [["p_semis", "Conference semifinals"], ["p_conf_final", "Conference final"], ["p_cup_final", "MLS Cup final"], ["p_champion", "Win MLS Cup"]];
  const f = REACH.filter(([k]) => x[k] != null && x[k] < 1).map(([k, l]) => `<div class="fn"><span>${l}</span><span class="tr"><i style="width:${Math.max(0.5, x[k] * 100)}%"></i></span><span class="num">${pct(x[k])}</span></div>`).join("");
  return f ? `<h3 class="r-heading tpo-fn">How far they go</h3><p class="r-small">Every match still to come played out ${PP.int(T.PO.sims || 20000)} times from team strength, with every result so far held fixed.</p><div class="funnel">${f}</div>` : "";
}
let poDataP = null;
const loadPoData = () => poDataP || (poDataP = Promise.all([PP.loadPlayoffReports ? PP.loadPlayoffReports() : null, PP.loadPlayoffPlayers ? PP.loadPlayoffPlayers() : null]));
function renderPo(main){
  if(!T.poRep){
    main.innerHTML = identity() + `<div class="wrap"><p class="r-small">Loading the playoffs.</p></div>`;
    bindHead(main);
    const h = location.hash, me = T;
    loadPoData().then(([rep]) => { me.poRep = rep || {matches: {}}; if(T === me && location.hash === h && T.view === "po") render(main); });
    return;
  }
  main.innerHTML = identity() + poView();
  bindHead(main);
  $$(".pplate .pp-left, .pid .pfacts", main).forEach(PP.bindTips);
}
function poView(){
  const t = T.D.team, T_ = esc(short(t)), s = T.s, ms = poPlayed(), REP = (T.poRep || {}).matches || {};
  let gf = 0, ga = 0, xf = 0, xa = 0, nx = 0;
  const rows = ms.map(m => {
    const us = m.home === t ? 0 : 1, r = REP[m.id], won = m.winner === t;
    const g = us ? [m.g_away, m.g_home] : [m.g_home, m.g_away], pen = m.pen_home != null ? (us ? [m.pen_away, m.pen_home] : [m.pen_home, m.pen_away]) : null;
    gf += g[0] || 0; ga += g[1] || 0;
    let xg = null;
    if(r && r.xg){ const e = r.xg_et || [0, 0]; xg = [r.xg[us] + e[us], r.xg[1-us] + e[1-us]]; xf += xg[0]; xa += xg[1]; nx++; }
    const res = pen ? `${g[0]}–${g[1]}, ${won ? "won" : "lost"} ${pen[0]}–${pen[1]} on penalties` : `${won ? "Won" : "Lost"} ${g[0]}–${g[1]}${m.et ? " after extra time" : ""}`;
    return `<a class="po-prow po-tx" href="#playoff-${esc(m.id)}"><span class="r-small">${poDay(m)}</span><span class="po-opp"><span>${us ? "at" : "vs."}</span>${chip(us ? m.home : m.away)}<span class="po-oppn">${esc(short(us ? m.home : m.away))}</span></span><span class="r-small po-res">${res}</span><span class="v num r-small">${xg ? `xG ${num(xg[0], 2)}–${num(xg[1], 2)}` : "xG pending"}</span></a>`;
  }).join("");
  const pending = ms.length - nx, rec = poRecord(ms), xr = rankOf("xgd_pg");
  const pendNote = pending ? `<p class="r-small">${pending === ms.length ? (pending === 1 ? "The match is" : "All are") : `${pending} of the ${ms.length} are`} still waiting for event data, so ${pending === 1 ? "its" : "their"} expected goals and player values are not in yet; they follow with the overnight update.</p>` : "";
  const left = nx ? `<span class="r-label">Expected-goal difference per match, ${T.year} playoffs</span>
      <span class="r-figure" data-tip="${esc("From our shot model on the event data, extra time included. Shoot-outs are not counted.")}">${sgn((xf - xa) / nx, 2)}</span>
      <div class="sub-fig"><span>${num(xf / nx, 2)} created, ${num(xa / nx, 2)} allowed per match, over ${nx === 1 ? "one playoff match" : `${PP.WORDS[nx] || nx} playoff matches`}</span><span>Regular season: ${sgn(s.xgd_pg, 2)} per match${xr ? ` (${PP.ord(xr.rank)} in MLS)` : ""}.</span></div>`
    : `<span class="r-label">Playoffs, ${T.year}</span><span class="r-figure">${rec.w}–${rec.l}</span><div class="sub-fig"><span>${rec.text}</span></div>`;
  // the club's players in these playoffs (data/playoff_players.json; cols named in the file)
  const P = PP._poPlayers || {}, c = P.cols || [], ix = k => c.indexOf(k), mm = (P.rank_rule || {}).min_mins || 180;
  const names = new Map((PP.data.index || []).map(r => [r[0], r[1]]));
  const sq = [];
  Object.entries(P.players || {}).forEach(([id, rec_]) => (rec_.seasons || []).forEach(x => { if(x[ix("year")] === T.year && x[ix("team")] === t) sq.push({id: +id, x}); }));
  sq.sort((a, b) => b.x[ix("value")] - a.x[ix("value")] || b.x[ix("mins")] - a.x[ix("mins")]);
  const anyGK = sq.some(p => p.x[ix("gp")] != null), anyET = sq.some(p => p.x[ix("mins_et")] > 0);
  const posShort = {GK: "GK", CB: "CB", FB: "FB", CM_DM: "CM", AM: "AM", W: "W", ST: "ST"};
  const trs = sq.map(({id, x}) => { const g = k => x[ix(k)], m = g("mins"), et = g("mins_et");
    return `<tr><td class="pl">${PP.plink ? PP.plink(id, names.get(id) || `Player ${id}`) : `<a href="#player-${id}">${esc(names.get(id) || id)}</a>`}</td><td><span data-tip="${esc(PP.POS[g("pos")] || "")}">${posShort[g("pos")] || esc(g("pos") || "")}</span></td><td class="n">${g("matches")}</td><td class="n">${PP.int(m)}${et ? `<span class="mut"> (${PP.int(et)})</span>` : ""}</td>
      <td class="n"><b>${sgn(g("value"), 2)}</b></td><td class="n${m >= mm ? "" : " mut"}">${m >= mm ? sgn(g("value_p90"), 2) : "–"}</td><td class="n">${sgn(g("attack"), 2)}</td><td class="n">${sgn(g("ballwin"), 2)}</td>${anyGK ? `<td class="n">${g("gp") != null ? sgn(g("gp"), 2) : ""}</td>` : ""}</tr>`; }).join("");
  const squad = sq.length ? `<section class="band" aria-labelledby="tpo-h"><div class="wrap">
      <div class="band-head"><h2 class="r-title" id="tpo-h">Who carried them in the playoffs</h2><p>Each player's value above a replacement-level player at his position, in his playoff minutes: the same measure as the season ratings, with ${nx === ms.length ? "all" : `${nx} of the ${ms.length}`} of ${T_}'s playoff matches in it. Select a player for his own playoff view.</p></div>
      <div class="tbl-wrap"><table class="dtable tpo-squad"><thead><tr><th>Player</th><th>Pos.</th><th class="n">Matches</th><th class="n">Minutes</th><th class="n">Value</th><th class="n">Per 90</th><th class="n">With the ball</th><th class="n">Winning it back</th>${anyGK ? `<th class="n">Goals prevented</th>` : ""}</tr></thead><tbody>${trs}</tbody></table></div>
      <p class="r-small">Value and its two parts in goals of expected-goal difference, extra time included${anyET ? " (extra-time minutes in brackets)" : ""}, the shoot-out never. Per 90 from ${PP.int(mm)} playoff minutes.${anyGK ? " A keeper's value leaves out shot-stopping, which is the goals-prevented column: against an average keeper, not shrunk, since one playoff run is mostly luck." : ""} None of it counts in the season ratings.</p>
    </div></section>` : "";
  return `<div class="wrap"><section class="plate pplate" aria-label="${esc(`${short(t)} in the ${T.year} playoffs`)}">
    <div class="pp-left">${left}
      <div class="indicators">
        <div class="ind"><span class="r-label">Results</span><span class="v">${esc(rec.text)}</span><span class="r-small">Goals ${gf}–${ga}${ms.some(m => m.et) ? ", extra time included" : ""}.</span></div>
        ${poIndicator()}
      </div>
      <p class="r-small">Playoff figures include extra time and never the shoot-out, and are not part of the season figures. The rest of this page (squad, style, results and rankings) is the regular season's.</p>
    </div>
    <div class="pp-right"><span class="r-label">Their playoff matches</span><div class="po-plist">${rows}</div>${pendNote}${poFunnel()}
      <p class="r-small"><a class="btn-text" href="#race">The bracket and every club's chances</a></p></div>
  </section></div>` + squad;
}

/* run-in: playoff outlook */
function runinSection(){
  const s = T.s, F = s.forecast, seeds = s.seeds || [], home = seeds.slice(0,4).reduce((a,b)=>a+b,0), sch = s.schedule, rem = s.remaining || [];
  const rounds = [["Reach the playoffs", F.p_playoffs], ["Round One", F.p_round1], ["Conference semifinal", F.p_semis], ["Conference final", F.p_conf_final], ["MLS Cup final", F.p_cup_final], ["Win MLS Cup", F.p_champion]].filter(x => x[1] != null);
  const funnel = rounds.map(([l,p]) => `<div class="fn"><span>${l}</span><span class="tr"><i style="width:${Math.max(0.5,p*100)}%"></i></span><span class="num">${pct(p)}</span></div>`).join("");
  const conf = T.D.conference + "ern Conference";
  const fx = rem.map(m => { const k = m.kickoff_utc ? PP.kick(m.kickoff_utc) : null;
    return `<div class="rfx fxl" data-href="#match-${m.id}"><span class="r-small">${k ? `${k.day.replace(/^(\w+) /,"$1, ")}` : m.date}</span><span class="who">${m.home?"vs.":"at"} <a href="#team-${PP.slug(m.opp)}">${PP.crestTag(m.opp, false, 20)}</a> <span class="r-small">strength ${PP.int(m.opp_elo)}</span></span>
      <span class="pbar"><i style="width:${m.p_win*100}%;background:var(--signal)"></i><i style="width:${m.p_draw*100}%;background:var(--mid)"></i><i style="width:${m.p_loss*100}%;background:var(--rule-strong)"></i></span>
      <span class="num r-small"><b>${pctShort(m.p_win)}</b> win, ${pctShort(m.p_draw)} draw, ${pctShort(m.p_loss)} loss</span>
      <span class="r-small">${m.stake && m.if_win != null ? `${cap(STAKE(m.stake, conf))}: ${pct(m.if_win)} with a win, ${pct(m.if_loss)} with a defeat` : ""}</span></div>`; }).join("");
  return `<section class="band well" id="runin" aria-labelledby="runin-h"><div class="wrap">
    <div class="band-head"><h2 class="r-title" id="runin-h">The run-in</h2><p>${rem.length} regular-season matches left. The season is simulated 20,000 times from today's strengths, with lineup news where it exists; these are the shares of simulations.</p></div>
    <div class="runin">
      <div class="rcol"><h3 class="r-heading">Where they finish in the ${conf}</h3><p class="r-small">Seeds one to four host a best-of-three Round One series: ${pct(home)} chance.</p><div class="chart" id="tseeds"></div>
        <h3 class="r-heading" style="margin-top:var(--s-5)">How far they go</h3><div class="funnel">${funnel}</div>
        <p class="r-small">Projected ${Math.round(F.proj_points)} points, between ${Math.round(F.points_p10)} and ${Math.round(F.points_p90)} in eight seasons out of ten.</p></div>
      <div class="rcol"><h3 class="r-heading">What is left</h3>${sch ? `<p class="r-small">Remaining opponents average a strength rating of ${PP.int(sch.opp_elo)}, the ${PP.ord(sch.rank)} hardest schedule of ${sch.of}; ${sch.home} of ${sch.n} at home.</p>` : ""}<div class="rfixtures">${fx || `<p class="r-small">No matches left.</p>`}</div></div>
    </div>
  </div></section>`;
}
function drawSeeds(el){
  const seeds = T.s.seeds || [], W = el.clientWidth; if(!W || !seeds.length) return; const H = 150; el.innerHTML = "";
  const svg = S("svg",{width:W,height:H,viewBox:`0 0 ${W} ${H}`,role:"img","aria-label":"Chance of finishing in each conference position"},el);
  const n = seeds.length, m = {l:8,r:8,t:18,b:30}, band = (W-m.l-m.r)/n, ih = H-m.t-m.b, M = Math.max(...seeds, 0.05);
  seeds.forEach((p,i) => { const k = i+1, x = m.l + band*i, h = p/M*ih, col = k <= 4 ? "var(--signal)" : k <= 9 ? "var(--pct-2)" : "var(--rule-strong)";
    S("rect",{x:x+2,y:m.t+ih-h,width:Math.max(2,band-4),height:Math.max(p>0?1:0,h),fill:col,rx:2,"data-tip":`<b>${PP.ord(k)} in the conference</b><br>${pct(p)}${k<=4?"<br>Hosts Round One":k<=7?"<br>Round One away":k<=9?"<br>Wild-card game":"<br>Misses the playoffs"}`},svg);
    if(p >= 0.03) text(svg, x+band/2, m.t+ih-h-5, Math.round(p*100)+"%", "t-axis", {"text-anchor":"middle"});
    text(svg, x+band/2, H-m.b+15, k, "t-axis", {"text-anchor":"middle",style:k<=9?"fill:var(--ink-2)":""}); });
  S("line",{x1:m.l,x2:W-m.r,y1:m.t+ih,y2:m.t+ih,class:"g-base"},svg);
  const x9 = m.l + band*9; S("line",{x1:x9,x2:x9,y1:m.t,y2:H-m.b+4,stroke:"var(--ink-3)","stroke-dasharray":"3 3"},svg);
  text(svg, x9-4, H-4, "playoff line", "t-axis", {"text-anchor":"end"});
}

/* where they rank */
function rankSection(){
  const s = T.s, cur = s.year === 2026;
  const metrics = [["pts_pg","Points per match",true,v=>num(v,2)],["xgd_pg","Expected-goal difference per match",true,v=>sgn(v,2)],["xgf_pg","Expected goals created per match",true,v=>num(v,2)],
    ["xga_pg","Expected goals allowed per match",false,v=>num(v,2)],["squad_value","Squad value above replacement",true,v=>sgn(v,1)],["poss_value","Value per possession",true,v=>sgn(v,4)]].concat(cur ? [["elo","Strength rating",true,v=>PP.int(v)],["p_playoffs","Chance of the playoffs",true,v=>pctShort(v)]] : []);
  return `<section class="band" id="ranks" aria-labelledby="rank-h"><div class="wrap">
    <div class="band-head"><h2 class="r-title" id="rank-h">Where they rank</h2><p>Every club in ${s.year} on each measure; ${esc(short(T.D.team))} is the diamond. Better is to the right.</p></div>
    <div class="cstrips">${metrics.map(([k,l,hg,f]) => { const r = rankOf(k, hg); const me = lg().find(x => x.team === T.D.team) || {};
      return `<div class="cs"><span class="cl">${l}</span><span class="chart cstrip" data-k="${k}" data-hg="${hg?1:0}"></span><span class="cv num">${me[k]!=null?f(me[k]):"–"}<span class="r-small">${r?` ${PP.ord(r.rank)}`:""}</span></span></div>`; }).join("")}</div>
  </div></section>`;
}
function drawStrip(el){
  const k = el.dataset.k, hg = el.dataset.hg === "1", rows = lg().filter(r => r[k] != null), W = el.clientWidth; if(!W || !rows.length) return;
  const H = 26; el.innerHTML = "";
  const svg = S("svg",{width:W,height:H,viewBox:`0 0 ${W} ${H}`,role:"img","aria-label":k},el);
  const v = rows.map(r => r[k]), lo = Math.min(...v), hi = Math.max(...v), sx = x => 8 + ((hg ? x-lo : hi-x)/((hi-lo)||1))*(W-16);
  S("line",{x1:8,x2:W-8,y1:H/2,y2:H/2,class:"g-line"},svg);
  rows.forEach(r => { if(r.team === T.D.team) return; S("circle",{cx:sx(r[k]),cy:H/2,r:4,fill:"var(--dot)","data-tip":`<b>${esc(full(r.team))}</b><br>${k==="p_playoffs"?pct(r[k]):k==="elo"?PP.int(r[k]):num(r[k],k==="poss_value"?4:2)}`},svg); });
  const me = rows.find(r => r.team === T.D.team);
  if(me) S("rect",{x:sx(me[k])-6,y:H/2-6,width:12,height:12,fill:"var(--signal)",stroke:"var(--paper)","stroke-width":2,transform:`rotate(45 ${sx(me[k])} ${H/2})`},svg);
}

/* money */
function moneySection(){
  const s = T.s, sl = (s.slots || []).filter(x => x.players);
  if(!sl.length) return "";
  const M = Math.max(...sl.map(x => Math.abs(x.vs_slot||0)), 1);
  return `<section class="band" id="money" aria-labelledby="money-h"><div class="wrap">
    <div class="band-head"><h2 class="r-title" id="money-h">What the money buys</h2><p>Value added by players on each kind of contract, against what a typical player on that contract returns in the same minutes. Pay is guaranteed compensation, counted once for each player, in full, at the club he finished the season with, as MLS counts budget charges; a player who moved on during the season keeps his value here, without pay.</p></div>
    <div class="tbl-wrap"><table class="dtable mtable"><thead><tr><th>Contract type</th><th class="n">Players</th><th class="n">Pay</th><th class="n">Value</th><th>Against a typical player on that contract</th><th class="n">Beating it</th></tr></thead>
    <tbody>${sl.map(x => `<tr><td>${PP.SLOT[x.slot]||x.slot}</td><td class="n">${x.players}</td><td class="n">${money(x.pay)}</td><td class="n">${sgn(x.value,1)}</td>
      <td><span class="dg" style="display:grid;grid-template-columns:minmax(80px,1fr) 52px;gap:8px;align-items:center"><span class="dz"><span class="z"></span><span class="b ${x.vs_slot>=0?"pos":"neg"}" style="${x.vs_slot>=0?`left:50%;width:${x.vs_slot/M*50}%`:`left:${50+x.vs_slot/M*50}%;width:${-x.vs_slot/M*50}%`}"></span></span><span class="num" style="text-align:right">${sgn(x.vs_slot,1)}</span></span></td><td class="n">${x.beating} of ${x.players}</td></tr>`).join("")}</tbody></table></div>
  </div></section>`;
}

/* detail */
function detailSection(){
  const s = T.s, ros = s.roster || [], ms = (s.matches || []).slice().reverse(), out = new Set(s.out || []), squad = s.squad ? new Set(s.squad) : null;
  const disc = (id, title, inner) => `<div class="ddisc"><button class="btn-text why" type="button" data-disc aria-expanded="false" aria-controls="${id}">${title}</button><div class="disc" id="${id}" aria-hidden="true"><div><div class="why-body">${inner}</div></div></div></div>`;
  const rr = ros.map(p => `<tr><td><a href="#player-${p.id}-${s.year}">${esc(p.name)}</a>${injHere(p.id)?PP.injMark(p.id, s.year):""}${out.has(p.id)&&!injHere(p.id)?" (out)":""}${squad&&!squad.has(p.id)&&!injHere(p.id)?" (left)":""}</td><td>${(PP.POS[p.pos]||"–").toLowerCase()}</td><td class="n">${PP.int(p.mins)}</td><td class="n">${p.pos==="GK"?(p.skill!=null?`${sgn(p.skill,1)} shot-stopping`:"–"):sgn(p.rating)}</td><td class="n">${p.lo!=null?`${num(p.lo,1)} to ${num(p.hi,1)}`:"–"}</td><td>${PP.SLOT[p.slot]||p.slot||"–"}</td><td class="n">${p.moved_to?`<span class="r-small" data-tip="${esc(`Moved to ${short(p.moved_to)} during the season: his pay counts there`)}">Moved to ${esc(short(p.moved_to))}</span>`:p.joined_from&&p.comp?`<span data-tip="${esc(`Joined from ${short(p.joined_from)} during the season and did not play for the club: his pay counts here`)}">${money(p.comp)}</span>`:p.comp?money(p.comp):"–"}</td><td class="n">${p.slot_value!=null?sgn(p.slot_value):"–"}</td></tr>`).join("");
  const mr = ms.map(x => `<tr><td>${new Date(x[0]+"T12:00:00Z").toLocaleDateString("en-US",{day:"numeric",month:"short",timeZone:"UTC"})}</td><td>${x[2]?"vs.":"at"} ${PP.crestTag(x[1])}</td><td class="n">${x[3]}–${x[4]}</td><td class="n">${num(x[5],2)}</td><td class="n">${num(x[6],2)}</td></tr>`).join("");
  const hr = T.seasons.slice().reverse().map(x => `<tr><td><a href="#team-${T.D.slug}-${x.year}">${x.year}</a></td><td class="n">${x.games}</td><td class="n">${x.w}–${x.d}–${x.l}</td><td class="n">${x.pts}</td><td class="n">${x.gf}–${x.ga}</td><td class="n">${num(x.xgf,1)}–${num(x.xga,1)}</td><td class="n">${PP.ord(x.pts_pg_rank)}</td><td class="n">${PP.ord(x.xgd_pg_rank)}</td><td class="n">${sgn(x.squad_value,1)}</td></tr>`).join("");
  return `<section class="band" id="tdetail" aria-labelledby="tdet-h"><div class="wrap">
    <div class="band-head"><h2 class="r-title" id="tdet-h">Detailed data</h2><p>The numbers behind every chart on this page.</p></div>
    ${disc("t-roster", `Every player, ${s.year}`, `<div class="tbl-wrap"><table class="dtable"><thead><tr><th>Player</th><th>Position</th><th class="n">Minutes</th><th class="n">Value</th><th class="n">90% range</th><th>Contract type</th><th class="n">Pay</th><th class="n">Against type</th></tr></thead><tbody>${rr}</tbody></table></div>`)}
    ${disc("t-matches", `Every match, ${s.year}`, `<div class="tbl-wrap"><table class="dtable"><thead><tr><th>Date</th><th>Opponent</th><th class="n">Score</th><th class="n">xG for</th><th class="n">xG against</th></tr></thead><tbody>${mr}</tbody></table></div>`)}
    ${disc("t-history", "Every season", `<div class="tbl-wrap"><table class="dtable"><thead><tr><th>Season</th><th class="n">Played</th><th class="n">Record</th><th class="n">Points</th><th class="n">Goals</th><th class="n">xG</th><th class="n">Points rank</th><th class="n">xG difference rank</th><th class="n">Squad value</th></tr></thead><tbody>${hr}</tbody></table></div><p class="r-small">Ranks are per match among all clubs that season.</p>`)}
  </div></section>`;
}
})();
