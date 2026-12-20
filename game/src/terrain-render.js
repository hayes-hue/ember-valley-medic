// Terrain render: chase-camera desert canyon at dusk. Layered mesas, strata
// walls converging on a vanishing point that moves with bank and lateral
// offset, a river ribbon on the floor, navigation rings, the destination
// strip, weather murk — and the aircraft herself, banking in the middle.
import { frontBand } from './weather-fronts.js';

const rnd = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const lerp = (a, b, t) => a + (b - a) * t;
function mix(c1, c2, t) {
  return `rgb(${c1.map((v, i) => Math.round(lerp(v, c2[i], t))).join(',')})`;
}

export function drawScene(ctx, W, H, s, w, timeS) {
  const night = Math.min(1, s.sortie.night + s.distNm / Math.max(1, s.totalNm) * 0.25);
  const shakeX = (rnd(Math.floor(timeS * 24)) - 0.5) * s.shake * 14;
  const shakeY = (rnd(Math.floor(timeS * 24) + 50) - 0.5) * s.shake * 11;
  ctx.save();
  ctx.translate(shakeX, shakeY);

  // Sky: ember horizon cooling to indigo as night takes the canyon.
  const horizonY = H * 0.46 + s.pitch * H * 0.045 - Math.min(60, s.altFt * 0.008);
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY * 1.25);
  sky.addColorStop(0, mix([58, 44, 92], [8, 10, 34], night));
  sky.addColorStop(0.55, mix([166, 74, 74], [30, 26, 64], night));
  sky.addColorStop(1, mix([244, 141, 74], [74, 44, 66], night));
  ctx.fillStyle = sky; ctx.fillRect(-20, -20, W + 40, horizonY + 30);
  // Stars + moon as night deepens; sun disc sinking left.
  if (night > 0.25) {
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 130; i++) {
      ctx.globalAlpha = (night - 0.25) * (0.35 + rnd(i) * 0.65);
      ctx.fillRect(rnd(i + 900) * W, rnd(i + 400) * horizonY * 0.85, 1.8, 1.8);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#e9ecf5';
    ctx.beginPath(); ctx.arc(W * 0.7, H * 0.11, 19, 0, 7); ctx.fill();
    ctx.fillStyle = mix([58, 44, 92], [8, 10, 34], night);
    ctx.beginPath(); ctx.arc(W * 0.7 + 9, H * 0.11 - 5, 16, 0, 7); ctx.fill();
  }
  if (night < 0.92) {
    const sunY = horizonY - H * 0.16 * (1 - night);
    const glow = ctx.createRadialGradient(W * 0.24, sunY, 4, W * 0.24, sunY, H * 0.42);
    glow.addColorStop(0, `rgba(255,196,110,${0.85 * (1 - night)})`);
    glow.addColorStop(1, 'rgba(255,140,60,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, horizonY + 4);
    ctx.fillStyle = mix([255, 214, 140], [200, 110, 80], night);
    ctx.beginPath(); ctx.arc(W * 0.24, sunY, 26, 0, 7); ctx.fill();
  }

  // Mesa layers, parallax with distance flown and lateral drift.
  const mesaCols = [[122, 62, 66], [96, 48, 58], [70, 36, 50]];
  for (let layer = 0; layer < 3; layer++) {
    const base = horizonY + layer * H * 0.012;
    const amp = H * (0.1 - layer * 0.022);
    const off = s.distNm * (14 + layer * 26) + s.lateral * (30 + layer * 44);
    ctx.fillStyle = mix(mesaCols[layer], [16, 14, 34], night * 0.75);
    ctx.beginPath(); ctx.moveTo(-20, base + 4);
    for (let x = -20; x <= W + 20; x += 26) {
      const n = Math.floor((x + off) / 130);
      const mesaH = amp * (0.35 + rnd(n * 3 + layer * 77) * 0.85);
      const flat = rnd(n + layer * 31) > 0.42;
      ctx.lineTo(x, base - (flat ? mesaH : mesaH * (0.4 + 0.6 * Math.abs(Math.sin((x + off) * 0.02)))));
    }
    ctx.lineTo(W + 20, base + 4); ctx.closePath(); ctx.fill();
  }

  // Canyon: walls converge on the vanishing point; floor with a river.
  const vx = W / 2 - s.lateral * W * 0.16 - Math.sin(s.bank) * W * 0.05;
  const vy = horizonY + H * 0.035;
  const floorY = H * 1.02;
  const wallCol = (t) => mix([168, 88, 58], [34, 24, 44], Math.min(1, night * 0.72 + t * 0.12));
  for (const side of [-1, 1]) {
    const rimX = vx + side * W * 0.34, baseX = W / 2 + side * W * 0.86;
    ctx.fillStyle = wallCol(side < 0 ? 0.42 : 0.08);
    ctx.beginPath();
    ctx.moveTo(rimX, vy); ctx.lineTo(baseX, floorY); ctx.lineTo(W / 2 + side * W * 0.3, floorY);
    ctx.lineTo(vx + side * W * 0.1, vy + H * 0.02); ctx.closePath(); ctx.fill();
    // Strata bands sliding past as you fly.
    for (let i = 0; i < 7; i++) {
      const t = ((i / 7) + (s.distNm * 0.55) % (1 / 7)) % 1;
      const y = lerp(vy, floorY, t * t);
      const x1 = lerp(vx + side * W * 0.1, W / 2 + side * W * 0.3, t);
      const x2 = lerp(rimX, baseX, t);
      ctx.strokeStyle = i % 2 ? 'rgba(255,190,130,0.34)' : 'rgba(40,16,20,0.45)';
      ctx.lineWidth = 1 + t * 7;
      ctx.beginPath(); ctx.moveTo(x1, y); ctx.lineTo(x2, y + H * 0.02 * t); ctx.stroke();
    }
    // Rim highlight catching the last light.
    ctx.strokeStyle = `rgba(255,170,100,${0.55 * (1 - night)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(rimX, vy); ctx.lineTo(baseX, floorY); ctx.stroke();
  }
  // Floor.
  const floorGrad = ctx.createLinearGradient(0, vy, 0, floorY);
  floorGrad.addColorStop(0, mix([150, 84, 58], [26, 20, 40], night * 0.75));
  floorGrad.addColorStop(1, mix([112, 60, 46], [16, 13, 30], night * 0.8));
  ctx.fillStyle = floorGrad;
  ctx.beginPath();
  ctx.moveTo(vx - W * 0.1, vy + H * 0.02); ctx.lineTo(vx + W * 0.1, vy + H * 0.02);
  ctx.lineTo(W / 2 + W * 0.3, floorY); ctx.lineTo(W / 2 - W * 0.3, floorY);
  ctx.closePath(); ctx.fill();
  // River ribbon glinting.
  ctx.fillStyle = `rgba(120,190,225,${0.42 - night * 0.16})`;
  for (let i = 0; i < 72; i++) {
    const t = i / 72, y = lerp(vy + H * 0.03, floorY, t * t);
    const cx = lerp(vx, W / 2 - s.lateral * W * 0.1 + W * 0.1, t) + Math.sin(s.distNm * 2 + t * 9) * W * 0.05 * t;
    ctx.beginPath(); ctx.ellipse(cx, y, 2 + t * 34, 1 + t * 4, 0, 0, 7); ctx.fill();
  }
  // Clinic / ranch lights twinkling on the floor as night falls.
  if (night > 0.3) {
    for (let i = 0; i < 34; i++) {
      const t = rnd(i + Math.floor(s.distNm * 2) * 7);
      const y = lerp(vy + H * 0.04, H * 0.94, t * t);
      const x = lerp(vx, W / 2, t) + (rnd(i + 300) - 0.5) * W * 0.42 * t;
      ctx.fillStyle = `rgba(255,205,120,${(night - 0.3) * (0.5 + rnd(i + 60) * 0.5)})`;
      ctx.fillRect(x, y, 2.4, 2.4);
    }
  }

  drawFrontWall(ctx, W, H, s, w, vx, vy, night);
  drawRunway(ctx, W, H, s, vx, vy, night);
  drawRings(ctx, W, H, s, vx, vy);
  drawWeatherParticles(ctx, W, H, s, w, timeS);

  // Visibility murk: the lower the vis, the thicker the soup.
  const murk = Math.max(0, Math.min(0.82, 1 - w.visibilityM / 9000));
  if (murk > 0.03) {
    const col = w.dust > 0.1 ? '196,140,84' : w.hail > 0.1 ? '110,116,140' : '150,160,190';
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `rgba(${col},${murk * 0.55})`);
    g.addColorStop(0.55, `rgba(${col},${murk})`);
    g.addColorStop(1, `rgba(${col},${murk * 0.35})`);
    ctx.fillStyle = g; ctx.fillRect(-20, -20, W + 40, H + 40);
  }
  ctx.restore();
  drawPlane(ctx, W, H, s, timeS);
}

function drawFrontWall(ctx, W, H, s, w, vx, vy, night) {
  const band = frontBand(s.sortie);
  const ahead = band.start - s.distNm;
  const inside = w.intensity > 0.02;
  if (!inside && (ahead < 0 || ahead > 3.2)) return;
  const closeness = inside ? 1 : 1 - ahead / 3.2;
  const cols = { dust: '214,150,84', cold: '190,205,235', hail: '84,92,120', rotor: '170,130,110' };
  const col = cols[w.front.id] || '180,160,140';
  const top = vy - H * (0.1 + closeness * 0.34);
  const g = ctx.createLinearGradient(0, top, 0, vy + H * 0.1);
  g.addColorStop(0, `rgba(${col},0)`);
  g.addColorStop(0.75, `rgba(${col},${0.25 + closeness * 0.5})`);
  g.addColorStop(1, `rgba(${col},${0.4 + closeness * 0.5})`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(vx - W * 0.62, vy + H * 0.08);
  for (let i = 0; i <= 10; i++) {
    const x = vx - W * 0.62 + (W * 1.24 * i) / 10;
    ctx.lineTo(x, top + Math.sin(i * 2.1 + s.timeS * 0.4) * H * 0.03);
  }
  ctx.lineTo(vx + W * 0.62, vy + H * 0.08); ctx.closePath(); ctx.fill();
  if (w.front.id === 'hail') { // lightning flicker inside the cell
    if (rnd(Math.floor(s.timeS * 3)) > 0.86) {
      ctx.fillStyle = 'rgba(230,235,255,0.35)';
      ctx.beginPath(); ctx.arc(vx + W * 0.18, top + H * 0.14, H * 0.16, 0, 7); ctx.fill();
    }
  }
}

function drawRunway(ctx, W, H, s, vx, vy, night) {
  const remaining = s.totalNm - s.distNm;
  const onGroundStrip = s.phase === 'roll' || (s.altFt < 60 && s.distNm < 1.2);
  if (!onGroundStrip && remaining > 2.6) return;
  const k = onGroundStrip ? 1.5 : Math.min(1.6, 1 / (remaining * 1.15 + 0.22));
  const cx = W / 2 - s.lateral * W * 0.34 * k + (vx - W / 2) * (1 - k * 0.4);
  const nearW = W * (s.diverted ? 0.17 : 0.23) * k;
  const farW = nearW * 0.16;
  const farY = onGroundStrip ? vy + H * 0.06 : vy + H * 0.1 - Math.min(50, s.altFt * 0.03);
  const nearY = H * 1.0;
  ctx.fillStyle = mix([52, 46, 52], [14, 14, 24], night * 0.7);
  ctx.beginPath();
  ctx.moveTo(cx - farW, farY); ctx.lineTo(cx + farW, farY);
  ctx.lineTo(cx + nearW, nearY); ctx.lineTo(cx - nearW, nearY);
  ctx.closePath(); ctx.fill();
  // Edge + threshold lights, brighter at night and with the light array.
  const lightBoost = 0.55 + night * 0.6 + s.stats.nightVis * 0.3;
  for (let i = 0; i <= 9; i++) {
    const t = i / 9, y = lerp(farY, nearY, t * t * 0.92 + t * 0.08);
    const half = lerp(farW, nearW, t);
    ctx.fillStyle = s.diverted ? `rgba(255,180,80,${lightBoost})` : `rgba(190,230,255,${lightBoost})`;
    const r = 1.6 + t * 4.5;
    ctx.beginPath(); ctx.arc(cx - half, y, r, 0, 7); ctx.arc(cx + half, y, r, 0, 7); ctx.fill();
    if (i % 2 === 0) { // centreline dashes
      ctx.fillStyle = `rgba(240,240,230,${0.35 + night * 0.3})`;
      ctx.fillRect(cx - 2 - t * 3, y, 4 + t * 6, 3 + t * 13);
    }
  }
  // PAPI: two red two white means you are on the glide.
  if (!onGroundStrip && remaining < 1.8) {
    const idealAlt = remaining * 380;
    const err = s.altFt - idealAlt;
    const reds = err > 260 ? 0 : err > 90 ? 1 : err > -90 ? 2 : err > -260 ? 3 : 4;
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i < reds ? '#ff4444' : '#ffffff';
      ctx.beginPath(); ctx.arc(cx - farW - 26 + i * 13, farY + 6, 4.5, 0, 7); ctx.fill();
    }
  }
}

function drawRings(ctx, W, H, s, vx, vy) {
  const planeY = H * 0.6;
  for (const ring of s.rings) {
    const dz = ring.atNm - s.distNm;
    if (ring.done || dz < -0.05 || dz > 2.4) continue;
    const k = Math.min(1.7, 1 / (dz * 2.1 + 0.3));
    const x = W / 2 + (ring.lat - s.lateral) * W * 0.4 * k + (vx - W / 2) * (1 - k * 0.5);
    const y = planeY + (s.altFt - ring.altFt) / 950 * H * 0.34 * k - H * 0.06 * (1 - k);
    const r = H * 0.155 * k;
    const aligned = Math.abs(s.lateral - ring.lat) < 0.45 && Math.abs(s.altFt - ring.altFt) < 700;
    ctx.strokeStyle = aligned ? 'rgba(120,255,170,0.95)' : 'rgba(255,205,90,0.9)';
    ctx.lineWidth = 2 + k * 4;
    ctx.beginPath(); ctx.ellipse(x, y, r * 0.82, r, 0, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(x, y, r * 0.68, r * 0.84, 0, 0, 7); ctx.stroke();
    // Corner beacons.
    ctx.fillStyle = aligned ? '#7dffb0' : '#ffcd5a';
    for (const a of [0.6, 2.5, 3.7, 5.6]) {
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.82, y + Math.sin(a) * r, 2.6 + k * 2, 0, 7); ctx.fill();
    }
  }
}

function drawWeatherParticles(ctx, W, H, s, w, timeS) {
  const speed = 0.4 + s.speedKt / 130;
  if (w.dust > 0.05) {
    ctx.strokeStyle = `rgba(232,180,110,${0.35 * w.dust + 0.1})`; ctx.lineWidth = 2;
    for (let i = 0; i < 70; i++) {
      const px = ((rnd(i + 11) + timeS * speed * (0.6 + rnd(i))) % 1) * W;
      const py = rnd(i + 71) * H;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 26 - rnd(i) * 40, py + (rnd(i + 3) - 0.5) * 8); ctx.stroke();
    }
  }
  if (w.hail > 0.05) {
    ctx.strokeStyle = `rgba(220,232,255,${0.5 * w.hail})`; ctx.lineWidth = 2.2;
    for (let i = 0; i < 90; i++) {
      const px = rnd(i + 21) * W;
      const py = ((rnd(i + 91) + timeS * speed * 1.7) % 1) * H;
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - 7, py + 20); ctx.stroke();
    }
  }
  if (w.icingRate > 0.05) { // snow / ice crystals streaming past
    ctx.fillStyle = `rgba(240,248,255,${0.65 * w.icingRate})`;
    for (let i = 0; i < 80; i++) {
      const px = ((rnd(i + 31) + timeS * speed * 0.5) % 1) * W;
      const py = ((rnd(i + 51) + timeS * 0.22) % 1) * H;
      ctx.fillRect(px, py, 2.6, 2.6);
    }
  }
}

// The aircraft, from behind and slightly above: bank, gear, ice, smoke,
// nav lights, cargo pod. This is the cover-shot hero — keep her readable.
export function drawPlane(ctx, W, H, s, timeS, cx = W / 2, cy = H * 0.6, scale = 1) {
  const a = s.aircraft;
  const bob = Math.sin(timeS * 2.1) * 3 + s.shake * (rnd(Math.floor(timeS * 20)) - 0.5) * 9;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.rotate(s.bank * 0.82);
  ctx.scale(scale, scale);
  const span = Math.min(W * 0.35, 452);

  // Smoke / vapour trail when hurt or overheating.
  if (s.damage > 42 || s.tempC > 255) {
    for (let i = 1; i <= 7; i++) {
      ctx.fillStyle = `rgba(60,55,60,${0.16 - i * 0.016})`;
      ctx.beginPath(); ctx.arc(-i * 9, 14 + i * 7, 9 + i * 5, 0, 7); ctx.fill();
    }
  }
  // Landing-light cone at night.
  if (s.sortie.night > 0.62 && s.phase !== 'roll') {
    const cone = ctx.createLinearGradient(0, 0, 0, -H * 0.3);
    cone.addColorStop(0, `rgba(255,240,190,${0.1 + s.stats.nightVis * 0.08})`);
    cone.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = cone;
    ctx.beginPath(); ctx.moveTo(-span * 0.3, 0); ctx.lineTo(span * 0.3, 0);
    ctx.lineTo(span * 0.09, -H * 0.3); ctx.lineTo(-span * 0.09, -H * 0.3);
    ctx.closePath(); ctx.fill();
  }
  // Main wing.
  const wingGrad = ctx.createLinearGradient(-span / 2, 0, span / 2, 0);
  wingGrad.addColorStop(0, a.accent); wingGrad.addColorStop(0.18, a.paint);
  wingGrad.addColorStop(0.5, a.paint); wingGrad.addColorStop(0.82, a.paint);
  wingGrad.addColorStop(1, a.accent);
  ctx.fillStyle = wingGrad;
  ctx.beginPath();
  ctx.moveTo(-span / 2, 8); ctx.quadraticCurveTo(-span * 0.22, -22, 0, -18);
  ctx.quadraticCurveTo(span * 0.22, -22, span / 2, 8);
  ctx.quadraticCurveTo(span * 0.22, 17, 0, 16);
  ctx.quadraticCurveTo(-span * 0.22, 17, -span / 2, 8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,12,16,0.55)'; ctx.lineWidth = 2; ctx.stroke();
  // Aileron lines + flap tracks.
  ctx.strokeStyle = 'rgba(20,12,16,0.35)'; ctx.lineWidth = 1.6;
  for (const f of [-0.38, -0.2, 0.2, 0.38]) {
    ctx.beginPath(); ctx.moveTo(span * f, -8); ctx.lineTo(span * f, 10); ctx.stroke();
  }
  // Ice glittering on the leading edge.
  if (s.icing > 0.08) {
    ctx.fillStyle = `rgba(240,250,255,${0.35 + s.icing * 0.6})`;
    for (let i = 0; i < 46; i++) {
      const x = (rnd(i + 7) - 0.5) * span * 0.96;
      ctx.fillRect(x, -13 + Math.abs(x) / span * 16 + rnd(i) * 4, 3.4, 2.6);
    }
  }
  // Struts.
  ctx.strokeStyle = a.accent; ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(side * 16, 34); ctx.lineTo(side * span * 0.3, 2); ctx.stroke();
  }
  // Fuselage.
  const body = ctx.createLinearGradient(0, -34, 0, 52);
  body.addColorStop(0, a.paint); body.addColorStop(0.75, a.paint); body.addColorStop(1, a.accent);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 10, 40, 54, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(20,12,16,0.5)'; ctx.lineWidth = 2; ctx.stroke();
  // Canopy glass catching the dusk.
  const glass = ctx.createLinearGradient(0, -36, 0, 2);
  glass.addColorStop(0, '#ffd9a0'); glass.addColorStop(0.5, '#7a5a8c'); glass.addColorStop(1, '#2c2a4a');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -18, 27, 24, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(-6, -22, 10, 7, -0.5, 0, 7); ctx.stroke();
  // Red-cross medical roundel on the fuselage.
  ctx.fillStyle = '#f4f1ea';
  ctx.beginPath(); ctx.arc(0, 20, 13, 0, 7); ctx.fill();
  ctx.fillStyle = '#c93b3b';
  ctx.fillRect(-3, 11, 6, 18); ctx.fillRect(-9, 17, 18, 6);
  // Cargo pod under the belly (gone if jettisoned).
  if (s.cargoKg > 0) {
    ctx.fillStyle = a.accent;
    ctx.beginPath(); ctx.ellipse(0, 50, 27, 13, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center';
    ctx.fillText('MED', 0, 54);
  }
  // Tail: fin + stabilizer.
  ctx.fillStyle = a.accent;
  ctx.beginPath();
  ctx.moveTo(-6, -34); ctx.lineTo(6, -34); ctx.lineTo(10, -78); ctx.quadraticCurveTo(0, -86, -10, -78);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = a.paint;
  ctx.beginPath();
  ctx.moveTo(-span * 0.18, -52); ctx.quadraticCurveTo(0, -62, span * 0.18, -52);
  ctx.quadraticCurveTo(0, -44, -span * 0.18, -52); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,12,16,0.4)'; ctx.stroke();
  // Gear legs + wheels.
  if (s.gearDown) {
    ctx.strokeStyle = '#2b2b33'; ctx.lineWidth = 5;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 20, 38); ctx.lineTo(side * 34, 66); ctx.stroke();
      ctx.fillStyle = '#17171c';
      ctx.beginPath(); ctx.ellipse(side * 36, 72, 9, 13, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#8a8f9a';
      ctx.beginPath(); ctx.arc(side * 36, 72, 4, 0, 7); ctx.fill();
    }
  }
  // Prop blur peeking over the nose.
  if (!s.engineOut && s.throttle > 0.04) {
    ctx.strokeStyle = `rgba(30,26,34,${0.16 + s.throttle * 0.2})`;
    ctx.lineWidth = 7;
    ctx.beginPath(); ctx.ellipse(0, -48, 46, 11, 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
  }
  // Nav lights: red left, green right, white strobe blinking.
  const blink = Math.floor(timeS * 1.4) % 2 === 0;
  ctx.fillStyle = '#ff3b30'; ctx.beginPath(); ctx.arc(-span / 2, 4, 5, 0, 7); ctx.fill();
  ctx.fillStyle = '#2ee66b'; ctx.beginPath(); ctx.arc(span / 2, 4, 5, 0, 7); ctx.fill();
  if (blink) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -82, 4, 0, 7); ctx.fill(); }
  ctx.restore();
}
