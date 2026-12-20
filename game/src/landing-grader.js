// Landing grader: scores the touchdown the flight model recorded, line by
// line, so the report can show exactly where the grade was won or lost.

export function gradeLanding(s) {
  const t = s.touchdown;
  if (!t) return null;
  const rows = [];
  const add = (label, pts, max, note) => rows.push({ label, pts: Math.round(pts), max, note });

  const ideal = t.stallKt * 1.28;
  const speedErr = Math.abs(t.speedKt - ideal);
  add('Touchdown speed', Math.max(0, 25 - speedErr * 0.85), 25,
    `${Math.round(t.speedKt)} kt (ideal ${Math.round(ideal)} kt)`);
  const sink = Math.abs(Math.min(0, t.sinkFpm));
  add('Sink rate', Math.max(0, 25 - Math.max(0, sink - 130) * 0.045), 25,
    `${Math.round(sink)} fpm at contact`);
  const centre = Math.abs(t.lateral);
  const centreMax = t.strip === 'alternate' ? 0.42 : 0.6; // alternate strip is narrow
  add('Centreline', Math.max(0, 20 * (1 - centre / centreMax)), 20,
    centre < 0.12 ? 'dead centre' : centre < 0.3 ? 'off to one side' : 'near the edge markers');
  add('Configuration', t.gearDown ? 10 : 0, 10,
    t.gearDown ? 'gear down and locked' : 'GEAR UP — belly landing');
  add('Cargo condition', t.cargoIntegrity * 10, 10,
    `${Math.round(t.cargoIntegrity * 100)}% intact`);
  add('Fuel reserve', Math.min(10, t.fuelGal * 0.9), 10,
    `${t.fuelGal.toFixed(1)} gal remaining`);

  let score = rows.reduce((a, r) => a + r.pts, 0);
  if (t.strip === 'canyon') score = Math.min(score, 34); // forced landing, not a strip
  if (!t.gearDown) score = Math.min(score, 44);
  const grade = score >= 92 ? 'S' : score >= 82 ? 'A' : score >= 68 ? 'B'
    : score >= 52 ? 'C' : score >= 36 ? 'D' : 'F';
  const verdict = {
    S: 'Butter on glass. The clinic staff applauded.',
    A: 'A greaser. Cargo barely knew it landed.',
    B: 'Solid arrival. A little firm, fully professional.',
    C: 'Down and stopped. The airframe has opinions.',
    D: 'That was an arrival, technically. Mechanics inbound.',
    F: 'The strip survived. Mostly.',
  }[grade];
  // Landing damage feeds the repair bill.
  const hard = Math.max(0, sink - 420) * 0.05 + (!t.gearDown ? 26 : 0)
    + (t.strip === 'canyon' ? 18 : 0) + Math.max(0, centre - 0.55) * 30;
  const landingDamage = hard * (1 - s.stats.landingShield * 0.75) * (1 - s.stats.toughness * 0.4);
  return { rows, score, grade, verdict, landingDamage };
}

// Pay: base scaled by cargo, rings and grade; halved-ish for a diversion;
// minus repairs and the fuel you burned getting there.
export function settlePay(s, grade) {
  const sortie = s.sortie;
  const delivered = s.phase === 'landed' && !s.cargoJettisoned && s.cargoKg > 0;
  const ringBonus = s.ringsHit * 45;
  const gradeMul = grade ? 0.55 + grade.score / 130 : 0;
  let gross = delivered ? sortie.pay * s.cargoIntegrity * gradeMul + ringBonus : 0;
  if (s.diverted) gross *= 0.52;
  if (s.touchdown && s.touchdown.strip === 'canyon') gross *= 0.35;
  const repair = Math.round((s.damage + (grade ? grade.landingDamage : 30)) * 6.5);
  const fuelCost = Math.round((s.fuelCap - s.fuelGal) * 4);
  return { delivered, gross: Math.round(gross), ringBonus, repair, fuelCost,
    net: Math.round(gross) - repair - fuelCost };
}
