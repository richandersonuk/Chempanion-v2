// Randomised question engine for the Measurement Uncertainty & % Error applet.
//
// Every question is built from a template + a numeric seed, so a "question code"
// (e.g. "unc-titre.k3f9a2") always regenerates the identical problem.
// Answers are recomputed from the rounded data shown to the student, so the
// worked solution matches what a candidate would get on paper.
//
// Traps come from WJEC examiner reports (2017–2025):
//  - not doubling ±0.05 cm³ (burette) or ±0.1 °C (thermometer) when a value is
//    the difference between two readings (e.g. 0.19% given instead of 0.38%)
//  - weighing by difference: each reading carries the balance uncertainty
//    (and ±0.5 mg must be converted to ±0.0005 g)
//  - burette readings recorded to 2 d.p. ending in 0 or 5 (27.00, not 26.99)
//  - mean titre to 2 d.p. (26.20, not 26.2)
//  - comparing % difference WITH the total % error before deciding whether two
//    results really differ
//  - giving answers to a sensible number of significant figures

/* ------------------------------------------------------------------ */
/* Seeded RNG + helpers                                                */
/* ------------------------------------------------------------------ */

function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const makeTools = (rng) => {
  const tools = {
    rng,
    pick: (arr) => arr[Math.floor(rng() * arr.length)],
    uniform: (min, max) => min + rng() * (max - min),
    int: (min, max) => min + Math.floor(rng() * (max - min + 1)),
    chance: (p) => rng() < p,
    shuffle: (arr) => {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
  };
  return tools;
};

const roundDp = (x, dp) => {
  const f = 10 ** dp;
  return Math.round((x + Number.EPSILON * Math.sign(x)) * f) / f;
};
const roundSf = (x, sf) => (x === 0 ? 0 : Number(x.toPrecision(sf)));
const truncSf = (x, sf) => {
  if (x === 0) return 0;
  const p = Math.floor(Math.log10(Math.abs(x))) - sf + 1;
  const f = 10 ** p;
  return Math.trunc(x / f + 1e-9) * f;
};
/** Number of decimal places needed to write an uncertainty such as 0.05 or 0.0005. */
const dpOf = (u) => {
  const s = String(u);
  return s.includes('.') ? s.split('.')[1].length : 0;
};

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
/** Percentages: 2 s.f. below 10 (e.g. 0.38, 3.3), otherwise 1 d.p. */
export const fpct = (x) => (Math.abs(x) >= 10 ? x.toFixed(1) : fmt(x, 2));
/** Absolute uncertainties: whole number from 100, 1 d.p. from 10, otherwise 2 s.f. */
const fabs = (x) => (Math.abs(x) >= 100 ? String(Math.round(x)) : Math.abs(x) >= 10 ? x.toFixed(1) : fmt(x, 2));

/* ------------------------------------------------------------------ */
/* Parsing & checking                                                  */
/* ------------------------------------------------------------------ */

export function parseNumber(raw) {
  if (raw === null || raw === undefined) return null;
  let s = String(raw).trim().replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/,/g, '').replace(/^±/, '').replace(/%$/, '');
  if (!s) return null;
  const supMap = { '⁻': '-', '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };
  s = s.replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => supMap[c]);
  const m = s.match(/^([+-]?\d*\.?\d+)(?:[x×*]10\^?([+-]?\d+))$/i);
  if (m) return parseFloat(m[1]) * 10 ** parseInt(m[2], 10);
  if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(s)) return null;
  const v = parseFloat(s);
  return Number.isFinite(v) ? v : null;
}

/** Mantissa digits of what the student typed (no sign, ±, %, or × 10ⁿ part). */
const mantissa = (raw) => {
  let s = String(raw).trim().replace(/\s+/g, '').replace(/[−–+-]/g, '').replace(/^±/, '').replace(/%$/, '');
  s = s.split(/[x×*]10|e/i)[0];
  return s;
};
export const countDp = (raw) => {
  const s = mantissa(raw);
  return s.includes('.') ? s.split('.')[1].length : 0;
};
export const countSf = (raw) => {
  const s = mantissa(raw);
  if (s.includes('.')) {
    const digits = s.replace('.', '').replace(/^0+/, '');
    return digits.length;
  }
  const digits = s.replace(/^0+/, '').replace(/0+$/, '');
  return digits.length;
};

/**
 * Check one step. Returns { status: 'correct'|'trap'|'wrong'|'invalid', message }.
 * Numeric steps: mode 'rel' (relative tolerance), 'dp' (value AND exactly dp decimal
 * places), 'sf' (value AND exactly `sfReq` significant figures), 'int'.
 * Choice steps: raw is the chosen option index.
 */
export function checkStep(st, raw) {
  if (st.kind === 'choice') {
    const idx = Number(raw);
    if (!Number.isInteger(idx) || idx < 0 || idx >= st.options.length) return { status: 'invalid', message: 'Choose one of the options.' };
    if (idx === st.answer) return { status: 'correct' };
    const why = st.options[idx].why;
    return why ? { status: 'trap', message: why } : { status: 'wrong', message: null };
  }

  const v = parseNumber(raw);
  if (v === null) return { status: 'invalid', message: 'Enter a number (you can use 1.23e-3 or 1.23 × 10^-3 for standard form).' };
  const ans = st.answer;
  const within = (x, target, rel) => Math.abs(x - target) <= Math.abs(target) * rel + 1e-12;

  if (st.positive && v < 0 && within(-v, ans, st.tol)) {
    return { status: 'trap', message: 'Percentage differences and uncertainties are given as positive values (the size of the difference). Drop the minus sign.' };
  }

  if (st.mode === 'int') {
    if (Math.abs(v - Math.round(ans)) < 0.25) return { status: 'correct' };
  } else if (st.mode === 'dp') {
    const half = 0.5 * 10 ** -st.dp + 1e-9;
    if (Math.abs(v - ans) <= half + (st.slack || 0)) {
      const d = countDp(raw);
      if (d === st.dp) return { status: 'correct' };
      return { status: 'trap', message: st.dpMessage || `Right value, wrong precision. Record this to ${st.dp} decimal places (${fdp(ans, st.dp)}).` };
    }
  } else if (st.mode === 'sf') {
    if (Math.abs(v - ans) <= Math.abs(ans) * 1e-9) {
      if (countSf(raw) === st.sfReq) return { status: 'correct' };
    }
    if (roundSf(v, st.sfReq) === ans || (Math.abs(v - ans) <= Math.abs(ans) * 1e-9)) {
      const n = countSf(raw);
      return { status: 'trap', message: `Your value is right but it has ${n} significant figure${n === 1 ? '' : 's'}. Give it to ${st.sfReq} s.f.: ${st.display}.` };
    }
  } else {
    // Correct if within tolerance, or if it is the true value correctly rounded to
    // the precision the student typed (at least 2 s.f.).
    const half = 0.5 * 10 ** -countDp(raw) * 1.0001;
    const rounded = (target) => countSf(raw) >= 2 && Math.abs(Math.abs(v) - Math.abs(target)) <= half && Math.sign(v) === Math.sign(target);
    if (within(v, ans, st.tol) || rounded(ans)) return { status: 'correct' };
    for (const a of st.alts) if (within(v, a, st.tol) || rounded(a)) return { status: 'correct' };
  }

  // Rounded too far (e.g. 0.4% for 0.38%)
  if (st.mode === 'rel' && ans !== 0 && countSf(raw) === 1 && Math.abs(v - roundSf(ans, 1)) <= Math.abs(ans) * 1e-9) {
    return { status: 'trap', message: `You have rounded too much. Give this value to at least 2 significant figures (${st.display || fpct(ans)}). Examiners withhold the mark for 1 s.f. answers.` };
  }
  for (const t of st.traps) {
    if (!Number.isFinite(t.value) || t.value === 0) continue;
    if (within(v, t.value, st.trapTol || 0.015)) return { status: 'trap', message: t.message };
  }

  if (st.mode === 'rel' && ans !== 0) {
    // Forgot × 100, or multiplied twice
    if (st.unit === '%') {
      if (within(v, ans / 100, 0.02)) return { status: 'trap', message: 'That is a fraction, not a percentage. Multiply by 100.' };
    }
  }
  return { status: 'wrong', message: null };
}

/* ------------------------------------------------------------------ */
/* Step builders                                                       */
/* ------------------------------------------------------------------ */

const step = (s) => ({ kind: 'num', mode: 'rel', tol: 0.02, traps: [], alts: [], unit: '', ...s });

/** Choice step; options are shuffled with the seeded RNG so the code reproduces them. */
const choice = (t, { prompt, correct, distractors, working }) => {
  const opts = t.shuffle([{ label: correct, ok: true }, ...distractors.map((d) => ({ label: d.label, why: d.why }))]);
  return {
    kind: 'choice',
    prompt,
    options: opts.map((o) => ({ label: o.label, why: o.why })),
    answer: opts.findIndex((o) => o.ok),
    working,
    traps: [],
    unit: '',
  };
};

/* Common trap messages */
const TRAP = {
  notDoubled: (u, unit, what) => `You used ±${u} ${unit} once. ${what} is the difference between TWO readings and each one has an uncertainty of ±${u} ${unit}, so the uncertainty is 2 × ${u} = ±${fdp(2 * u, dpOf(u))} ${unit}. Examiners report this error almost every year.`,
  doubledSingle: (u, unit) => `This is a single measurement, so its uncertainty is ±${u} ${unit}, not doubled. Only double when the value is the difference between two readings.`,
  wrongDenominator: (what) => `Divide the absolute uncertainty by the ${what} you calculated, not by one of the readings.`,
  fraction: () => 'That is a fraction, not a percentage. Multiply by 100.',
  mgNotConverted: () => 'Convert the uncertainty to grams first: 0.5 mg = 0.0005 g.',
};

const pctStep = ({ prompt, abs, value, unit, working, traps = [] }) => step({
  prompt,
  answer: (abs / value) * 100,
  unit: '%',
  display: fpct((abs / value) * 100),
  working: working || [`% uncertainty = ${abs} ÷ ${value} × 100 = ${fpct((abs / value) * 100)}%`],
  traps: [...traps, { value: abs / value, message: TRAP.fraction() }],
  positive: true,
  unitLabel: unit,
});

/* ------------------------------------------------------------------ */
/* Data pools                                                          */
/* ------------------------------------------------------------------ */

const TITRATIONS = [
  { titrant: 'hydrochloric acid', analyte: '25.0 cm³ of sodium hydroxide solution' },
  { titrant: 'sulfuric acid', analyte: '25.0 cm³ of sodium carbonate solution' },
  { titrant: 'sodium hydroxide solution', analyte: '25.0 cm³ of ethanoic acid solution' },
  { titrant: 'potassium manganate(VII) solution', analyte: '25.0 cm³ of acidified iron(II) sulfate solution' },
  { titrant: 'sodium thiosulfate solution', analyte: '25.0 cm³ of iodine solution, adding starch near the end point' },
  { titrant: 'nitric acid', analyte: '25.0 cm³ of potassium hydroxide solution' },
  { titrant: 'hydrochloric acid', analyte: '25.0 cm³ of a solution made from limestone' },
  { titrant: 'sodium hydroxide solution', analyte: '25.0 cm³ of diluted vinegar' },
  { titrant: 'silver nitrate solution', analyte: '25.0 cm³ of diluted seawater' },
];

const THERMOMETERS = [
  { u: 0.1, step: 0.1 }, { u: 0.1, step: 0.1 }, { u: 0.1, step: 0.1 },
  { u: 0.2, step: 0.2 }, { u: 0.25, step: 0.5 }, { u: 0.5, step: 0.5 }, { u: 0.5, step: 1 },
];

const TEMP_CONTEXTS = [
  { text: 'A student measures the temperature change when sodium hydroxide solution is added to hydrochloric acid in a polystyrene cup.', dir: 1, range: [4, 14] },
  { text: 'A student adds excess zinc powder to copper(II) sulfate solution in an insulated cup and records the highest temperature reached.', dir: 1, range: [6, 40] },
  { text: 'A student dissolves ammonium nitrate in water in a polystyrene cup and records the lowest temperature reached.', dir: -1, range: [3, 12] },
  { text: 'A student burns an alcohol in a spirit burner to heat water in a copper calorimeter.', dir: 1, range: [12, 45] },
  { text: 'A student dissolves anhydrous copper(II) sulfate in water in a polystyrene cup.', dir: 1, range: [3, 15] },
  { text: 'A student adds magnesium ribbon to excess hydrochloric acid in an insulated cup.', dir: 1, range: [8, 35] },
  { text: 'A student dissolves potassium chloride in water and records the lowest temperature reached.', dir: -1, range: [2, 9] },
  { text: 'A student adds sodium hydrogencarbonate to ethanoic acid in a polystyrene cup.', dir: -1, range: [2, 8] },
];

const BALANCES = [
  { u: 0.01, dp: 2, label: '±0.01 g' },
  { u: 0.001, dp: 3, label: '±0.001 g' },
  { u: 0.001, dp: 3, label: '±0.001 g' },
  { u: 0.005, dp: 2, label: '±0.005 g' },
  { u: 0.0005, dp: 4, label: '±0.0005 g' },
  { u: 0.0005, dp: 4, label: '±0.5 mg', mg: true },
];

const MASS_CONTEXTS = [
  {
    id: 'hydrate',
    build: (t, b) => {
      const crucible = t.uniform(14, 32);
      const salt = t.uniform(1.5, 5.5);
      const water = salt * t.uniform(0.15, 0.45);
      return {
        before: crucible + salt, after: crucible + salt - water,
        text: 'A student heats a hydrated salt in a crucible to constant mass to find the mass of water lost.',
        beforeLabel: 'Mass of crucible + hydrated salt', afterLabel: 'Mass of crucible + anhydrous salt after heating',
        what: 'mass of water lost', b,
      };
    },
  },
  {
    id: 'fuel',
    build: (t, b) => {
      const burner = t.uniform(95, 190);
      const used = t.uniform(0.3, 1.6);
      return {
        before: burner, after: burner - used,
        text: 'A student weighs a spirit burner before and after using it to heat water, to find the mass of fuel burned.',
        beforeLabel: 'Mass of spirit burner at the start', afterLabel: 'Mass of spirit burner at the end',
        what: 'mass of fuel burned', b,
      };
    },
  },
  {
    id: 'transfer',
    build: (t, b) => {
      const bottle = t.uniform(8, 18);
      const solid = t.uniform(0.6, 4.5);
      const left = t.uniform(0.002, 0.05);
      return {
        before: bottle + solid + left, after: bottle + left,
        text: 'A student weighs by difference: a weighing bottle containing a solid is weighed, the solid is tipped into a beaker, and the bottle is weighed again.',
        beforeLabel: 'Mass of weighing bottle + solid', afterLabel: 'Mass of weighing bottle after tipping out the solid',
        what: 'mass of solid transferred', b,
      };
    },
  },
  {
    id: 'carbonate',
    build: (t, b) => {
      const flask = t.uniform(80, 140);
      const lost = t.uniform(0.25, 1.8);
      return {
        before: flask, after: flask - lost,
        text: 'A student reacts calcium carbonate with excess hydrochloric acid in a conical flask on a balance and records the mass lost as carbon dioxide escapes.',
        beforeLabel: 'Mass of flask + contents at the start', afterLabel: 'Mass of flask + contents at the end',
        what: 'mass of carbon dioxide lost', b,
      };
    },
  },
];

const SINGLE_APPARATUS = [
  { name: '10.0 cm³ pipette', value: 10.0, u: 0.04, dp: 1, unit: 'cm³', use: 'transfer a sample of the solution into a conical flask' },
  { name: '20.0 cm³ pipette', value: 20.0, u: 0.06, dp: 1, unit: 'cm³', use: 'transfer a sample of the solution into a conical flask' },
  { name: '25.0 cm³ pipette', value: 25.0, u: 0.06, dp: 1, unit: 'cm³', use: 'transfer a sample of the solution into a conical flask' },
  { name: '25.0 cm³ pipette', value: 25.0, u: 0.03, dp: 1, unit: 'cm³', use: 'transfer a sample of the solution into a conical flask' },
  { name: '50.0 cm³ pipette', value: 50.0, u: 0.1, dp: 1, unit: 'cm³', use: 'transfer a sample of the solution into a beaker' },
  { name: '100.0 cm³ volumetric flask', value: 100.0, u: 0.2, dp: 1, unit: 'cm³', use: 'make up a standard solution to the mark' },
  { name: '250.0 cm³ volumetric flask', value: 250.0, u: 0.3, dp: 1, unit: 'cm³', use: 'make up a standard solution to the mark' },
  { name: '500.0 cm³ volumetric flask', value: 500.0, u: 0.5, dp: 1, unit: 'cm³', use: 'make up a standard solution to the mark' },
  { name: '50 cm³ measuring cylinder', value: null, range: [20, 50], u: 0.5, dp: 0, unit: 'cm³', use: 'measure out water' },
  { name: '100 cm³ measuring cylinder', value: null, range: [40, 100], u: 1, dp: 0, unit: 'cm³', use: 'measure out water' },
  { name: '10 cm³ measuring cylinder', value: null, range: [4, 10], u: 0.1, dp: 1, unit: 'cm³', use: 'measure out acid' },
];

/* ------------------------------------------------------------------ */
/* Templates                                                           */
/* ------------------------------------------------------------------ */

const T = [];

/* ---------- READINGS: single measured quantities ---------- */

T.push({
  id: 'unc-titre', mode: 'readings', title: 'Burette: % uncertainty in a titre',
  build: (t) => {
    const ctx = t.pick(TITRATIONS);
    const init = roundDp(t.int(0, 240) * 0.05, 2);
    const titre = roundDp(t.int(140, 900) * 0.05, 2);
    const fin = roundDp(init + titre, 2);
    const n = t.int(1, 4);
    const traps = [{ value: (0.05 / titre) * 100, message: TRAP.notDoubled(0.05, 'cm³', 'A titre') }];
    if (init >= 1) traps.push({ value: (0.1 / fin) * 100, message: TRAP.wrongDenominator('titre') });
    return {
      sig: `${init}|${fin}`,
      scenario: [
        `In titration ${n}, a student titrates ${ctx.analyte} with ${ctx.titrant} from a burette.`,
        `Initial burette reading: ${fdp(init, 2)} cm³. Final burette reading: ${fdp(fin, 2)} cm³.`,
        'Each burette reading has an uncertainty of ±0.05 cm³.',
      ],
      question: 'Calculate the percentage uncertainty in the titre.',
      steps: [
        step({
          prompt: 'Titre', answer: titre, unit: 'cm³', mode: 'dp', dp: 2,
          dpMessage: `Right value, but burette volumes are recorded to 2 decimal places: ${fdp(titre, 2)} cm³.`,
          working: [`Titre = ${fdp(fin, 2)} − ${fdp(init, 2)} = ${fdp(titre, 2)} cm³`],
          traps: init >= 1 ? [{ value: fin, message: 'That is the final reading. The titre is final reading − initial reading.' }] : [],
        }),
        step({
          prompt: 'Absolute uncertainty in the titre (±)', answer: 0.1, unit: 'cm³', display: '0.10', tol: 0.01,
          working: ['Two readings, each ±0.05 cm³: uncertainty = 2 × 0.05 = ±0.10 cm³'],
          traps: [{ value: 0.05, message: TRAP.notDoubled(0.05, 'cm³', 'A titre') }],
        }),
        pctStep({
          prompt: 'Percentage uncertainty in the titre', abs: 0.1, value: titre,
          working: [`% uncertainty = 0.10 ÷ ${fdp(titre, 2)} × 100 = ${fpct((0.1 / titre) * 100)}%`],
          traps,
        }),
      ],
    };
  },
});

T.push({
  id: 'unc-smallest-titre', mode: 'readings', title: 'Which titre has the largest % uncertainty?',
  build: (t) => {
    const ctx = t.pick(TITRATIONS);
    const vols = t.shuffle(t.pick([[10.0, 15.0, 20.0, 25.0], [5.0, 10.0, 20.0, 25.0], [10.0, 20.0, 25.0, 50.0], [5.0, 10.0, 15.0, 25.0]]));
    const perCm3 = t.uniform(0.55, 1.7);
    const rows = vols.map((v, i) => {
      const init = roundDp(t.int(0, 60) * 0.05, 2);
      const titre = Math.max(2.0, roundDp(Math.round(v * perCm3 * 20) / 20, 2));
      return { n: i + 1, v, init, fin: roundDp(init + titre, 2), titre };
    });
    const minRow = rows.reduce((a, b) => (b.titre < a.titre ? b : a));
    const maxRow = rows.reduce((a, b) => (b.titre > a.titre ? b : a));
    const others = rows.filter((r) => r !== minRow);
    const pctU = (0.1 / minRow.titre) * 100;
    return {
      sig: rows.map((r) => `${r.v}:${r.init}:${r.fin}`).join('|'),
      scenario: [
        `A student investigates how the titre changes with the volume of solution in the conical flask. They titrate different volumes of the solution with ${ctx.titrant}.`,
        'Each burette reading has an uncertainty of ±0.05 cm³.',
      ],
      table: {
        headers: ['Titration', 'Volume in flask / cm³', 'Initial reading / cm³', 'Final reading / cm³'],
        rows: rows.map((r) => [String(r.n), fdp(r.v, 1), fdp(r.init, 2), fdp(r.fin, 2)]),
      },
      question: 'Identify the titration with the largest percentage uncertainty in its titre, then calculate that percentage uncertainty.',
      steps: [
        choice(t, {
          prompt: 'Which titration has the largest percentage uncertainty in its titre?',
          correct: `Titration ${minRow.n}`,
          distractors: others.map((r) => ({
            label: `Titration ${r.n}`,
            why: r === maxRow
              ? `Titration ${r.n} has the LARGEST titre. The uncertainty (±0.10 cm³) is the same for every titre, so it is the smallest fraction of the biggest titre.`
              : `Every titre has the same absolute uncertainty (±0.10 cm³). The largest % uncertainty belongs to the SMALLEST titre. Work out each titre (final − initial) and compare.`,
          })),
          working: [`Titres: ${rows.map((r) => `${r.n}: ${fdp(r.titre, 2)}`).join(', ')} cm³`, `Same ±0.10 cm³ for each, so the smallest titre (titration ${minRow.n}) has the largest % uncertainty.`],
        }),
        pctStep({
          prompt: `Percentage uncertainty in the titre of titration ${minRow.n}`, abs: 0.1, value: minRow.titre,
          working: [`Titre = ${fdp(minRow.fin, 2)} − ${fdp(minRow.init, 2)} = ${fdp(minRow.titre, 2)} cm³`, `% uncertainty = (2 × 0.05) ÷ ${fdp(minRow.titre, 2)} × 100 = ${fpct(pctU)}%`],
          traps: [
            { value: (0.05 / minRow.titre) * 100, message: TRAP.notDoubled(0.05, 'cm³', 'A titre') },
            { value: (0.1 / minRow.fin) * 100, message: TRAP.wrongDenominator('titre') },
          ],
        }),
      ],
      finalNote: 'To reduce the % uncertainty, use conditions that give a larger titre (e.g. a more dilute titrant or a larger volume in the flask).',
    };
  },
});

T.push({
  id: 'unc-temp', mode: 'readings', title: 'Thermometer: % uncertainty in ΔT',
  build: (t) => {
    const ctx = t.pick(TEMP_CONTEXTS);
    const th = t.pick(THERMOMETERS);
    const dpT = th.step < 1 ? 1 : 0;
    const snap = (x) => roundDp(Math.round(x / th.step) * th.step, dpT);
    const start = snap(t.uniform(16.5, 23.5));
    let dT = snap(t.uniform(ctx.range[0], ctx.range[1]));
    if (dT <= 0) dT = th.step * 10;
    const end = roundDp(start + ctx.dir * dT, dpT);
    const delta = roundDp(Math.abs(end - start), dpT);
    const abs = roundDp(2 * th.u, 3);
    const uDp = Math.max(dpOf(th.u), 1);
    return {
      sig: `${ctx.text.slice(12, 40)}|${th.u}|${start}|${end}`,
      scenario: [
        ctx.text,
        `Starting temperature: ${fdp(start, dpT)} °C. ${ctx.dir > 0 ? 'Highest' : 'Lowest'} temperature reached: ${fdp(end, dpT)} °C.`,
        `Each thermometer reading has an uncertainty of ±${th.u} °C.`,
      ],
      question: 'Calculate the percentage uncertainty in the temperature change, ΔT.',
      steps: [
        step({
          prompt: 'Temperature change, ΔT (as a positive value)', answer: delta, unit: '°C', tol: 0.005, positive: true, display: fdp(delta, dpT),
          working: [`ΔT = ${ctx.dir > 0 ? `${fdp(end, dpT)} − ${fdp(start, dpT)}` : `${fdp(start, dpT)} − ${fdp(end, dpT)}`} = ${fdp(delta, dpT)} °C`],
          traps: [{ value: end, message: 'That is a single temperature reading. ΔT is the difference between the start and the final temperature.' }],
        }),
        step({
          prompt: 'Absolute uncertainty in ΔT (±)', answer: abs, unit: '°C', display: fdp(abs, uDp), tol: 0.01,
          working: [`Two readings, each ±${th.u} °C: uncertainty = 2 × ${th.u} = ±${fdp(abs, uDp)} °C`],
          traps: [{ value: th.u, message: TRAP.notDoubled(th.u, '°C', 'ΔT') }],
        }),
        pctStep({
          prompt: 'Percentage uncertainty in ΔT', abs, value: delta,
          working: [`% uncertainty = ${fdp(abs, uDp)} ÷ ${fdp(delta, dpT)} × 100 = ${fpct((abs / delta) * 100)}%`],
          traps: [
            { value: (th.u / delta) * 100, message: TRAP.notDoubled(th.u, '°C', 'ΔT') },
            { value: (abs / end) * 100, message: TRAP.wrongDenominator('temperature change') },
            { value: (th.u / end) * 100, message: `Two errors: use ΔT (${fdp(delta, dpT)} °C), not the final temperature, and double the ±${th.u} °C because ΔT comes from two readings.` },
          ],
        }),
      ],
    };
  },
});

T.push({
  id: 'unc-mass', mode: 'readings', title: 'Balance: weighing by difference',
  build: (t) => {
    const b = t.pick(BALANCES);
    const ctx = t.pick(MASS_CONTEXTS).build(t, b);
    const before = roundDp(ctx.before, b.dp);
    const after = roundDp(ctx.after, b.dp);
    const diff = roundDp(before - after, b.dp);
    const abs = roundDp(2 * b.u, 5);
    const absS = fdp(abs, dpOf(b.u));
    const traps = [{ value: (b.u / diff) * 100, message: TRAP.notDoubled(b.u, 'g', `The ${ctx.what}`) }];
    if (b.mg) traps.push({ value: (1 / diff) * 100, message: TRAP.mgNotConverted() }, { value: (0.5 / diff) * 100, message: TRAP.mgNotConverted() });
    return {
      sig: `${ctx.text.slice(0, 20)}|${b.label}|${before}|${after}`,
      scenario: [
        ctx.text,
        `${ctx.beforeLabel}: ${fdp(before, b.dp)} g. ${ctx.afterLabel}: ${fdp(after, b.dp)} g.`,
        `Each reading on the balance has an uncertainty of ${b.label}.`,
      ],
      question: `Calculate the percentage uncertainty in the ${ctx.what}.`,
      steps: [
        step({
          prompt: `The ${ctx.what}`, answer: diff, unit: 'g', tol: 0.002, display: fdp(diff, b.dp),
          working: [`${fdp(before, b.dp)} − ${fdp(after, b.dp)} = ${fdp(diff, b.dp)} g`],
        }),
        step({
          prompt: `Absolute uncertainty in the ${ctx.what} (±)`, answer: abs, unit: 'g', display: absS, tol: 0.01,
          working: [
            ...(b.mg ? ['±0.5 mg = ±0.0005 g'] : []),
            `Two weighings, each ±${b.u} g: uncertainty = 2 × ${b.u} = ±${absS} g`,
          ],
          traps: [
            { value: b.u, message: TRAP.notDoubled(b.u, 'g', `The ${ctx.what}`) },
            ...(b.mg ? [{ value: 1, message: TRAP.mgNotConverted() }, { value: 0.5, message: TRAP.mgNotConverted() }] : []),
          ],
        }),
        pctStep({
          prompt: `Percentage uncertainty in the ${ctx.what}`, abs, value: diff,
          working: [`% uncertainty = ${absS} ÷ ${fdp(diff, b.dp)} × 100 = ${fpct((abs / diff) * 100)}%`],
          traps: [...traps, { value: (abs / before) * 100, message: TRAP.wrongDenominator(ctx.what) }],
        }),
      ],
    };
  },
});

T.push({
  id: 'unc-single', mode: 'readings', title: 'Single-reading apparatus: do not double',
  build: (t) => {
    const app = t.pick(SINGLE_APPARATUS);
    const value = app.value ?? roundDp(t.int(app.range[0] / (app.dp ? 0.1 : 1), app.range[1] / (app.dp ? 0.1 : 1)) * (app.dp ? 0.1 : 1), app.dp);
    const pctU = (app.u / value) * 100;
    const valS = fdp(value, app.dp);
    return {
      sig: `${app.name}|${app.u}|${value}`,
      scenario: [
        `A student uses a ${app.name} to ${app.use}${app.value ? '' : `, measuring ${valS} cm³`}.`,
        `The ${app.name} has an uncertainty of ±${app.u} cm³.`,
      ],
      question: `Calculate the percentage uncertainty in the ${valS} cm³ volume.`,
      steps: [
        step({
          prompt: 'How many readings contribute to this uncertainty?', answer: 1, mode: 'int', unit: '', display: '1',
          working: [`A ${app.name.includes('cylinder') ? 'measuring cylinder starts empty, so only the final level is read' : `${app.name.split(' ').slice(-1)[0]} is filled to a single mark`}: one reading, so the uncertainty is ±${app.u} cm³ (not doubled).`],
          traps: [{ value: 2, message: `Only one reading is taken: the ${app.name} is used once to deliver or contain a fixed volume. Double only when a value is the DIFFERENCE between two readings (titres, ΔT, weighing by difference).` }],
        }),
        pctStep({
          prompt: `Percentage uncertainty in the ${valS} cm³`, abs: app.u, value,
          working: [`% uncertainty = ${app.u} ÷ ${valS} × 100 = ${fpct(pctU)}%`],
          traps: [{ value: pctU * 2, message: TRAP.doubledSingle(app.u, 'cm³') }],
        }),
      ],
    };
  },
});

T.push({
  id: 'unc-gas', mode: 'readings', title: 'Gas syringe: % uncertainty in a gas volume',
  build: (t) => {
    const u = t.pick([0.5, 0.5, 1]);
    const stepV = u === 1 ? 1 : 0.5;
    const dpV = stepV < 1 ? 1 : 0;
    const init = roundDp(t.int(0, 8) * stepV, dpV);
    const vol = roundDp(t.int(Math.round(18 / stepV), Math.round(95 / stepV)) * stepV, dpV);
    const fin = roundDp(init + vol, dpV);
    const ctx = t.pick([
      'magnesium ribbon reacts with excess hydrochloric acid',
      'calcium carbonate reacts with excess nitric acid',
      'hydrogen peroxide decomposes with a manganese(IV) oxide catalyst',
      'zinc reacts with excess sulfuric acid',
      'sodium carbonate reacts with excess hydrochloric acid',
    ]);
    const abs = 2 * u;
    return {
      sig: `${ctx.slice(0, 12)}|${u}|${init}|${fin}`,
      scenario: [
        `The gas given off when ${ctx} is collected in a gas syringe.`,
        `Reading at the start: ${fdp(init, dpV)} cm³. Reading at the end: ${fdp(fin, dpV)} cm³.`,
        `Each gas syringe reading has an uncertainty of ±${u} cm³.`,
      ],
      question: 'Calculate the percentage uncertainty in the volume of gas collected.',
      steps: [
        step({
          prompt: 'Volume of gas collected', answer: vol, unit: 'cm³', tol: 0.002, display: fdp(vol, dpV),
          working: [`${fdp(fin, dpV)} − ${fdp(init, dpV)} = ${fdp(vol, dpV)} cm³`],
          traps: init > 0 ? [{ value: fin, message: 'That is the final reading. Subtract the starting reading.' }] : [],
        }),
        step({
          prompt: 'Absolute uncertainty in the volume (±)', answer: abs, unit: 'cm³', display: fdp(abs, dpV), tol: 0.01,
          working: [`Two readings, each ±${u} cm³: 2 × ${u} = ±${fdp(abs, dpV)} cm³`],
          traps: [{ value: u, message: TRAP.notDoubled(u, 'cm³', 'The gas volume') }],
        }),
        pctStep({
          prompt: 'Percentage uncertainty in the gas volume', abs, value: vol,
          working: [`% uncertainty = ${fdp(abs, dpV)} ÷ ${fdp(vol, dpV)} × 100 = ${fpct((abs / vol) * 100)}%`],
          traps: [{ value: (u / vol) * 100, message: TRAP.notDoubled(u, 'cm³', 'The gas volume') }, ...(init > 0 ? [{ value: (abs / fin) * 100, message: TRAP.wrongDenominator('gas volume') }] : [])],
        }),
      ],
    };
  },
});

/* ---------- COMBINED: total % uncertainty in a result ---------- */

/** Build the % step for one component of a combined uncertainty. */
const componentStep = (c) => {
  const abs = c.double ? 2 * c.u : c.u;
  const absS = fdp(abs, Math.max(dpOf(c.u), c.double ? dpOf(c.u) : 0));
  const p = (abs / c.value) * 100;
  const traps = c.double
    ? [{ value: (c.u / c.value) * 100, message: TRAP.notDoubled(c.u, c.unit, `The ${c.short}`) }]
    : [{ value: p * 2, message: TRAP.doubledSingle(c.u, c.unit) }];
  return {
    pct: p,
    step: pctStep({
      prompt: `% uncertainty in the ${c.short}`, abs, value: c.value,
      working: [`${c.double ? `2 × ${c.u} = ±${absS} ${c.unit} (two readings); ` : `±${c.u} ${c.unit} (one reading); `}${absS} ÷ ${c.valueS} × 100 = ${fpct(p)}%`],
      traps,
    }),
  };
};

const totalSteps = (t, comps, result) => {
  const built = comps.map(componentStep);
  const total = built.reduce((s, b) => s + b.pct, 0);
  const wrongTotal = comps.reduce((s, c, i) => s + (c.double ? built[i].pct / 2 : built[i].pct), 0);
  const absResult = (total / 100) * Math.abs(result.value);
  const largest = comps[built.reduce((bi, b, i) => (b.pct > built[bi].pct ? i : bi), 0)];
  const steps = [
    ...built.map((b) => b.step),
    step({
      prompt: 'Total % uncertainty in the result', answer: total, unit: '%', display: fpct(total), positive: true,
      working: [`Add the % uncertainties: ${built.map((b) => fpct(b.pct)).join(' + ')} = ${fpct(total)}%`],
      traps: [
        { value: Math.max(...built.map((b) => b.pct)), message: 'That is only the largest component. The total % uncertainty is the SUM of all the % uncertainties.' },
        { value: total / comps.length, message: 'Do not average the % uncertainties. Add them to get the total.' },
        ...(Math.abs(wrongTotal - total) > total * 0.03 ? [{ value: wrongTotal, message: 'Your total uses undoubled uncertainties for the quantities that come from two readings. Double those first, then add.' }] : []),
      ],
    }),
    step({
      prompt: `Absolute uncertainty in ${result.label} (±)`, answer: absResult, unit: result.unit, display: fabs(absResult), positive: true,
      working: [`${fpct(total)}% of ${result.valueS} = ${fpct(total)} ÷ 100 × ${result.valueS.replace(/^−/, '')} = ±${fabs(absResult)} ${result.unit}`, `So ${result.label} = ${result.valueS} ± ${fabs(absResult)} ${result.unit}`],
      traps: [{ value: total * Math.abs(result.value), message: 'Divide the total % uncertainty by 100 before multiplying by the result.' }],
    }),
  ];
  return { steps, total, largest, built };
};

T.push({
  id: 'comb-titration', mode: 'combined', title: 'Total uncertainty: standard solution + titration',
  build: (t) => {
    const ctx = t.pick(TITRATIONS);
    const variant = t.pick(['weighed', 'weighed', 'diluted', 'simple']);
    const b = t.pick([{ u: 0.001, dp: 3 }, { u: 0.01, dp: 2 }, { u: 0.005, dp: 2 }]);
    const flask = t.pick([{ v: 250.0, u: 0.3 }, { v: 250.0, u: 0.2 }, { v: 100.0, u: 0.2 }, { v: 500.0, u: 0.5 }]);
    const pip = t.pick([{ v: 25.0, u: 0.06 }, { v: 25.0, u: 0.03 }, { v: 20.0, u: 0.06 }, { v: 10.0, u: 0.04 }]);
    const titre = roundDp(t.int(240, 900) * 0.05, 2);
    const init = roundDp(t.int(0, 60) * 0.05, 2);
    const fin = roundDp(init + titre, 2);
    const comps = [];
    const scen = [];
    let sig = `${variant}|${pip.v}|${pip.u}|${init}|${fin}`;
    if (variant === 'weighed') {
      const bottle = roundDp(t.uniform(8, 18), b.dp);
      const mass = roundDp(t.uniform(1.1, 4.2), b.dp);
      const after = roundDp(bottle + t.uniform(0.002, 0.03), b.dp);
      const before = roundDp(after + mass, b.dp);
      scen.push(`A student weighs a solid by difference (weighing bottle + solid ${fdp(before, b.dp)} g; bottle afterwards ${fdp(after, b.dp)} g), dissolves it and makes the solution up to ${fdp(flask.v, 1)} cm³ in a volumetric flask.`);
      comps.push({ short: 'mass of solid', u: b.u, double: true, value: mass, valueS: fdp(mass, b.dp), unit: 'g', name: `Mass (balance ±${b.u} g per reading)` });
      comps.push({ short: 'volumetric flask volume', u: flask.u, double: false, value: flask.v, valueS: fdp(flask.v, 1), unit: 'cm³', name: `Volumetric flask (±${flask.u} cm³)` });
      sig += `|${before}|${after}|${flask.v}|${flask.u}|${b.u}`;
    } else if (variant === 'diluted') {
      scen.push(`A student dilutes a sample by pipetting it into a ${fdp(flask.v, 1)} cm³ volumetric flask and making it up to the mark.`);
      comps.push({ short: 'volumetric flask volume', u: flask.u, double: false, value: flask.v, valueS: fdp(flask.v, 1), unit: 'cm³', name: `Volumetric flask (±${flask.u} cm³)` });
      sig += `|${flask.v}|${flask.u}`;
    }
    scen.push(`${variant === 'simple' ? 'A student pipettes' : 'They then pipette'} ${fdp(pip.v, 1)} cm³ of the solution into a conical flask and titrate it with ${ctx.titrant}. Burette readings: ${fdp(init, 2)} cm³ and ${fdp(fin, 2)} cm³.`);
    comps.push({ short: 'pipetted volume', u: pip.u, double: false, value: pip.v, valueS: fdp(pip.v, 1), unit: 'cm³', name: `Pipette (±${pip.u} cm³)` });
    comps.push({ short: 'titre', u: 0.05, double: true, value: titre, valueS: fdp(titre, 2), unit: 'cm³', name: 'Burette (±0.05 cm³ per reading)' });
    const conc = roundSf(t.uniform(0.04, 0.25), 3);
    const result = { label: 'the concentration', value: conc, valueS: fmt(conc, 3), unit: 'mol dm⁻³' };
    scen.push(`Uncertainties: ${comps.map((c) => c.name).join('; ')}.`);
    scen.push(`From these results the student calculates the concentration of the solution in the conical flask as ${fmt(conc, 3)} mol dm⁻³.`);
    const { steps } = totalSteps(t, comps, result);
    return {
      sig: `${sig}|${conc}`,
      scenario: scen,
      question: 'Calculate the total percentage uncertainty in the concentration, and give the concentration with its absolute uncertainty.',
      steps,
    };
  },
});

const CAL_CONTEXTS = [
  {
    id: 'neut', text: (v) => `A student measures ${v.a} cm³ of hydrochloric acid and ${v.b} cm³ of sodium hydroxide solution with a 50 cm³ measuring cylinder (±0.5 cm³), mixes them in a polystyrene cup and records the temperature rise.`,
    comps: (v) => [
      { short: 'volume of acid', u: 0.5, double: false, value: v.a, valueS: String(v.a), unit: 'cm³', name: 'Volume of acid' },
      { short: 'volume of alkali', u: 0.5, double: false, value: v.b, valueS: String(v.b), unit: 'cm³', name: 'Volume of alkali' },
    ],
    dT: [5, 13.5], dH: [-58, -52], result: 'ΔH of neutralisation',
  },
  {
    id: 'solution', text: (v) => `A student weighs a salt by difference (${fdp(v.m1, 2)} g then ${fdp(v.m2, 2)} g on a ±0.01 g balance), adds it to ${v.a} cm³ of water measured with a measuring cylinder (±${v.cu} cm³) and records the temperature change.`,
    comps: (v) => [
      { short: 'mass of salt', u: 0.01, double: true, value: v.mass, valueS: fdp(v.mass, 2), unit: 'g', name: 'Mass of salt' },
      { short: 'volume of water', u: v.cu, double: false, value: v.a, valueS: String(v.a), unit: 'cm³', name: 'Volume of water' },
    ],
    dT: [3, 11], dH: [12, 34], result: 'ΔH of solution',
  },
  {
    id: 'fuel', text: (v) => `A student burns an alcohol to heat ${v.a} cm³ of water, measured with a measuring cylinder (±${v.cu} cm³), in a copper calorimeter. The spirit burner is weighed before and after on a ±0.01 g balance (${fdp(v.m1, 2)} g then ${fdp(v.m2, 2)} g).`,
    comps: (v) => [
      { short: 'mass of fuel burned', u: 0.01, double: true, value: v.mass, valueS: fdp(v.mass, 2), unit: 'g', name: 'Mass of fuel' },
      { short: 'volume of water', u: v.cu, double: false, value: v.a, valueS: String(v.a), unit: 'cm³', name: 'Volume of water' },
    ],
    dT: [14, 42], dH: [-1450, -700], result: 'ΔcH of the alcohol',
  },
];

T.push({
  id: 'comb-calorimetry', mode: 'combined', title: 'Total uncertainty: calorimetry',
  build: (t) => {
    const ctx = t.pick(CAL_CONTEXTS);
    const th = t.pick([{ u: 0.1, step: 0.1 }, { u: 0.1, step: 0.1 }, { u: 0.25, step: 0.5 }, { u: 0.5, step: 0.5 }]);
    const v = {
      a: t.pick([25, 30, 40, 50]), b: t.pick([25, 30, 40, 50]),
      cu: t.pick([0.5, 0.5, 1]),
    };
    if (ctx.id !== 'neut') v.a = t.pick(v.cu === 1 ? [50, 75, 100] : [25, 30, 40, 50]);
    v.m1 = roundDp(t.uniform(ctx.id === 'fuel' ? 95 : 10, ctx.id === 'fuel' ? 190 : 18), 2);
    v.mass = roundDp(t.uniform(ctx.id === 'fuel' ? 0.4 : 1.5, ctx.id === 'fuel' ? 1.6 : 6.5), 2);
    v.m2 = roundDp(v.m1 - v.mass, 2);
    const start = roundDp(Math.round(t.uniform(17, 23) / th.step) * th.step, 1);
    const dT = roundDp(Math.round(t.uniform(ctx.dT[0], ctx.dT[1]) / th.step) * th.step, 1);
    const endT = roundDp(ctx.id === 'solution' && t.chance(0.5) ? start - dT : start + dT, 1);
    const comps = [
      ...ctx.comps(v),
      { short: 'temperature change', u: th.u, double: true, value: dT, valueS: fdp(dT, 1), unit: '°C', name: `ΔT (thermometer ±${th.u} °C per reading)` },
    ];
    const dH = roundSf(t.uniform(ctx.dH[0], ctx.dH[1]), 3);
    const dHs = `${dH > 0 ? '+' : '−'}${fmt(Math.abs(dH), 3)}`;
    const { steps, largest } = totalSteps(t, comps, { label: ctx.result, value: dH, valueS: dHs, unit: 'kJ mol⁻¹' });
    steps.push(choice(t, {
      prompt: 'Which measurement contributes the largest % uncertainty?',
      correct: largest.name.split(' (')[0],
      distractors: comps.filter((c) => c !== largest).map((c) => ({
        label: c.name.split(' (')[0],
        why: `Compare the % values you calculated, not the absolute uncertainties. The ${largest.short} has the largest % uncertainty.`,
      })),
      working: [`The ${largest.short} has the largest % uncertainty, so improving that measurement (e.g. ${largest.short === 'temperature change' ? 'a thermometer with a smaller uncertainty, or a larger temperature change' : largest.unit === 'g' ? 'a larger mass, or a more precise balance' : 'a pipette or burette instead of a measuring cylinder'}) reduces the total most.`],
    }));
    return {
      sig: `${ctx.id}|${v.a}|${v.b}|${v.cu}|${v.m1}|${v.m2}|${th.u}|${start}|${endT}|${dH}`,
      scenario: [
        ctx.text(v),
        `Thermometer readings (each ±${th.u} °C): start ${fdp(start, 1)} °C, ${endT > start ? 'highest' : 'lowest'} ${fdp(endT, 1)} °C, so ΔT = ${fdp(dT, 1)} °C.`,
        `The student calculates ${ctx.result} = ${dHs} kJ mol⁻¹.`,
      ],
      question: `Calculate the total % uncertainty and the absolute uncertainty in ${ctx.result}.`,
      steps,
    };
  },
});

T.push({
  id: 'comb-gas-mr', mode: 'combined', title: 'Total uncertainty: Mr of a gas',
  build: (t) => {
    const gas = t.pick([{ name: 'butane from a gas lighter', mr: 58.0 }, { name: 'propane from a camping gas cylinder', mr: 44.0 }, { name: 'carbon dioxide from a soda charger', mr: 44.0 }]);
    const u = t.pick([0.5, 0.5, 1]);
    const vStep = u === 1 ? 1 : 0.5;
    const vol = roundDp(t.int(Math.round(40 / vStep), Math.round(95 / vStep)) * vStep, u === 1 ? 0 : 1);
    const v0 = roundDp(t.int(0, 4) * vStep, u === 1 ? 0 : 1);
    const v1 = roundDp(v0 + vol, u === 1 ? 0 : 1);
    const b = t.pick([{ u: 0.01, dp: 2 }, { u: 0.001, dp: 3 }]);
    const m1 = roundDp(t.uniform(15, 30), b.dp);
    const mass = roundDp((gas.mr * vol) / 24000 * t.uniform(0.92, 1.06), b.dp);
    const m2 = roundDp(m1 - mass, b.dp);
    const comps = [
      { short: 'mass of gas', u: b.u, double: true, value: mass, valueS: fdp(mass, b.dp), unit: 'g', name: 'Mass' },
      { short: 'volume of gas', u, double: true, value: vol, valueS: fdp(vol, u === 1 ? 0 : 1), unit: 'cm³', name: 'Volume' },
    ];
    const mrExp = roundSf((mass * 24000) / vol, 3);
    const { steps } = totalSteps(t, comps, { label: 'the Mr', value: mrExp, valueS: fmt(mrExp, 3), unit: '' });
    return {
      sig: `${gas.name.slice(0, 8)}|${u}|${v0}|${v1}|${b.u}|${m1}|${m2}`,
      scenario: [
        `A student finds the Mr of ${gas.name}. The container is weighed (${fdp(m1, b.dp)} g), gas is released into a gas syringe, and the container is weighed again (${fdp(m2, b.dp)} g).`,
        `Gas syringe readings: ${fdp(v0, u === 1 ? 0 : 1)} cm³ at the start and ${fdp(v1, u === 1 ? 0 : 1)} cm³ at the end.`,
        `Each balance reading is ±${b.u} g and each syringe reading is ±${u} cm³. Assume uncertainty in temperature and pressure is negligible.`,
        `The student calculates Mr = ${fmt(mrExp, 3)}.`,
      ],
      question: 'Calculate the total % uncertainty and the absolute uncertainty in the Mr.',
      steps,
    };
  },
});

/* ---------- COMPARE: % difference vs % error ---------- */

const LIT_CONTEXTS = [
  {
    id: 'alcohol', pick: (t) => t.pick([{ n: 'methanol', v: -726 }, { n: 'ethanol', v: -1367 }, { n: 'propan-1-ol', v: -2021 }, { n: 'butan-1-ol', v: -2676 }]),
    describe: (s) => `the enthalpy of combustion of ${s.n}`, unit: 'kJ mol⁻¹', sf: 3, lowOnly: true,
    comps: () => [['temperature change', 1.0, 4.5], ['mass of fuel burned', 0.6, 3.5], ['volume of water', 0.5, 2.0]],
    reason: 'systematic error such as heat loss to the surroundings or incomplete combustion',
  },
  {
    id: 'neut', pick: () => ({ n: 'neutralisation', v: -57.1 }),
    describe: () => 'the enthalpy change of neutralisation of HCl(aq) with NaOH(aq)', unit: 'kJ mol⁻¹', sf: 3, lowOnly: true,
    comps: () => [['temperature change', 1.5, 4.5], ['volume of acid', 0.5, 2.0], ['volume of alkali', 0.5, 2.0]],
    reason: 'systematic error such as heat loss from the cup to the surroundings',
  },
  {
    id: 'label', pick: (t) => ({ n: 'sodium hydroxide', v: t.pick([0.100, 0.200, 0.0500, 0.150]) }),
    describe: (s) => `the concentration of a ${s.n} solution (label value ${fmt(s.v, 3)} mol dm⁻³)`, unit: 'mol dm⁻³', sf: 3,
    comps: () => [['titre', 0.2, 0.6], ['pipette', 0.1, 0.3], ['mass of primary standard', 0.1, 0.8], ['volumetric flask', 0.08, 0.15]],
    reason: 'a systematic error, or the solution really has a different concentration (e.g. NaOH(aq) absorbs CO₂ from the air)',
  },
  {
    id: 'gasmr', pick: (t) => t.pick([{ n: 'butane', v: 58.0 }, { n: 'propane', v: 44.0 }]),
    describe: (s) => `the Mr of ${s.n}`, unit: '', sf: 3,
    comps: () => [['mass of gas', 0.4, 3.0], ['volume of gas', 0.8, 2.5]],
    reason: 'systematic error such as gas dissolving in the water or water left on the container when it is reweighed',
  },
];

const compareChoice = (t, within, reason) => choice(t, {
  prompt: 'What can you conclude?',
  correct: within
    ? 'The % difference is smaller than the total % uncertainty, so the difference can be explained by the uncertainty in the measurements.'
    : `The % difference is larger than the total % uncertainty, so the measurement uncertainty cannot explain it: there must be ${reason}.`,
  distractors: [
    within
      ? { label: `The % difference is larger than the total % uncertainty, so there must be ${reason}.`, why: 'Compare the two numbers you calculated again: the % difference is SMALLER than the total % uncertainty.' }
      : { label: 'The % difference is smaller than the total % uncertainty, so the difference can be explained by the uncertainty in the measurements.', why: 'Compare the two numbers you calculated again: the % difference is LARGER than the total % uncertainty.' },
    { label: within ? 'The values do not agree, because they are not identical.' : 'The values agree, because the % difference is less than 10%.', why: 'There is no fixed cut-off such as 10%, and no two measured values are ever identical. You must compare the % difference with the total % uncertainty.' },
    { label: 'No conclusion is possible without repeating the experiment.', why: 'You can conclude from the data given: compare the % difference with the total % uncertainty. Examiners report many answers that discuss only one of the two.' },
  ],
  working: [within ? '% difference < total % uncertainty, so the results agree within experimental uncertainty.' : '% difference > total % uncertainty, so the difference is real: random measurement uncertainty alone cannot account for it.'],
});

T.push({
  id: 'cmp-literature', mode: 'compare', title: 'Experimental vs data-book value',
  build: (t) => {
    const ctx = t.pick(LIT_CONTEXTS);
    const s = ctx.pick(t);
    const compsRaw = ctx.comps(t).map(([name, lo, hi]) => ({ name, p: roundDp(t.uniform(lo, hi), 1) }));
    const total = roundDp(compsRaw.reduce((a, c) => a + c.p, 0), 1);
    const within = t.chance(0.4);
    let fracDiff = within ? t.uniform(0.15, 0.8) * total : t.uniform(1.6, ctx.lowOnly ? 9 : 5) * total;
    fracDiff = Math.min(fracDiff, 60);
    const sign = ctx.lowOnly ? -1 : t.pick([-1, 1]);
    const lit = s.v;
    const exp = roundSf(lit * (1 + sign * fracDiff / 100), ctx.sf);
    const pd = (Math.abs(exp - lit) / Math.abs(lit)) * 100;
    const isWithin = pd < total;
    const f = (x) => (x < 0 ? `−${fmt(-x, ctx.sf)}` : fmt(x, ctx.sf));
    const u = ctx.unit ? ` ${ctx.unit}` : '';
    return {
      sig: `${ctx.id}|${s.n}|${lit}|${exp}|${compsRaw.map((c) => c.p).join(',')}`,
      scenario: [
        `A student determines ${ctx.describe(s)} and obtains ${f(exp)}${u}. The data-book value is ${f(lit)}${u}.`,
        `The student's percentage uncertainties are: ${compsRaw.map((c) => `${c.name} ${fdp(c.p, 1)}%`).join(', ')}.`,
      ],
      question: 'Decide whether the difference between the experimental and data-book values can be explained by the measurement uncertainties.',
      steps: [
        step({
          prompt: '% difference from the data-book value', answer: pd, unit: '%', display: fpct(pd), positive: true,
          working: [`% difference = |${f(exp)} − ${lit < 0 ? `(${f(lit)})` : f(lit)}| ÷ ${fmt(Math.abs(lit), ctx.sf)} × 100 = ${fpct(pd)}%`],
          traps: [
            { value: (Math.abs(exp - lit) / Math.abs(exp)) * 100, message: 'Compare with the accepted value: divide the difference by the data-book value, not by your experimental value.' },
            { value: (Math.abs(exp) / Math.abs(lit)) * 100, message: 'That is the experimental value as a percentage of the data-book value. The % difference is (difference ÷ data-book value) × 100.' },
            { value: Math.abs(exp - lit), message: 'That is the absolute difference. Divide by the data-book value and multiply by 100.' },
          ],
        }),
        step({
          prompt: 'Total % uncertainty', answer: total, unit: '%', display: fdp(total, 1), positive: true,
          working: [`${compsRaw.map((c) => fdp(c.p, 1)).join(' + ')} = ${fdp(total, 1)}%`],
          traps: [
            { value: Math.max(...compsRaw.map((c) => c.p)), message: 'That is only the largest uncertainty. Add all the % uncertainties to get the total.' },
            { value: total / compsRaw.length, message: 'Do not average them. The total % uncertainty is the sum.' },
          ],
        }),
        compareChoice(t, isWithin, ctx.reason),
      ],
    };
  },
});

const TWO_RESULT_CONTEXTS = [
  { what: 'sulfate ions in water from two different streams', a: 'gravimetric analysis (BaSO₄ precipitate)', b: 'titration', unit: 'mol dm⁻³', range: [2e-3, 9e-3] },
  { what: 'chloride ions in two samples of seawater', a: 'titration with silver nitrate', b: 'gravimetric analysis (AgCl precipitate)', unit: 'mol dm⁻³', range: [0.4, 0.6] },
  { what: 'ethanoic acid in two brands of vinegar', a: 'titration with NaOH(aq) using phenolphthalein', b: 'titration with NaOH(aq) using a pH probe', unit: 'mol dm⁻³', range: [0.7, 1.1] },
  { what: 'iron(II) ions in two brands of iron tablets (solutions made up the same way)', a: 'redox titration with KMnO₄(aq)', b: 'colorimetry', unit: 'mol dm⁻³', range: [0.01, 0.05] },
  { what: 'calcium ions in two samples of hard water', a: 'EDTA titration', b: 'gravimetric analysis', unit: 'mol dm⁻³', range: [1e-3, 4e-3] },
];

T.push({
  id: 'cmp-two-results', mode: 'compare', title: 'Are two samples really different?',
  build: (t) => {
    const ctx = t.pick(TWO_RESULT_CONTEXTS);
    const eA = roundDp(t.uniform(0.6, 2.5), 1);
    const eB = roundDp(t.uniform(0.4, 2.0), 1);
    const total = roundDp(eA + eB, 1);
    const within = t.chance(0.45);
    const target = within ? t.uniform(0.2, 0.8) * total : t.uniform(1.5, 4) * total;
    const cA = roundSf(t.uniform(ctx.range[0], ctx.range[1]), 3);
    let cB = roundSf(cA * (1 + (t.chance(0.5) ? 1 : -1) * target / 100), 3);
    if (cB === cA) cB = roundSf(cA * 1.004, 3) === cA ? roundSf(cA + cA * 0.01, 3) : roundSf(cA * 1.004, 3);
    const pd1 = (Math.abs(cA - cB) / cA) * 100;
    const pd2 = (Math.abs(cA - cB) / cB) * 100;
    const isWithin = Math.max(pd1, pd2) < total;
    const isOutside = Math.min(pd1, pd2) > total;
    if (!isWithin && !isOutside) return null; // ambiguous by denominator: rebuild with another seed
    return {
      sig: `${ctx.what.slice(0, 10)}|${cA}|${cB}|${eA}|${eB}`,
      scenario: [
        `Two students measure the concentration of ${ctx.what}.`,
        `Student A uses ${ctx.a} and finds ${fmt(cA, 3)} ${ctx.unit} (total uncertainty ${fdp(eA, 1)}%).`,
        `Student B uses ${ctx.b} and finds ${fmt(cB, 3)} ${ctx.unit} (total uncertainty ${fdp(eB, 1)}%).`,
      ],
      question: 'Do the two samples have different concentrations? Use the % difference and the % uncertainties.',
      steps: [
        step({
          prompt: '% difference between the two results', answer: pd1, alts: [pd2], unit: '%', display: fpct(pd1), positive: true,
          working: [`% difference = ${fmt(Math.abs(cA - cB), 2)} ÷ ${fmt(cA, 3)} × 100 = ${fpct(pd1)}% (dividing by ${fmt(cB, 3)} gives ${fpct(pd2)}%, also accepted)`],
          traps: [{ value: Math.abs(cA - cB), message: 'That is the absolute difference. Divide by one of the values and multiply by 100.' }],
        }),
        step({
          prompt: 'Total % uncertainty of the two results combined', answer: total, unit: '%', display: fdp(total, 1), positive: true,
          working: [`${fdp(eA, 1)} + ${fdp(eB, 1)} = ${fdp(total, 1)}%`],
          traps: [
            { value: Math.max(eA, eB), message: 'Both results carry uncertainty. Add the two % uncertainties.' },
            { value: Math.min(eA, eB), message: 'Both results carry uncertainty. Add the two % uncertainties.' },
            { value: total / 2, message: 'Do not average the % uncertainties. Add them.' },
          ],
        }),
        choice(t, {
          prompt: 'What can you conclude?',
          correct: isWithin
            ? 'The % difference is smaller than the total % uncertainty, so the samples cannot be shown to be different.'
            : 'The % difference is larger than the total % uncertainty, so the samples really do have different concentrations.',
          distractors: [
            isWithin
              ? { label: 'The % difference is larger than the total % uncertainty, so the samples really do have different concentrations.', why: 'Check your numbers: the % difference is SMALLER than the combined % uncertainty, so the difference could be due to measurement uncertainty alone.' }
              : { label: 'The % difference is smaller than the total % uncertainty, so the samples cannot be shown to be different.', why: 'Check your numbers: the % difference is LARGER than the combined % uncertainty. Examiners report many candidates concluding "the same" after looking at only one of these values.' },
            { label: isWithin ? 'The samples are different because the two values are not equal.' : 'The samples are the same because both values are close to each other.', why: 'Closeness by eye is not enough. Compare the % difference with the total % uncertainty.' },
            { label: 'The method with the smaller % uncertainty must be correct, so use that value only.', why: 'The question is whether the two values really differ. Compare the % difference with the total of BOTH % uncertainties.' },
          ],
          working: [isWithin ? `${fpct(pd1)}% < ${fdp(total, 1)}%: not significantly different.` : `${fpct(Math.min(pd1, pd2))}% > ${fdp(total, 1)}%: the concentrations are different.`],
        }),
      ],
    };
  },
});

T.push({
  id: 'cmp-ranges', mode: 'compare', title: 'Do the uncertainty ranges overlap?',
  build: (t) => {
    const ctx = t.pick([
      { q: 'the concentration of a hydrochloric acid solution', unit: 'mol dm⁻³', range: [0.08, 0.25] },
      { q: 'the enthalpy change of a displacement reaction', unit: 'kJ mol⁻¹', range: [180, 230], neg: true },
      { q: 'the Mr of an unknown acid', unit: '', range: [90, 190] },
      { q: 'the value of x in a hydrated salt', unit: '', range: [4.6, 7.4] },
    ]);
    const pA = roundDp(t.uniform(0.8, 4), 1);
    const pB = roundDp(t.uniform(0.6, 3), 1);
    const a = roundSf(t.uniform(ctx.range[0], ctx.range[1]), 3);
    const overlap = t.chance(0.5);
    const gapPct = overlap ? t.uniform(0.15, 0.8) * (pA + pB) : t.uniform(1.4, 3) * (pA + pB);
    const b = roundSf(a * (1 + (t.chance(0.5) ? 1 : -1) * gapPct / 100), 3);
    const uA = (pA / 100) * a;
    const uB = (pB / 100) * b;
    const lo = a < b ? { v: a, u: uA, n: 'A' } : { v: b, u: uB, n: 'B' };
    const hi = a < b ? { v: b, u: uB, n: 'B' } : { v: a, u: uA, n: 'A' };
    const ov = lo.v + lo.u >= hi.v - hi.u;
    if (Math.abs((lo.v + lo.u) - (hi.v - hi.u)) < Math.max(uA, uB) * 0.05) return null;
    const sgn = ctx.neg ? '−' : '';
    const f = (x) => `${sgn}${fmt(x, 3)}`;
    const u = ctx.unit ? ` ${ctx.unit}` : '';
    return {
      sig: `${ctx.q.slice(4, 18)}|${a}|${b}|${pA}|${pB}`,
      scenario: [
        `Two groups determine ${ctx.q}.`,
        `Group A: ${f(a)}${u}, with a total uncertainty of ${fdp(pA, 1)}%.`,
        `Group B: ${f(b)}${u}, with a total uncertainty of ${fdp(pB, 1)}%.`,
      ],
      question: 'Convert each % uncertainty into an absolute uncertainty and decide whether the two results agree.',
      steps: [
        step({
          prompt: 'Absolute uncertainty in group A’s value (±)', answer: uA, unit: ctx.unit, display: fabs(uA), positive: true,
          working: [`${fdp(pA, 1)} ÷ 100 × ${fmt(a, 3)} = ±${fabs(uA)}${u}`],
          traps: [{ value: pA * a, message: 'Divide the % uncertainty by 100 before multiplying by the value.' }, { value: pA, message: 'That is the % uncertainty. Convert it to an absolute value: % ÷ 100 × value.' }],
        }),
        step({
          prompt: 'Absolute uncertainty in group B’s value (±)', answer: uB, unit: ctx.unit, display: fabs(uB), positive: true,
          working: [`${fdp(pB, 1)} ÷ 100 × ${fmt(b, 3)} = ±${fabs(uB)}${u}`],
          traps: [{ value: pB * b, message: 'Divide the % uncertainty by 100 before multiplying by the value.' }, { value: pB, message: 'That is the % uncertainty. Convert it to an absolute value: % ÷ 100 × value.' }],
        }),
        choice(t, {
          prompt: 'Do the two results agree within their uncertainties?',
          correct: ov
            ? `Yes: the ranges overlap (${lo.n} reaches up to ${fmt(lo.v + lo.u, 4)}, ${hi.n} reaches down to ${fmt(hi.v - hi.u, 4)}).`
            : `No: the ranges do not overlap (${lo.n} reaches only ${fmt(lo.v + lo.u, 4)}, ${hi.n} starts at ${fmt(hi.v - hi.u, 4)}).`,
          distractors: [
            ov
              ? { label: 'No: the values are different, so the results disagree.', why: `Work out the ranges: ${lo.n} goes up to ${fmt(lo.v + lo.u, 4)} and ${hi.n} goes down to ${fmt(hi.v - hi.u, 4)}. They overlap, so the results agree within uncertainty.` }
              : { label: 'Yes: the values are close, so the results agree.', why: `Work out the ranges: ${lo.n} only goes up to ${fmt(lo.v + lo.u, 4)} but ${hi.n} starts at ${fmt(hi.v - hi.u, 4)}. There is a gap, so they disagree.` },
            { label: 'You cannot tell without knowing the true value.', why: 'Agreement between two results is judged by whether their uncertainty ranges overlap; no true value is needed.' },
          ],
          working: [`${lo.n}: ${fmt(lo.v - lo.u, 4)} to ${fmt(lo.v + lo.u, 4)}; ${hi.n}: ${fmt(hi.v - hi.u, 4)} to ${fmt(hi.v + hi.u, 4)}${ctx.neg ? ' (magnitudes)' : ''}`, ov ? 'The ranges overlap: the results agree.' : 'The ranges do not overlap: the results disagree.'],
        }),
      ],
    };
  },
});

/* ---------- PRECISION: recording data & significant figures ---------- */

T.push({
  id: 'prec-burette', mode: 'precision', title: 'Recording burette readings',
  build: (t) => {
    const base = () => t.int(5, 45);
    const correctVal = roundDp(base() + t.int(0, 19) * 0.05, 2);
    const oneDp = roundDp(base() + t.int(0, 9) * 0.1, 1);
    let bad = roundDp(base() + t.int(0, 99) * 0.01, 2);
    if (Math.round(bad * 100) % 5 === 0) bad = roundDp(bad + 0.01, 2);
    const threeDp = roundDp(base() + t.int(0, 999) * 0.001, 3);
    // second part: correct a wrongly recorded reading
    let raw = roundDp(t.int(5, 48) + t.int(0, 99) * 0.01, 2);
    let lastDigit = Math.round(raw * 100) % 10;
    if (lastDigit === 0 || lastDigit === 5) { raw = roundDp(raw + 0.01 * t.pick([1, 4, 6, 9]), 2); lastDigit = Math.round(raw * 100) % 10; }
    const fixed = roundDp(Math.round(raw * 20) / 20, 2);
    return {
      sig: `${correctVal}|${oneDp}|${bad}|${threeDp}|${raw}`,
      scenario: [
        'A burette is graduated every 0.1 cm³. Readings are taken at eye level to the bottom of the meniscus and can be estimated to the nearest 0.05 cm³ (each reading ±0.05 cm³).',
      ],
      question: 'Choose the correctly recorded reading, then correct a reading that a student recorded wrongly.',
      steps: [
        choice(t, {
          prompt: 'Which burette reading is recorded correctly?',
          correct: `${fdp(correctVal, 2)} cm³`,
          distractors: [
            { label: `${fdp(oneDp, 1)} cm³`, why: `Burette readings are always recorded to 2 decimal places, e.g. ${fdp(oneDp, 2)} cm³. Examiners penalise 26.2 when 26.20 is expected.` },
            { label: `${fdp(bad, 2)} cm³`, why: 'A burette can only be read to the nearest 0.05 cm³, so the second decimal place must be 0 or 5.' },
            { label: `${fdp(threeDp, 3)} cm³`, why: 'Three decimal places claims a precision the burette does not have. Record to 2 d.p., ending in 0 or 5.' },
          ],
          working: ['Two decimal places, and the last digit is 0 or 5 (the reading is estimated to the nearest 0.05 cm³).'],
        }),
        step({
          prompt: `A student recorded a reading as ${fdp(raw, 2)} cm³. Write it as it should be recorded`, answer: fixed, unit: 'cm³', mode: 'dp', dp: 2,
          dpMessage: `Right value, but keep 2 decimal places: ${fdp(fixed, 2)} cm³.`,
          working: [`Nearest 0.05 cm³ to ${fdp(raw, 2)} is ${fdp(fixed, 2)} cm³ (examiners reported 26.99 cm³ being written where 27.00 cm³ was required).`],
          traps: [{ value: raw, message: 'The last digit must be 0 or 5. Round to the nearest 0.05 cm³.' }],
        }),
      ],
    };
  },
});

T.push({
  id: 'prec-mean-titre', mode: 'precision', title: 'Concordant titres and the mean',
  build: (t) => {
    const nAcc = t.pick([3, 3, 4]);
    const base = roundDp(t.int(240, 760) * 0.05, 2);
    const rough = roundDp(base + t.int(4, 20) * 0.05, 2);
    // concordant set: within 0.10 of each other
    const offsets = nAcc === 3 ? t.shuffle([[0, 0.05], [0, 0.1], [0, 0], [0.05, 0.1]][t.int(0, 3)]) : t.pick([[0, 0.05, 0.1], [0, 0.05, 0.05], [0, 0, 0.1], [0.05, 0, 0.1]]);
    const conc = offsets.map((o) => roundDp(base + o, 2));
    const outlier = roundDp(base + (t.chance(0.5) ? 1 : -1) * t.int(5, 12) * 0.05, 2);
    let accurate = [...conc, outlier];
    accurate = t.shuffle(accurate);
    const titres = [rough, ...accurate];
    const concIdx = titres.map((v, i) => i).filter((i) => i > 0 && conc.includes(titres[i]) && titres[i] !== outlier);
    // guard: outlier must be > 0.10 from every concordant titre
    if (conc.some((c) => Math.abs(c - outlier) <= 0.1 + 1e-9)) return null;
    const mean = conc.reduce((a, b) => a + b, 0) / conc.length;
    const meanR = roundDp(mean, 2);
    const meanAll = accurate.reduce((a, b) => a + b, 0) / accurate.length;
    const meanWithRough = titres.reduce((a, b) => a + b, 0) / titres.length;
    const labels = titres.map((_, i) => (i === 0 ? 'Rough' : String(i)));
    const concLabel = concIdx.map((i) => labels[i]).join(', ').replace(/, ([^,]*)$/, ' and $1');
    const allAcc = titres.map((_, i) => i).filter((i) => i > 0);
    const wrongSet1 = allAcc.map((i) => labels[i]).join(', ').replace(/, ([^,]*)$/, ' and $1');
    const wrongSet2 = [0, ...concIdx].map((i) => labels[i]).join(', ').replace(/, ([^,]*)$/, ' and $1');
    const wrongSet3 = concIdx.slice(0, 1).concat(allAcc.filter((i) => !concIdx.includes(i))).map((i) => labels[i]).join(', ').replace(/, ([^,]*)$/, ' and $1');
    return {
      sig: titres.join('|'),
      scenario: [
        'A student carries out a rough titration and then several accurate titrations. Titres are concordant if they are within 0.10 cm³ of each other.',
      ],
      table: {
        headers: ['Titration', ...labels],
        rows: [['Titre / cm³', ...titres.map((v) => fdp(v, 2))]],
      },
      question: 'Select the concordant titres and calculate the mean titre, recorded to the correct precision.',
      steps: [
        choice(t, {
          prompt: 'Which titres should be used to calculate the mean?',
          correct: `Titrations ${concLabel}`,
          distractors: [
            { label: `Titrations ${wrongSet1}`, why: `Titration ${labels[titres.indexOf(outlier)]} (${fdp(outlier, 2)} cm³) is more than 0.10 cm³ from the others, so it is not concordant and is left out.` },
            { label: `Titrations ${wrongSet2}`, why: 'Never include the rough titration in the mean: it is only a guide to where the end point is.' },
            { label: `Titrations ${wrongSet3}`, why: 'Only titres within 0.10 cm³ of each other are concordant. Look again at which values cluster together.' },
          ].filter((d, i, arr) => d.label !== `Titrations ${concLabel}` && arr.findIndex((x) => x.label === d.label) === i),
          working: [`Concordant (within 0.10 cm³): ${conc.map((c) => fdp(c, 2)).join(', ')} cm³`],
        }),
        step({
          prompt: 'Mean titre', answer: mean, unit: 'cm³', mode: 'dp', dp: 2, slack: 0.006,
          dpMessage: `Right value, but record the mean titre to 2 decimal places like the data: ${fdp(meanR, 2)} cm³. Examiners withheld the mark for 26.2 instead of 26.20.`,
          working: [`Mean = (${conc.map((c) => fdp(c, 2)).join(' + ')}) ÷ ${conc.length} = ${fdp(meanR, 2)} cm³`],
          traps: [
            { value: meanAll, message: `You included the outlier (${fdp(outlier, 2)} cm³). Use only the concordant titres.` },
            { value: meanWithRough, message: 'You included the rough titration. Leave it out of the mean.' },
          ],
          trapTol: 0.0008,
        }),
      ],
    };
  },
});

const SF_CONTEXTS = [
  {
    id: 'yield', a: ['mass of product obtained', 'g', [1.2, 9.5]], b: ['theoretical mass of product', 'g', [2.0, 14]],
    fn: (a, b) => (a / b) * 100, unit: '%', label: 'percentage yield', ok: (a, b) => a < b * 0.97 && a > b * 0.3,
    text: (as, bs) => `A student obtains ${as} g of product. The theoretical yield is ${bs} g.`, work: (as, bs) => `% yield = ${as} ÷ ${bs} × 100`,
  },
  {
    id: 'rate', a: ['volume of gas', 'cm³', [12, 95]], b: ['time', 's', [15, 240]],
    fn: (a, b) => a / b, unit: 'cm³ s⁻¹', label: 'mean rate of reaction', ok: () => true,
    text: (as, bs) => `${as} cm³ of gas is collected in ${bs} s.`, work: (as, bs) => `mean rate = ${as} ÷ ${bs}`,
  },
  {
    id: 'conc', a: ['amount of solute', 'mol', [0.0021, 0.0098]], b: ['volume of solution', 'cm³', [20, 95]],
    fn: (a, b) => a / (b / 1000), unit: 'mol dm⁻³', label: 'concentration', ok: () => true,
    text: (as, bs) => `A solution contains ${as} mol of solute in ${bs} cm³.`, work: (as, bs) => `c = ${as} ÷ (${bs} ÷ 1000)`,
  },
  {
    id: 'mol', a: ['mass of solid', 'g', [0.8, 9.5]], b: ['Mr', '', [55, 250]],
    fn: (a, b) => a / b, unit: 'mol', label: 'amount in moles', ok: () => true, bSfFixed: 4,
    text: (as, bs) => `A student weighs ${as} g of a solid with Mr = ${bs}.`, work: (as, bs) => `n = ${as} ÷ ${bs}`,
  },
];

/** A value with exactly `sf` unambiguous significant figures. */
const sfValue = (t, range, sf) => {
  for (let i = 0; i < 30; i++) {
    const v = roundSf(t.uniform(range[0], range[1]), sf);
    const s = v.toPrecision(sf);
    if (s.includes('e')) continue;
    if (!s.includes('.') && s.endsWith('0')) continue;
    return { v, s };
  }
  return null;
};

T.push({
  id: 'prec-sf', mode: 'precision', title: 'Significant figures in a final answer',
  build: (t) => {
    const ctx = t.pick(SF_CONTEXTS);
    const sfA = t.pick([2, 3, 3, 4]);
    const sfB = ctx.bSfFixed || t.pick([2, 3, 4].filter((x) => x !== sfA));
    const A = sfValue(t, ctx.a[2], sfA);
    const B = sfValue(t, ctx.b[2], sfB);
    if (!A || !B || !ctx.ok(A.v, B.v)) return null;
    const need = ctx.id === 'mol' ? sfA : Math.min(sfA, sfB);
    const raw = ctx.fn(A.v, B.v);
    const ans = roundSf(raw, need);
    const disp = ans.toPrecision(need);
    if (disp.includes('e') || (!disp.includes('.') && disp.endsWith('0') && need > 1)) return null;
    const tr = truncSf(raw, need);
    const traps = [];
    if (Math.abs(tr - ans) > Math.abs(ans) * 1e-9) traps.push({ value: tr, message: `You truncated (cut off) the digits. Round instead: ${fmt(raw, need + 2)} rounds to ${disp}.` });
    return {
      sig: `${ctx.id}|${A.s}|${B.s}`,
      scenario: [ctx.text(A.s, B.s)],
      question: `Calculate the ${ctx.label}, giving your answer to an appropriate number of significant figures.`,
      steps: [
        step({
          prompt: 'Number of significant figures the answer should have', answer: need, mode: 'int', display: String(need),
          working: [
            ctx.id === 'mol'
              ? `The measured mass has ${sfA} s.f. (Mr is a calculated constant, not a measurement), so give ${need} s.f.`
              : `${ctx.a[0]}: ${sfA} s.f.; ${ctx.b[0]}: ${sfB} s.f. Use the smallest number of s.f. in the data: ${need}.`,
          ],
          traps: [
            ...(Math.max(sfA, sfB) !== need ? [{ value: Math.max(sfA, sfB), message: 'Your answer cannot be more precise than the LEAST precise measurement. Use the smallest number of s.f. in the data.' }] : []),
            { value: 1, message: 'One significant figure is almost never acceptable. Examiners report many marks lost for 1 s.f. answers.' },
          ],
        }),
        {
          ...step({ prompt: `The ${ctx.label}`, answer: ans, unit: ctx.unit, mode: 'sf', sfReq: need, display: disp, working: [`${ctx.work(A.s, B.s)} = ${fmt(raw, need + 3)} → ${disp} ${ctx.unit} (${need} s.f.)`], traps }),
        },
      ],
    };
  },
});

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export const TEMPLATES = T;
export const MODES = ['readings', 'combined', 'compare', 'precision'];

export function templatesFor(mode) {
  return mode === 'mixed' ? T : T.filter((x) => x.mode === mode);
}

/** Build a problem deterministically from template id + seed. Returns null if the seed gives an ambiguous set of data. */
export function buildProblem(templateId, seed) {
  const tpl = T.find((x) => x.id === templateId);
  if (!tpl) return null;
  const tools = makeTools(mulberry32(seed));
  const p = tpl.build(tools);
  if (!p) return null;
  // Drop traps that coincide with the correct answer (or an earlier trap), so feedback is never contradictory.
  p.steps = p.steps.map((st) => {
    if (st.kind === 'choice') return st;
    const kept = [];
    for (const tr of st.traps) {
      if (!Number.isFinite(tr.value) || tr.value <= 0) continue;
      if (Math.abs(tr.value - st.answer) <= Math.abs(st.answer) * Math.max(0.03, st.tol * 1.5)) continue;
      if (st.alts.some((a) => Math.abs(tr.value - a) <= Math.abs(a) * 0.03)) continue;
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

const HISTORY_KEY = 'chempanion_uncertainty_history_v1';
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
 * Pick the next problem for a mode, rotating through scenario types and
 * avoiding any exact problem the student has already seen on this device.
 */
export function nextProblem(mode, history = loadHistory()) {
  const pool = templatesFor(mode);
  const avoid = Math.min(pool.length - 1, mode === 'mixed' ? 8 : 2);
  const recent = history.recentTemplates.slice(-avoid);
  const fresh = pool.filter((x) => !recent.includes(x.id));
  const candidates = fresh.length ? fresh : pool;
  const tpl = candidates[Math.floor(Math.random() * candidates.length)];
  let problem = null;
  for (let i = 0; i < 60; i++) {
    const p = buildProblem(tpl.id, randomSeed());
    if (!p) continue;
    problem = p;
    if (!history.sigs.includes(p.signature)) break;
  }
  const updated = {
    sigs: [...history.sigs, problem.signature],
    recentTemplates: [...history.recentTemplates, tpl.id],
  };
  saveHistory(updated);
  return { problem, history: updated };
}
