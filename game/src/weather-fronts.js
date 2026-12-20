// Weather fronts: where the front sits on the route, and what it does to the
// air around the aircraft right now. Pure functions of (sortie, flight state)
// so the divert decision, the HUD and the renderer all read the same sky.
import { FRONTS } from './data.js';

// The front band occupies the middle of the route; the decision point is
// just before it, close enough to see the wall, far enough to still divert.
export function frontBand(sortie) {
  return { start: sortie.distNm * 0.42, end: sortie.distNm * 0.78, decideAt: sortie.distNm * 0.38 };
}

// 0 outside the band, bell curve peaking mid-band, scaled by sortie intensity.
// Diverting skirts the edge: same sky, a third of the teeth.
export function frontIntensity(sortie, distNm, diverted) {
  const band = frontBand(sortie);
  if (distNm < band.start || distNm > band.end) return 0;
  const t = (distNm - band.start) / (band.end - band.start);
  const bell = Math.sin(t * Math.PI);
  return bell * sortie.frontI * (diverted ? 0.32 : 1);
}

export function frontOf(sortie) { return FRONTS[sortie.front]; }

// Sample the air at the aircraft. Returns every weather-driven input the
// flight model consumes; timeS drives gusts so they feel alive, not random.
export function sampleWeather(sortie, s) {
  const front = frontOf(sortie);
  const i = frontIntensity(sortie, s.distNm, s.diverted);
  const t = s.timeS;
  const gust = Math.sin(t * 0.9) * 0.5 + Math.sin(t * 2.7 + 1.3) * 0.35 + Math.sin(t * 6.1) * 0.15;
  const w = {
    front, intensity: i,
    crosswindKt: sortie.windKt * (0.6 + 0.4 * Math.sin(t * 0.23)),
    headwindKt: 4 + sortie.windKt * 0.25,
    visibilityM: 12000 - sortie.night * 3500,
    turbulence: 0.08,
    icingRate: 0, hail: 0, dust: 0, downdraftFpm: 0,
    oatC: 24 - s.altFt * 0.006 - sortie.night * 7,
  };
  if (i <= 0.01) return w;
  if (front.id === 'dust') {
    w.visibilityM = Math.max(350, w.visibilityM * (1 - 0.96 * i));
    w.crosswindKt += gust * 26 * i;
    w.headwindKt += 14 * i;
    w.turbulence += 0.55 * i;
    w.dust = i;
  } else if (front.id === 'cold') {
    w.oatC -= 26 * i;
    // Icing bites hardest in a band of altitude inside the shelf.
    const band = Math.max(0, 1 - Math.abs(s.altFt - 2600) / 1700);
    w.icingRate = i * band;
    w.visibilityM *= 1 - 0.55 * i;
    w.turbulence += 0.3 * i;
    w.downdraftFpm = 260 * i;
  } else if (front.id === 'hail') {
    w.hail = i;
    w.turbulence += 0.95 * i;
    w.crosswindKt += gust * 20 * i;
    w.downdraftFpm = 520 * i * (0.6 + 0.4 * Math.sin(t * 1.7));
    w.visibilityM *= 1 - 0.8 * i;
    w.oatC -= 10 * i;
  } else if (front.id === 'rotor') {
    w.crosswindKt += gust * 34 * i;
    w.turbulence += 0.8 * i;
    w.downdraftFpm = (Math.sin(t * 0.8) > 0 ? 780 : -420) * i; // sink, then lift
    w.oatC += Math.sin(t * 1.9) * 9 * i;
    w.visibilityM *= 1 - 0.35 * i;
  }
  return w;
}

// Fuel maths for the divert decision card: gallons to press on through the
// front (headwind + detour factor) vs gallons to the alternate strip.
export function divertMath(sortie, s, burnGalH, cruiseKt) {
  const toDestNm = Math.max(0, s.totalNm - s.distNm);
  const throughH = toDestNm / Math.max(40, cruiseKt - 12);
  const altH = sortie.altNm / Math.max(40, cruiseKt - 4);
  return {
    toDestNm, altNm: sortie.altNm,
    fuelThrough: burnGalH * throughH * 1.18,
    fuelAlt: burnGalH * altH,
    fuelAboard: s.fuelGal,
  };
}
