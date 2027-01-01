/* Pitch Perception: scouting panel on the player page. Data: data/tendencies/<year>.json (event_model/278_position_habits.py).
   Each habit is [share, typical share at his position, percentile, count]. */
(function(){
"use strict";
const {$, esc} = PP, cache = {};
const load = y => cache[y] || (cache[y] = fetch(`data/tendencies/${y}.json`).then(r => r.ok ? r.json() : {}).catch(() => ({})));
const P = v => `${v < .05 ? (v * 100).toFixed(1) : Math.round(v * 100)}%`;
/* habit: [row label, what it counts, sentence when high, sentence when low] */
const HAB = {
  carry: ["Carries it", "Times he ran with the ball at least 5 meters, out of his carries and passes", "Runs with the ball often", "Rarely runs with the ball"],
  takeon: ["Takes players on", "Take-ons out of all his touches", "Looks to beat his man", "Seldom tries to beat his man"],
  quick: ["Plays it quickly", "Passes within two seconds of receiving, out of passes after receiving", "Moves the ball on quickly", "Takes his time on the ball"],
  disp: ["Loses it in a tackle", "Times he was dispossessed, out of all his touches", "Can be dispossessed", "Hard to dispossess"],
  fwd: ["Passes forward", "Passes that gain at least 5 meters and go more forward than sideways", "Passes forward often", "Plays safe with his passing"],
  back: ["Plays it back", "Passes that go at least 5 meters backward", "Plays it back often", "Rarely plays it back"],
  long: ["Goes long", "Passes of 32 meters or more", "Goes long often", "Keeps his passes short"],
  early: ["Skips midfield", "Passes from his own half that reach the final third", "Plays straight into the final third", "Builds through midfield"],
  switch: ["Switches play", "Passes that move the ball at least 30 meters across the pitch", "Switches the play", "Stays on one side of the pitch"],
  cross: ["Crosses from wide", "Crosses out of his passes from wide areas in the final third", "Crosses when he gets wide", "Looks for a pass from wide areas"],
  intobox: ["Plays it into the box", "Passes and crosses into the box, out of those he plays in the final third", "Often plays it into the box", "Recycles it outside the box"],
  brings: ["Brings it out", "Carries of 10 meters or more, out of his carries and passes in his own half", "Carries the ball out himself", "Passes his way out"],
  clears: ["Clears it", "Clearances out of his clearances and passes in his own third", "Clears it often", "Plays out from his own third"],
  shotout: ["Shoots from distance", "Shots from outside the box", "Shoots from distance", "Shoots from inside the box"],
  headshot: ["Shoots with his head", "Headers out of his shots", "A target for headers at goal", "Rarely shoots with his head"],
  high: ["Plays high up", "Touches in the final third", "Gets forward often", "Stays deeper"],
  deep: ["Drops into his own half", "Touches in his own half", "Comes deep for the ball", "Stays up the pitch"],
  inbox: ["Gets on it in the box", "Touches in the opponent's box", "Gets on the ball in the box", "Rarely on the ball in the box"],
  inside3: ["Comes inside", "Touches in the middle of the pitch, out of his touches in the final third", "Comes inside near goal", "Holds the touchline"],
  dhigh: ["Defends high", "Defending done in the opponent's half", "Defends from the front", "Defends mostly in his own half"],
  dwide: ["Defends out wide", "Defending done near the touchlines", "Gets drawn out wide", "Stays central"],
  dbox: ["Defends his box", "Defending done in his own box", "Does much of his defending in his box", "Does his defending outside his box"],
  air: ["Contests headers", "Headers contested out of all his defending", "Busy in the air", "Seldom contests headers"],
  recov: ["Picks up loose balls", "Loose balls recovered out of all his defending", "Sweeps up loose balls", "Recovers few loose balls"]};
/* each position: its own sections, in the order an opponent would ask; then which splits to draw */
const POS = {
  CB: {g: [["Defending", ["dwide", "dbox", "air", "recov", "clears"]], ["Playing out from the back", ["brings", "early", "long", "fwd", "switch", "quick"]]], s: ["side", "way"]},
  FB: {g: [["Going forward", ["high", "cross", "inside3", "carry", "takeon"]], ["On the ball", ["fwd", "long", "switch", "quick", "disp"]], ["Defending", ["dhigh", "dbox", "air"]]], s: ["way"]},
  CM_DM: {g: [["Where he plays", ["deep", "high"]], ["Moving the ball", ["fwd", "long", "switch", "brings", "intobox", "quick"]], ["Under pressure", ["takeon", "disp"]], ["Defending", ["dhigh", "dwide", "air", "recov"]], ["Near goal", ["shotout"]]], s: ["side", "way", "foot"]},
  AM: {g: [["Creating", ["intobox", "cross", "fwd", "switch", "quick"]], ["Running at players", ["carry", "takeon", "disp"]], ["Where he gets the ball", ["deep", "high", "inbox"]], ["Near goal", ["shotout"]]], s: ["foot", "side", "way"]},
  W: {g: [["In the final third", ["takeon", "cross", "inside3", "intobox", "inbox", "shotout"]], ["Getting there", ["carry", "high", "fwd", "back", "switch", "quick"]], ["Without the ball", ["dhigh"]]], s: ["foot", "side", "way"]},
  ST: {g: [["Around goal", ["inbox", "headshot", "shotout"]], ["Linking play", ["deep", "back", "quick", "carry", "takeon"]], ["Without the ball", ["air", "dhigh"]]], s: ["foot", "side"]}};
function split(label, parts, note){
  return `<div class="sc-split"><span class="r-label">${label}</span><div class="sc-bar" role="img" aria-label="${esc(parts.map(p => `${p[0]} ${P(p[1])}`).join(", "))}">${parts.map((p,i) => `<span class="k${i}" style="flex:${Math.max(p[1], .001)}"></span>`).join("")}</div>
    <div class="sc-key">${parts.map((p,i) => `<span><i class="k${i}"></i>${p[0]} <b class="num">${P(p[1])}</b></span>`).join("")}</div>${note ? `<span class="r-small">${note}</span>` : ""}</div>`;
}
function html(ST, d, posPl){
  const {rec, s} = ST, nm = esc(PP.surname(rec.name)), h = d.h, cfg = POS[d.p] || POS.CM_DM, FLAT = cfg.g.flatMap(g => g[1]);
  const out = FLAT.filter(k => h[k] && (h[k][2] >= 80 || h[k][2] <= 20)).sort((a,b) => Math.abs(h[b][2] - 50) - Math.abs(h[a][2] - 50)).slice(0, 5);
  const foot = h.shotright, sides = [], SP = {};
  if(h.left && h.right) SP.side = (split("Side of the pitch", [["Left", h.left[0]], ["Middle", Math.max(0, 1 - h.left[0] - h.right[0])], ["Right", h.right[0]]], "His touches, facing the goal he attacks."));
  if(h.toright) SP.way = (split("Where his sideways passes go", [["To his left", 1 - h.toright[0]], ["To his right", h.toright[0]]]));
  if(foot) SP.foot = (split("Shooting foot", [["Left", 1 - foot[0]], ["Right", foot[0]]], `${PP.int(foot[3])} shots with his feet. The data records the foot for shots only.`));
  cfg.s.forEach(k => SP[k] && sides.push(SP[k]));
  if(d.to) sides.push(`<div class="sc-split"><span class="r-label">Finds most often</span><span class="sc-to">${esc(d.to[0])}</span><span class="r-small">${P(d.to[1])} of his completed passes (${PP.int(d.to[2])}).</span></div>`);
  const row = k => { const v = h[k], r = HAB[k]; if(!v) return ""; return `<tr data-tip="${esc(r[1])}"><th scope="row">${r[0]}</th><td class="n">${P(v[0])}</td><td class="n sc-typ">${P(v[1])}</td><td class="sc-tr" aria-label="Higher than ${v[2]}% of ${posPl}"><span class="sc-line"><i class="${v[2] >= 80 || v[2] <= 20 ? "on" : ""}" style="left:${v[2]}%"></i></span></td></tr>`; };
  return `<section class="band" id="scouting" aria-labelledby="sc-h"><div class="wrap">
    <div class="band-head"><h2 class="r-title" id="sc-h">Scouting</h2><p>${nm}'s habits in ${s.year}, next to other ${posPl} that season.</p></div>
    <div class="sc-grid"><div class="sc-l">
      <span class="r-label">Stands out</span>
      ${out.length ? `<ul class="sc-out">${out.map(k => { const v = h[k], r = HAB[k]; return `<li><b>${v[2] >= 80 ? r[2] : r[3]}</b><span>${r[1]}: ${P(v[0])}. Typical: ${P(v[1])}.</span></li>`; }).join("")}</ul>` : `<p class="r-note">His habits are close to those of a typical player at his position.</p>`}
      ${sides.join("")}
    </div>
    <div class="sc-rt"><table class="sc-t"><thead><tr><th></th><th class="n">${nm}</th><th class="n">Typical</th><th class="sc-h">Lowest <span>Highest</span></th></tr></thead>
      ${cfg.g.map(g => { const b = g[1].map(row).join(""); return b ? `<tbody><tr class="sc-g"><th colspan="4">${g[0]}</th></tr>${b}</tbody>` : ""; }).join("")}</table>
      <p class="r-small">Open play. The habits are chosen for his position, and each repeats from one half of a season to the other. The line ranks him among ${posPl} with 900 or more minutes. These show what he tends to do; how well he does it is in the sections above. Opta event data.</p></div></div>
  </div></section>`;
}
PP.scouting = {async draw(el, ST, posPl){ if(!el) return; const y = ST.s.year, d = (await load(y))[String(ST.rec.id)]; if(!document.contains(el) || ST.s.year !== y) return;
  if(d && Object.keys(d.h).length){ el.innerHTML = html(ST, d, posPl); PP.bindTips($("#scouting")); } }};
})();
