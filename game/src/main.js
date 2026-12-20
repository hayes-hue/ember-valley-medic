// Ember Valley Medic — 12 sorties · 4 aircraft · 18 refits · 20 feats ·
// 4 weather fronts · 8 interlocking systems.
// Dusk medical-courier flying through a desert canyon: pick a sortie and an
// aircraft in the hangar, read the briefing, take off, thread the navigation
// rings, make the push-through-or-divert call at the front, land it, and
// read the graded WHAT HAPPENED report. Earnings buy aircraft and refits.
//
// Keys: ←→/A,D bank · ↑↓ pitch · W/S throttle · F cowl flaps · H de-ice
// boots · G gear · J jettison cargo · X divert · P pause · R restart.
// ?shot=hangar|flight|front|report&seed=1 stages the four entry screenshots
// from real game states (staged career, mid-flight, divert decision, report).
import { AIRCRAFT, FEATS, FRONTS, REFITS, SORTIES } from './data.js';
import { applyDivert, applyPushThrough, atDecisionPoint, computeStats, createFlight, jettisonCargo, stepFlight } from './flight-model.js';
import { divertMath, frontBand, frontOf, sampleWeather } from './weather-fronts.js';
import { gradeLanding, settlePay } from './landing-grader.js';
import { investigate } from './crash-investigator.js';
import { awardFeats, buyAircraft, buyRefit, loadCareer, saveCareer, stagedCareer } from './hangar.js';
import { drawPlane, drawScene } from './terrain-render.js';
import { AMBER, CYAN, GREEN, INK, RED, drawHUD, label, panel } from './hud-instruments.js';
import { engineSound, initAudio, sfx } from './audio.js';

const W = 1280, H = 720;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;

let career = shot ? stagedCareer() : loadCareer();
let screen = 'hangar'; // hangar | briefing | flight | decision | paused | report | feats
let flight = null, weather = null, report = null, message = '', messageT = 0;
let selRefit = 0, endTimer = 0, warnBeepT = 0;
const keys = new Set();
let timeS = 0;

function announce(t) { status.textContent = t; }
function say(t) { message = t; messageT = 3.2; announce(t); }
const sortie = () => SORTIES[career.selSortie];
const aircraft = () => AIRCRAFT[career.selAircraft];
const owned = () => career.aircraft.includes(aircraft().id);

function wrap(text, maxChars) {
  const words = text.split(' '); const lines = []; let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > maxChars) { lines.push(line.trim()); line = word; }
    else line += ' ' + word;
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

// ---------------------------------------------------------------- hangar
function backdrop(night = 0.35) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#241a3e'); g.addColorStop(0.52, '#6e3350');
  g.addColorStop(0.78, '#c65f3d'); g.addColorStop(1, '#2a1626');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,205,130,0.9)';
  ctx.beginPath(); ctx.arc(W * 0.86, H * 0.16, 30, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(46,24,44,0.85)';
  ctx.beginPath(); ctx.moveTo(0, H * 0.82);
  for (let x = 0; x <= W; x += 64) ctx.lineTo(x, H * 0.82 - ((x * 37) % 90));
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  ctx.fillStyle = `rgba(10,8,24,${night * 0.35})`; ctx.fillRect(0, 0, W, H);
}

function drawHangar() {
  backdrop();
  label(ctx, 'EMBER VALLEY MEDIC', 28, 58, 44, INK, 'left', '900');
  label(ctx, '12 sorties · 4 aircraft · 18 refits · 20 feats · 4 weather fronts · 8 interlocking systems',
    30, 86, 16.5, AMBER, 'left', '700');
  label(ctx, 'Fly medicine through the canyon at dusk. Fuel, heat, ice, oil, weight, wind, visibility, damage — all connected.',
    30, 110, 14.5, 'rgba(245,234,217,0.85)');
  label(ctx, `${career.credits.toLocaleString()} cr`, W - 28, 52, 30, GREEN, 'right', '900');
  label(ctx, `feats ${career.feats.length}/20 · deliveries ${career.deliveries} · clean streak ${career.cleanStreak}`,
    W - 28, 78, 14, CYAN, 'right', '700');

  // Sorties (left).
  panel(ctx, 24, 128, 404, 452);
  label(ctx, 'SORTIES  ↑↓', 40, 154, 15, AMBER, 'left', '800');
  SORTIES.forEach((so, i) => {
    const y = 166 + i * 34;
    if (i === career.selSortie) { ctx.fillStyle = 'rgba(255,179,71,0.22)'; ctx.beginPath(); ctx.roundRect(32, y - 4, 388, 32, 7); ctx.fill(); }
    const done = career.sortiesDone.includes(i);
    label(ctx, `${done ? '✓' : '·'} ${so.name}`, 42, y + 13, 14.5, i === career.selSortie ? INK : 'rgba(245,234,217,0.82)', 'left', i === career.selSortie ? '800' : '600');
    label(ctx, `${so.pay} cr · ${FRONTS[so.front].name}`, 412, y + 13, 12, FRONTS[so.front].id === 'hail' ? RED : CYAN, 'right', '700');
  });

  // Aircraft (centre).
  panel(ctx, 444, 128, 392, 452);
  label(ctx, 'AIRCRAFT  ←→', 460, 154, 15, AMBER, 'left', '800');
  AIRCRAFT.forEach((a, i) => {
    const y = 166 + i * 102;
    const isOwned = career.aircraft.includes(a.id);
    if (i === career.selAircraft) { ctx.fillStyle = 'rgba(111,227,255,0.16)'; ctx.beginPath(); ctx.roundRect(452, y - 4, 376, 96, 9); ctx.fill(); }
    ctx.fillStyle = a.paint; ctx.beginPath(); ctx.roundRect(462, y + 4, 14, 54, 4); ctx.fill();
    label(ctx, a.name, 486, y + 24, 17, INK, 'left', '900');
    label(ctx, isOwned ? 'OWNED' : `${a.cost.toLocaleString()} cr`, 818, y + 24, 13.5, isOwned ? GREEN : AMBER, 'right', '800');
    label(ctx, a.role, 486, y + 45, 13, 'rgba(245,234,217,0.85)');
    label(ctx, `${a.cruiseKt} kt · ${a.fuelGal} gal · cargo ${a.maxCargoKg} kg · stall ${a.stallKt} kt`, 486, y + 65, 12.5, CYAN, 'left', '600');
    label(ctx, `toughness ${Math.round(a.toughness * 100)}% · de-ice ${Math.round(a.deice * 100)}% · climb ${a.climbFpm} fpm`, 486, y + 83, 12.5, 'rgba(245,234,217,0.7)');
  });

  // Refits (right): click to buy.
  panel(ctx, 852, 128, 404, 452);
  label(ctx, `REFITS — click to buy (${career.refits.length}/18)`, 868, 154, 15, AMBER, 'left', '800');
  REFITS.forEach((r, i) => {
    const y = 166 + i * 23.2;
    const has = career.refits.includes(r.id);
    if (i === selRefit) { ctx.fillStyle = 'rgba(255,179,71,0.18)'; ctx.beginPath(); ctx.roundRect(860, y - 3, 388, 22, 6); ctx.fill(); }
    label(ctx, `${has ? '✓' : '·'} ${r.name}`, 868, y + 12, 13, has ? GREEN : INK, 'left', has ? '700' : '600');
    label(ctx, has ? 'fitted' : `${r.cost} cr`, 1240, y + 12, 12, has ? GREEN : AMBER, 'right', '700');
  });

  // Bottom bar: selected refit desc + controls.
  panel(ctx, 24, 592, W - 48, 104);
  const r = REFITS[selRefit];
  label(ctx, `${r.name} — ${r.desc}${career.refits.includes(r.id) ? ' (fitted)' : ` · ${r.cost} cr, click to buy`}`,
    40, 624, 15.5, CYAN, 'left', '700');
  const so = sortie();
  label(ctx, `${so.name}: ${so.cargo} → ${so.clinic} · ${so.distNm} nm · ${so.cargoKg} kg · front ${FRONTS[so.front].name} ${Math.round(so.frontI * 100)}% · pay ${so.pay} cr`,
    40, 650, 14.5, INK);
  label(ctx, owned() ? 'ENTER briefing · ↑↓ sortie · ←→ aircraft · V feats · click refits to buy'
    : `ENTER buys the ${aircraft().name} for ${aircraft().cost.toLocaleString()} cr (if you can afford her) · V feats`,
    40, 678, 14.5, AMBER, 'left', '700');
  if (messageT > 0) label(ctx, message, W - 40, 678, 14.5, RED, 'right', '800');
}

function drawFeats() {
  backdrop(0.6);
  panel(ctx, 190, 60, 900, 600);
  label(ctx, `FEATS  ${career.feats.length}/20`, 230, 112, 30, INK, 'left', '900');
  FEATS.forEach((f, i) => {
    const x = 230 + (i % 2) * 450, y = 150 + Math.floor(i / 2) * 48;
    const has = career.feats.includes(f.id);
    label(ctx, `${has ? '★' : '☆'} ${f.name}`, x, y, 16, has ? AMBER : 'rgba(245,234,217,0.55)', 'left', '800');
    label(ctx, f.desc, x + 24, y + 21, 13, 'rgba(245,234,217,0.75)');
  });
  label(ctx, 'ESC / V back to hangar', W / 2, 632, 15, CYAN, 'center', '700');
}

// -------------------------------------------------------------- briefing
function drawBriefing() {
  backdrop(0.45);
  const so = sortie(), a = aircraft(), front = frontOf(so);
  const stats = computeStats(a, career.refits);
  panel(ctx, 150, 52, 980, 616);
  label(ctx, 'BRIEFING', 190, 104, 15, AMBER, 'left', '800');
  label(ctx, so.name, 190, 146, 38, INK, 'left', '900');
  label(ctx, `${so.cargo} → ${so.clinic}`, 190, 178, 18, CYAN, 'left', '700');
  const rows = [
    ['Route', `${so.distNm} nm through the canyon · ${so.rings} navigation rings · alternate strip ${so.altNm} nm from the decision point`],
    ['Cargo', `${so.cargoKg} kg${so.cargoKg > stats.maxCargoKg ? ` — only ${stats.maxCargoKg} kg fits in the ${a.name}, partial load!` : ''} · fragility ${Math.round(so.fragility * 100)}%`],
    ['Pay', `${so.pay} cr base + 45 cr/ring, scaled by cargo condition and landing grade; diverting pays ~half`],
    ['Aircraft', `${a.name} · ${stats.fuelGal} gal aboard · cruise ${stats.cruiseKt} kt · refits fitted ${career.refits.length}/18`],
    ['Light', so.night > 0.8 ? 'Full night by arrival — lights and instruments earn their keep' : so.night > 0.45 ? 'Dusk deepening to night en route' : 'Golden-hour departure, dusk arrival'],
  ];
  rows.forEach(([k, v], i) => {
    label(ctx, k.toUpperCase(), 190, 222 + i * 34, 13, AMBER, 'left', '800');
    label(ctx, v, 300, 222 + i * 34, 15.5, INK);
  });
  // Front card.
  ctx.fillStyle = 'rgba(200,60,40,0.16)';
  ctx.strokeStyle = 'rgba(255,120,90,0.6)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(190, 402, 900, 118, 12); ctx.fill(); ctx.stroke();
  label(ctx, `⚠ ${front.name} (${front.tag}) — ${Math.round(so.frontI * 100)}% intensity, mid-route`, 214, 436, 18, RED, 'left', '900');
  wrap(front.brief, 104).forEach((line, i) => label(ctx, line, 214, 462 + i * 21, 14.5, INK));
  label(ctx, front.advice, 214, 462 + wrap(front.brief, 104).length * 21 + 4, 14, CYAN, 'left', '600');
  label(ctx, 'At the front you will choose: PUSH THROUGH or DIVERT. Fuel, ice, heat and cargo all vote.',
    190, 552, 15, AMBER, 'left', '700');
  label(ctx, '←→/A,D bank · ↑↓ pitch · W/S throttle · F cowl flaps · H de-ice · G gear · J jettison · X divert · P pause',
    190, 588, 15, INK, 'left', '700');
  label(ctx, 'ENTER — start engine and roll', 190, 630, 20, GREEN, 'left', '900');
  label(ctx, 'ESC hangar', 1090, 630, 15, CYAN, 'right', '700');
}

// ---------------------------------------------------------------- flight
function startFlight() {
  flight = createFlight(sortie(), aircraft(), career.refits, seed + career.deliveries);
  weather = sampleWeather(sortie(), flight);
  report = null; endTimer = 0;
  screen = 'flight';
  announce(`Takeoff roll. ${sortie().name}. W for throttle, up arrow to rotate.`);
}

function finishFlight() {
  const grade = flight.phase === 'landed' ? gradeLanding(flight) : null;
  const settle = settlePay(flight, grade);
  career.credits = Math.max(0, career.credits + settle.net);
  if (settle.delivered) {
    career.deliveries++;
    if (!career.sortiesDone.includes(career.selSortie)) career.sortiesDone.push(career.selSortie);
  }
  career.cleanStreak = flight.phase === 'landed' ? career.cleanStreak + 1 : 0;
  const newFeats = awardFeats(career, flight, grade, settle);
  report = { grade, settle, lines: investigate(flight, grade, settle), newFeats };
  saveCareer(career);
  screen = 'report';
  announce(flight.phase === 'crashed' ? `Lost. ${flight.crashReason}` : `Landed, grade ${grade.grade}.`);
}

function stepGame(dt) {
  if (screen !== 'flight' || !flight) return;
  const input = {
    bank: (keys.has('arrowright') || keys.has('d') ? 1 : 0) - (keys.has('arrowleft') || keys.has('a') ? 1 : 0),
    pitch: (keys.has('arrowup') ? 1 : 0) - (keys.has('arrowdown') ? 1 : 0),
    throttleDelta: (keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0),
  };
  weather = sampleWeather(flight.sortie, flight);
  const events = stepFlight(flight, input, dt, weather);
  for (const e of events) {
    if (e === 'ring' || e === 'ring-miss' || e === 'scrape' || e === 'touchdown' || e === 'crash') sfx(e);
    if (e === 'final') say('On final — gear down (G), speed near stall×1.3, gentle sink.');
    if (e === 'engine-out') say('ENGINE OUT — glide to the strip or the canyon floor.');
    if (e === 'goaround') say('Go-around! Watch the fuel.');
  }
  engineSound(flight.throttle, flight.speedKt, !flight.engineOut && flight.phase !== 'landed');
  warnBeepT -= dt;
  if (flight.warnings.some(([l]) => l === 'red') && warnBeepT <= 0) { sfx('warn'); warnBeepT = 1.4; }
  if (atDecisionPoint(flight)) {
    screen = 'decision';
    announce(`${frontOf(flight.sortie).name} ahead. Press 1 to push through, 2 to divert.`);
  }
  if (flight.phase === 'landed' || flight.phase === 'crashed') {
    endTimer += dt;
    if (endTimer > 1.3) finishFlight();
  }
}

function drawDecision() {
  const s = flight, front = frontOf(s.sortie);
  const stats = s.stats;
  const math = divertMath(s.sortie, s, stats.burnGalH * 5.6, stats.cruiseKt) // effective burn incl. time compression;
  const exact = stats.forecast > 0;
  ctx.fillStyle = 'rgba(8,6,18,0.55)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 240, 96, 800, 528);
  label(ctx, '⚠ FRONT DECISION', 280, 146, 16, RED, 'left', '900');
  label(ctx, front.name, 280, 192, 42, INK, 'left', '900');
  label(ctx, `${Math.round(s.sortie.frontI * (exact ? 100 : 100))}% intensity${exact ? ' (radar-exact)' : ' (estimated)'} · ${s.sortie.clinic} is waiting`,
    280, 222, 16, AMBER, 'left', '700');
  wrap(front.brief, 88).forEach((line, i) => label(ctx, line, 280, 254 + i * 22, 15, INK));
  const y0 = 254 + wrap(front.brief, 88).length * 22 + 14;
  const fuelLine = (need) => need <= math.fuelAboard
    ? `needs ~${need.toFixed(0)} gal — you have ${math.fuelAboard.toFixed(0)} ✓`
    : `needs ~${need.toFixed(0)} gal — you have only ${math.fuelAboard.toFixed(0)} ✗`;
  // Option cards.
  const card = (x, title, lines, color) => {
    ctx.fillStyle = 'rgba(245,234,217,0.06)';
    ctx.strokeStyle = color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x, y0, 368, 168, 12); ctx.fill(); ctx.stroke();
    label(ctx, title, x + 20, y0 + 36, 19, color, 'left', '900');
    lines.forEach((line, i) => label(ctx, line, x + 20, y0 + 66 + i * 23, 14.5, INK));
  };
  card(280, '[1] PUSH THROUGH', [
    `${math.toDestNm.toFixed(0)} nm to ${s.sortie.clinic}`,
    fuelLine(math.fuelThrough),
    `Full pay ${s.sortie.pay} cr if cargo survives`,
    `Ice ${Math.round(s.icing * 100)}% · heat ${Math.round(s.tempC)}°C · dmg ${Math.round(s.damage)}%`,
  ], RED);
  card(664, '[2] DIVERT', [
    `${math.altNm} nm to the alternate strip`,
    fuelLine(math.fuelAlt),
    'Half pay, whole airplane, cargo safe',
    'Skirts the front at ⅓ intensity',
  ], GREEN);
  label(ctx, front.advice, 280, y0 + 204, 14.5, CYAN, 'left', '600');
  label(ctx, 'Press 1 or 2 (or click a card). The weather will not wait forever — but this pause will.',
    280, y0 + 234, 14, 'rgba(245,234,217,0.8)');
}

function drawPaused() {
  ctx.fillStyle = 'rgba(8,6,18,0.6)'; ctx.fillRect(0, 0, W, H);
  panel(ctx, 390, 210, 500, 300);
  label(ctx, 'PAUSED', W / 2, 282, 40, INK, 'center', '900');
  label(ctx, 'P resume · R restart sortie · ESC abandon to hangar', W / 2, 330, 16, CYAN, 'center', '700');
  label(ctx, '←→ bank · ↑↓ pitch · W/S throttle', W / 2, 376, 15, INK, 'center');
  label(ctx, 'F cowl · H de-ice · G gear · J jettison · X divert', W / 2, 404, 15, INK, 'center');
  label(ctx, 'Land: gear down, ~stall×1.3 kt, sink under 300 fpm, centred.', W / 2, 448, 14.5, AMBER, 'center', '600');
}

// ---------------------------------------------------------------- report
function drawReport() {
  backdrop(0.55);
  const s = flight, { grade, settle, lines, newFeats } = report;
  panel(ctx, 90, 48, 1100, 624);
  label(ctx, s.phase === 'crashed' ? 'AIRCRAFT LOST' : 'DELIVERY REPORT', 130, 98, 16, s.phase === 'crashed' ? RED : AMBER, 'left', '900');
  label(ctx, s.sortie.name, 130, 140, 36, INK, 'left', '900');
  label(ctx, `${s.aircraft.name} → ${s.diverted ? 'alternate strip' : s.sortie.clinic} · ${s.sortie.cargo}`,
    130, 170, 16, CYAN, 'left', '700');
  if (grade) {
    // Grade medallion + breakdown.
    ctx.fillStyle = grade.score >= 82 ? 'rgba(125,255,176,0.18)' : grade.score >= 52 ? 'rgba(255,179,71,0.18)' : 'rgba(255,90,78,0.18)';
    ctx.strokeStyle = grade.score >= 82 ? GREEN : grade.score >= 52 ? AMBER : RED; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(215, 268, 62, 0, 7); ctx.fill(); ctx.stroke();
    label(ctx, grade.grade, 215, 292, 64, INK, 'center', '900');
    label(ctx, `${grade.score}/100`, 215, 352, 16, AMBER, 'center', '800');
    grade.rows.forEach((row, i) => {
      const y = 216 + i * 34;
      label(ctx, row.label, 310, y, 15, INK, 'left', '700');
      ctx.fillStyle = 'rgba(245,234,217,0.15)';
      ctx.beginPath(); ctx.roundRect(478, y - 12, 150, 11, 5); ctx.fill();
      ctx.fillStyle = row.pts / row.max > 0.75 ? GREEN : row.pts / row.max > 0.45 ? AMBER : RED;
      ctx.beginPath(); ctx.roundRect(478, y - 12, 150 * (row.pts / row.max), 11, 5); ctx.fill();
      label(ctx, `${row.pts}/${row.max}`, 640, y, 14, INK, 'left', '700');
      label(ctx, row.note, 310, y + 17, 12.5, 'rgba(245,234,217,0.7)');
    });
  } else {
    label(ctx, '✕', 215, 300, 84, RED, 'center', '900');
    label(ctx, s.crashReason, 310, 250, 17, RED, 'left', '700');
  }
  // WHAT HAPPENED.
  const wx = 730;
  label(ctx, 'WHAT HAPPENED', wx, 216, 17, AMBER, 'left', '900');
  let y = 246;
  for (const line of lines) {
    for (const part of wrap(line, 52)) { label(ctx, part, wx, y, 14.5, INK); y += 20; }
    y += 8;
    if (y > 520) break;
  }
  if (newFeats.length) {
    label(ctx, `★ FEAT${newFeats.length > 1 ? 'S' : ''}: ${newFeats.map((f) => f.name).join(' · ')}`,
      130, 560, 16, AMBER, 'left', '900');
  }
  label(ctx, `Net ${settle.net >= 0 ? '+' : ''}${settle.net} cr · balance ${career.credits.toLocaleString()} cr`,
    130, 596, 18, settle.net >= 0 ? GREEN : RED, 'left', '900');
  label(ctx, 'ENTER hangar · R refly this sortie', 1150, 632, 16, CYAN, 'right', '800');
}

// ----------------------------------------------------------------- shots
function stageShot(name) {
  if (name === 'flight' || name === 'front' || name === 'report') {
    career.selSortie = name === 'flight' ? 5 : name === 'front' ? 8 : 4;
    career.selAircraft = name === 'report' ? 0 : 1;
    flight = createFlight(sortie(), aircraft(), career.refits, seed);
    const s = flight;
    s.phase = 'cruise'; s.gearDown = false;
    if (name === 'flight') {
      s.rings.forEach((r, i) => { if (i < 3) { r.done = true; r.hit = true; } });
      s.ringsHit = 3;
      const next = s.rings[3];
      s.distNm = next.atNm - 0.75; s.altFt = next.altFt - 300; s.lateral = next.lat + 0.36;
      s.speedKt = 102; s.throttle = 0.7;
      s.bank = 0.3; s.pitch = 0.1; s.tempC = 219; s.oilPsi = 71;
      s.fuelGal = 58; s.icing = 0.14; s.battery = 0.74; s.damage = 9;
      s.cowlOpen = true; s.deiceOn = true; s.timeS = 96;
      screen = 'flight';
    } else if (name === 'front') {
      s.distNm = frontBand(s.sortie).decideAt + 0.05;
      s.altFt = 2300; s.speedKt = 108; s.throttle = 0.66; s.bank = -0.14;
      s.tempC = 208; s.oilPsi = 74; s.fuelGal = 33; s.icing = 0.1; s.battery = 0.8;
      s.damage = 6; s.timeS = 150;
      s.rings.forEach((r, i) => { if (i < 3) { r.done = true; r.hit = i < 2; } });
      s.ringsHit = 2;
      screen = 'decision';
    } else {
      s.phase = 'landed'; s.distNm = s.totalNm; s.altFt = 0; s.speedKt = 62;
      s.throttle = 0.08; s.tempC = 188; s.oilPsi = 70; s.fuelGal = 19; s.damage = 7;
      s.cargoIntegrity = 0.94; s.decided = true; s.timeS = 312; s.maxTempC = 244; s.maxIcing = 0.22;
      s.rings.forEach((r) => { r.done = true; r.hit = true; });
      s.ringsHit = s.rings.length;
      s.touchdown = { speedKt: 71, sinkFpm: -168, lateral: 0.08, gearDown: true,
        cargoIntegrity: 0.94, fuelGal: 19, damage: 7, diverted: false,
        stallKt: 54, strip: 'destination' };
      s.log.push({ t: 140, kind: 'decision', text: 'Pushed through the front. The clinic is waiting; so is the weather.' });
      const grade = gradeLanding(s);
      const settle = settlePay(s, grade);
      report = { grade, settle, lines: investigate(s, grade, settle),
        newFeats: [{ name: 'Thread the Needle' }] };
      screen = 'report';
    }
    weather = sampleWeather(s.sortie, s);
  } else {
    screen = 'hangar';
  }
}

// ----------------------------------------------------------------- input
function toGameCoords(e) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const ox = (rect.width - W * scale) / 2, oy = (rect.height - H * scale) / 2;
  return { x: (e.clientX - rect.left - ox) / scale, y: (e.clientY - rect.top - oy) / scale };
}

canvas.addEventListener('pointerdown', (e) => {
  initAudio();
  const { x, y } = toGameCoords(e);
  if (screen === 'hangar') {
    SORTIES.forEach((_, i) => { if (x > 24 && x < 428 && y > 162 + i * 34 && y < 196 + i * 34) career.selSortie = i; });
    AIRCRAFT.forEach((_, i) => { if (x > 444 && x < 836 && y > 162 + i * 102 && y < 258 + i * 102) career.selAircraft = i; });
    REFITS.forEach((r, i) => {
      if (x > 852 && x < 1256 && y > 163 + i * 23.2 && y < 186 + i * 23.2) {
        selRefit = i;
        if (!career.refits.includes(r.id)) {
          if (buyRefit(career, i)) { sfx('buy'); say(`${r.name} fitted.`); saveCareer(career); }
          else say(`Need ${r.cost} cr for ${r.name}.`);
        }
      }
    });
    sfx('click');
  } else if (screen === 'decision') {
    if (x > 280 && x < 648 && y > 300 && y < 500) { applyPushThrough(flight); screen = 'flight'; }
    else if (x > 664 && x < 1032 && y > 300 && y < 500) { applyDivert(flight); screen = 'flight'; say('Diverting to the alternate strip.'); }
  } else if (screen === 'briefing') startFlight();
  else if (screen === 'report') screen = 'hangar';
});

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
  initAudio();
  if (e.repeat) { keys.add(key); return; }
  keys.add(key);
  if (screen === 'hangar') {
    if (key === 'arrowdown') career.selSortie = Math.min(SORTIES.length - 1, career.selSortie + 1);
    else if (key === 'arrowup') career.selSortie = Math.max(0, career.selSortie - 1);
    else if (key === 'arrowright') career.selAircraft = Math.min(AIRCRAFT.length - 1, career.selAircraft + 1);
    else if (key === 'arrowleft') career.selAircraft = Math.max(0, career.selAircraft - 1);
    else if (key === 'v') screen = 'feats';
    else if (key === 'enter') {
      if (owned()) screen = 'briefing';
      else if (buyAircraft(career, career.selAircraft)) { sfx('buy'); say(`${aircraft().name} is yours.`); saveCareer(career); }
      else say(`Need ${aircraft().cost.toLocaleString()} cr for the ${aircraft().name}.`);
    }
  } else if (screen === 'feats') {
    if (key === 'escape' || key === 'v' || key === 'enter') screen = 'hangar';
  } else if (screen === 'briefing') {
    if (key === 'enter' || key === ' ') startFlight();
    else if (key === 'escape') screen = 'hangar';
  } else if (screen === 'flight') {
    if (key === 'f') { flight.cowlOpen = !flight.cowlOpen; say(`Cowl flaps ${flight.cowlOpen ? 'OPEN — cooler, draggier' : 'closed'}.`); }
    else if (key === 'h') { flight.deiceOn = !flight.deiceOn; say(`De-ice boots ${flight.deiceOn ? 'ON — watch the battery' : 'off'}.`); }
    else if (key === 'g') { flight.gearDown = !flight.gearDown; say(`Gear ${flight.gearDown ? 'DOWN' : 'UP'}.`); }
    else if (key === 'j') { if (jettisonCargo(flight)) say('Cargo jettisoned. Lighter, poorer, alive.'); }
    else if (key === 'x' && !flight.diverted && flight.phase === 'cruise') { applyDivert(flight); say('Diverting to the alternate strip.'); }
    else if (key === 'p' || key === 'escape') screen = 'paused';
    else if (key === 'r') startFlight();
  } else if (screen === 'decision') {
    if (key === '1') { applyPushThrough(flight); screen = 'flight'; say('Pushing through. Hold on to everything.'); }
    else if (key === '2') { applyDivert(flight); screen = 'flight'; say('Diverting. Half pay, whole airplane.'); }
  } else if (screen === 'paused') {
    if (key === 'p' || key === 'escape') screen = 'flight';
    else if (key === 'r') startFlight();
    else if (key === 'enter') screen = 'hangar';
  } else if (screen === 'report') {
    if (key === 'enter' || key === 'escape') screen = 'hangar';
    else if (key === 'r') startFlight();
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

// ------------------------------------------------------------------ loop
function resize() {
  canvas.width = window.innerWidth; canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

function render() {
  const scale = Math.min(canvas.width / W, canvas.height / H);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#160d14'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
  if (screen === 'hangar') drawHangar();
  else if (screen === 'feats') drawFeats();
  else if (screen === 'briefing') drawBriefing();
  else if (screen === 'report') drawReport();
  else if (flight) {
    drawScene(ctx, W, H, flight, weather, shot ? 42 : timeS);
    drawHUD(ctx, W, H, flight, weather, shot ? 42 : timeS);
    if (screen === 'decision') drawDecision();
    if (screen === 'paused') drawPaused();
    if (messageT > 0 && screen === 'flight') {
      panel(ctx, W / 2 - 330, H - 176, 660, 38, 10);
      label(ctx, message, W / 2, H - 151, 15.5, AMBER, 'center', '700');
    }
  }
}

if (shot) {
  stageShot(shot);
  let painted = 0;
  const paint = () => {
    render(); painted++;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  let last = performance.now(), acc = 0;
  const frame = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    timeS += dt; messageT = Math.max(0, messageT - dt);
    acc += dt;
    while (acc >= 1 / 60) { stepGame(1 / 60); acc -= 1 / 60; }
    render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
