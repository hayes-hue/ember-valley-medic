// Ember Valley Medic — content tables. Every number in the title is counted
// from these arrays: 12 sorties, 4 aircraft, 18 refits, 20 feats, 4 fronts.
// The 8 interlocking systems live in flight-model.js (fuel, engine heat,
// icing, cargo weight, airframe damage, crosswind, visibility/divert,
// oil pressure — plus battery feeding the de-ice boots).

export const FRONTS = [
  {
    id: 'dust', name: 'DUST WALL', tag: 'haboob',
    brief: 'A wall of canyon dust. Visibility collapses, crosswind gusts shove you sideways, grit sandblasts the airframe.',
    advice: 'Slow down, lights on, trust the compass. Dust filter and glass panel earn their keep here.',
  },
  {
    id: 'cold', name: 'COLD SHELF', tag: 'icing layer',
    brief: 'A shelf of freezing moist air pours over the rim. Ice builds on the wings: heavier, draggier, stall speed climbs.',
    advice: 'De-ice boots (H) eat battery. Descend out of the layer or climb through it — do not cruise in it.',
  },
  {
    id: 'hail', name: 'HAIL CELL', tag: 'convective',
    brief: 'A dusk thunderstorm cell parked over the route. Hail dents the skin, turbulence shakes fragile cargo apart.',
    advice: 'Cargo padding and a reinforced spar blunt it. The alternate strip starts looking very wise.',
  },
  {
    id: 'rotor', name: 'ROTOR SHEAR', tag: 'katabatic',
    brief: 'Cold air avalanches off the mesa and rolls. Downdrafts, wind shear and temperature swings in seconds.',
    advice: 'Keep speed up and altitude in hand. Vortex generators and trim help you ride the rotor out.',
  },
];

// distNm: route length. cargoKg / fragility 0..1. front: index into FRONTS,
// frontI: 0..1 intensity. windKt: base crosswind. night: 0 dusk .. 1 full night.
// altNm: distance from the front decision point to the alternate strip.
export const SORTIES = [
  { name: 'Insulin to Dry Fork', clinic: 'Dry Fork Clinic', cargo: 'insulin + blood bags', distNm: 16, cargoKg: 90, fragility: 0.4, pay: 420, front: 0, frontI: 0.35, windKt: 6, night: 0.15, altNm: 7, rings: 5 },
  { name: 'Antivenom Run', clinic: 'Saguaro Post', cargo: 'antivenom vials', distNm: 19, cargoKg: 60, fragility: 0.8, pay: 560, front: 3, frontI: 0.4, windKt: 9, night: 0.25, altNm: 8, rings: 5 },
  { name: 'Oxygen for Red Mesa', clinic: 'Red Mesa Infirmary', cargo: 'oxygen bottles', distNm: 22, cargoKg: 210, fragility: 0.3, pay: 640, front: 1, frontI: 0.45, windKt: 7, night: 0.35, altNm: 9, rings: 6 },
  { name: 'The Midwife Flight', clinic: 'Coyote Wells', cargo: 'surgical kit + midwife', distNm: 24, cargoKg: 150, fragility: 0.6, pay: 780, front: 0, frontI: 0.55, windKt: 12, night: 0.45, altNm: 10, rings: 6 },
  { name: 'Plasma Over the Gorge', clinic: 'Gorge Rim Hospital', cargo: 'frozen plasma', distNm: 27, cargoKg: 130, fragility: 0.9, pay: 920, front: 2, frontI: 0.5, windKt: 10, night: 0.5, altNm: 11, rings: 7 },
  { name: 'Generator Heart', clinic: 'Tinaja Station', cargo: 'generator crankshaft', distNm: 26, cargoKg: 340, fragility: 0.15, pay: 980, front: 3, frontI: 0.6, windKt: 14, night: 0.55, altNm: 10, rings: 6 },
  { name: 'Fever Ward Resupply', clinic: 'Agua Caliente Ward', cargo: 'antibiotics + IV sets', distNm: 30, cargoKg: 180, fragility: 0.5, pay: 1120, front: 1, frontI: 0.65, windKt: 11, night: 0.65, altNm: 12, rings: 7 },
  { name: 'Night Dialysis', clinic: 'Black Butte Clinic', cargo: 'dialysis filters', distNm: 32, cargoKg: 160, fragility: 0.55, pay: 1260, front: 0, frontI: 0.7, windKt: 15, night: 0.85, altNm: 12, rings: 8 },
  { name: 'The Burn Unit Lift', clinic: 'Ember City Burn Unit', cargo: 'skin grafts on ice', distNm: 34, cargoKg: 110, fragility: 0.95, pay: 1450, front: 2, frontI: 0.7, windKt: 13, night: 0.7, altNm: 13, rings: 8 },
  { name: 'Twin Clinics, One Tank', clinic: 'Dos Hermanas', cargo: 'vaccines, two drops', distNm: 38, cargoKg: 200, fragility: 0.65, pay: 1620, front: 1, frontI: 0.8, windKt: 16, night: 0.8, altNm: 14, rings: 9 },
  { name: 'Storm Season Evac', clinic: 'Last Chance Ranch', cargo: 'stretcher patient', distNm: 40, cargoKg: 170, fragility: 1.0, pay: 1880, front: 2, frontI: 0.9, windKt: 18, night: 0.9, altNm: 15, rings: 9 },
  { name: 'The Long Ember Run', clinic: 'Far Ember Sanatorium', cargo: 'everything they have left', distNm: 46, cargoKg: 260, fragility: 0.75, pay: 2400, front: 3, frontI: 1.0, windKt: 20, night: 1.0, altNm: 16, rings: 10 },
];

// cruiseKt, stallKt (at max weight), fuelGal, burnGalH at cruise, climbFpm,
// emptyKg, maxCargoKg, toughness 0..1 (damage resistance), deice 0..1, cost.
export const AIRCRAFT = [
  { id: 'kestrel', name: 'KESTREL K-2', role: 'balanced bush plane', cruiseKt: 118, stallKt: 52, fuelGal: 52, burnGalH: 11, climbFpm: 780, emptyKg: 820, maxCargoKg: 320, toughness: 0.45, deice: 0.45, battery: 0.6, cost: 0, paint: '#e8b34b', accent: '#7a2e1d' },
  { id: 'mule', name: 'MULE M-9', role: 'heavy hauler, slow + tough', cruiseKt: 96, stallKt: 48, fuelGal: 78, burnGalH: 14, climbFpm: 560, emptyKg: 1180, maxCargoKg: 560, toughness: 0.85, deice: 0.35, battery: 0.7, cost: 1500, paint: '#9db38a', accent: '#33402a' },
  { id: 'swift', name: 'SWIFT S-7', role: 'fast courier, fragile + thirsty', cruiseKt: 152, stallKt: 64, fuelGal: 44, burnGalH: 16, climbFpm: 1050, emptyKg: 690, maxCargoKg: 200, toughness: 0.25, deice: 0.3, battery: 0.5, cost: 2200, paint: '#d8dee6', accent: '#20506e' },
  { id: 'owl', name: 'OWL O-4', role: 'night / IFR specialist', cruiseKt: 124, stallKt: 50, fuelGal: 64, burnGalH: 12, climbFpm: 840, emptyKg: 940, maxCargoKg: 300, toughness: 0.6, deice: 0.95, battery: 1.0, cost: 3400, paint: '#4a4e69', accent: '#f2c14e' },
];

// fx keys are read by flight-model.js — every refit changes a real number.
export const REFITS = [
  { id: 'auxtank', name: 'Aux Belly Tank', cost: 350, fx: { fuelGal: 18, emptyKg: 22 }, desc: '+18 gal fuel, +22 kg' },
  { id: 'cowlscoop', name: 'Cowl Scoop', cost: 280, fx: { cooling: 0.45 }, desc: 'engine runs far cooler' },
  { id: 'bootspro', name: 'De-ice Boots Pro', cost: 420, fx: { deice: 0.5 }, desc: 'sheds ice twice as fast' },
  { id: 'padding', name: 'Cargo Sling Padding', cost: 260, fx: { cargoShield: 0.55 }, desc: 'fragile cargo survives shakes' },
  { id: 'spar', name: 'Reinforced Spar', cost: 520, fx: { toughness: 0.3, emptyKg: 30 }, desc: 'airframe takes a beating' },
  { id: 'oilcooler', name: 'Oil Cooler + Lines', cost: 300, fx: { oil: 0.5 }, desc: 'oil pressure holds when hot' },
  { id: 'battery', name: 'Battery Pack', cost: 240, fx: { battery: 0.6 }, desc: 'de-ice + lights last longer' },
  { id: 'vortex', name: 'Vortex Generators', cost: 380, fx: { stallKt: -7 }, desc: 'stall speed −7 kt' },
  { id: 'feather', name: 'Feathering Prop', cost: 460, fx: { glide: 0.5, burn: -0.08 }, desc: 'glides farther, sips fuel' },
  { id: 'dustfilter', name: 'Dust Filter Intake', cost: 290, fx: { dustShield: 0.8 }, desc: 'dust wall barely scratches' },
  { id: 'lights', name: 'Landing Light Array', cost: 220, fx: { nightVis: 0.6 }, desc: 'see the strip at night' },
  { id: 'glass', name: 'Glass Panel', cost: 540, fx: { navAid: 0.7 }, desc: 'rings + runway show in murk' },
  { id: 'trim', name: 'Autopilot Trim', cost: 400, fx: { stability: 0.5 }, desc: 'gusts shove you half as much' },
  { id: 'cargonnet', name: 'Cargo Net + Rails', cost: 200, fx: { maxCargoKg: 90 }, desc: '+90 kg cargo capacity' },
  { id: 'icelight', name: 'Ice Inspection Light', cost: 180, fx: { iceWarn: 1 }, desc: 'icing warning comes early' },
  { id: 'turbo', name: 'Turbo-Normalizer', cost: 680, fx: { climbFpm: 260, cruiseKt: 10, heat: 0.25 }, desc: 'climbs hard, runs hotter' },
  { id: 'skids', name: 'Skid Plates', cost: 320, fx: { landingShield: 0.6 }, desc: 'hard landings hurt less' },
  { id: 'radar', name: 'Weather Radar', cost: 600, fx: { forecast: 1 }, desc: 'front forecast is exact' },
];

export const FEATS = [
  { id: 'first', name: 'First Delivery', desc: 'Complete any sortie' },
  { id: 'greaser', name: 'Greaser', desc: 'Landing grade A or better' },
  { id: 'butter', name: 'Butter on Glass', desc: 'Landing grade S' },
  { id: 'untouched', name: 'Untouched', desc: 'Deliver with zero damage' },
  { id: 'divert', name: 'Wise Diversion', desc: 'Divert to the alternate and land' },
  { id: 'push', name: 'Through the Wall', desc: 'Push through a front at 70%+ and deliver' },
  { id: 'fumes', name: 'On Fumes', desc: 'Land with under 4 gal aboard' },
  { id: 'heavy', name: 'Heavy Hauler', desc: 'Deliver 300 kg or more' },
  { id: 'night', name: 'Night Owl', desc: 'Deliver a full-night sortie' },
  { id: 'rings', name: 'Thread the Needle', desc: 'Hit every navigation ring' },
  { id: 'ice', name: 'Ice Breaker', desc: 'Shed heavy icing and deliver' },
  { id: 'hot', name: 'Redline Survivor', desc: 'Touch 260°C and still deliver' },
  { id: 'glide', name: 'Dead-Stick Hero', desc: 'Land after running the tank dry' },
  { id: 'jettison', name: 'Cargo Overboard', desc: 'Jettison cargo and still land safely' },
  { id: 'fragile', name: 'Glass Vials Intact', desc: 'Fragile cargo delivered 95%+ intact' },
  { id: 'fleet', name: 'Full Hangar', desc: 'Own all 4 aircraft' },
  { id: 'refit', name: 'Tinkerer', desc: 'Own 6 refits' },
  { id: 'rich', name: 'Ember Baron', desc: 'Hold 5,000 credits' },
  { id: 'streak', name: 'Five Clean Runs', desc: '5 deliveries without a crash' },
  { id: 'long', name: 'The Long Ember', desc: 'Complete The Long Ember Run' },
];
