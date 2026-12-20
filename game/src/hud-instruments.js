// HUD instruments: bright tapes, compass and a proper gauge panel so all
// eight systems are readable at a glance in the screenshots and in flight.
import { stallSpeedKt, weightKg } from './flight-model.js';

export const INK = '#f5ead9';
export const AMBER = '#ffb347';
export const CYAN = '#6fe3ff';
export const RED = '#ff5a4e';
export const GREEN = '#7dffb0';
export const PANEL = 'rgba(16,13,26,0.82)';

export function panel(ctx, x, y, w, h, r = 12) {
  ctx.fillStyle = PANEL;
  ctx.strokeStyle = 'rgba(255,179,71,0.4)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}
export function label(ctx, text, x, y, size = 13, color = INK, align = 'left', weight = '600') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function gauge(ctx, cx, cy, r, frac, title, value, danger) {
  ctx.strokeStyle = 'rgba(245,234,217,0.25)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.78, Math.PI * 2.22); ctx.stroke();
  ctx.strokeStyle = danger ? RED : frac < 0.28 ? AMBER : CYAN;
  ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * Math.max(0, Math.min(1, frac)))); ctx.stroke();
  const ang = Math.PI * (0.78 + 1.44 * Math.max(0, Math.min(1, frac)));
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(ang) * (r - 5), cy + Math.sin(ang) * (r - 5)); ctx.stroke();
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, 7); ctx.fill();
  label(ctx, value, cx, cy + r + 15, 14, danger ? RED : INK, 'center', '700');
  label(ctx, title, cx, cy + r + 29, 10.5, 'rgba(245,234,217,0.72)', 'center', '700');
}

function bar(ctx, x, y, w, frac, color) {
  ctx.fillStyle = 'rgba(245,234,217,0.16)';
  ctx.beginPath(); ctx.roundRect(x, y, w, 9, 4); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) { ctx.beginPath(); ctx.roundRect(x, y, w * Math.min(1, frac), 9, 4); ctx.fill(); }
}

function tape(ctx, x, y, h, value, step, title, unit, redBelow) {
  panel(ctx, x, y, 74, h, 10);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, 74, h, 10); ctx.clip();
  const mid = y + h / 2;
  const base = Math.round(value / step) * step;
  for (let v = base - step * 5; v <= base + step * 5; v += step) {
    if (v < 0) continue;
    const yy = mid - (v - value) * (h / (step * 7));
    if (yy < y + 8 || yy > y + h - 8) continue;
    const red = redBelow !== null && v < redBelow;
    ctx.strokeStyle = red ? RED : 'rgba(245,234,217,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 46, yy); ctx.lineTo(x + 66, yy); ctx.stroke();
    label(ctx, String(v), x + 42, yy + 4.5, 12.5, red ? RED : INK, 'right', '600');
  }
  ctx.restore();
  // Current-value box.
  ctx.fillStyle = '#241a10'; ctx.strokeStyle = AMBER; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.roundRect(x + 4, mid - 15, 66, 30, 6); ctx.fill(); ctx.stroke();
  label(ctx, `${Math.round(value)}`, x + 37, mid + 6, 19, AMBER, 'center', '800');
  label(ctx, `${title} ${unit}`, x + 37, y + h + 17, 11, INK, 'center', '700');
}

export function drawHUD(ctx, W, H, s, w, timeS) {
  const flicker = s.battery < 0.14 && Math.floor(timeS * 9) % 3 === 0;
  ctx.save();
  if (flicker) ctx.globalAlpha = 0.55;

  // Compass strip, top centre.
  const cw = 380, cx0 = W / 2 - cw / 2;
  panel(ctx, cx0, 12, cw, 44, 10);
  ctx.save(); ctx.beginPath(); ctx.roundRect(cx0, 12, cw, 44, 10); ctx.clip();
  const cardinals = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW' };
  for (let abs = Math.floor((s.headingDeg - 72) / 5) * 5; abs <= s.headingDeg + 72; abs += 5) {
    const hdg = ((abs % 360) + 360) % 360;
    const x = W / 2 + (abs - s.headingDeg) * 2.6;
    const major = hdg % 45 === 0;
    ctx.strokeStyle = major ? AMBER : 'rgba(245,234,217,0.5)'; ctx.lineWidth = major ? 2.4 : 1.4;
    ctx.beginPath(); ctx.moveTo(x, 18); ctx.lineTo(x, major ? 34 : 27); ctx.stroke();
    if (cardinals[hdg]) label(ctx, cardinals[hdg], x, 50, 13, AMBER, 'center', '800');
  }
  ctx.restore();
  ctx.fillStyle = AMBER;
  ctx.beginPath(); ctx.moveTo(W / 2 - 7, 12); ctx.lineTo(W / 2 + 7, 12); ctx.lineTo(W / 2, 23); ctx.closePath(); ctx.fill();
  label(ctx, `${String(Math.round(((s.headingDeg % 360) + 360) % 360)).padStart(3, '0')}°`, W / 2 + cw / 2 - 8, 40, 15, INK, 'right', '800');

  // Top-left: mission strip.
  panel(ctx, 14, 12, 308, 76, 10);
  const remaining = Math.max(0, s.totalNm - s.distNm);
  const etaMin = s.speedKt > 30 ? remaining / (s.speedKt / 60) / 4 : 0;
  label(ctx, s.diverted ? '⚠ DIVERTING — ALTERNATE STRIP' : s.sortie.name.toUpperCase(), 26, 36, 14.5, s.diverted ? AMBER : INK, 'left', '800');
  label(ctx, `${s.diverted ? 'Alternate' : s.sortie.clinic} · ${remaining.toFixed(1)} nm · ETA ${etaMin.toFixed(0)} min`, 26, 57, 13, CYAN);
  label(ctx, `RINGS ${s.ringsHit}/${s.rings.length}   CARGO ${Math.round(s.cargoKg)} kg · ${Math.round(s.cargoIntegrity * 100)}%`, 26, 77, 12.5, INK, 'left', '700');

  // Top-right: weather + warnings.
  panel(ctx, W - 322, 12, 308, 76, 10);
  const visTxt = w.visibilityM >= 1000 ? `${(w.visibilityM / 1000).toFixed(1)} km` : `${Math.round(w.visibilityM)} m`;
  label(ctx, `${w.front.name}${w.intensity > 0.03 ? ` ${Math.round(w.intensity * 100)}%` : ' ahead'}`, W - 26, 36, 14.5, w.intensity > 0.4 ? RED : AMBER, 'right', '800');
  const xw = w.crosswindKt;
  label(ctx, `XWIND ${Math.abs(Math.round(xw))} kt ${xw >= 0 ? '→' : '←'}   VIS ${visTxt}   OAT ${Math.round(w.oatC)}°C`, W - 26, 57, 13, CYAN, 'right', '700');
  label(ctx, `WEIGHT ${Math.round(weightKg(s))} kg · STALL ${Math.round(stallSpeedKt(s))} kt`, W - 26, 77, 12.5, INK, 'right', '700');
  s.warnings.slice(0, 4).forEach(([level, text], i) => {
    const y = 100 + i * 34;
    const blink = level === 'red' && Math.floor(timeS * 2.4) % 2 === 0;
    ctx.fillStyle = level === 'red' ? (blink ? 'rgba(200,40,30,0.92)' : 'rgba(120,24,20,0.9)') : 'rgba(150,96,20,0.92)';
    ctx.beginPath(); ctx.roundRect(W - 322, y, 308, 28, 7); ctx.fill();
    label(ctx, `⚠ ${text}`, W - 168, y + 19.5, 15, '#fff', 'center', '800');
  });

  // Speed + altitude tapes.
  tape(ctx, 14, H * 0.3, 190, s.speedKt, 10, 'SPEED', 'kt', stallSpeedKt(s));
  tape(ctx, W - 88, H * 0.3, 190, s.altFt, 200, 'ALT', 'ft', null);
  label(ctx, `${s.vsFpm >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(s.vsFpm))} fpm`, W - 51, H * 0.3 + 232, 13, s.vsFpm < -650 ? RED : CYAN, 'center', '700');

  // Bottom instrument panel: the eight systems, one glance.
  const py = H - 126;
  panel(ctx, 14, py, W - 28, 112, 14);
  const gy = py + 40, gr = 27;
  gauge(ctx, 86, gy, gr, s.fuelGal / s.fuelCap, 'FUEL gal', s.fuelGal.toFixed(0), s.fuelGal < s.fuelCap * 0.14);
  gauge(ctx, 196, gy, gr, (s.tempC - 40) / 240, 'ENG TEMP °C', `${Math.round(s.tempC)}`, s.tempC > 248);
  gauge(ctx, 306, gy, gr, s.oilPsi / 95, 'OIL psi', `${Math.round(s.oilPsi)}`, s.oilPsi > 0 && s.oilPsi < 36);
  gauge(ctx, 416, gy, gr, s.battery, 'BATTERY', `${Math.round(s.battery * 100)}%`, s.battery < 0.18);
  // Bars: icing, damage, throttle, cargo.
  const bx = 492, bw = 190;
  const bars = [
    ['ICING', s.icing, s.icing > 0.5 ? RED : '#bfe6ff', `${Math.round(s.icing * 100)}%`],
    ['AIRFRAME DMG', s.damage / 100, s.damage > 55 ? RED : AMBER, `${Math.round(s.damage)}%`],
    ['THROTTLE', s.throttle, GREEN, `${Math.round(s.throttle * 100)}%`],
    ['CARGO INTEG', s.cargoIntegrity, CYAN, `${Math.round(s.cargoIntegrity * 100)}%`],
  ];
  bars.forEach(([title, frac, color, val], i) => {
    const y = py + 20 + i * 24;
    label(ctx, title, bx, y + 9, 11, 'rgba(245,234,217,0.8)', 'left', '700');
    bar(ctx, bx + 104, y, bw - 60, frac, color);
    label(ctx, val, bx + bw + 52, y + 9, 12.5, INK, 'right', '700');
  });
  // Annunciators + phase.
  const ann = [
    ['COWL OPEN', s.cowlOpen, AMBER], ['DE-ICE ON', s.deiceOn, CYAN],
    ['GEAR DOWN', s.gearDown, GREEN], ['DIVERTED', s.diverted, AMBER],
  ];
  ann.forEach(([text, on, color], i) => {
    const x = 796 + (i % 2) * 150, y = py + 18 + Math.floor(i / 2) * 34;
    ctx.fillStyle = on ? color : 'rgba(245,234,217,0.13)';
    ctx.beginPath(); ctx.roundRect(x, y, 140, 27, 7); ctx.fill();
    label(ctx, text, x + 70, y + 18.5, 12.5, on ? '#1c1420' : 'rgba(245,234,217,0.45)', 'center', '800');
  });
  if (s.phase === 'roll' || s.phase === 'final') {
    const phaseTxt = s.phase === 'roll' ? 'TAKEOFF ROLL — W throttle, ↑ rotate at stall speed' : 'FINAL — gear down (G), ~stall×1.3 kt, flare gently';
    panel(ctx, W / 2 - 270, py - 46, 540, 36, 10);
    label(ctx, phaseTxt, W / 2, py - 22, 15, AMBER, 'center', '800');
  }
  label(ctx, '←→ bank · ↑↓ pitch · W/S throttle · F cowl · H ice · G gear · X divert · P pause',
    W - 26, py + 100, 12, 'rgba(245,234,217,0.75)', 'right', '600');
  ctx.restore();
}
