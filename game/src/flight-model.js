// Flight model: one aircraft, eight interlocking systems.
//   fuel <-> cargo weight <-> stall/climb/burn
//   throttle -> speed + engine heat -> oil pressure -> power
//   icing -> weight/drag/stall, fought with battery-hungry de-ice boots
//   crosswind + visibility (weather-fronts.js) -> navigation + divert call
//   damage -> drag, oil leak, sluggish controls, repair bill
// Distance and fuel burn run at TIME_SCALE so a 16 nm hop plays in ~2 minutes
// while the per-mile maths (and the divert fuel card) stay honest.
import { REFITS } from './data.js';
import { frontBand } from './weather-fronts.js';

export const TIME_SCALE = 4;
export const RIM_FT = 1950; // canyon rim: below this, the walls can bite

export function computeStats(aircraft, ownedRefitIds) {
  const st = { ...aircraft, cooling: 0, cargoShield: 0, oil: 0, dustShield: 0,
    nightVis: 0, navAid: 0, stability: 0, landingShield: 0, glide: 0,
    iceWarn: 0, forecast: 0, heat: 0, burnMul: 1 };
  for (const r of REFITS) {
    if (!ownedRefitIds.includes(r.id)) continue;
    for (const [k, v] of Object.entries(r.fx)) {
      if (k === 'burn') st.burnMul += v;
      else st[k] = (st[k] ?? 0) + v;
    }
  }
  st.toughness = Math.min(0.95, st.toughness);
  st.deice = Math.min(1.4, st.deice);
  return st;
}

function lcg(seed) { let x = seed >>> 0 || 1; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }

export function createFlight(sortie, aircraft, ownedRefitIds, seed = 1) {
  const stats = computeStats(aircraft, ownedRefitIds);
  const rnd = lcg(seed * 7919 + sortie.distNm * 131);
  const rings = [];
  for (let i = 0; i < sortie.rings; i++) {
    const frac = 0.14 + (0.68 * (i + 0.5)) / sortie.rings;
    rings.push({ atNm: sortie.distNm * frac, lat: (rnd() * 2 - 1) * 0.55,
      altFt: 1500 + rnd() * 1250, done: false, hit: false });
  }
  return {
    sortie, aircraft, stats, rings,
    phase: 'roll', // roll -> cruise -> final -> landed | crashed
    timeS: 0, distNm: 0, totalNm: sortie.distNm, diverted: false, decided: false,
    lateral: 0, altFt: 0, vsFpm: 0, speedKt: 0, throttle: 0, bank: 0, pitch: 0,
    headingDeg: 262 + (seed % 5) * 7,
    fuelGal: stats.fuelGal, fuelCap: stats.fuelGal,
    tempC: 62, oilPsi: 0, icing: 0, battery: 1,
    damage: 0, cargoKg: Math.min(sortie.cargoKg, stats.maxCargoKg),
    cargoIntegrity: 1, cargoJettisoned: false,
    gearDown: true, cowlOpen: false, deiceOn: false,
    ringsHit: 0, goArounds: 0, maxTempC: 62, maxIcing: 0, minFuelGal: stats.fuelGal,
    engineOut: false, touchdown: null, crashReason: null,
    warnings: [], log: [], shake: 0, scrapeCooldown: 0,
  };
}

export const weightKg = (s) => s.stats.emptyKg + s.cargoKg + s.fuelGal * 2.72;
export const maxWeightKg = (s) => s.stats.emptyKg + s.stats.maxCargoKg + s.fuelCap * 2.72;
export function stallSpeedKt(s) {
  return s.stats.stallKt * Math.sqrt(weightKg(s) / maxWeightKg(s)) + s.icing * 24;
}

function log(s, kind, text) { s.log.push({ t: s.timeS, kind, text }); }

// input: {bank:-1..1, pitch:-1..1, throttleDelta:-1..1}
// weather: sampleWeather() output. Returns event strings for audio/UI.
export function stepFlight(s, input, dt, w) {
  const events = [];
  if (s.phase === 'landed' || s.phase === 'crashed') return events;
  const st = s.stats;
  s.timeS += dt;
  s.scrapeCooldown = Math.max(0, s.scrapeCooldown - dt);

  // --- throttle, engine, fuel -------------------------------------------
  s.throttle = Math.max(0, Math.min(1, s.throttle + input.throttleDelta * dt * 0.55));
  const wasOut = s.engineOut;
  s.engineOut = s.fuelGal <= 0;
  if (s.engineOut && !wasOut) { log(s, 'engine', 'Fuel exhausted — engine quit. Glide or die.'); events.push('engine-out'); }
  const power = s.engineOut ? 0 : s.throttle * (s.oilPsi > 0 && s.oilPsi < 32 ? 0.72 : 1);
  if (!s.engineOut) {
    const burn = st.burnGalH * st.burnMul * (0.22 + s.throttle * s.throttle * 1.25)
      * (0.55 + weightKg(s) / maxWeightKg(s) * 0.6) * (1 + s.icing * 0.35);
    s.fuelGal = Math.max(0, s.fuelGal - (burn * 6 * TIME_SCALE * dt) / 3600); // burn scaled so fuel is a real decision
  }
  s.minFuelGal = Math.min(s.minFuelGal, s.fuelGal);

  // --- heat and oil ------------------------------------------------------
  const heatTarget = w.oatC + 42 + power * 238 * (1 + st.heat)
    * (1 - 0.34 * st.cooling) * (s.cowlOpen ? 0.86 : 1) - Math.max(0, s.speedKt - 90) * 0.16;
  s.tempC += (heatTarget - s.tempC) * Math.min(1, dt * 0.055);
  s.maxTempC = Math.max(s.maxTempC, s.tempC);
  s.oilPsi = s.engineOut && s.speedKt < 30 ? 0
    : Math.max(0, Math.min(95, 80 - Math.max(0, s.tempC - 212) * 0.62
      - s.damage * 0.34 + st.oil * 20 - (s.engineOut ? 34 : 0)));
  if (s.tempC > 262) {
    s.damage = Math.min(100, s.damage + dt * 0.55);
    if (!s._hotLogged) { s._hotLogged = true; log(s, 'heat', `Cylinder heads hit ${Math.round(s.tempC)}°C — past redline.`); events.push('overtemp'); }
  }
  if (s.oilPsi > 0 && s.oilPsi < 32 && !s._oilLogged) {
    s._oilLogged = true; log(s, 'oil', 'Oil pressure sagging — engine running rough, power fading.'); events.push('oil-low');
  }

  // --- icing and battery -------------------------------------------------
  if (w.icingRate > 0) s.icing = Math.min(1, s.icing + w.icingRate * dt * 0.038);
  if (w.oatC > 9) s.icing = Math.max(0, s.icing - dt * 0.022);
  const batteryCap = Math.max(0.3, st.battery);
  if (s.deiceOn && s.battery > 0.02) {
    const strength = st.deice * (s.battery < 0.18 ? 0.45 : 1);
    s.icing = Math.max(0, s.icing - dt * 0.085 * strength);
    s.battery = Math.max(0, s.battery - (dt * 0.03) / batteryCap);
  }
  if (!s.engineOut && s.throttle > 0.28) s.battery = Math.min(1, s.battery + (dt * 0.011) / batteryCap);
  if (s.sortie.night > 0.55) s.battery = Math.max(0, s.battery - (dt * 0.0022) / batteryCap);
  s.maxIcing = Math.max(s.maxIcing, s.icing);
  if (s.icing > 0.55 && !s._iceLogged) {
    s._iceLogged = true; log(s, 'ice', 'Heavy icing: wings rough, stall speed climbing.'); events.push('icing');
  }

  // --- speed, climb, stall ----------------------------------------------
  const stall = stallSpeedKt(s);
  const drag = 1 - s.icing * 0.22 - (s.damage / 100) * 0.18 - (s.gearDown ? 0.045 : 0) - (s.cowlOpen ? 0.03 : 0);
  s.bank += (input.bank * 0.92 - s.bank) * Math.min(1, dt * (3.2 - s.damage / 60));
  s.pitch += (input.pitch - s.pitch) * Math.min(1, dt * 3.2);
  const climbCap = st.climbFpm * (0.35 + power * 0.85) * (maxWeightKg(s) / weightKg(s)) * (1 - s.icing * 0.4);
  let vsTarget = s.pitch * (s.pitch > 0 ? climbCap : 1350);
  if (s.engineOut) vsTarget = Math.min(vsTarget, -(420 - st.glide * 170) + Math.max(0, s.speedKt - stall) * 6);
  if (s.phase !== 'roll' && s.speedKt < stall) vsTarget -= (stall - s.speedKt) * 46; // stall sink
  vsTarget -= w.downdraftFpm;
  s.vsFpm += (vsTarget - s.vsFpm) * Math.min(1, dt * 1.7);

  let speedTarget = power * st.cruiseKt * 1.28 * drag - s.vsFpm * 0.021;
  if (s.phase === 'roll') speedTarget = power * st.cruiseKt * 1.1;
  s.speedKt += (speedTarget - s.speedKt) * Math.min(1, dt * (s.phase === 'roll' ? 0.32 : 0.42));
  if (s.speedKt > st.cruiseKt * 1.34) s.damage = Math.min(100, s.damage + dt * 0.8);

  // --- position ----------------------------------------------------------
  const groundKt = Math.max(0, s.speedKt - w.headwindKt);
  s.distNm += (groundKt * TIME_SCALE * dt) / 3600;
  const latRate = Math.sin(s.bank) * 0.34 * (s.speedKt / 110)
    + (w.crosswindKt / Math.max(45, s.speedKt)) * 0.055 * (1 - st.stability * 0.55);
  if (s.phase !== 'roll') s.lateral += latRate * dt;
  s.lateral = Math.max(-1.18, Math.min(1.18, s.lateral));
  s.headingDeg = 262 + Math.sin(s.bank) * 24 + w.crosswindKt * 0.22;

  if (s.phase === 'roll') {
    s.altFt = 0; s.vsFpm = 0;
    if (s.speedKt > stall * 0.96 && input.pitch > 0.25) {
      s.phase = 'cruise'; s.altFt = 6; log(s, 'flight', 'Rotated and climbing out of the canyon strip.');
      events.push('takeoff');
    } else if (s.distNm > 1.6) { // rolled off the end still on the ground
      s.phase = 'crashed'; s.crashReason = 'Ran off the end of the strip without rotating.';
      events.push('crash');
    }
  } else {
    s.altFt += (s.vsFpm * TIME_SCALE * dt) / 60; // altitude shares the route time compression
    if (s.altFt > 6500) { s.altFt = 6500; s.vsFpm = Math.min(s.vsFpm, 0); }
  }

  // Canyon walls below the rim.
  if (s.phase !== 'roll' && Math.abs(s.lateral) > 0.96 && s.altFt < RIM_FT && s.altFt > 40) {
    if (s.scrapeCooldown <= 0) {
      s.damage = Math.min(100, s.damage + 4.5 * (1 - st.toughness * 0.7));
      s.scrapeCooldown = 1.4;
      log(s, 'terrain', 'Wingtip scraped the canyon wall.');
      events.push('scrape');
    }
    s.lateral = Math.sign(s.lateral) * 0.94;
    s.shake = Math.max(s.shake, 0.7);
  }

  // Front damage + cargo shaking.
  if (w.hail > 0) s.damage = Math.min(100, s.damage + w.hail * dt * 0.55 * (1 - st.toughness * 0.75));
  if (w.dust > 0) s.damage = Math.min(100, s.damage + w.dust * dt * 0.18 * (1 - st.dustShield));
  const shakeLoad = w.turbulence * (0.5 + Math.abs(s.bank)) * s.sortie.fragility;
  s.cargoIntegrity = Math.max(0, s.cargoIntegrity - shakeLoad * dt * 0.008 * (1 - st.cargoShield));
  s.shake = Math.max(w.turbulence * 0.55, s.shake - dt * 1.6);

  // Rings.
  for (const ring of s.rings) {
    if (ring.done || s.distNm < ring.atNm) continue;
    ring.done = true;
    ring.hit = Math.abs(s.lateral - ring.lat) < 0.45 && Math.abs(s.altFt - ring.altFt) < 700;
    if (ring.hit) { s.ringsHit++; events.push('ring'); }
    else { log(s, 'nav', `Missed a navigation ring at ${ring.atNm.toFixed(1)} nm.`); events.push('ring-miss'); }
  }

  // Phases: final approach, go-around, touchdown, crash.
  const remaining = s.totalNm - s.distNm;
  if (s.phase === 'cruise' && remaining < 1.8) { s.phase = 'final'; log(s, 'flight', 'On final. Gear, speed, sink — land it like you mean it.'); events.push('final'); }
  if ((s.phase === 'final' || s.phase === 'cruise') && remaining < -1.6 && s.altFt > 300) {
    s.distNm = s.totalNm - 2.4; s.phase = 'cruise'; s.goArounds++;
    log(s, 'flight', 'Overshot the strip — going around, burning fuel you may not have.');
    events.push('goaround');
  }
  if (s.phase !== 'roll' && s.altFt <= 3) {
    s.altFt = 0;
    s.touchdown = { speedKt: s.speedKt, sinkFpm: s.vsFpm, lateral: s.lateral,
      gearDown: s.gearDown, cargoIntegrity: s.cargoIntegrity, fuelGal: s.fuelGal,
      damage: s.damage, diverted: s.diverted, stallKt: stall,
      strip: remaining < 1.9 && remaining > -2.4 ? (s.diverted ? 'alternate' : 'destination') : 'canyon' };
    const lethal = s.vsFpm < -1450 || s.speedKt > st.cruiseKt * 1.25;
    if (lethal) {
      s.phase = 'crashed';
      s.crashReason = s.vsFpm < -1450 ? 'Struck the ground in a steep descent.' : 'Touched down far too fast and cartwheeled.';
      events.push('crash');
    } else {
      s.phase = 'landed'; events.push('touchdown');
    }
  }
  if (s.damage >= 100 && s.phase !== 'crashed') {
    s.phase = 'crashed'; s.crashReason = 'The airframe gave up — cumulative damage tore it apart.';
    events.push('crash');
  }

  // Warnings for the annunciator panel (brightest first).
  const warn = [];
  const iceAt = st.iceWarn ? 0.18 : 0.38;
  if (s.phase !== 'roll' && s.speedKt < stall + 4 && s.altFt > 30) warn.push(['red', 'STALL']);
  if (s.tempC > 248) warn.push(['red', 'ENG TEMP']);
  if (s.oilPsi > 0 && s.oilPsi < 36) warn.push(['red', 'OIL PRESS']);
  if (s.engineOut) warn.push(['red', 'ENGINE OUT']);
  if (s.icing > iceAt) warn.push(['amber', s.icing > 0.6 ? 'ICE — HEAVY' : 'ICING']);
  if (s.fuelGal < s.fuelCap * 0.16) warn.push(['amber', 'LOW FUEL']);
  if (s.battery < 0.2) warn.push(['amber', 'BATTERY']);
  if (w.visibilityM < 1600) warn.push(['amber', 'LOW VIS']);
  if (Math.abs(w.crosswindKt) > 20) warn.push(['amber', 'XWIND']);
  if (s.phase === 'final' && !s.gearDown) warn.push(['red', 'GEAR UP']);
  if (s.damage > 55) warn.push(['amber', 'AIRFRAME']);
  const remNm = s.totalNm - s.distNm;
  if ((s.phase === 'cruise' || s.phase === 'final') && remNm < 5.5 && remNm > 0.4 && s.altFt > remNm * 380 + 450)
    warn.push(['amber', 'DESCEND FOR STRIP']);
  s.warnings = warn;
  return events;
}

// The decision point: main.js pauses here for push-through vs divert.
export function atDecisionPoint(s) {
  return !s.decided && s.phase === 'cruise' && s.distNm >= frontBand(s.sortie).decideAt;
}

export function applyDivert(s) {
  s.diverted = true; s.decided = true;
  s.totalNm = s.distNm + s.sortie.altNm;
  // Rings past the decision point belong to the old route.
  for (const r of s.rings) if (!r.done && r.atNm > s.distNm) { r.done = true; r.hit = false; }
  log(s, 'decision', 'Diverted to the alternate strip — skirting the front, half pay, whole airplane.');
}

export function applyPushThrough(s) {
  s.decided = true;
  log(s, 'decision', 'Pushed through the front. The clinic is waiting; so is the weather.');
}

export function jettisonCargo(s) {
  if (s.cargoKg <= 0 || s.phase === 'roll') return false;
  log(s, 'decision', `Jettisoned ${Math.round(s.cargoKg)} kg of cargo to stay airborne.`);
  s.cargoKg = 0; s.cargoJettisoned = true; s.cargoIntegrity = 0;
  return true;
}
