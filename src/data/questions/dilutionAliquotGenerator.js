// Randomised question engine for the Dilution, Aliquot & Gravimetric applet.
//
// Every question is built from a template + a numeric seed, so a "question code"
// (e.g. "ali-carb-purity.k3f9a2") always regenerates the identical problem.
// Answers are always recomputed from the rounded data shown to the student,
// so the worked solution matches what a candidate would get on paper.
//
// Each problem is a "follow the sample" chain of steps. Every step carries
// examiner-report traps: values a student gets by making a specific, commonly
// reported mistake (not scaling the aliquot, leaving out the dilution factor,
// dividing a precipitate mass by Ar instead of the precipitate's Mr, etc.).

/* ------------------------------------------------------------------ */
/* Seeded RNG + helpers                                                */
/* ------------------------------------------------------------------ */

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const makeTools = (rng) => ({
  rng,
  pick: (arr) => arr[Math.floor(rng() * arr.length)],
  uniform: (min, max) => min + rng() * (max - min),
  int: (min, max) => min + Math.floor(rng() * (max - min + 1)),
  chance: (p) => rng() < p,
});

const roundDp = (x, dp) => {
  const f = 10 ** dp;
  return Math.round(x * f) / f;
};
const roundTo05 = (x) => Math.round(x * 20) / 20;
const roundSf = (x, sf) => (x === 0 ? 0 : Number(x.toPrecision(sf)));

const SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };

/** Format a number to n significant figures, using × 10ⁿ for very small/large values. */
export function fmt(x, sf = 3) {
  if (!Number.isFinite(x)) return '—';
  if (x === 0) return '0';
  const abs = Math.abs(x);
  if (abs < 0.001 || abs >= 100000) {
    const [m, e] = x.toExponential(sf - 1).split('e');
    const exp = String(parseInt(e, 10)).split('').map((c) => SUP[c] || c).join('');
    return `${m} × 10${exp}`;
  }
  return x.toPrecision(sf);
}
const fdp = (x, dp) => x.toFixed(dp);

/* ------------------------------------------------------------------ */
/* Relative atomic masses (match the in-app WJEC data booklet)          */
/* ------------------------------------------------------------------ */

const AR = {
  H: 1.0, Li: 6.9, C: 12.0, N: 14.0, O: 16.0, Na: 23.0, Mg: 24.3, S: 32.1, Cl: 35.5,
  K: 39.1, Ca: 40.1, Mn: 54.9, Fe: 55.8, Cu: 63.5, Zn: 65.4, Br: 79.9, Rb: 85.5,
  Sr: 87.6, Ag: 107.9, I: 126.9, Cs: 132.9, Ba: 137.3,
};

/** Mr from a composition map, e.g. { Na: 2, C: 1, O: 3 }. Rounded to 1 d.p. like the data booklet sums. */
const mr = (comp) => roundDp(Object.entries(comp).reduce((s, [el, n]) => s + AR[el] * n, 0), 1);

const MR = {
  H2O: mr({ H: 2, O: 1 }),
  Na2CO3: mr({ Na: 2, C: 1, O: 3 }),
  NaHCO3: mr({ Na: 1, H: 1, C: 1, O: 3 }),
  H2C2O4: mr({ H: 2, C: 2, O: 4 }),
  NH2SO3H: mr({ N: 1, H: 3, S: 1, O: 3 }),
  CH3COOH: mr({ C: 2, H: 4, O: 2 }),
  H2SO4: mr({ H: 2, S: 1, O: 4 }),
  HCl: mr({ H: 1, Cl: 1 }),
  NaOH: mr({ Na: 1, O: 1, H: 1 }),
  NH3: mr({ N: 1, H: 3 }),
  FeSO4_7H2O: mr({ Fe: 1, S: 1, O: 11, H: 14 }),
  NH4_2FeSO4_2_6H2O: mr({ N: 2, H: 20, Fe: 1, S: 2, O: 14 }),
  BaSO4: mr({ Ba: 1, S: 1, O: 4 }),
  AgCl: mr({ Ag: 1, Cl: 1 }),
  AgBr: mr({ Ag: 1, Br: 1 }),
  AgI: mr({ Ag: 1, I: 1 }),
  SO4: mr({ S: 1, O: 4 }),
  CO3: mr({ C: 1, O: 3 }),
};

/* ------------------------------------------------------------------ */
/* Step builder                                                        */
/* ------------------------------------------------------------------ */

/**
 * step({ prompt, answer, unit, sf, working, traps, tol, mode })
 *  - tol: relative tolerance (default 1%)
 *  - mode: 'rel' (default) | 'int' (whole-number answer, e.g. x in a hydrate)
 *  - traps: [{ value, message }] — wrong answers that match a known error
 */
const step = (s) => ({ sf: 3, tol: 0.01, mode: 'rel', traps: [], unit: '', ...s });

/** Check a numeric answer against a step. Returns { status: 'correct'|'trap'|'wrong'|'invalid', message }. */
export function checkStep(stepDef, raw) {
  const v = parseNumber(raw);
  if (v === null) return { status: 'invalid', message: 'Enter a number (you can use 1.23e-3 or 1.23 × 10^-3 for standard form).' };
  const correct = stepDef.answer;
  if (stepDef.mode === 'int') {
    if (Math.abs(v - Math.round(correct)) < 0.25 || Math.abs(v - correct) < 0.25) return { status: 'correct' };
  } else if (Math.abs(v - correct) <= Math.abs(correct) * stepDef.tol) {
    return { status: 'correct' };
  }
  for (const t of stepDef.traps) {
    if (!Number.isFinite(t.value) || t.value === 0) continue;
    if (Math.abs(v - t.value) <= Math.abs(t.value) * 0.015) return { status: 'trap', message: t.message };
  }
  // Power-of-ten slip (cm³ vs dm³)
  for (const k of [1000, 0.001]) {
    if (Math.abs(v - correct * k) <= Math.abs(correct * k) * 0.015) {
      return { status: 'trap', message: 'Out by a factor of 1000. Check your cm³ → dm³ conversion: V(dm³) = V(cm³) ÷ 1000.' };
    }
  }
  return { status: 'wrong', message: null };
}

export function parseNumber(raw) {
  if (raw === null || raw === undefined) return null;
  let s = String(raw).trim().replace(/\s+/g, '').replace(/−/g, '-').replace(/,/g, '');
  if (!s) return null;
  // 1.23x10^-3, 1.23×10^-3, 1.23*10^-3, 1.23×10⁻³
  const supMap = { '⁻': '-', '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };
  s = s.replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => supMap[c]);
  const m = s.match(/^(-?\d*\.?\d+)(?:[x×*]10\^?(-?\d+))$/i);
  if (m) return parseFloat(m[1]) * 10 ** parseInt(m[2], 10);
  if (!/^-?\d*\.?\d+(e-?\d+)?$/i.test(s)) return null;
  const v = parseFloat(s);
  return Number.isFinite(v) ? v : null;
}

/* Common trap messages */
const TRAP = {
  noScale: (va, vf) => `That is the amount in the ${fdp(va, 1)} cm³ portion only. Examiners report this every year: scale up by ${vf} ÷ ${fdp(va, 1)} = ×${fmtFactor(vf / va)} to get the amount in the whole ${vf} cm³ flask.`,
  scaleInverted: (f) => `You divided by the scale factor. The flask holds more than the portion you titrated, so multiply by ${fmtFactor(f)}.`,
  noDilution: (f) => `This is the concentration of the diluted solution. The original sample was ${fmtFactor(f)} times more concentrated, so multiply by the dilution factor.`,
  dilutionInverted: () => 'Your dilution factor is upside-down. Dilution makes a solution weaker, so the diluted concentration must be smaller than the stock.',
  arNotMr: (el, ar, ppt, pptMr) => `You divided by Ar of ${el} (${ar}). The solid you weighed is ${ppt}, so divide its mass by Mr(${ppt}) = ${pptMr}.`,
  ratio: (txt) => `Check the mole ratio: ${txt}`,
  totalNotWater: () => 'That is the total final volume. The question asks how much water to add, so subtract the volume of stock already in the flask.',
  usedHydrateMass: () => 'You used the mass of the hydrated crystals. After heating, only the anhydrous salt is left: subtract the mass of water first.',
};
const fmtFactor = (f) => (Math.abs(f - Math.round(f)) < 1e-9 ? String(Math.round(f)) : String(roundDp(f, 2)));

/* Pipette/flask combinations used in WJEC-style questions */
const ALIQUOTS = [
  { vf: 250, va: 25.0 }, { vf: 250, va: 25.0 }, { vf: 250, va: 25.0 },
  { vf: 250, va: 10.0 }, { vf: 250, va: 20.0 }, { vf: 500, va: 25.0 },
  { vf: 500, va: 50.0 }, { vf: 100, va: 10.0 }, { vf: 100, va: 25.0 }, { vf: 200, va: 20.0 },
];

/* ------------------------------------------------------------------ */
/* Templates                                                           */
/* ------------------------------------------------------------------ */

const T = [];

/* ---------- DILUTION ---------- */

const STOCKS = [
  { name: 'hydrochloric acid', f: 'HCl' },
  { name: 'sodium hydroxide solution', f: 'NaOH' },
  { name: 'sulfuric acid', f: 'H₂SO₄' },
  { name: 'copper(II) sulfate solution', f: 'CuSO₄' },
  { name: 'potassium manganate(VII) solution', f: 'KMnO₄' },
  { name: 'nitric acid', f: 'HNO₃' },
  { name: 'aqueous ammonia', f: 'NH₃' },
  { name: 'sodium thiosulfate solution', f: 'Na₂S₂O₃' },
];

T.push({
  id: 'dil-final', mode: 'dilution', title: 'Dilution: concentration after making up',
  build: (t) => {
    const s = t.pick(STOCKS);
    const c1 = roundSf(t.uniform(0.2, 2.5), 3);
    const v1 = t.pick([5.0, 10.0, 20.0, 25.0, 50.0]);
    const v2 = t.pick([100, 250, 250, 500, 1000].filter((v) => v / v1 >= 4));
    const factor = v2 / v1;
    const c2 = c1 * v1 / v2;
    return {
      sig: `${c1}|${v1}|${v2}`,
      scenario: [
        `A student pipettes ${fdp(v1, 1)} cm³ of ${fmt(c1)} mol dm⁻³ ${s.name} (${s.f}) into a ${v2} cm³ volumetric flask and makes the solution up to the mark with distilled water.`,
      ],
      question: `Calculate the concentration of ${s.f} in the diluted solution.`,
      steps: [
        step({
          prompt: 'Dilution factor (final volume ÷ volume of stock)', answer: factor, unit: '',
          working: [`Dilution factor = ${v2} ÷ ${fdp(v1, 1)} = ${fmtFactor(factor)}`],
          traps: [{ value: v1 / v2, message: TRAP.dilutionInverted() }, { value: (v2 - v1) / v1, message: `The flask is made up to ${v2} cm³ in total, so the final volume is ${v2} cm³, not ${v2} − ${fdp(v1, 1)}.` }],
        }),
        step({
          prompt: `Concentration of diluted ${s.f}`, answer: c2, unit: 'mol dm⁻³',
          working: [`c₂ = c₁ × V₁ ÷ V₂ = ${fmt(c1)} × ${fdp(v1, 1)} ÷ ${v2} = ${fmt(c2)} mol dm⁻³`],
          traps: [
            { value: c1 * factor, message: TRAP.dilutionInverted() },
            { value: c1 * v1 / (v2 + v1), message: `The solution is made up TO ${v2} cm³ (total volume), not with ${v2} cm³ of water added.` },
          ],
        }),
      ],
    };
  },
});

T.push({
  id: 'dil-stock-volume', mode: 'dilution', title: 'Dilution: volume of stock needed',
  build: (t) => {
    const s = t.pick(STOCKS);
    const c1 = t.pick([0.500, 1.00, 1.50, 2.00, 0.800, 0.250, 0.400, 1.20, 2.50, 0.750, 0.600]);
    const v2 = t.pick([100, 200, 250, 500, 1000]);
    const ratio = t.pick([4, 5, 8, 10, 12.5, 16, 20, 25, 40, 50]);
    const c2 = roundSf(c1 / ratio, 3);
    const v1 = c2 * v2 / c1;
    return {
      sig: `${c1}|${v2}|${c2}`,
      scenario: [
        `A technician needs to prepare ${v2} cm³ of ${fmt(c2)} mol dm⁻³ ${s.f} solution by diluting a stock solution of concentration ${fmt(c1)} mol dm⁻³.`,
      ],
      question: 'Calculate the volume of the stock solution that must be measured out.',
      steps: [
        step({
          prompt: `Moles of ${s.f} needed in the final ${v2} cm³`, answer: c2 * v2 / 1000, unit: 'mol',
          working: [`n = c × V = ${fmt(c2)} × ${v2} ÷ 1000 = ${fmt(c2 * v2 / 1000)} mol`],
        }),
        step({
          prompt: 'Volume of stock solution required', answer: v1, unit: 'cm³',
          working: [`V₁ = n ÷ c₁ = ${fmt(c2 * v2 / 1000)} ÷ ${fmt(c1)} = ${fmt(v1 / 1000)} dm³ = ${fmt(v1)} cm³`, `(or V₁ = c₂V₂ ÷ c₁ = ${fmt(c2)} × ${v2} ÷ ${fmt(c1)})`],
          traps: [{ value: c1 * v2 / c2, message: 'You have c₁ and c₂ the wrong way round. The stock is more concentrated, so you need a smaller volume of it than the final volume.' }, { value: v2 - v1, message: 'That is the volume of water to add, not the volume of stock.' }],
        }),
      ],
    };
  },
});

T.push({
  id: 'dil-water', mode: 'dilution', title: 'Dilution: volume of water to add',
  build: (t) => {
    const s = t.pick(STOCKS);
    const v1 = t.pick([10.0, 20.0, 25.0, 50.0]);
    const c1 = roundSf(t.uniform(0.5, 2.0), 3);
    const ratio = t.pick([2, 2.5, 4, 5, 8, 10]);
    const c2 = roundSf(c1 / ratio, 3);
    const vTotal = c1 * v1 / c2;
    const water = vTotal - v1;
    return {
      sig: `${v1}|${c1}|${c2}`,
      scenario: [
        `${fdp(v1, 1)} cm³ of ${fmt(c1)} mol dm⁻³ ${s.name} is to be diluted to a concentration of ${fmt(c2)} mol dm⁻³.`,
      ],
      question: 'Calculate the volume of distilled water that must be added.',
      steps: [
        step({
          prompt: 'Total volume of the diluted solution', answer: vTotal, unit: 'cm³',
          working: [`V₂ = c₁V₁ ÷ c₂ = ${fmt(c1)} × ${fdp(v1, 1)} ÷ ${fmt(c2)} = ${fmt(vTotal)} cm³`],
          traps: [{ value: c2 * v1 / c1, message: TRAP.dilutionInverted() }],
        }),
        step({
          prompt: 'Volume of water to add', answer: water, unit: 'cm³',
          working: [`Water = ${fmt(vTotal)} − ${fdp(v1, 1)} = ${fmt(water)} cm³`],
          traps: [{ value: vTotal, message: TRAP.totalNotWater() }],
        }),
      ],
    };
  },
});

T.push({
  id: 'dil-serial', mode: 'dilution', title: 'Serial dilution',
  build: (t) => {
    const s = t.pick(STOCKS);
    const c0 = roundSf(t.uniform(0.5, 2.0), 3);
    const a = t.pick([{ v: 10.0, f: 100 }, { v: 25.0, f: 250 }, { v: 10.0, f: 250 }, { v: 20.0, f: 100 }, { v: 50.0, f: 500 }]);
    const b = t.pick([{ v: 10.0, f: 100 }, { v: 25.0, f: 250 }, { v: 20.0, f: 250 }, { v: 25.0, f: 500 }, { v: 5.0, f: 100 }]);
    const f1 = a.f / a.v;
    const f2 = b.f / b.v;
    const overall = f1 * f2;
    const cFinal = c0 / overall;
    return {
      sig: `${c0}|${a.v}/${a.f}|${b.v}/${b.f}`,
      scenario: [
        `${fdp(a.v, 1)} cm³ of ${fmt(c0)} mol dm⁻³ ${s.name} was made up to ${a.f} cm³ in a volumetric flask (solution A).`,
        `${fdp(b.v, 1)} cm³ of solution A was then made up to ${b.f} cm³ (solution B).`,
      ],
      question: `Calculate the concentration of ${s.f} in solution B.`,
      steps: [
        step({ prompt: 'Dilution factor for the first stage', answer: f1, working: [`${a.f} ÷ ${fdp(a.v, 1)} = ${fmtFactor(f1)}`], traps: [{ value: 1 / f1, message: TRAP.dilutionInverted() }] }),
        step({ prompt: 'Dilution factor for the second stage', answer: f2, working: [`${b.f} ÷ ${fdp(b.v, 1)} = ${fmtFactor(f2)}`], traps: [{ value: 1 / f2, message: TRAP.dilutionInverted() }] }),
        step({
          prompt: 'Overall dilution factor', answer: overall,
          working: [`Overall = ${fmtFactor(f1)} × ${fmtFactor(f2)} = ${fmtFactor(overall)}`],
          traps: [{ value: f1 + f2, message: 'Dilution factors multiply, they do not add. Each stage makes the solution weaker by its own factor.' }],
        }),
        step({
          prompt: `Concentration of ${s.f} in solution B`, answer: cFinal, unit: 'mol dm⁻³',
          working: [`c(B) = ${fmt(c0)} ÷ ${fmtFactor(overall)} = ${fmt(cFinal)} mol dm⁻³`],
          traps: [
            { value: c0 / f1, message: 'That is the concentration of solution A. Solution B has been diluted a second time.' },
            { value: c0 / f2, message: 'You applied only the second dilution. Both stages dilute the solution.' },
            { value: c0 / (f1 + f2), message: 'Dilution factors multiply, they do not add.' },
          ],
        }),
      ],
    };
  },
});

T.push({
  id: 'dil-original', mode: 'dilution', title: 'Back to the original concentration',
  build: (t) => {
    const prod = t.pick([
      { name: 'a concentrated cleaning product containing hydrochloric acid', f: 'HCl', range: [2, 6] },
      { name: 'a sample of river water containing nitrate ions', f: 'NO₃⁻', range: [0.002, 0.009] },
      { name: 'a concentrated fertiliser solution containing ammonium ions', f: 'NH₄⁺', range: [1, 4] },
      { name: 'a car battery acid sample', f: 'H₂SO₄', range: [2.5, 5] },
      { name: 'concentrated orange squash containing citric acid', f: 'citric acid', range: [0.2, 0.8] },
    ]);
    const vs = t.pick([10.0, 20.0, 25.0, 5.0]);
    const vf = t.pick([100, 250, 500].filter((v) => v / vs >= 5));
    const factor = vf / vs;
    const cOrig0 = t.uniform(prod.range[0], prod.range[1]);
    const cDil = roundSf(cOrig0 / factor, 3);
    const cOrig = cDil * factor;
    return {
      sig: `${prod.f}|${vs}|${vf}|${cDil}`,
      scenario: [
        `${fdp(vs, 1)} cm³ of ${prod.name} was diluted to ${vf} cm³ with distilled water in a volumetric flask.`,
        `Analysis showed that the diluted solution had a ${prod.f} concentration of ${fmt(cDil)} mol dm⁻³.`,
      ],
      question: `Calculate the ${prod.f} concentration of the original undiluted sample.`,
      steps: [
        step({ prompt: 'Dilution factor', answer: factor, working: [`${vf} ÷ ${fdp(vs, 1)} = ${fmtFactor(factor)}`], traps: [{ value: 1 / factor, message: TRAP.dilutionInverted() }] }),
        step({
          prompt: `Concentration of ${prod.f} in the original sample`, answer: cOrig, unit: 'mol dm⁻³',
          working: [`c(original) = ${fmt(cDil)} × ${fmtFactor(factor)} = ${fmt(cOrig)} mol dm⁻³`],
          traps: [
            { value: cDil, message: TRAP.noDilution(factor) },
            { value: cDil / factor, message: 'You divided by the dilution factor. The original was MORE concentrated than the diluted solution, so multiply.' },
          ],
        }),
      ],
    };
  },
});

T.push({
  id: 'dil-ion', mode: 'dilution', title: 'Ion concentration after dilution',
  build: (t) => {
    const salt = t.pick([
      { name: 'calcium chloride', f: 'CaCl₂', ion: 'Cl⁻', n: 2 },
      { name: 'magnesium chloride', f: 'MgCl₂', ion: 'Cl⁻', n: 2 },
      { name: 'aluminium chloride', f: 'AlCl₃', ion: 'Cl⁻', n: 3 },
      { name: 'sodium sulfate', f: 'Na₂SO₄', ion: 'Na⁺', n: 2 },
      { name: 'potassium carbonate', f: 'K₂CO₃', ion: 'K⁺', n: 2 },
      { name: 'iron(III) nitrate', f: 'Fe(NO₃)₃', ion: 'NO₃⁻', n: 3 },
      { name: 'aluminium sulfate', f: 'Al₂(SO₄)₃', ion: 'SO₄²⁻', n: 3 },
    ]);
    const c1 = roundSf(t.uniform(0.1, 1.0), 3);
    const v1 = t.pick([10.0, 20.0, 25.0, 50.0]);
    const v2 = t.pick([100, 250, 500].filter((v) => v / v1 >= 4));
    const cSalt = c1 * v1 / v2;
    const cIon = cSalt * salt.n;
    return {
      sig: `${salt.f}|${c1}|${v1}|${v2}`,
      scenario: [`${fdp(v1, 1)} cm³ of ${fmt(c1)} mol dm⁻³ ${salt.name} solution (${salt.f}) is diluted to ${v2} cm³ with distilled water.`],
      question: `Calculate the concentration of ${salt.ion} ions in the diluted solution.`,
      steps: [
        step({
          prompt: `Concentration of ${salt.f} after dilution`, answer: cSalt, unit: 'mol dm⁻³',
          working: [`c = ${fmt(c1)} × ${fdp(v1, 1)} ÷ ${v2} = ${fmt(cSalt)} mol dm⁻³`],
          traps: [{ value: c1 * v2 / v1, message: TRAP.dilutionInverted() }],
        }),
        step({
          prompt: `Concentration of ${salt.ion} ions`, answer: cIon, unit: 'mol dm⁻³',
          working: [`Each ${salt.f} releases ${salt.n} ${salt.ion}, so [${salt.ion}] = ${salt.n} × ${fmt(cSalt)} = ${fmt(cIon)} mol dm⁻³`],
          traps: [{ value: cSalt, message: `${salt.f} contains ${salt.n} ${salt.ion} ions per formula unit, so multiply by ${salt.n}.` }, { value: c1 * salt.n, message: 'You have the ion ratio right, but you have not diluted.' }],
        }),
      ],
    };
  },
});

T.push({
  id: 'dil-standard', mode: 'dilution', title: 'Making a standard solution',
  build: (t) => {
    const solid = t.pick([
      { name: 'anhydrous sodium carbonate', f: 'Na₂CO₃', mr: MR.Na2CO3, hydr: { f: 'Na₂CO₃·10H₂O', mr: roundDp(MR.Na2CO3 + 10 * MR.H2O, 1) } },
      { name: 'sodium hydrogencarbonate', f: 'NaHCO₃', mr: MR.NaHCO3 },
      { name: 'ethanedioic acid dihydrate', f: 'H₂C₂O₄·2H₂O', mr: roundDp(MR.H2C2O4 + 2 * MR.H2O, 1), anhyd: { f: 'H₂C₂O₄', mr: MR.H2C2O4 } },
      { name: 'sulfamic acid', f: 'NH₂SO₃H', mr: MR.NH2SO3H },
      { name: 'ammonium iron(II) sulfate', f: '(NH₄)₂Fe(SO₄)₂·6H₂O', mr: MR.NH4_2FeSO4_2_6H2O },
    ]);
    const v = t.pick([100, 200, 250, 250, 500, 1000]);
    const c = t.pick([0.0500, 0.100, 0.0800, 0.0250, 0.200, 0.150, 0.0400, 0.0750, 0.120, 0.250, 0.0200, 0.300]);
    const n = c * v / 1000;
    const m = n * solid.mr;
    const traps = [{ value: c * v * solid.mr, message: 'Convert cm³ to dm³ before using n = c × V (divide by 1000).' }];
    if (solid.hydr) traps.push({ value: n * solid.hydr.mr, message: `The solid is anhydrous ${solid.f}. You used Mr of the decahydrate (${solid.hydr.mr}).` });
    if (solid.anhyd) traps.push({ value: n * solid.anhyd.mr, message: `The solid is the dihydrate, so its Mr includes the water of crystallisation: ${solid.mr}, not ${solid.anhyd.mr}.` });
    return {
      sig: `${solid.f}|${v}|${c}`,
      scenario: [`A student makes up ${v} cm³ of a ${fmt(c)} mol dm⁻³ standard solution of ${solid.name}, ${solid.f}, in a volumetric flask.`],
      question: `Calculate the mass of ${solid.f} the student must weigh out.`,
      steps: [
        step({ prompt: `Moles of ${solid.f} required`, answer: n, unit: 'mol', working: [`n = ${fmt(c)} × ${v} ÷ 1000 = ${fmt(n)} mol`] }),
        step({ prompt: `Mr of ${solid.f}`, answer: solid.mr, unit: '', tol: 0.004, working: [`Mr(${solid.f}) = ${solid.mr}`] }),
        step({ prompt: `Mass of ${solid.f} to weigh out`, answer: m, unit: 'g', working: [`m = n × Mr = ${fmt(n)} × ${solid.mr} = ${fmt(m)} g`], traps }),
      ],
    };
  },
});

/* ---------- ALIQUOT TITRATIONS ("follow the sample") ---------- */

/**
 * Shared builder: a sample is made up to Vflask, a Va aliquot is titrated.
 * cfg: { analyte, titrant, ratio (mol analyte per mol titrant), ratioText, ... }
 * Returns the core steps (n titrant, n analyte aliquot, n analyte flask) + data.
 */
function titrationCore(t, cfg) {
  const { vf, va } = cfg.aliquot || t.pick(ALIQUOTS);
  const factor = vf / va;
  const titre = roundTo05(t.uniform(cfg.titreMin ?? 16, cfg.titreMax ?? 29));
  const cT = cfg.titrantConc;
  const nT = cT * titre / 1000;
  const nA = nT * cfg.ratio;
  const nTotal = nA * factor;
  const ratioTrap = cfg.ratio !== 1
    ? [{ value: nT, message: TRAP.ratio(cfg.ratioText) }, { value: nT / cfg.ratio, message: TRAP.ratio(cfg.ratioText) }]
    : [];
  const steps = [
    step({
      prompt: `Moles of ${cfg.titrant.f} in the titre`, answer: nT, unit: 'mol',
      working: [`n(${cfg.titrant.f}) = ${fmt(cT)} × ${fdp(titre, 2)} ÷ 1000 = ${fmt(nT)} mol`],
    }),
    step({
      prompt: `Moles of ${cfg.analyte.f} in the ${fdp(va, 1)} cm³ portion`, answer: nA, unit: 'mol',
      working: [cfg.equation, cfg.ratio === 1
        ? `${cfg.ratioText}, so n(${cfg.analyte.f}) = n(${cfg.titrant.f}) = ${fmt(nA)} mol`
        : `${cfg.ratioText}, so n(${cfg.analyte.f}) = ${fmt(nT)} × ${fmtFactor(cfg.ratio)} = ${fmt(nA)} mol`],
      traps: ratioTrap,
    }),
    step({
      prompt: `Moles of ${cfg.analyte.f} in the whole ${vf} cm³ flask`, answer: nTotal, unit: 'mol',
      working: [`Scale factor = ${vf} ÷ ${fdp(va, 1)} = ${fmtFactor(factor)}`, `n(total) = ${fmt(nA)} × ${fmtFactor(factor)} = ${fmt(nTotal)} mol`],
      traps: [{ value: nA, message: TRAP.noScale(va, vf) }, { value: nA / factor, message: TRAP.scaleInverted(factor) }],
    }),
  ];
  return { vf, va, factor, titre, cT, nT, nA, nTotal, steps };
}

/** Choose the titrant concentration that gives a sensible sample mass. */
function solidTitration(t, cfg, massRange = [0.8, 12]) {
  for (let i = 0; i < 40; i++) {
    const conc = t.pick(cfg.titrantConcs);
    const core = titrationCore(t, { ...cfg, titrantConc: conc });
    const pureMass = core.nTotal * cfg.analyte.mr;
    const purity = cfg.purity ? t.uniform(cfg.purity[0], cfg.purity[1]) : 1;
    const sampleMass = roundDp(pureMass / purity, pureMass / purity < 1 ? 3 : 2);
    if (sampleMass >= massRange[0] && sampleMass <= massRange[1]) return { ...core, sampleMass };
    if (i === 39) return { ...core, sampleMass };
  }
  return null;
}

const HCl = { f: 'HCl', name: 'hydrochloric acid' };
const NaOH = { f: 'NaOH', name: 'sodium hydroxide' };
const KMnO4 = { f: 'KMnO₄', name: 'potassium manganate(VII)' };

function purityTail(core, analyte, sampleLabel) {
  const mass = core.nTotal * analyte.mr;
  const pct = mass / core.sampleMass * 100;
  const noScalePct = pct / core.factor;
  return [
    step({
      prompt: `Mass of ${analyte.f} in the sample`, answer: mass, unit: 'g',
      working: [`m = n × Mr = ${fmt(core.nTotal)} × ${analyte.mr} = ${fmt(mass)} g`],
      traps: [{ value: core.nA * analyte.mr, message: TRAP.noScale(core.va, core.vf) }],
    }),
    step({
      prompt: `Percentage by mass of ${analyte.f} in ${sampleLabel}`, answer: pct, unit: '%', tol: 0.008,
      working: [`% = ${fmt(mass)} ÷ ${fdp(core.sampleMass, core.sampleMass < 1 ? 3 : 2)} × 100 = ${fdp(pct, 1)}%`],
      traps: [{ value: noScalePct, message: TRAP.noScale(core.va, core.vf) }, { value: core.sampleMass / mass * 100, message: 'Percentage = mass of pure substance ÷ mass of sample × 100. You have the fraction upside-down.' }],
    }),
  ];
}

T.push({
  id: 'ali-carbonate', mode: 'aliquot', title: 'Purity of sodium carbonate',
  build: (t) => {
    const analyte = { f: 'Na₂CO₃', mr: MR.Na2CO3 };
    const core = solidTitration(t, {
      analyte, titrant: HCl, ratio: 0.5, ratioText: '1 mol Na₂CO₃ reacts with 2 mol HCl',
      equation: 'Na₂CO₃ + 2HCl → 2NaCl + H₂O + CO₂', titrantConcs: [0.100, 0.150, 0.200, 0.0500], purity: [0.82, 0.985],
    });
    return {
      sig: `${core.sampleMass}|${core.titre}|${core.vf}/${core.va}|${core.cT}`,
      scenario: [
        `${fdp(core.sampleMass, 2)} g of impure sodium carbonate was dissolved in distilled water and the solution made up to ${core.vf} cm³ in a volumetric flask.`,
        `${fdp(core.va, 1)} cm³ portions of this solution were titrated with ${fmt(core.cT)} mol dm⁻³ hydrochloric acid using methyl orange indicator. The mean titre was ${fdp(core.titre, 2)} cm³.`,
      ],
      question: 'Calculate the percentage purity of the sodium carbonate.',
      steps: [...core.steps, ...purityTail(core, analyte, 'the sample')],
    };
  },
});

T.push({
  id: 'ali-bicarb', mode: 'aliquot', title: 'Indigestion tablet: sodium hydrogencarbonate content',
  build: (t) => {
    const analyte = { f: 'NaHCO₃', mr: MR.NaHCO3 };
    const core = solidTitration(t, {
      analyte, titrant: HCl, ratio: 1, ratioText: '1 mol NaHCO₃ reacts with 1 mol HCl',
      equation: 'NaHCO₃ + HCl → NaCl + H₂O + CO₂', titrantConcs: [0.100, 0.0500, 0.150], purity: [0.55, 0.85],
    }, [0.8, 6]);
    return {
      sig: `${core.sampleMass}|${core.titre}|${core.vf}/${core.va}|${core.cT}`,
      scenario: [
        `An indigestion tablet of mass ${fdp(core.sampleMass, core.sampleMass < 1 ? 3 : 2)} g was crushed, dissolved and made up to ${core.vf} cm³ with distilled water.`,
        `A ${fdp(core.va, 1)} cm³ portion required ${fdp(core.titre, 2)} cm³ of ${fmt(core.cT)} mol dm⁻³ hydrochloric acid for neutralisation.`,
      ],
      question: 'Calculate the percentage by mass of sodium hydrogencarbonate in the tablet.',
      steps: [...core.steps, ...purityTail(core, analyte, 'the tablet')],
    };
  },
});

T.push({
  id: 'ali-sulfamic', mode: 'aliquot', title: 'Purity of sulfamic acid descaler',
  build: (t) => {
    const analyte = { f: 'NH₂SO₃H', mr: MR.NH2SO3H };
    const core = solidTitration(t, {
      analyte, titrant: NaOH, ratio: 1, ratioText: 'Sulfamic acid is monoprotic: 1 mol reacts with 1 mol NaOH',
      equation: 'NH₂SO₃H + NaOH → NH₂SO₃Na + H₂O', titrantConcs: [0.100, 0.0800, 0.120, 0.150], purity: [0.86, 0.99],
    });
    return {
      sig: `${core.sampleMass}|${core.titre}|${core.vf}/${core.va}|${core.cT}`,
      scenario: [
        `${fdp(core.sampleMass, core.sampleMass < 1 ? 3 : 2)} g of a kettle descaler containing sulfamic acid, NH₂SO₃H, was dissolved and made up to ${core.vf} cm³.`,
        `${fdp(core.va, 1)} cm³ of this solution was titrated with ${fmt(core.cT)} mol dm⁻³ sodium hydroxide; the mean titre was ${fdp(core.titre, 2)} cm³.`,
      ],
      question: 'Calculate the percentage by mass of sulfamic acid in the descaler.',
      steps: [...core.steps, ...purityTail(core, analyte, 'the descaler')],
    };
  },
});

function hydrateTail(core, anhydMr, anhydF, hydrateF, sampleMass) {
  const mrFound = sampleMass / core.nTotal;
  const x = (mrFound - anhydMr) / MR.H2O;
  return [
    step({
      prompt: `Mr of ${hydrateF} (mass ÷ moles)`, answer: mrFound, unit: '', sf: 4, tol: 0.01,
      working: [`Mr = ${fdp(sampleMass, 2)} ÷ ${fmt(core.nTotal)} = ${fmt(mrFound, 4)}`],
      traps: [{ value: sampleMass / core.nA, message: TRAP.noScale(core.va, core.vf) }],
    }),
    step({
      prompt: 'Value of x (number of water molecules)', answer: x, unit: '', mode: 'int',
      working: [`Mass of water per mole = ${fmt(mrFound, 4)} − ${anhydMr} = ${fmt(mrFound - anhydMr, 3)}`, `x = ${fmt(mrFound - anhydMr, 3)} ÷ ${MR.H2O} = ${fdp(x, 2)} ≈ ${Math.round(x)}`, `Formula: ${hydrateF.replace('x', Math.round(x))}`],
      traps: [{ value: (sampleMass / core.nA - anhydMr) / MR.H2O, message: TRAP.noScale(core.va, core.vf) }, { value: mrFound / MR.H2O, message: `Subtract Mr of the anhydrous ${anhydF} (${anhydMr}) before dividing by 18.0.` }],
    }),
  ];
}

T.push({
  id: 'ali-washing-soda', mode: 'aliquot', title: 'Water of crystallisation in washing soda',
  build: (t) => {
    const x = t.pick([10, 10, 7, 1]);
    const hydrMr = MR.Na2CO3 + x * MR.H2O;
    const analyte = { f: 'Na₂CO₃', mr: hydrMr };
    const core = solidTitration(t, {
      analyte, titrant: HCl, ratio: 0.5, ratioText: '1 mol Na₂CO₃ reacts with 2 mol HCl',
      equation: 'Na₂CO₃ + 2HCl → 2NaCl + H₂O + CO₂', titrantConcs: [0.100, 0.150, 0.200, 0.0500],
    }, [1.2, 15]);
    const sampleMass = roundDp(core.nTotal * hydrMr, 2);
    return {
      sig: `${x}|${sampleMass}|${core.titre}|${core.vf}/${core.va}|${core.cT}`,
      scenario: [
        `${fdp(sampleMass, 2)} g of hydrated sodium carbonate, Na₂CO₃·xH₂O, was dissolved and made up to ${core.vf} cm³ with distilled water.`,
        `${fdp(core.va, 1)} cm³ of this solution required ${fdp(core.titre, 2)} cm³ of ${fmt(core.cT)} mol dm⁻³ hydrochloric acid for complete reaction.`,
      ],
      question: 'Calculate the value of x.',
      steps: [...core.steps, ...hydrateTail(core, MR.Na2CO3, 'Na₂CO₃', 'Na₂CO₃·xH₂O', sampleMass)],
    };
  },
});

T.push({
  id: 'ali-ethanedioic', mode: 'aliquot', title: 'Water of crystallisation in ethanedioic acid',
  build: (t) => {
    const x = 2;
    const hydrMr = MR.H2C2O4 + x * MR.H2O;
    const analyte = { f: 'H₂C₂O₄', mr: hydrMr };
    const core = solidTitration(t, {
      analyte, titrant: NaOH, ratio: 0.5, ratioText: 'Ethanedioic acid is diprotic: 1 mol reacts with 2 mol NaOH',
      equation: 'H₂C₂O₄ + 2NaOH → Na₂C₂O₄ + 2H₂O', titrantConcs: [0.100, 0.0800, 0.120, 0.150],
    }, [0.8, 6]);
    const sampleMass = roundDp(core.nTotal * hydrMr, 2);
    return {
      sig: `${sampleMass}|${core.titre}|${core.vf}/${core.va}|${core.cT}`,
      scenario: [
        `${fdp(sampleMass, 2)} g of hydrated ethanedioic acid crystals, H₂C₂O₄·xH₂O, were dissolved and made up to ${core.vf} cm³ in a volumetric flask.`,
        `${fdp(core.va, 1)} cm³ portions were titrated with ${fmt(core.cT)} mol dm⁻³ sodium hydroxide. The mean titre was ${fdp(core.titre, 2)} cm³.`,
      ],
      question: 'Calculate the value of x.',
      steps: [...core.steps, ...hydrateTail(core, MR.H2C2O4, 'H₂C₂O₄', 'H₂C₂O₄·xH₂O', sampleMass)],
    };
  },
});

const GROUP1 = [
  { el: 'Li', name: 'lithium' }, { el: 'Na', name: 'sodium' }, { el: 'K', name: 'potassium' }, { el: 'Rb', name: 'rubidium' }, { el: 'Cs', name: 'caesium' },
];

T.push({
  id: 'ali-identify-carbonate', mode: 'aliquot', title: 'Identify a Group 1 carbonate',
  build: (t) => {
    const metal = t.pick(GROUP1);
    const carbMr = roundDp(2 * AR[metal.el] + MR.CO3, 1);
    const analyte = { f: 'M₂CO₃', mr: carbMr };
    const core = solidTitration(t, {
      analyte, titrant: HCl, ratio: 0.5, ratioText: '1 mol M₂CO₃ reacts with 2 mol HCl',
      equation: 'M₂CO₃ + 2HCl → 2MCl + H₂O + CO₂', titrantConcs: [0.100, 0.150, 0.200, 0.0500],
    }, [0.5, 12]);
    const sampleMass = roundDp(core.nTotal * carbMr, core.nTotal * carbMr < 1 ? 3 : 2);
    const mrFound = sampleMass / core.nTotal;
    const arFound = (mrFound - MR.CO3) / 2;
    return {
      sig: `${metal.el}|${sampleMass}|${core.titre}|${core.vf}/${core.va}|${core.cT}`,
      scenario: [
        `${fdp(sampleMass, sampleMass < 1 ? 3 : 2)} g of an unknown Group 1 carbonate, M₂CO₃, was dissolved and made up to ${core.vf} cm³.`,
        `${fdp(core.va, 1)} cm³ of the solution reacted exactly with ${fdp(core.titre, 2)} cm³ of ${fmt(core.cT)} mol dm⁻³ hydrochloric acid.`,
      ],
      question: 'Calculate the relative atomic mass of M and identify the metal.',
      steps: [
        ...core.steps,
        step({
          prompt: 'Mr of M₂CO₃', answer: mrFound, unit: '', sf: 4, tol: 0.012,
          working: [`Mr = ${fdp(sampleMass, sampleMass < 1 ? 3 : 2)} ÷ ${fmt(core.nTotal)} = ${fmt(mrFound, 4)}`],
          traps: [{ value: sampleMass / core.nA, message: TRAP.noScale(core.va, core.vf) }],
        }),
        step({
          prompt: 'Ar of M', answer: arFound, unit: '', tol: 0.03,
          working: [`2 × Ar(M) = ${fmt(mrFound, 4)} − ${MR.CO3} (CO₃) → Ar(M) = ${fmt(arFound, 3)}`, `This is closest to ${metal.name} (Ar = ${AR[metal.el]}), so M = ${metal.el}.`],
          traps: [{ value: mrFound - MR.CO3, message: 'There are TWO M atoms in M₂CO₃: divide the remaining mass by 2.' }, { value: (sampleMass / core.nA - MR.CO3) / 2, message: TRAP.noScale(core.va, core.vf) }],
        }),
      ],
      finalNote: `M is ${metal.name} (${metal.el}).`,
    };
  },
});

T.push({
  id: 'ali-iron-tablet', mode: 'aliquot', title: 'Iron tablets (redox, A2)', level: 'A2',
  build: (t) => {
    const analyte = { f: 'Fe²⁺', mr: AR.Fe };
    const core = solidTitration(t, {
      analyte, titrant: KMnO4, ratio: 5, ratioText: '1 mol MnO₄⁻ oxidises 5 mol Fe²⁺',
      equation: 'MnO₄⁻ + 8H⁺ + 5Fe²⁺ → Mn²⁺ + 4H₂O + 5Fe³⁺', titrantConcs: [0.00500, 0.0100, 0.0200, 0.00200],
      titreMin: 12, titreMax: 26, aliquot: t.pick([{ vf: 250, va: 25.0 }, { vf: 100, va: 10.0 }, { vf: 250, va: 50.0 }, { vf: 200, va: 20.0 }]),
    }, [0.2, 0.9]);
    const nTablets = t.pick([1, 2, 3, 5]);
    const massFe = core.nTotal * AR.Fe;
    const perTabletMg = massFe / nTablets * 1000;
    const mgDp = 0;
    return {
      sig: `${nTablets}|${core.titre}|${core.vf}/${core.va}|${core.cT}`,
      scenario: [
        `${nTablets === 1 ? 'One iron tablet was' : `${nTablets} iron tablets were`} dissolved in dilute sulfuric acid and the solution made up to ${core.vf} cm³ with distilled water.`,
        `${fdp(core.va, 1)} cm³ of this solution was titrated with ${fmt(core.cT)} mol dm⁻³ potassium manganate(VII). The mean titre was ${fdp(core.titre, 2)} cm³.`,
      ],
      question: `Calculate the mass of iron, in mg, in ONE tablet.`,
      steps: [
        ...core.steps.map((s, i) => (i === 0 ? { ...s, prompt: 'Moles of MnO₄⁻ in the titre', working: [s.working[0].replace('KMnO₄', 'MnO₄⁻')] } : s)),
        step({
          prompt: 'Mass of iron in the flask', answer: massFe, unit: 'g',
          working: [`m = ${fmt(core.nTotal)} × ${AR.Fe} = ${fmt(massFe)} g`],
          traps: [{ value: core.nA * AR.Fe, message: TRAP.noScale(core.va, core.vf) }, { value: core.nTotal * MR.FeSO4_7H2O, message: 'The question asks for the mass of iron, so use Ar(Fe) = 55.8, not Mr of FeSO₄·7H₂O.' }],
        }),
        step({
          prompt: 'Mass of iron in ONE tablet', answer: perTabletMg, unit: 'mg', tol: 0.012,
          working: nTablets === 1
            ? [`${fmt(massFe)} g × 1000 = ${fdp(perTabletMg, mgDp)} mg`]
            : [`${fmt(massFe)} g ÷ ${nTablets} tablets = ${fmt(massFe / nTablets)} g = ${fdp(perTabletMg, mgDp)} mg`],
          traps: [
            { value: massFe * 1000, message: nTablets > 1 ? `That is the iron in all ${nTablets} tablets. Divide by ${nTablets}.` : '' },
            { value: perTabletMg / core.factor, message: TRAP.noScale(core.va, core.vf) },
            { value: massFe / nTablets, message: 'The answer is required in mg: multiply grams by 1000.' },
          ].filter((x) => x.message),
        }),
      ],
    };
  },
});

const LIQUIDS = [
  { id: 'vinegar', desc: 'white vinegar', analyte: { f: 'CH₃COOH', name: 'ethanoic acid', mr: MR.CH3COOH }, titrant: NaOH, ratio: 1, ratioText: '1 mol CH₃COOH reacts with 1 mol NaOH', equation: 'CH₃COOH + NaOH → CH₃COONa + H₂O', range: [0.65, 1.05], concs: [0.100, 0.0800, 0.120] },
  { id: 'battery', desc: 'car battery acid', analyte: { f: 'H₂SO₄', name: 'sulfuric acid', mr: MR.H2SO4 }, titrant: NaOH, ratio: 0.5, ratioText: '1 mol H₂SO₄ reacts with 2 mol NaOH', equation: 'H₂SO₄ + 2NaOH → Na₂SO₄ + 2H₂O', range: [2.5, 5.0], concs: [0.100, 0.200, 0.150] },
  { id: 'drain', desc: 'oven cleaner containing sodium hydroxide', analyte: { f: 'NaOH', name: 'sodium hydroxide', mr: MR.NaOH }, titrant: HCl, ratio: 1, ratioText: '1 mol NaOH reacts with 1 mol HCl', equation: 'NaOH + HCl → NaCl + H₂O', range: [1.5, 5.0], concs: [0.100, 0.200, 0.150] },
  { id: 'drain-h2so4', desc: 'drain cleaner containing sodium hydroxide', analyte: { f: 'NaOH', name: 'sodium hydroxide', mr: MR.NaOH }, titrant: { f: 'H₂SO₄', name: 'sulfuric acid' }, ratio: 2, ratioText: '2 mol NaOH react with 1 mol H₂SO₄', equation: '2NaOH + H₂SO₄ → Na₂SO₄ + 2H₂O', range: [1.5, 5.0], concs: [0.0500, 0.100, 0.0750] },
  { id: 'descaler', desc: 'limescale remover containing hydrochloric acid', analyte: { f: 'HCl', name: 'hydrochloric acid', mr: MR.HCl }, titrant: NaOH, ratio: 1, ratioText: '1 mol HCl reacts with 1 mol NaOH', equation: 'HCl + NaOH → NaCl + H₂O', range: [1.0, 4.0], concs: [0.100, 0.200, 0.150] },
  { id: 'ammonia', desc: 'household ammonia cleaner', analyte: { f: 'NH₃', name: 'ammonia', mr: MR.NH3 }, titrant: HCl, ratio: 1, ratioText: '1 mol NH₃ reacts with 1 mol HCl', equation: 'NH₃ + HCl → NH₄Cl', range: [0.8, 3.0], concs: [0.100, 0.200, 0.150] },
];

T.push({
  id: 'ali-liquid', mode: 'aliquot', title: 'Concentration of a household product',
  build: (t) => {
    const L = t.pick(LIQUIDS);
    let core = null;
    let vs = 0;
    let cOrig = 0;
    for (let i = 0; i < 60; i++) {
      vs = t.pick([10.0, 20.0, 25.0, 5.0]);
      const ali = t.pick(ALIQUOTS);
      core = titrationCore(t, { analyte: L.analyte, titrant: L.titrant, ratio: L.ratio, ratioText: L.ratioText, equation: L.equation, titrantConc: t.pick(L.concs), aliquot: ali });
      cOrig = core.nTotal / (vs / 1000);
      if (cOrig >= L.range[0] && cOrig <= L.range[1]) break;
    }
    const cDiluted = core.nA / (core.va / 1000);
    const askMass = t.chance(0.4);
    const gdm3 = cOrig * L.analyte.mr;
    const steps = [
      ...core.steps,
      step({
        prompt: `Concentration of ${L.analyte.f} in the original ${L.desc}`, answer: cOrig, unit: 'mol dm⁻³',
        working: [`The ${core.vf} cm³ flask contains all the ${L.analyte.f} from the ${fdp(vs, 1)} cm³ sample.`, `c = ${fmt(core.nTotal)} ÷ (${fdp(vs, 1)} ÷ 1000) = ${fmt(cOrig)} mol dm⁻³`],
        traps: [
          { value: cDiluted, message: TRAP.noDilution(core.vf / vs) },
          { value: core.nTotal / (core.vf / 1000), message: `You divided by the flask volume. That gives the diluted concentration. All ${fmt(core.nTotal)} mol came from the ${fdp(vs, 1)} cm³ sample, so divide by ${fdp(vs, 1)} cm³.` },
          { value: core.nA / (vs / 1000), message: TRAP.noScale(core.va, core.vf) },
        ],
      }),
    ];
    if (askMass) {
      steps.push(step({
        prompt: `Concentration of ${L.analyte.f} in g dm⁻³`, answer: gdm3, unit: 'g dm⁻³',
        working: [`g dm⁻³ = mol dm⁻³ × Mr = ${fmt(cOrig)} × ${L.analyte.mr} = ${fmt(gdm3)} g dm⁻³`],
        traps: [{ value: cOrig / L.analyte.mr, message: 'To convert mol dm⁻³ into g dm⁻³, multiply by Mr (not divide).' }],
      }));
    }
    return {
      sig: `${L.id}|${vs}|${core.titre}|${core.vf}/${core.va}|${core.cT}|${askMass}`,
      scenario: [
        `${fdp(vs, 1)} cm³ of ${L.desc} was pipetted into a ${core.vf} cm³ volumetric flask and made up to the mark with distilled water.`,
        `${fdp(core.va, 1)} cm³ of the diluted solution required ${fdp(core.titre, 2)} cm³ of ${fmt(core.cT)} mol dm⁻³ ${L.titrant.name} for neutralisation.`,
      ],
      question: `Calculate the concentration of ${L.analyte.name} in the original ${L.desc}${askMass ? ', in mol dm⁻³ and in g dm⁻³' : ', in mol dm⁻³'}.`,
      steps,
    };
  },
});

/* ---------- GRAVIMETRIC ---------- */

const SULFATE_SAMPLES = [
  { id: 'amsulf', desc: 'a lawn fertiliser containing ammonium sulfate', f: '(NH₄)₂SO₄', mr: mr({ N: 2, H: 8, S: 1, O: 4 }), purity: [0.6, 0.95] },
  { id: 'epsom', desc: 'impure Epsom salts', f: 'MgSO₄·7H₂O', mr: mr({ Mg: 1, S: 1, O: 11, H: 14 }), purity: [0.85, 0.99] },
  { id: 'k2so4', desc: 'a potash fertiliser containing potassium sulfate', f: 'K₂SO₄', mr: mr({ K: 2, S: 1, O: 4 }), purity: [0.7, 0.96] },
  { id: 'cuso4', desc: 'impure copper(II) sulfate crystals', f: 'CuSO₄·5H₂O', mr: mr({ Cu: 1, S: 1, O: 9, H: 10 }), purity: [0.85, 0.99] },
  { id: 'feso4', desc: 'iron supplement tablets containing iron(II) sulfate', f: 'FeSO₄·7H₂O', mr: MR.FeSO4_7H2O, purity: [0.4, 0.8] },
];

T.push({
  id: 'grav-sulfate', mode: 'gravimetric', title: 'Sulfate content by precipitation as BaSO₄',
  build: (t) => {
    const S = t.pick(SULFATE_SAMPLES);
    const useAliquot = t.chance(0.65);
    const ali = useAliquot ? t.pick(ALIQUOTS.filter((a) => a.vf / a.va <= 10)) : { vf: 1, va: 1 };
    const factor = ali.vf / ali.va;
    let sampleMass = 0;
    let ppt = 0;
    for (let i = 0; i < 40; i++) {
      ppt = roundDp(t.uniform(0.35, 1.6), 3);
      const nTot = ppt / MR.BaSO4 * factor;
      sampleMass = roundDp(nTot * S.mr / t.uniform(S.purity[0], S.purity[1]), 2);
      if (sampleMass >= 0.5 && sampleMass <= 20) break;
    }
    const nPpt = ppt / MR.BaSO4;
    const nTot = nPpt * factor;
    const askPctSulfate = t.chance(0.35);
    const mass = nTot * (askPctSulfate ? MR.SO4 : S.mr);
    const pct = mass / sampleMass * 100;
    const target = askPctSulfate ? 'SO₄²⁻' : S.f;
    const targetMr = askPctSulfate ? MR.SO4 : S.mr;
    const scenario = useAliquot
      ? [
        `${fdp(sampleMass, 2)} g of ${S.desc} was dissolved in water and made up to ${ali.vf} cm³ in a volumetric flask.`,
        `Excess barium chloride solution was added to a ${fdp(ali.va, 1)} cm³ portion. The white precipitate of barium sulfate was filtered, washed, dried and weighed: ${fdp(ppt, 3)} g.`,
      ]
      : [
        `${fdp(sampleMass, 2)} g of ${S.desc} was dissolved in water and excess barium chloride solution was added.`,
        `The white precipitate of barium sulfate was filtered, washed, dried to constant mass and weighed: ${fdp(ppt, 3)} g.`,
      ];
    const steps = [
      step({
        prompt: 'Moles of BaSO₄ precipitate', answer: nPpt, unit: 'mol',
        working: ['Ba²⁺(aq) + SO₄²⁻(aq) → BaSO₄(s)', `Mr(BaSO₄) = 137.3 + 32.1 + (4 × 16.0) = ${MR.BaSO4}`, `n = ${fdp(ppt, 3)} ÷ ${MR.BaSO4} = ${fmt(nPpt)} mol`],
        traps: [
          { value: ppt / AR.S, message: TRAP.arNotMr('S', AR.S, 'BaSO₄', MR.BaSO4) },
          { value: ppt / AR.Ba, message: TRAP.arNotMr('Ba', AR.Ba, 'BaSO₄', MR.BaSO4) },
          { value: ppt / MR.SO4, message: `You divided by Mr(SO₄²⁻) = ${MR.SO4}. The precipitate weighed is BaSO₄ (${MR.BaSO4}).` },
        ],
      }),
    ];
    if (useAliquot) {
      steps.push(step({
        prompt: `Moles of sulfate in the whole ${ali.vf} cm³ flask`, answer: nTot, unit: 'mol',
        working: [`1 mol BaSO₄ forms from 1 mol SO₄²⁻`, `Scale factor = ${ali.vf} ÷ ${fdp(ali.va, 1)} = ${fmtFactor(factor)}`, `n = ${fmt(nPpt)} × ${fmtFactor(factor)} = ${fmt(nTot)} mol`],
        traps: [{ value: nPpt, message: TRAP.noScale(ali.va, ali.vf) }, { value: nPpt / factor, message: TRAP.scaleInverted(factor) }],
      }));
    }
    steps.push(step({
      prompt: `Mass of ${target} in the sample`, answer: mass, unit: 'g',
      working: [`m = ${fmt(nTot)} × ${targetMr} = ${fmt(mass)} g`],
      traps: [
        ...(useAliquot ? [{ value: nPpt * targetMr, message: TRAP.noScale(ali.va, ali.vf) }] : []),
        { value: nTot * MR.BaSO4, message: `That is a mass of BaSO₄. Convert moles into mass of ${target} using Mr(${target}) = ${targetMr}.` },
        { value: ppt / AR.S * factor * targetMr, message: TRAP.arNotMr('S', AR.S, 'BaSO₄', MR.BaSO4) },
      ],
    }));
    steps.push(step({
      prompt: `Percentage by mass of ${target} in the sample`, answer: pct, unit: '%', tol: 0.008,
      working: [`% = ${fmt(mass)} ÷ ${fdp(sampleMass, 2)} × 100 = ${fdp(pct, 1)}%`],
      traps: [
        ...(useAliquot ? [{ value: pct / factor, message: TRAP.noScale(ali.va, ali.vf) }] : []),
        { value: ppt / sampleMass * 100 * factor, message: `That is the percentage of BaSO₄, not ${target}. Convert the precipitate mass via moles first.` },
      ],
    }));
    return {
      sig: `${S.id}|${useAliquot ? `${ali.vf}/${ali.va}` : 'all'}|${sampleMass}|${ppt}|${askPctSulfate}`,
      scenario,
      question: `Calculate the percentage by mass of ${askPctSulfate ? 'sulfate ions, SO₄²⁻,' : S.f} in the ${S.desc.includes('tablets') ? 'tablets' : 'sample'}.`,
      steps,
    };
  },
});

const HALIDES = [
  { ion: 'Cl⁻', el: 'Cl', ppt: 'AgCl', pptMr: MR.AgCl, colour: 'white', salts: [{ f: 'NaCl', name: 'sodium chloride', mr: mr({ Na: 1, Cl: 1 }) }, { f: 'KCl', name: 'potassium chloride', mr: mr({ K: 1, Cl: 1 }) }] },
  { ion: 'Br⁻', el: 'Br', ppt: 'AgBr', pptMr: MR.AgBr, colour: 'cream', salts: [{ f: 'KBr', name: 'potassium bromide', mr: mr({ K: 1, Br: 1 }) }, { f: 'NaBr', name: 'sodium bromide', mr: mr({ Na: 1, Br: 1 }) }] },
  { ion: 'I⁻', el: 'I', ppt: 'AgI', pptMr: MR.AgI, colour: 'yellow', salts: [{ f: 'KI', name: 'potassium iodide', mr: mr({ K: 1, I: 1 }) }, { f: 'NaI', name: 'sodium iodide', mr: mr({ Na: 1, I: 1 }) }] },
];

T.push({
  id: 'grav-halide-solid', mode: 'gravimetric', title: 'Halide content by precipitation with silver nitrate',
  build: (t) => {
    const H = t.pick(HALIDES);
    const salt = t.pick(H.salts);
    const ali = t.pick([{ vf: 250, va: 25.0 }, { vf: 250, va: 50.0 }, { vf: 100, va: 25.0 }, { vf: 100, va: 20.0 }, { vf: 200, va: 50.0 }]);
    const factor = ali.vf / ali.va;
    const ppt = roundDp(t.uniform(0.25, 1.2), 3);
    const nPpt = ppt / H.pptMr;
    const nTot = nPpt * factor;
    const sampleMass = roundDp(nTot * salt.mr / t.uniform(0.7, 0.97), 2);
    const mass = nTot * salt.mr;
    const pct = mass / sampleMass * 100;
    return {
      sig: `${salt.f}|${ali.vf}/${ali.va}|${ppt}|${sampleMass}`,
      scenario: [
        `${fdp(sampleMass, 2)} g of a mixture containing ${salt.name} and an inert solid was shaken with water, filtered, and the filtrate made up to ${ali.vf} cm³.`,
        `Excess acidified silver nitrate solution was added to ${fdp(ali.va, 1)} cm³ of this solution. The ${H.colour} precipitate of ${H.ppt} was collected, washed and dried: mass ${fdp(ppt, 3)} g.`,
      ],
      question: `Calculate the percentage by mass of ${salt.f} in the mixture.`,
      steps: [
        step({
          prompt: `Moles of ${H.ppt} precipitate`, answer: nPpt, unit: 'mol',
          working: [`Ag⁺(aq) + ${H.ion}(aq) → ${H.ppt}(s)`, `n = ${fdp(ppt, 3)} ÷ ${H.pptMr} = ${fmt(nPpt)} mol`],
          traps: [{ value: ppt / AR[H.el], message: TRAP.arNotMr(H.el, AR[H.el], H.ppt, H.pptMr) }, { value: ppt / AR.Ag, message: TRAP.arNotMr('Ag', AR.Ag, H.ppt, H.pptMr) }],
        }),
        step({
          prompt: `Moles of ${salt.f} in the whole ${ali.vf} cm³`, answer: nTot, unit: 'mol',
          working: [`1 mol ${salt.f} gives 1 mol ${H.ion} gives 1 mol ${H.ppt}`, `n = ${fmt(nPpt)} × (${ali.vf} ÷ ${fdp(ali.va, 1)}) = ${fmt(nTot)} mol`],
          traps: [{ value: nPpt, message: TRAP.noScale(ali.va, ali.vf) }, { value: nPpt / factor, message: TRAP.scaleInverted(factor) }],
        }),
        step({
          prompt: `Mass of ${salt.f}`, answer: mass, unit: 'g',
          working: [`m = ${fmt(nTot)} × ${salt.mr} = ${fmt(mass)} g`],
          traps: [{ value: nPpt * salt.mr, message: TRAP.noScale(ali.va, ali.vf) }, { value: ppt * factor, message: `That is the mass of ${H.ppt}, not ${salt.f}.` }],
        }),
        step({
          prompt: `Percentage of ${salt.f} in the mixture`, answer: pct, unit: '%', tol: 0.008,
          working: [`% = ${fmt(mass)} ÷ ${fdp(sampleMass, 2)} × 100 = ${fdp(pct, 1)}%`],
          traps: [{ value: pct / factor, message: TRAP.noScale(ali.va, ali.vf) }, { value: ppt / AR[H.el] * factor * salt.mr / sampleMass * 100, message: TRAP.arNotMr(H.el, AR[H.el], H.ppt, H.pptMr) }],
        }),
      ],
    };
  },
});

T.push({
  id: 'grav-seawater', mode: 'gravimetric', title: 'Chloride concentration in seawater',
  build: (t) => {
    const vs = t.pick([10.0, 20.0, 25.0]);
    const vf = t.pick([100, 250]);
    const va = t.pick([25.0, 50.0].filter((v) => v < vf));
    const factor = vf / va;
    const cCl0 = t.uniform(0.50, 0.58);
    const nTot0 = cCl0 * vs / 1000;
    const ppt = roundDp(nTot0 / factor * MR.AgCl, 3);
    const nPpt = ppt / MR.AgCl;
    const nTot = nPpt * factor;
    const cCl = nTot / (vs / 1000);
    return {
      sig: `${vs}|${vf}/${va}|${ppt}`,
      scenario: [
        `${fdp(vs, 1)} cm³ of seawater was diluted to ${vf} cm³ with distilled water.`,
        `A ${fdp(va, 1)} cm³ portion of the diluted solution was treated with excess acidified silver nitrate. The white precipitate of silver chloride had a dry mass of ${fdp(ppt, 3)} g.`,
      ],
      question: 'Calculate the concentration of chloride ions in the original seawater, in mol dm⁻³.',
      steps: [
        step({
          prompt: 'Moles of AgCl', answer: nPpt, unit: 'mol',
          working: [`n = ${fdp(ppt, 3)} ÷ ${MR.AgCl} = ${fmt(nPpt)} mol`],
          traps: [{ value: ppt / AR.Cl, message: TRAP.arNotMr('Cl', AR.Cl, 'AgCl', MR.AgCl) }, { value: ppt / AR.Ag, message: TRAP.arNotMr('Ag', AR.Ag, 'AgCl', MR.AgCl) }],
        }),
        step({
          prompt: `Moles of Cl⁻ in the whole ${vf} cm³ (= in the ${fdp(vs, 1)} cm³ of seawater)`, answer: nTot, unit: 'mol',
          working: [`n = ${fmt(nPpt)} × (${vf} ÷ ${fdp(va, 1)}) = ${fmt(nTot)} mol`],
          traps: [{ value: nPpt, message: TRAP.noScale(va, vf) }],
        }),
        step({
          prompt: 'Concentration of Cl⁻ in the seawater', answer: cCl, unit: 'mol dm⁻³',
          working: [`c = ${fmt(nTot)} ÷ (${fdp(vs, 1)} ÷ 1000) = ${fmt(cCl)} mol dm⁻³`],
          traps: [
            { value: nPpt / (va / 1000), message: TRAP.noDilution(vf / vs) },
            { value: nTot / (vf / 1000), message: TRAP.noDilution(vf / vs) },
            { value: nPpt / (vs / 1000), message: TRAP.noScale(va, vf) },
            { value: ppt / AR.Cl * factor / (vs / 1000), message: TRAP.arNotMr('Cl', AR.Cl, 'AgCl', MR.AgCl) },
          ],
        }),
      ],
    };
  },
});

const GROUP2 = [{ el: 'Mg', name: 'magnesium' }, { el: 'Ca', name: 'calcium' }, { el: 'Sr', name: 'strontium' }, { el: 'Ba', name: 'barium' }];

T.push({
  id: 'grav-group2-chloride', mode: 'gravimetric', title: 'Identify a Group 2 chloride',
  build: (t) => {
    const M = t.pick(GROUP2);
    const saltMr = roundDp(AR[M.el] + 2 * AR.Cl, 1);
    const sampleMass = roundDp(t.uniform(0.25, 0.9), 3);
    const nSalt0 = sampleMass / saltMr;
    const ppt = roundDp(nSalt0 * 2 * MR.AgCl, 3);
    const nAgCl = ppt / MR.AgCl;
    const nSalt = nAgCl / 2;
    const mrFound = sampleMass / nSalt;
    const arFound = mrFound - 2 * AR.Cl;
    return {
      sig: `${M.el}|${sampleMass}|${ppt}`,
      scenario: [
        `${fdp(sampleMass, 3)} g of an anhydrous Group 2 chloride, MCl₂, was dissolved in water and excess acidified silver nitrate solution was added.`,
        `The silver chloride precipitate was filtered, washed and dried to constant mass: ${fdp(ppt, 3)} g.`,
      ],
      question: 'Calculate the relative atomic mass of M and identify the metal.',
      steps: [
        step({ prompt: 'Moles of AgCl', answer: nAgCl, unit: 'mol', working: [`n = ${fdp(ppt, 3)} ÷ ${MR.AgCl} = ${fmt(nAgCl)} mol`], traps: [{ value: ppt / AR.Cl, message: TRAP.arNotMr('Cl', AR.Cl, 'AgCl', MR.AgCl) }] }),
        step({
          prompt: 'Moles of MCl₂', answer: nSalt, unit: 'mol',
          working: ['MCl₂ + 2AgNO₃ → 2AgCl + M(NO₃)₂', `Each MCl₂ gives 2 AgCl, so n(MCl₂) = ${fmt(nAgCl)} ÷ 2 = ${fmt(nSalt)} mol`],
          traps: [{ value: nAgCl, message: TRAP.ratio('each MCl₂ contains two Cl⁻ ions, so it forms 2 mol AgCl. Divide by 2.') }, { value: nAgCl * 2, message: TRAP.ratio('1 mol MCl₂ forms 2 mol AgCl, so n(MCl₂) is HALF n(AgCl).') }],
        }),
        step({ prompt: 'Mr of MCl₂', answer: mrFound, unit: '', sf: 4, tol: 0.012, working: [`Mr = ${fdp(sampleMass, 3)} ÷ ${fmt(nSalt)} = ${fmt(mrFound, 4)}`], traps: [{ value: sampleMass / nAgCl, message: TRAP.ratio('use n(MCl₂), which is half n(AgCl).') }] }),
        step({
          prompt: 'Ar of M', answer: arFound, unit: '', tol: 0.03,
          working: [`Ar(M) = ${fmt(mrFound, 4)} − (2 × 35.5) = ${fmt(arFound, 3)}`, `This is closest to ${M.name} (Ar = ${AR[M.el]}), so M = ${M.el}.`],
          traps: [{ value: mrFound - AR.Cl, message: 'There are two chlorine atoms in MCl₂: subtract 2 × 35.5.' }, { value: sampleMass / nAgCl - 2 * AR.Cl, message: TRAP.ratio('n(MCl₂) is half n(AgCl).') }],
        }),
      ],
      finalNote: `M is ${M.name} (${M.el}).`,
    };
  },
});

const HYDRATES = [
  { f: 'CuSO₄·xH₂O', name: 'hydrated copper(II) sulfate', anhyd: 'CuSO₄', amr: mr({ Cu: 1, S: 1, O: 4 }), x: 5, colour: 'blue crystals turned white' },
  { f: 'MgSO₄·xH₂O', name: 'hydrated magnesium sulfate', anhyd: 'MgSO₄', amr: mr({ Mg: 1, S: 1, O: 4 }), x: 7, colour: 'crystals lost their water' },
  { f: 'BaCl₂·xH₂O', name: 'hydrated barium chloride', anhyd: 'BaCl₂', amr: mr({ Ba: 1, Cl: 2 }), x: 2, colour: 'crystals lost their water' },
  { f: 'ZnSO₄·xH₂O', name: 'hydrated zinc sulfate', anhyd: 'ZnSO₄', amr: mr({ Zn: 1, S: 1, O: 4 }), x: 7, colour: 'crystals lost their water' },
  { f: 'CaSO₄·xH₂O', name: 'gypsum (hydrated calcium sulfate)', anhyd: 'CaSO₄', amr: mr({ Ca: 1, S: 1, O: 4 }), x: 2, colour: 'gypsum lost its water' },
  { f: 'Na₂CO₃·xH₂O', name: 'washing soda crystals', anhyd: 'Na₂CO₃', amr: MR.Na2CO3, x: 10, colour: 'crystals lost their water' },
  { f: 'FeSO₄·xH₂O', name: 'hydrated iron(II) sulfate (heated under nitrogen)', anhyd: 'FeSO₄', amr: mr({ Fe: 1, S: 1, O: 4 }), x: 7, colour: 'green crystals turned white' },
];

T.push({
  id: 'grav-hydrate', mode: 'gravimetric', title: 'Water of crystallisation by heating to constant mass',
  build: (t) => {
    const H = t.pick(HYDRATES);
    const crucible = roundDp(t.uniform(14.5, 24.5), 2);
    const hydMass0 = t.uniform(1.6, 4.2);
    const nSalt0 = hydMass0 / (H.amr + H.x * MR.H2O);
    const anhydMass = roundDp(nSalt0 * H.amr, 2);
    const waterMass0 = nSalt0 * H.x * MR.H2O;
    const m1 = roundDp(crucible + anhydMass + waterMass0, 2);
    const m2 = roundDp(crucible + anhydMass, 2);
    const hyd = m1 - crucible;
    const anh = m2 - crucible;
    const water = m1 - m2;
    const nAnh = anh / H.amr;
    const nW = water / MR.H2O;
    const x = nW / nAnh;
    return {
      sig: `${H.anhyd}|${crucible}|${m1}|${m2}`,
      scenario: [
        `A student heated a sample of ${H.name}, ${H.f}, in a crucible until the ${H.colour}, then re-heated to constant mass.`,
        `Mass of empty crucible = ${fdp(crucible, 2)} g; crucible + hydrated salt = ${fdp(m1, 2)} g; crucible + residue after heating to constant mass = ${fdp(m2, 2)} g.`,
      ],
      question: 'Calculate the value of x.',
      steps: [
        step({ prompt: 'Mass of water lost', answer: water, unit: 'g', tol: 0.012, working: [`${fdp(m1, 2)} − ${fdp(m2, 2)} = ${fdp(water, 2)} g`] }),
        step({
          prompt: `Mass of anhydrous ${H.anhyd}`, answer: anh, unit: 'g', tol: 0.006,
          working: [`${fdp(m2, 2)} − ${fdp(crucible, 2)} = ${fdp(anh, 2)} g`],
          traps: [{ value: hyd, message: TRAP.usedHydrateMass() }, { value: m2, message: 'Subtract the mass of the empty crucible.' }],
        }),
        step({ prompt: `Moles of ${H.anhyd}`, answer: nAnh, unit: 'mol', working: [`n = ${fdp(anh, 2)} ÷ ${H.amr} = ${fmt(nAnh)} mol`], traps: [{ value: hyd / H.amr, message: TRAP.usedHydrateMass() }] }),
        step({ prompt: 'Moles of H₂O', answer: nW, unit: 'mol', working: [`n = ${fdp(water, 2)} ÷ ${MR.H2O} = ${fmt(nW)} mol`] }),
        step({
          prompt: 'Value of x', answer: x, mode: 'int',
          working: [`x = n(H₂O) ÷ n(${H.anhyd}) = ${fmt(nW)} ÷ ${fmt(nAnh)} = ${fdp(x, 2)} ≈ ${Math.round(x)}`, `Formula: ${H.f.replace('x', Math.round(x))}`],
          traps: [{ value: nAnh / nW, message: 'Your ratio is upside-down: x = moles of water ÷ moles of anhydrous salt.' }, { value: nW / (hyd / H.amr), message: TRAP.usedHydrateMass() }],
        }),
      ],
    };
  },
});

T.push({
  id: 'grav-ppt-mass', mode: 'gravimetric', title: 'Predict the precipitate mass',
  build: (t) => {
    const opt = t.pick([
      { salt: 'barium chloride', f: 'BaCl₂', reagent: 'excess sodium sulfate', ppt: 'BaSO₄', pptMr: MR.BaSO4, ratio: 1, eq: 'Ba²⁺ + SO₄²⁻ → BaSO₄', el: 'Ba' },
      { salt: 'magnesium chloride', f: 'MgCl₂', reagent: 'excess silver nitrate', ppt: 'AgCl', pptMr: MR.AgCl, ratio: 2, eq: 'Ag⁺ + Cl⁻ → AgCl (2 Cl⁻ per MgCl₂)', el: 'Cl' },
      { salt: 'calcium chloride', f: 'CaCl₂', reagent: 'excess silver nitrate', ppt: 'AgCl', pptMr: MR.AgCl, ratio: 2, eq: 'Ag⁺ + Cl⁻ → AgCl (2 Cl⁻ per CaCl₂)', el: 'Cl' },
      { salt: 'sodium sulfate', f: 'Na₂SO₄', reagent: 'excess barium chloride', ppt: 'BaSO₄', pptMr: MR.BaSO4, ratio: 1, eq: 'Ba²⁺ + SO₄²⁻ → BaSO₄', el: 'S' },
      { salt: 'potassium iodide', f: 'KI', reagent: 'excess silver nitrate', ppt: 'AgI', pptMr: MR.AgI, ratio: 1, eq: 'Ag⁺ + I⁻ → AgI', el: 'I' },
    ]);
    const c = roundSf(t.uniform(0.05, 0.5), 3);
    const vs = t.pick([10.0, 20.0, 25.0, 50.0]);
    const vf = t.pick([100, 250]);
    const va = t.pick([10.0, 25.0, 50.0].filter((v) => v < vf));
    const factor = vf / va;
    const nAli = c * vs / 1000 / factor;
    const nPpt = nAli * opt.ratio;
    const mass = nPpt * opt.pptMr;
    const dilC = c * vs / vf;
    return {
      sig: `${opt.f}|${c}|${vs}|${vf}/${va}`,
      scenario: [
        `${fdp(vs, 1)} cm³ of ${fmt(c)} mol dm⁻³ ${opt.salt} solution, ${opt.f}, was diluted to ${vf} cm³.`,
        `${opt.reagent.charAt(0).toUpperCase() + opt.reagent.slice(1)} solution was added to a ${fdp(va, 1)} cm³ portion of the diluted solution.`,
      ],
      question: `Calculate the mass of ${opt.ppt} precipitate formed.`,
      steps: [
        step({
          prompt: `Concentration of ${opt.f} after dilution`, answer: dilC, unit: 'mol dm⁻³',
          working: [`c = ${fmt(c)} × ${fdp(vs, 1)} ÷ ${vf} = ${fmt(dilC)} mol dm⁻³`],
          traps: [{ value: c, message: 'The solution was diluted before the portion was taken: apply the dilution factor first.' }],
        }),
        step({
          prompt: `Moles of ${opt.f} in the ${fdp(va, 1)} cm³ portion`, answer: nAli, unit: 'mol',
          working: [`n = ${fmt(dilC)} × ${fdp(va, 1)} ÷ 1000 = ${fmt(nAli)} mol`],
          traps: [{ value: c * va / 1000, message: TRAP.noDilution(vf / vs) }, { value: c * vs / 1000, message: `That is the amount in the whole flask. Only a ${fdp(va, 1)} cm³ portion was used, so scale down by ${fmtFactor(factor)}.` }],
        }),
        step({
          prompt: `Moles of ${opt.ppt}`, answer: nPpt, unit: 'mol',
          working: [opt.eq, opt.ratio === 1 ? `n(${opt.ppt}) = n(${opt.f}) = ${fmt(nPpt)} mol` : `n(${opt.ppt}) = ${fmt(nAli)} × ${opt.ratio} = ${fmt(nPpt)} mol`],
          traps: opt.ratio !== 1 ? [{ value: nAli, message: TRAP.ratio(`each ${opt.f} provides 2 Cl⁻ ions, so 2 mol AgCl form per mol ${opt.f}.`) }] : [],
        }),
        step({
          prompt: `Mass of ${opt.ppt}`, answer: mass, unit: 'g',
          working: [`m = ${fmt(nPpt)} × ${opt.pptMr} = ${fmt(mass)} g`],
          traps: [{ value: nPpt * AR[opt.el], message: `Use Mr of the precipitate ${opt.ppt} (${opt.pptMr}), not Ar of ${opt.el}.` }, { value: mass * factor, message: `That is the mass if the whole ${vf} cm³ were used. Only ${fdp(va, 1)} cm³ was treated.` }],
        }),
      ],
    };
  },
});

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export const TEMPLATES = T;
export const MODES = ['dilution', 'aliquot', 'gravimetric'];

export function templatesFor(mode) {
  return mode === 'mixed' ? T : T.filter((x) => x.mode === mode);
}

/** Build a problem deterministically from template id + seed. */
export function buildProblem(templateId, seed) {
  const tpl = T.find((x) => x.id === templateId);
  if (!tpl) return null;
  const tools = makeTools(mulberry32(seed));
  const p = tpl.build(tools);
  // Drop traps that coincide with the correct answer (or with an earlier trap),
  // so feedback is never contradictory.
  p.steps = p.steps.map((st) => {
    const kept = [];
    for (const tr of st.traps) {
      if (!Number.isFinite(tr.value) || tr.value <= 0) continue;
      if (Math.abs(tr.value - st.answer) <= Math.abs(st.answer) * 0.02) continue;
      if (kept.some((k) => Math.abs(k.value - tr.value) <= Math.abs(tr.value) * 0.005)) continue;
      kept.push(tr);
    }
    return { ...st, traps: kept };
  });
  const code = `${tpl.id}.${(seed >>> 0).toString(36)}`;
  return {
    ...p,
    templateId: tpl.id,
    mode: tpl.mode,
    title: tpl.title,
    level: tpl.level || 'AS',
    seed,
    code,
    signature: `${tpl.id}|${p.sig}`,
  };
}

export function parseCode(code) {
  const m = String(code || '').trim().match(/^([a-z0-9-]+)\.([a-z0-9]+)$/i);
  if (!m) return null;
  const tpl = T.find((x) => x.id === m[1].toLowerCase());
  if (!tpl) return null;
  const seed = parseInt(m[2].toLowerCase(), 36);
  if (!Number.isFinite(seed)) return null;
  return { templateId: tpl.id, seed: seed >>> 0 };
}

/* ---------- No-repeat history (localStorage) ---------- */

const HISTORY_KEY = 'chempanion_dilution_history_v1';
const MAX_SIGS = 400;

export function loadHistory() {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(HISTORY_KEY) : null;
    const h = raw ? JSON.parse(raw) : null;
    return { sigs: Array.isArray(h?.sigs) ? h.sigs : [], recentTemplates: Array.isArray(h?.recentTemplates) ? h.recentTemplates : [] };
  } catch {
    return { sigs: [], recentTemplates: [] };
  }
}

export function saveHistory(h) {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(HISTORY_KEY, JSON.stringify({ sigs: h.sigs.slice(-MAX_SIGS), recentTemplates: h.recentTemplates.slice(-30) }));
  } catch {
    /* storage unavailable: history simply isn't persisted */
  }
}

const randomSeed = () => {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    return crypto.getRandomValues(new Uint32Array(1))[0];
  }
  return Math.floor(Math.random() * 4294967296);
};

/**
 * Pick the next problem for a mode, avoiding recently used templates (so the
 * student rotates through every scenario type) and any exact problem they
 * have seen before.
 */
export function nextProblem(mode, history = loadHistory()) {
  const pool = templatesFor(mode);
  const avoid = Math.min(pool.length - 1, mode === 'mixed' ? 8 : 3);
  const recent = history.recentTemplates.slice(-avoid);
  const fresh = pool.filter((x) => !recent.includes(x.id));
  const candidates = fresh.length ? fresh : pool;
  const tpl = candidates[Math.floor(Math.random() * candidates.length)];
  let problem = null;
  for (let i = 0; i < 25; i++) {
    problem = buildProblem(tpl.id, randomSeed());
    if (!history.sigs.includes(problem.signature)) break;
  }
  const updated = {
    sigs: [...history.sigs, problem.signature],
    recentTemplates: [...history.recentTemplates, tpl.id],
  };
  saveHistory(updated);
  return { problem, history: updated };
}
