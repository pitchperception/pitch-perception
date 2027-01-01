/* Pitch Perception: scouting panel on the player page. Data: data/tendencies/<year>.json (event_model/276_tendencies.py).
   Each habit is [share, typical share at his position, percentile, count]. */
(function(){
"use strict";
const {$, esc} = PP, cache = {};
const load = y => cache[y] || (cache[y] = fetch(`data/tendencies/${y}.json`).then(r => r.ok ? r.json() : {}).catch(() => ({})));
const P = v => `${v < .05 ? (v * 100).toFixed(1) : Math.round(v * 100)}%`;
/* key: [row label, what it counts, sentence when high, sentence when low] */
const ROWS = [
  ["On the ball", [
    ["carry", "Carries it", "Times he ran with the ball at least 5 meters, out of his carries and passes", "Runs with the ball often", "Rarely runs with the ball"],
    ["takeon", "Takes players on", "Take-ons out of all his touches", "Looks to beat his man", "Seldom tries to beat his man"],
    ["quick", "Plays it quickly", "Passes within two seconds of receiving, out of passes after receiving", "Moves the ball on quickly", "Takes his time on the ball"],
    ["disp", "Loses it in a tackle", "Times he was dispossessed, out of all his touches", "Can be dispossessed", "Hard to dispossess"]]],
  ["Passing", [
    ["fwd", "Passes forward", "Passes that gain at least 5 meters and go more forward than sideways", "Passes forward often", "Plays safe with his passing"],
    ["long", "Goes long", "Passes of 32 meters or more", "Goes long often", "Keeps his passes short"],
    ["switch", "Switches play", "Passes that move the ball at least 30 meters across the pitch", "Switches the play", "Stays on one side of the pitch"],
    ["cross", "Crosses from wide", "Crosses out of his passes from wide areas in the final third", "Crosses when he gets wide", "Looks for a pass from wide areas"]]],
  ["Near goal", [
    ["shotout", "Shoots from distance", "Shots from outside the box", "Shoots from distance", "Shoots from inside the box"],
    ["high", "Plays high up", "Touches in the final third", "Does his work near goal", "Does his work deeper"]]]];
const FLAT = ROWS.flatMap(g => g[1]);
function split(label, parts, note){
  return `<div class="sc-split"><span class="r-label">${label}</span><div class="sc-bar" role="img" aria-label="${esc(parts.map(p => `${p[0]} ${P(p[1])}`).join(", "))}">${parts.map((p,i) => `<span class="k${i}" style="flex:${Math.max(p[1], .001)}"></span>`).join("")}</div>
    <div class="sc-key">${parts.map((p,i) => `<span><i class="k${i}"></i>${p[0]} <b class="num">${P(p[1])}</b></span>`).join("")}</div>${note ? `<span class="r-small">${note}</span>` : ""}</div>`;
}
function html(ST, d, posPl){
  const {rec, s} = ST, nm = esc(PP.surname(rec.name)), h = d.h;
  const out = FLAT.filter(r => h[r[0]] && (h[r[0]][2] >= 80 || h[r[0]][2] <= 20)).sort((a,b) => Math.abs(h[b[0]][2] - 50) - Math.abs(h[a[0]][2] - 50)).slice(0, 5);
  const foot = h.shotright, sides = [];
  if(h.left && h.right) sides.push(split("Side of the pitch", [["Left", h.left[0]], ["Middle", Math.max(0, 1 - h.left[0] - h.right[0])], ["Right", h.right[0]]], "His touches, facing the goal he attacks."));
  if(h.toright) sides.push(split("Where his sideways passes go", [["To his left", 1 - h.toright[0]], ["To his right", h.toright[0]]]));
  if(foot) sides.push(split("Shooting foot", [["Left", 1 - foot[0]], ["Right", foot[0]]], `${PP.int(foot[3])} shots with his feet. The data records the foot for shots only.`));
  if(d.to) sides.push(`<div class="sc-split"><span class="r-label">Finds most often</span><span class="sc-to">${esc(d.to[0])}</span><span class="r-small">${P(d.to[1])} of his completed passes (${PP.int(d.to[2])}).</span></div>`);
  const row = r => { const v = h[r[0]]; if(!v) return ""; return `<tr data-tip="${esc(r[2])}"><th scope="row">${r[1]}</th><td class="n">${P(v[0])}</td><td class="n sc-typ">${P(v[1])}</td><td class="sc-tr" aria-label="Higher than ${v[2]}% of ${posPl}"><span class="sc-line"><i class="${v[2] >= 80 || v[2] <= 20 ? "on" : ""}" style="left:${v[2]}%"></i></span></td></tr>`; };
  return `<section class="band" id="scouting" aria-labelledby="sc-h"><div class="wrap">
    <div class="band-head"><h2 class="r-title" id="sc-h">Scouting</h2><p>${nm}'s habits in ${s.year}, next to other ${posPl} that season.</p></div>
    <div class="sc-grid"><div class="sc-l">
      <span class="r-label">Stands out</span>
      ${out.length ? `<ul class="sc-out">${out.map(r => { const v = h[r[0]]; return `<li><b>${v[2] >= 80 ? r[3] : r[4]}</b><span>${r[2]}: ${P(v[0])}. Typical: ${P(v[1])}.</span></li>`; }).join("")}</ul>` : `<p class="r-note">His habits are close to those of a typical player at his position.</p>`}
      ${sides.join("")}
    </div>
    <div class="sc-rt"><table class="sc-t"><thead><tr><th></th><th class="n">${nm}</th><th class="n">Typical</th><th class="sc-h">Lowest <span>Highest</span></th></tr></thead>
      ${ROWS.map(g => { const b = g[1].map(row).join(""); return b ? `<tbody><tr class="sc-g"><th colspan="4">${g[0]}</th></tr>${b}</tbody>` : ""; }).join("")}</table>
      <p class="r-small">Open play. Each habit here repeats from one half of a season to the other. The line ranks him among ${posPl} with 900 or more minutes. These show what he tends to do; how well he does it is in the sections above. Opta event data.</p></div></div>
  </div></section>`;
}
PP.scouting = {async draw(el, ST, posPl){ if(!el) return; const y = ST.s.year, d = (await load(y))[String(ST.rec.id)]; if(!document.contains(el) || ST.s.year !== y) return;
  if(d && Object.keys(d.h).length){ el.innerHTML = html(ST, d, posPl); PP.bindTips($("#scouting")); } }};
})();
