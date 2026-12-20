// Crash investigator: turns the flight log + final state into the
// WHAT HAPPENED report — the causal chain, in order, no mercy and no lies.
import { frontOf } from './weather-fronts.js';

export function investigate(s, grade, settle) {
  const lines = [];
  const front = frontOf(s.sortie);
  const mins = Math.floor(s.timeS / 60), secs = Math.round(s.timeS % 60);
  lines.push(`Airborne ${mins}m ${String(secs).padStart(2, '0')}s · ${s.distNm.toFixed(1)} of ${s.totalNm.toFixed(1)} nm · rings ${s.ringsHit}/${s.rings.length}.`);

  // The decisions first — they frame everything after.
  for (const e of s.log.filter((l) => l.kind === 'decision')) lines.push(e.text);
  if (!s.decided && s.phase !== 'roll') lines.push(`Never reached the ${front.name} decision point.`);

  // System excursions, worst first, only the ones that actually happened.
  const facts = [];
  if (s.maxIcing > 0.35) facts.push([s.maxIcing, `Icing peaked at ${Math.round(s.maxIcing * 100)}% — stall speed was up ${(s.maxIcing * 24).toFixed(0)} kt at the worst of it.`]);
  if (s.maxTempC > 238) facts.push([(s.maxTempC - 200) / 100, `Engine heat peaked at ${Math.round(s.maxTempC)}°C${s.maxTempC > 262 ? ', past the 262°C redline' : ''}. Cowl flaps (F) and a shallower climb are the cure.`]);
  if (s._oilLogged) facts.push([0.7, 'Oil pressure sagged under heat and damage; power faded when it was needed most.']);
  if (s.engineOut) facts.push([1.2, 'The tank ran dry. Fuel is a decision you make on the ground — aux tank, lighter cargo, or the alternate.']);
  else if (s.minFuelGal < 5) facts.push([0.6, `Fuel got down to ${s.minFuelGal.toFixed(1)} gal. That is not a reserve, that is a rumor.`]);
  if (s.damage > 30) facts.push([s.damage / 90, `Airframe damage reached ${Math.round(s.damage)}% before touchdown — drag up, oil leaking, controls heavy.`]);
  if (s.goArounds > 0) facts.push([0.5, `${s.goArounds} go-around${s.goArounds > 1 ? 's' : ''} burned time and fuel over the strip.`]);
  const scrapes = s.log.filter((l) => l.kind === 'terrain').length;
  if (scrapes) facts.push([0.65, `Scraped the canyon wall ${scrapes}× below the rim. Altitude is options.`]);
  facts.sort((a, b) => b[0] - a[0]);
  for (const [, text] of facts.slice(0, 3)) lines.push(text);
  if (facts.length === 0) lines.push('No system ever left the green. Textbook energy, heat and fuel management.');

  // Outcome.
  if (s.phase === 'crashed') {
    lines.push(`LOST: ${s.crashReason} The ${s.aircraft.name} will not fly again; the clinic waits another night.`);
  } else if (grade) {
    const strip = s.touchdown.strip === 'destination' ? s.sortie.clinic
      : s.touchdown.strip === 'alternate' ? 'the alternate strip' : 'open canyon floor';
    lines.push(`Touched down at ${strip} — grade ${grade.grade} (${grade.score}/100). ${grade.verdict}`);
    if (settle && settle.delivered) {
      lines.push(`Cargo ${Math.round(s.cargoIntegrity * 100)}% intact. Gross ${settle.gross} cr, repairs −${settle.repair}, fuel −${settle.fuelCost}. Net ${settle.net >= 0 ? '+' : ''}${settle.net} credits.`);
    } else if (s.cargoJettisoned) {
      lines.push('You saved the airplane and lost the cargo. The investigator calls that the right trade; the clinic disagrees tonight.');
    } else {
      lines.push(`No delivery, no pay. Repairs −${settle ? settle.repair : 0} cr, fuel −${settle ? settle.fuelCost : 0} cr.`);
    }
  }
  return lines;
}
