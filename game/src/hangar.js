// Hangar: the persistent career — credits, owned aircraft and refits,
// feats earned, clean-run streak. Saved to localStorage when available;
// in shot mode a seeded career is staged instead so screenshots are honest
// pictures of a mid-career hangar, not a fresh install.
import { AIRCRAFT, FEATS, REFITS, SORTIES } from './data.js';

const KEY = 'ember-valley-medic-v1';

export function freshCareer() {
  return { credits: 650, aircraft: ['kestrel'], refits: [], feats: [],
    sortiesDone: [], deliveries: 0, cleanStreak: 0, selSortie: 0, selAircraft: 0 };
}

export function loadCareer() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return freshCareer();
    return { ...freshCareer(), ...JSON.parse(raw) };
  } catch { return freshCareer(); }
}

export function saveCareer(c) {
  try { window.localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* private mode */ }
}

// A believable mid-career state for screenshots and first impressions.
export function stagedCareer() {
  const c = freshCareer();
  c.credits = 2840;
  c.aircraft = ['kestrel', 'mule'];
  c.refits = ['auxtank', 'cowlscoop', 'padding', 'battery', 'lights', 'vortex'];
  c.feats = ['first', 'greaser', 'divert', 'rings', 'fragile', 'refit'];
  c.sortiesDone = [0, 1, 2, 3, 4];
  c.deliveries = 6; c.cleanStreak = 4;
  c.selSortie = 5; c.selAircraft = 1;
  return c;
}

export function buyAircraft(c, i) {
  const a = AIRCRAFT[i];
  if (c.aircraft.includes(a.id) || c.credits < a.cost) return false;
  c.credits -= a.cost; c.aircraft.push(a.id); return true;
}

export function buyRefit(c, i) {
  const r = REFITS[i];
  if (c.refits.includes(r.id) || c.credits < r.cost) return false;
  c.credits -= r.cost; c.refits.push(r.id); return true;
}

// Check every feat against the finished flight; returns newly earned feats.
export function awardFeats(c, s, grade, settle) {
  const earned = [];
  const has = (id) => c.feats.includes(id);
  const give = (id, cond) => { if (cond && !has(id)) { c.feats.push(id); earned.push(FEATS.find((f) => f.id === id)); } };
  const landed = s.phase === 'landed';
  const delivered = settle && settle.delivered;
  give('first', delivered);
  give('greaser', landed && grade && grade.score >= 82);
  give('butter', landed && grade && grade.score >= 92);
  give('untouched', delivered && s.damage < 1 && grade.landingDamage < 1);
  give('divert', landed && s.diverted);
  give('push', delivered && s.decided && !s.diverted && s.sortie.frontI >= 0.7);
  give('fumes', landed && s.fuelGal < 4 && !s.engineOut);
  give('heavy', delivered && s.cargoKg >= 300);
  give('night', delivered && s.sortie.night >= 0.95);
  give('rings', delivered && s.ringsHit === s.rings.length && s.rings.length > 0);
  give('ice', delivered && s.maxIcing > 0.55);
  give('hot', delivered && s.maxTempC >= 260);
  give('glide', landed && s.engineOut);
  give('jettison', landed && s.cargoJettisoned);
  give('fragile', delivered && s.sortie.fragility >= 0.8 && s.cargoIntegrity >= 0.95);
  give('fleet', c.aircraft.length >= AIRCRAFT.length);
  give('refit', c.refits.length >= 6);
  give('rich', c.credits >= 5000);
  give('streak', c.cleanStreak >= 5);
  give('long', delivered && s.sortie === SORTIES[SORTIES.length - 1]);
  return earned;
}
