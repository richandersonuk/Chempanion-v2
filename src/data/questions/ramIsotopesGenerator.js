// Randomised question engine for the Relative Atomic Mass & Isotopes applet
// (WJEC Unit 1.3 (a)–(c): relative mass terms, the mass spectrometer, Ar and
// isotopic abundance from mass spectra, simple spectra such as chlorine gas).
//
// Every question is built from a template + a numeric seed, so a question code
// (e.g. "ab-two.k3f9a2") always regenerates the identical problem. Abundances
// are randomised around real isotopic compositions (samples "from different
// sources"), and answers are recomputed from the rounded data the student sees.
//
// Traps come from the WJEC examiner reports 2017–2025:
//  - not realising that if one isotope is x % the other must be (100 − x) %
//    ("fewer than one in five scored any marks", 2019)
//  - Ar answers that lie outside the range of the isotope masses
//    (60.93 for antimony, an average of 121 and 123, 2017)
//  - taking a simple (unweighted) mean of the isotope masses
//  - dividing by 100 when relative abundances (peak heights) do not add up to 100
//  - not specifying which isotope of chlorine is in a peak (PCl₂⁺, 2023)
//  - not explaining the 9 : 1 / 1 : 2 : 1 peak ratios from the isotope ratio
//  - leaving "magnet" or "deflect" out of how ions are separated

import { mulberry32, parseNumber } from './photonSpectraGenerator';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const makeTools = (rng) => ({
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
});

const round = (x, dp) => {
  const k = 10 ** dp;
  return Math.round((x + Math.sign(x) * 1e-9) * k) / k;
};
const fx = (x, dp) => round(x, dp).toFixed(dp);
const sum = (arr) => arr.reduce((a, b) => a + b, 0);
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
/** Capitalise the first letter of an element name (sentence start only). */
const cap = (s) => String.fromCharCode(s.charCodeAt(0) - 32) + s.slice(1);

const SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻' };
const sup = (s) => String(s).split('').map((c) => SUP[c] || c).join('');
/** Isotope symbol, e.g. iso(35, 'Cl') → ³⁵Cl */
const iso = (m, s) => `${sup(Math.round(m))}${s}`;
const chargeSup = (q) => (q === 0 ? '' : `${Math.abs(q) === 1 ? '' : sup(Math.abs(q))}${q > 0 ? '⁺' : '⁻'}`);

export const SYMBOLS = ['', 'H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne', 'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar', 'K', 'Ca', 'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn', 'Ga', 'Ge', 'As', 'Se', 'Br', 'Kr', 'Rb', 'Sr', 'Y', 'Zr', 'Nb', 'Mo', 'Tc', 'Ru', 'Rh', 'Pd', 'Ag', 'Cd', 'In', 'Sn', 'Sb', 'Te', 'I', 'Xe', 'Cs', 'Ba', 'La', 'Ce', 'Pr', 'Nd', 'Pm', 'Sm', 'Eu', 'Gd', 'Tb', 'Dy', 'Ho', 'Er', 'Tm', 'Yb', 'Lu', 'Hf', 'Ta', 'W', 'Re', 'Os', 'Ir', 'Pt', 'Au', 'Hg', 'Tl', 'Pb', 'Bi'];

/* ------------------------------------------------------------------ */
/* Isotope data (mass number, natural % abundance, relative isotopic   */
/* mass to 1 d.p.)                                                     */
/* ------------------------------------------------------------------ */

const TWO = [
  { s: 'Li', name: 'lithium', Z: 3, q: 1, iso: [[6, 7.6], [7, 92.4]] },
  { s: 'B', name: 'boron', Z: 5, q: 0, iso: [[10, 19.9], [11, 80.1]] },
  { s: 'Cl', name: 'chlorine', Z: 17, q: -1, iso: [[35, 75.8], [37, 24.2]] },
  { s: 'K', name: 'potassium', Z: 19, q: 1, iso: [[39, 93.3], [41, 6.7]] },
  { s: 'Cu', name: 'copper', Z: 29, q: 2, iso: [[63, 69.2], [65, 30.8]], exact: [62.9, 64.9] },
  { s: 'Ga', name: 'gallium', Z: 31, q: 3, iso: [[69, 60.1], [71, 39.9]], exact: [68.9, 70.9] },
  { s: 'Br', name: 'bromine', Z: 35, q: -1, iso: [[79, 50.7], [81, 49.3]], exact: [78.9, 80.9] },
  { s: 'Rb', name: 'rubidium', Z: 37, q: 1, iso: [[85, 72.2], [87, 27.8]], exact: [84.9, 86.9] },
  { s: 'Ag', name: 'silver', Z: 47, q: 1, iso: [[107, 51.8], [109, 48.2]], exact: [106.9, 108.9] },
  { s: 'In', name: 'indium', Z: 49, q: 3, iso: [[113, 4.3], [115, 95.7]], exact: [112.9, 114.9] },
  { s: 'Sb', name: 'antimony', Z: 51, q: 3, iso: [[121, 57.2], [123, 42.8]], exact: [120.9, 122.9] },
  { s: 'Eu', name: 'europium', Z: 63, q: 3, iso: [[151, 47.8], [153, 52.2]], exact: [150.9, 152.9] },
  { s: 'Re', name: 'rhenium', Z: 75, q: 0, iso: [[185, 37.4], [187, 62.6]] },
  { s: 'Ir', name: 'iridium', Z: 77, q: 0, iso: [[191, 37.3], [193, 62.7]] },
  { s: 'Tl', name: 'thallium', Z: 81, q: 1, iso: [[203, 29.5], [205, 70.5]] },
];

const MULTI = [
  { s: 'Ne', name: 'neon', Z: 10, iso: [[20, 90.5], [21, 0.3], [22, 9.2]] },
  { s: 'Mg', name: 'magnesium', Z: 12, iso: [[24, 79.0], [25, 10.0], [26, 11.0]] },
  { s: 'Si', name: 'silicon', Z: 14, iso: [[28, 92.2], [29, 4.7], [30, 3.1]] },
  { s: 'S', name: 'sulfur', Z: 16, iso: [[32, 95.0], [33, 0.8], [34, 4.2]] },
  { s: 'Ti', name: 'titanium', Z: 22, iso: [[46, 8.3], [47, 7.4], [48, 73.7], [49, 5.4], [50, 5.2]] },
  { s: 'Cr', name: 'chromium', Z: 24, iso: [[50, 4.3], [52, 83.8], [53, 9.5], [54, 2.4]] },
  { s: 'Fe', name: 'iron', Z: 26, iso: [[54, 5.8], [56, 91.8], [57, 2.1], [58, 0.3]] },
  { s: 'Zn', name: 'zinc', Z: 30, iso: [[64, 49.2], [66, 27.7], [67, 4.0], [68, 18.5], [70, 0.6]] },
  { s: 'Ge', name: 'germanium', Z: 32, iso: [[70, 20.4], [72, 27.3], [73, 7.8], [74, 36.7], [76, 7.8]] },
  { s: 'Sr', name: 'strontium', Z: 38, iso: [[84, 0.6], [86, 9.9], [87, 7.0], [88, 82.5]] },
  { s: 'Zr', name: 'zirconium', Z: 40, iso: [[90, 51.5], [91, 11.2], [92, 17.1], [94, 17.4], [96, 2.8]] },
  { s: 'Pb', name: 'lead', Z: 82, iso: [[204, 1.4], [206, 24.1], [207, 22.1], [208, 52.4]] },
];

const SOURCES = ['a meteorite', 'a mineral deposit', 'a lunar rock sample', 'a deep-sea sediment', 'a batch of laboratory reagent', 'an industrial catalyst', 'a volcanic rock'];

/** Randomise abundances around the real ones; 1 d.p. percentages adding to exactly 100.0. */
const perturb = (t, abund, spread = 0.18) => {
  const raw = abund.map((a) => Math.max(0.3, a * t.uniform(1 - spread, 1 + spread)));
  const s = sum(raw);
  const v = raw.map((a) => round((a / s) * 100, 1));
  const diff = round(100 - sum(v), 1);
  const iMax = v.indexOf(Math.max(...v));
  v[iMax] = round(v[iMax] + diff, 1);
  return v;
};

/* ------------------------------------------------------------------ */
/* Answer checking                                                     */
/* ------------------------------------------------------------------ */

const RANGE_MSG = 'Aᵣ is a weighted mean, so it must lie between the lightest and heaviest isotope masses. Examiners report impossible answers (60.93 for antimony, whose isotopes are 121 and 123). Check your working.';

/**
 * Check one step. Returns { status: 'correct'|'trap'|'wrong'|'invalid', message }.
 * Choice steps: raw is the chosen option index. Numeric steps use an absolute tolerance.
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
  if (v === null) return { status: 'invalid', message: 'Enter a number, e.g. 63.55.' };
  const ans = st.answer;
  if (Math.abs(v - ans) <= st.abs) return { status: 'correct' };
  for (const tr of st.traps) {
    if (Math.abs(v - tr.value) <= Math.max(st.abs, Math.abs(tr.value) * 0.001)) return { status: 'trap', message: tr.message };
  }
  if (st.range && (v < st.range[0] - 1e-9 || v > st.range[1] + 1e-9)) return { status: 'trap', message: st.rangeMsg || RANGE_MSG };
  if (st.percent && Math.abs(v * 100 - ans) <= st.abs * 2) {
    return { status: 'trap', message: 'That is a fraction. The question asks for a percentage abundance, so multiply by 100.' };
  }
  if (st.dp != null && st.dp > 0 && Math.abs(v - ans) <= 0.6 * 10 ** (1 - st.dp)) {
    return { status: 'trap', message: `Very close. Check your rounding: give the answer to ${plural(st.dp, 'decimal place')} and avoid rounding part-way through.` };
  }
  return { status: 'wrong', message: null };
}

/* ------------------------------------------------------------------ */
/* Step builders                                                       */
/* ------------------------------------------------------------------ */

/** Numeric step. dp = decimal places shown in the answer; abs = accepted absolute error. */
const num = (s) => {
  const dp = s.dp ?? 1;
  return {
    kind: 'num',
    unit: '',
    traps: [],
    ...s,
    dp,
    abs: s.abs ?? 0.6 * 10 ** -dp,
    display: s.display ?? fx(s.answer, dp),
  };
};
/** Whole-number step (m/z values, atomic numbers). */
const int = (s) => num({ ...s, dp: 0, abs: 0.01 });

/** Choice step; options are shuffled with the seeded RNG so the code reproduces them. */
const choice = (t, { prompt, correct, distractors, working }) => {
  const seen = new Set([correct]);
  const ds = distractors.filter((d) => (seen.has(d.label) ? false : (seen.add(d.label), true)));
  const opts = t.shuffle([{ label: correct, ok: true }, ...ds]);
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

const isoTable = (sym, masses, abund, { massHead = 'Relative isotopic mass', abHead = 'Abundance / %', abDp = 1 } = {}) => ({
  headers: ['Isotope', massHead, abHead],
  rows: masses.map((m, i) => [iso(m, sym), String(m), fx(abund[i], abDp)]),
});

const arTraps = (masses, abund, total, { relative = false } = {}) => {
  const n = masses.length;
  const sumMA = sum(masses.map((m, i) => m * abund[i]));
  const traps = [
    { value: sum(masses) / n, message: 'That is a simple mean of the isotope masses. Aᵣ is a WEIGHTED mean: multiply each mass by its abundance, add, then divide by the total abundance.' },
    { value: sumMA, message: `You have not divided by the total abundance (${fx(total, relative ? 1 : 0)}).` },
    { value: sumMA / n, message: 'Divide by the total abundance, not by the number of isotopes.' },
    { value: masses[abund.indexOf(Math.max(...abund))], message: 'That is just the mass of the most abundant isotope. Aᵣ is the weighted mean of ALL the isotopes.' },
  ];
  if (relative) {
    traps.unshift({ value: sumMA / 100, message: `These are relative abundances (peak heights), not percentages: they add up to ${fx(total, 1)}, not 100. Divide by their total. Examiners see this error often.` });
  }
  if (n === 2) {
    traps.push({ value: (masses[0] * abund[1] + masses[1] * abund[0]) / total, message: 'You paired each mass with the other isotope\'s abundance. Multiply each isotope\'s mass by its OWN abundance.' });
  }
  return traps;
};

const sumWorking = (masses, abund) => {
  const parts = masses.map((m, i) => `(${m} × ${abund[i]})`);
  return `${parts.join(' + ')} = ${fx(sum(masses.map((m, i) => m * abund[i])), 2)}`;
};

/* ------------------------------------------------------------------ */
/* Templates                                                           */
/* ------------------------------------------------------------------ */

const T = [];

/* ---------- AR: weighted mean from % abundances ---------- */

T.push({
  id: 'ar-percent', mode: 'ar', title: 'Aᵣ from % abundances',
  build: (t) => {
    const two = t.chance(0.5);
    const el = two ? t.pick(TWO) : t.pick(MULTI);
    const useExact = !!el.exact && t.chance(0.45);
    const masses = el.iso.map((x, i) => (useExact ? el.exact[i] : x[0]));
    const ab = perturb(t, el.iso.map((x) => x[1]));
    const dp = t.pick([1, 2, 2]);
    const sumMA = sum(masses.map((m, i) => m * ab[i]));
    const Ar = sumMA / 100;
    const showChart = t.chance(0.5);
    return {
      sig: `${el.s}|${ab.join(',')}|${useExact}|${dp}`,
      scenario: [
        `A sample of ${el.name} from ${t.pick(SOURCES)} was analysed in a mass spectrometer. The ${showChart ? 'spectrum' : 'table'} shows the ${useExact ? 'relative isotopic masses and ' : ''}percentage abundance of each isotope.`,
      ],
      table: showChart ? null : isoTable(el.s, masses, ab),
      spectrum: showChart ? { yLabel: 'Abundance / %', bars: masses.map((m, i) => ({ mz: m, h: ab[i], label: fx(ab[i], 1) })), note: useExact ? `Relative isotopic masses: ${masses.map((m, i) => `${iso(el.iso[i][0], el.s)} = ${m}`).join(', ')}` : null } : null,
      question: `Calculate the relative atomic mass, Aᵣ, of ${el.name} in this sample. Give your answer to ${plural(dp, 'decimal place')}.`,
      steps: [
        num({
          prompt: 'Σ (mass × % abundance)', answer: sumMA, dp: 2, abs: Math.max(0.5, sumMA * 0.0002),
          working: [sumWorking(masses, ab)],
          traps: two ? [{ value: masses[0] * ab[1] + masses[1] * ab[0], message: 'You paired each mass with the other isotope\'s abundance. Multiply each isotope\'s mass by its OWN abundance.' }] : [],
        }),
        num({
          prompt: 'Relative atomic mass, Aᵣ', answer: Ar, dp,
          range: [Math.min(...masses), Math.max(...masses)],
          traps: arTraps(masses, ab, 100),
          working: [`Aᵣ = ${fx(sumMA, 2)} ÷ 100 = ${fx(Ar, 4)} = ${fx(Ar, dp)}`],
        }),
      ],
      finalNote: `Check: ${fx(Ar, dp)} lies between ${Math.min(...masses)} and ${Math.max(...masses)}, and closest to the most abundant isotope.`,
    };
  },
});

/* ---------- AR: from a spectrum of relative abundances (not adding to 100) ---------- */

T.push({
  id: 'ar-spectrum', mode: 'ar', title: 'Aᵣ from a mass spectrum',
  build: (t) => {
    const el = t.chance(0.5) ? t.pick(TWO.filter((e) => Math.min(...e.iso.map((x) => x[1])) > 5)) : t.pick(MULTI);
    const masses = el.iso.map((x) => x[0]);
    const ab = perturb(t, el.iso.map((x) => x[1]));
    const tallest100 = t.chance(0.55);
    let h;
    if (tallest100) {
      const mx = Math.max(...ab);
      h = ab.map((a) => round((a / mx) * 100, 1));
    } else {
      const k = t.uniform(0.25, 0.85);
      h = ab.map((a) => Math.max(1, Math.round(a * k)));
    }
    const dp = tallest100 ? 1 : 0;
    const total = sum(h);
    const sumMH = sum(masses.map((m, i) => m * h[i]));
    const Ar = sumMH / total;
    const ArDp = t.pick([1, 2]);
    return {
      sig: `${el.s}|${h.join(',')}|${ArDp}`,
      scenario: [
        `The mass spectrum of a sample of ${el.name} is shown. The relative abundance of each peak is written above it${tallest100 ? ' (the tallest peak has been set to 100)' : ''}.`,
      ],
      spectrum: { yLabel: 'Relative abundance', bars: masses.map((m, i) => ({ mz: m, h: h[i], label: fx(h[i], dp) })) },
      question: `Use the spectrum to calculate the relative atomic mass of ${el.name} in this sample. Give your answer to ${plural(ArDp, 'decimal place')}.`,
      steps: [
        num({
          prompt: 'Total relative abundance', answer: total, dp, abs: dp ? 0.06 : 0.01,
          working: [`${h.map((x) => fx(x, dp)).join(' + ')} = ${fx(total, dp)}`],
          traps: [{ value: 100, message: 'These are relative abundances (peak heights), not percentages, so they do not add up to 100. Add the heights.' }],
        }),
        num({
          prompt: 'Σ (m/z × relative abundance)', answer: sumMH, dp: 1, abs: Math.max(0.5, sumMH * 0.0002),
          working: [sumWorking(masses, h.map((x) => fx(x, dp)))],
        }),
        num({
          prompt: 'Relative atomic mass, Aᵣ', answer: Ar, dp: ArDp,
          range: [Math.min(...masses), Math.max(...masses)],
          traps: arTraps(masses, h, total, { relative: true }),
          working: [`Aᵣ = ${fx(sumMH, 1)} ÷ ${fx(total, dp)} = ${fx(Ar, 4)} = ${fx(Ar, ArDp)}`],
        }),
      ],
      finalNote: 'Divide by the TOTAL of the relative abundances. Only divide by 100 when the abundances are percentages.',
    };
  },
});

/* ---------- AR: identify the element from sub-atomic particles ---------- */

T.push({
  id: 'ar-particles', mode: 'ar', title: 'Isotopes from protons, neutrons and electrons',
  build: (t) => {
    const el = t.pick(TWO.filter((e) => Math.min(...e.iso.map((x) => x[1])) > 5));
    const masses = el.iso.map((x) => x[0]);
    const ab = perturb(t, el.iso.map((x) => x[1]));
    const N = masses.map((m) => m - el.Z);
    const e = el.Z - el.q;
    const Ar = sum(masses.map((m, i) => m * ab[i])) / 100;
    const dp = Math.max(0, 4 - String(Math.floor(Ar)).length);
    const speciesText = el.q === 0
      ? `A neutral atom of element X contains ${e} electrons.`
      : `Element X forms an ion, X${chargeSup(el.q)}, that contains ${e} electrons.`;
    const zOpts = [el.Z, e, el.Z + 1, el.Z - 1, el.Z + 2].filter((z, i, a) => z > 0 && z < SYMBOLS.length && a.indexOf(z) === i);
    const wrongDir = e - el.q;
    return {
      sig: `${el.s}|${ab.join(',')}`,
      scenario: [
        speciesText,
        `A sample of X contains two isotopes: one with ${N[0]} neutrons (abundance ${fx(ab[0], 1)} %) and one with ${N[1]} neutrons (abundance ${fx(ab[1], 1)} %).`,
      ],
      question: `Find the atomic number and the mass numbers, then calculate the relative atomic mass of X to four significant figures.`,
      steps: [
        int({
          prompt: 'Atomic number (protons) of X', answer: el.Z,
          working: [el.q === 0 ? `Neutral atom: protons = electrons = ${e}` : el.q > 0 ? `A ${el.q}+ ion has LOST ${el.q} electron${el.q > 1 ? 's' : ''}: protons = ${e} + ${el.q} = ${el.Z}` : `A ${-el.q}− ion has GAINED ${-el.q} electron${el.q < -1 ? 's' : ''}: protons = ${e} − ${-el.q} = ${el.Z}`],
          traps: [
            { value: e, message: `That is the number of electrons in the ${el.q === 0 ? 'atom' : 'ion'}. ${el.q > 0 ? 'A positive ion has lost electrons, so the atom has more protons than the ion has electrons.' : 'A negative ion has gained electrons, so the atom has fewer protons than the ion has electrons.'}` },
            { value: wrongDir, message: `Wrong direction. ${el.q > 0 ? `X${chargeSup(el.q)} has lost ${el.q} electron(s), so protons = electrons + ${el.q}.` : `X${chargeSup(el.q)} has gained electron(s), so protons = electrons − ${-el.q}.`}` },
          ],
        }),
        int({
          prompt: `Mass number of the isotope with ${N[0]} neutrons`, answer: masses[0],
          working: [`Mass number = protons + neutrons = ${el.Z} + ${N[0]} = ${masses[0]}`],
          traps: [
            { value: N[0], message: 'That is just the number of neutrons. Mass number = protons + neutrons.' },
            { value: e + N[0], message: 'You added electrons to neutrons. Mass number = PROTONS + neutrons.' },
          ],
        }),
        num({
          prompt: 'Relative atomic mass of X (4 s.f.)', answer: Ar, dp,
          range: [masses[0], masses[1]],
          working: [`Mass numbers: ${masses[0]} and ${masses[1]}`, `Aᵣ = ${sumWorking(masses, ab)} ÷ 100 = ${fx(Ar, 4)} = ${fx(Ar, dp)}`],
          traps: [
            ...arTraps(masses, ab, 100),
            { value: sum(N.map((n, i) => n * ab[i])) / 100, message: 'You used the numbers of neutrons. Use the mass numbers (protons + neutrons) of each isotope.' },
          ],
        }),
        choice(t, {
          prompt: 'Which element is X?',
          correct: `${SYMBOLS[el.Z]} (Z = ${el.Z})`,
          distractors: zOpts.filter((z) => z !== el.Z).slice(0, 3).map((z) => ({
            label: `${SYMBOLS[z]} (Z = ${z})`,
            why: z === e ? 'That element has the same number of protons as X has electrons. The element is set by the number of PROTONS.' : `The atomic number of X is ${el.Z}, not ${z}.`,
          })),
          working: [`Z = ${el.Z}, so X is ${SYMBOLS[el.Z]} (${el.name}). The Aᵣ of ${fx(Ar, dp)} is consistent with the periodic table value.`],
        }),
      ],
    };
  },
});

/* ---------- AR: definitions and the mass spectrometer ---------- */

const THEORY = [
  (t) => choice(t, {
    prompt: 'Which is the correct definition of relative atomic mass, Aᵣ?',
    correct: 'The weighted average mass of one atom of an element relative to ¹⁄₁₂ of the mass of one atom of carbon-12.',
    distractors: [
      { label: 'The average mass of one atom of an element relative to the mass of one atom of carbon-12.', why: 'Relative to ¹⁄₁₂ of the mass of a carbon-12 atom, not the whole atom. Examiners penalise this omission.' },
      { label: 'The mass of one atom of an isotope relative to ¹⁄₁₂ of the mass of one atom of carbon-12.', why: 'That is relative ISOTOPIC mass (one isotope). Aᵣ is the weighted average over all the isotopes of the element.' },
      { label: 'The number of protons plus neutrons in the most common isotope of an element.', why: 'That is the mass number of one isotope, a whole-number count, not a relative mass.' },
    ],
    working: ['Aᵣ: weighted average (mean) mass of an atom, relative to ¹⁄₁₂ of the mass of a ¹²C atom.'],
  }),
  (t) => choice(t, {
    prompt: 'Which is the correct definition of relative isotopic mass?',
    correct: 'The mass of one atom of an isotope relative to ¹⁄₁₂ of the mass of one atom of carbon-12.',
    distractors: [
      { label: 'The weighted average mass of all the isotopes of an element relative to ¹⁄₁₂ of the mass of one atom of carbon-12.', why: 'That is relative ATOMIC mass. Relative isotopic mass is for a single isotope.' },
      { label: 'The number of protons plus neutrons in an atom.', why: 'That is the mass number, a count of particles. Relative isotopic mass is a mass compared with ¹²C (and need not be a whole number).' },
      { label: 'The mass of one mole of an isotope relative to the mass of one mole of hydrogen atoms.', why: 'The standard is carbon-12, not hydrogen.' },
    ],
    working: ['Relative isotopic mass: mass of one atom of the isotope relative to ¹⁄₁₂ of the mass of a ¹²C atom.'],
  }),
  (t) => choice(t, {
    prompt: 'How are positive ions formed in a mass spectrometer?',
    correct: 'The atoms are bombarded with high-energy electrons, which knock an electron out of each atom.',
    distractors: [
      { label: 'The atoms gain electrons from an electron gun.', why: 'Electron bombardment knocks electrons OUT, forming POSITIVE ions. Negative ions are not detected.' },
      { label: 'The atoms are accelerated through a magnetic field, which removes electrons.', why: 'The magnetic field deflects ions that have already formed. Ions are formed by bombardment with high-energy electrons.' },
      { label: 'The atoms are heated until their nuclei lose protons.', why: 'Ionisation involves electrons, never the nucleus. Atoms are bombarded with high-energy electrons.' },
    ],
    working: ['Ionisation: bombardment by high-energy electrons knocks out an electron, X(g) → X⁺(g) + e⁻.'],
  }),
  (t) => choice(t, {
    prompt: 'How are the ions separated in a mass spectrometer?',
    correct: 'They are deflected by a magnetic field; the amount of deflection depends on the mass-to-charge ratio (m/z).',
    distractors: [
      { label: 'They are separated by the magnet according to their mass.', why: 'Examiners report answers lose this mark for missing "deflected", and it is m/z (mass AND charge) that matters, not mass alone.' },
      { label: 'They are deflected by an electric field according to their charge only.', why: 'A magnetic field deflects the ions, and the deflection depends on m/z, not charge alone.' },
      { label: 'Heavier ions travel faster and reach the detector first.', why: 'In a magnetic-sector instrument the ions are deflected by a magnetic field by different amounts depending on m/z.' },
    ],
    working: ['Separation: deflection by a magnetic field (magnet), according to m/z. Examiners report candidates leaving out "magnet" or "deflect".'],
  }),
  (t) => {
    const el = t.pick(TWO);
    const [m1, m2] = el.iso.map((x) => x[0]);
    const withTwoPlus = t.chance(0.6);
    const species = withTwoPlus
      ? [[m1, 1], [m2, 1], [m2, 2]]
      : [[m1, 1], [m2, 1]];
    const mz = species.map(([m, z]) => m / z);
    const best = mz.indexOf(Math.min(...mz));
    const lab = ([m, z]) => `${iso(m, el.s)}${chargeSup(z)}`;
    const correct = lab(species[best]);
    const distractors = species.filter((_, i) => i !== best).map((sp) => ({
      label: lab(sp),
      why: `${lab(sp)} has m/z = ${(sp[0] / sp[1]).toFixed(sp[0] % sp[1] ? 1 : 0)}. The ion with the SMALLEST m/z is deflected the most.`,
    }));
    if (!withTwoPlus) distractors.push({ label: 'Both are deflected by the same amount', why: 'They have the same charge but different masses, so different m/z values: the lighter ion is deflected more.' });
    return choice(t, {
      prompt: `Which ion is deflected the MOST by the magnetic field: ${species.map(lab).join(', ')}?`,
      correct,
      distractors,
      working: [`m/z values: ${species.map((sp, i) => `${lab(sp)} = ${mz[i].toFixed(Number.isInteger(mz[i]) ? 0 : 1)}`).join(', ')}. Smallest m/z → greatest deflection.`],
    });
  },
  (t) => {
    const el = t.pick(TWO);
    return choice(t, {
      prompt: `Why do ${iso(el.iso[0][0], el.s)} and ${iso(el.iso[1][0], el.s)} have the same chemical properties?`,
      correct: 'They have the same number of electrons and the same electron configuration.',
      distractors: [
        { label: 'They have the same number of neutrons.', why: `They differ in neutrons (${el.iso[0][0] - el.Z} and ${el.iso[1][0] - el.Z}). Chemistry depends on electrons.` },
        { label: 'They have the same mass number.', why: 'Isotopes have DIFFERENT mass numbers. Chemical properties depend on the electron configuration.' },
        { label: 'Their nuclei have the same mass.', why: 'Their nuclei have different masses. Chemical reactions involve electrons, and isotopes have the same electron configuration.' },
      ],
      working: ['Same number of protons → same number of electrons → same electron configuration → same chemical reactions.'],
    });
  },
  (t) => {
    const el = t.pick(TWO);
    return choice(t, {
      prompt: `The Aᵣ of ${el.name} is not a whole number. Why?`,
      correct: 'It is a weighted mean of the masses of its isotopes.',
      distractors: [
        { label: 'Its atoms contain electrons, which add a fraction to the mass.', why: 'Electron mass is tiny. Aᵣ is a weighted mean of isotope masses, which is why it is not a whole number.' },
        { label: 'Some of its atoms have lost neutrons in the mass spectrometer.', why: 'Neutrons are not lost. Different isotopes exist naturally and Aᵣ is their weighted mean.' },
        { label: 'The mass spectrometer cannot measure masses accurately.', why: 'Modern spectrometers are very accurate. Aᵣ is not whole because it averages isotopes in proportion to abundance.' },
      ],
      working: [`${cap(el.name)} has isotopes ${el.iso.map((x) => iso(x[0], el.s)).join(' and ')}; Aᵣ is their weighted mean.`],
    });
  },
  (t) => {
    const el = t.pick([...TWO, ...MULTI]);
    const m = t.pick(el.iso)[0];
    const z = t.pick([1, 2, 2]);
    const ans = m / z;
    const f = (x) => (Number.isInteger(x) ? String(x) : x.toFixed(1));
    return choice(t, {
      prompt: `At what m/z value does the ion ${iso(m, el.s)}${chargeSup(z)} appear?`,
      correct: f(ans),
      distractors: [
        { label: f(z === 1 ? m * 2 : m), why: z === 1 ? 'm/z = mass ÷ charge = mass ÷ 1.' : 'Divide the mass by the charge: a 2+ ion appears at half its mass.' },
        { label: f(z === 1 ? m / 2 : m * 2), why: 'm/z means mass ÷ charge.' },
        { label: f(m - z), why: 'Losing electrons barely changes the mass. m/z = mass ÷ charge.' },
      ],
      working: [`m/z = ${m} ÷ ${z} = ${f(ans)}`],
    });
  },
];

T.push({
  id: 'ar-theory', mode: 'ar', title: 'Relative masses & the mass spectrometer',
  build: (t) => {
    const order = t.shuffle(THEORY.map((_, i) => i)).slice(0, 3);
    return {
      sig: order.join(',') + '|' + Math.floor(t.rng() * 1e6),
      scenario: ['The mass spectrometer is used to find the relative abundance and relative isotopic mass of each isotope of an element, and so its relative atomic mass.'],
      question: 'Answer each part about relative masses and how the mass spectrometer works.',
      steps: order.map((i) => THEORY[i](t)),
    };
  },
});

/* ---------- ABUNDANCE: the 100 − x method ---------- */

T.push({
  id: 'ab-two', mode: 'abundance', title: 'Find an abundance (100 − x)',
  build: (t) => {
    const el = t.pick(TWO);
    const useExact = !!el.exact && t.chance(0.45);
    const masses = el.iso.map((x, i) => (useExact ? el.exact[i] : x[0]));
    const ab = perturb(t, el.iso.map((x) => x[1]), 0.25);
    const k = t.int(0, 1);
    const o = 1 - k;
    const ArShown = round(sum(masses.map((m, i) => m * ab[i])) / 100, 2);
    const x = (100 * (masses[o] - ArShown)) / (masses[o] - masses[k]);
    const both = t.chance(0.5);
    const lab = (i) => iso(el.iso[i][0], el.s);
    const mk = masses[k];
    const mo = masses[o];
    const steps = [
      choice(t, {
        prompt: `Let the % abundance of ${lab(k)} be x. Which equation is correct?`,
        correct: `${fx(ArShown, 2)} = [${mk}x + ${mo}(100 − x)] ÷ 100`,
        distractors: [
          { label: `${fx(ArShown, 2)} = [${mk}x + ${mo}x] ÷ 100`, why: 'Both isotopes cannot have the same abundance x. If one is x %, the other must be (100 − x) %: examiners say the vast majority missed this.' },
          { label: `${fx(ArShown, 2)} = [${mk}x + ${mo}(1 − x)] ÷ 100`, why: 'You have mixed percentages and fractions. With x as a percentage the other isotope is (100 − x) %.' },
          { label: `${fx(ArShown, 2)} = (${mk} + ${mo}) ÷ 2`, why: 'A simple mean ignores the abundances, and has no x in it to solve for.' },
        ],
        working: [`If ${lab(k)} is x %, ${lab(o)} is (100 − x) %.`],
      }),
      num({
        prompt: `% abundance of ${lab(k)}`, answer: x, dp: 1, abs: 0.15, percent: true, unit: '%',
        range: [0, 100], rangeMsg: 'An abundance must be between 0 and 100 %. Check your rearrangement.',
        traps: [
          { value: 100 - x, message: `That is the abundance of ${lab(o)}. Check which isotope you called x. The Aᵣ is closer to the mass of the more abundant isotope.` },
          { value: 50, message: 'Only a 50 : 50 mix gives the simple mean of the two masses. Solve the equation for x.' },
        ],
        working: [
          `${fx(ArShown, 2)} × 100 = ${mk}x + ${mo}(100 − x)`,
          `${fx(ArShown * 100, 0)} = ${mk}x + ${fx(mo * 100, 0)} − ${mo}x`,
          `(${mk} − ${mo})x = ${fx(ArShown * 100, 0)} − ${fx(mo * 100, 0)} = ${fx(ArShown * 100 - mo * 100, 0)}`,
          `x = ${fx(x, 1)} %`,
        ],
      }),
    ];
    if (both) {
      steps.push(num({
        prompt: `% abundance of ${lab(o)}`, answer: 100 - x, dp: 1, abs: 0.15, percent: true, unit: '%',
        traps: [{ value: x, message: `That is the abundance of ${lab(k)} again. The two abundances add up to 100 %.` }],
        working: [`100 − ${fx(x, 1)} = ${fx(100 - x, 1)} %`],
      }));
    }
    return {
      sig: `${el.s}|${ab.join(',')}|${k}|${useExact}|${both}`,
      scenario: [
        `${cap(el.name)} in a sample from ${t.pick(SOURCES)} consists of two isotopes, ${lab(0)} and ${lab(1)}${useExact ? `, with relative isotopic masses ${masses[0]} and ${masses[1]}` : ''}.`,
        `The relative atomic mass of ${el.name} in this sample is ${fx(ArShown, 2)}.`,
      ],
      question: both
        ? `Calculate the percentage abundance of each isotope. Give your answers to 1 decimal place.`
        : `Calculate the percentage abundance of ${lab(k)}. Give your answer to 1 decimal place.`,
      steps,
      finalNote: `Check: Aᵣ ${fx(ArShown, 2)} is closer to ${ArShown - masses[0] < masses[1] - ArShown ? masses[0] : masses[1]}, so that isotope should be the more abundant.`,
    };
  },
});

T.push({
  id: 'ab-mass', mode: 'abundance', title: 'Find the mass of an isotope',
  build: (t) => {
    const el = t.pick(TWO);
    const masses = el.iso.map((x) => x[0]);
    const ab = perturb(t, el.iso.map((x) => x[1]), 0.2);
    const minor = ab[0] < ab[1] ? 0 : 1;
    const k = ab[minor] < 15 ? minor : t.int(0, 1); // known isotope
    const u = 1 - k;
    const ArShown = round(sum(masses.map((m, i) => m * ab[i])) / 100, 2);
    const au = round(100 - ab[k], 1);
    const mu = (100 * ArShown - ab[k] * masses[k]) / au;
    return {
      sig: `${el.s}|${ab.join(',')}|${k}`,
      scenario: [
        `${cap(el.name)} has a relative atomic mass of ${fx(ArShown, 2)}. It has only two naturally occurring isotopes.`,
        `One isotope has a relative isotopic mass of ${masses[k]} and an abundance of ${fx(ab[k], 1)} %.`,
      ],
      question: 'Calculate the relative isotopic mass of the second isotope. Give your answer to 1 decimal place.',
      steps: [
        num({
          prompt: '% abundance of the second isotope', answer: au, dp: 1, abs: 0.06, unit: '%', percent: true,
          traps: [{ value: ab[k], message: 'That is the abundance of the isotope you were given. There are only two isotopes, so the other is (100 − x) %.' }],
          working: [`100 − ${fx(ab[k], 1)} = ${fx(au, 1)} %`],
        }),
        num({
          prompt: 'Relative isotopic mass of the second isotope', answer: mu, dp: 1, abs: 0.15,
          traps: [
            { value: (100 * ArShown - ab[k] * masses[k]) / ab[k], message: `Divide by the abundance of the UNKNOWN isotope (${fx(au, 1)}), not the known one.` },
            { value: (100 * ArShown - ab[k] * masses[k]) / 100, message: `That is the contribution of the second isotope (mass × abundance ÷ 100). Divide by its abundance as a fraction: ÷ ${fx(au / 100, 3)}.` },
            { value: 2 * ArShown - masses[k], message: 'That assumes a 50 : 50 mix (simple mean). Use the abundances.' },
          ],
          working: [
            `${fx(ArShown, 2)} = [${masses[k]} × ${fx(ab[k], 1)} + m × ${fx(au, 1)}] ÷ 100`,
            `${fx(ArShown * 100, 0)} − ${fx(masses[k] * ab[k], 1)} = ${fx(au, 1)}m`,
            `m = ${fx(100 * ArShown - ab[k] * masses[k], 1)} ÷ ${fx(au, 1)} = ${fx(mu, 1)}`,
          ],
        }),
      ],
      finalNote: `The second isotope is ${iso(masses[u], el.s)}: ${el.name} has isotopes of mass ${masses[0]} and ${masses[1]}.`,
    };
  },
});

T.push({
  id: 'ab-three', mode: 'abundance', title: 'Two unknown abundances', level: 'Challenge',
  build: (t) => {
    const el = t.pick(MULTI);
    const masses = el.iso.map((x) => x[0]);
    const ab = perturb(t, el.iso.map((x) => x[1]), 0.3);
    const n = masses.length;
    // choose two unknowns with reasonable abundance so the answer is well defined
    const order = t.shuffle(masses.map((_, i) => i)).filter((i) => ab[i] >= 2);
    const [i, j] = order.length >= 2 ? [order[0], order[1]] : [0, 1];
    const given = masses.map((_, k) => k).filter((k) => k !== i && k !== j);
    const ArShown = round(sum(masses.map((m, k) => m * ab[k])) / 100, 3);
    const R = round(100 - sum(given.map((k) => ab[k])), 1);
    const known = sum(given.map((k) => ab[k] * masses[k]));
    const x = (100 * ArShown - known - R * masses[j]) / (masses[i] - masses[j]);
    const lab = (k) => iso(masses[k], el.s);
    return {
      sig: `${el.s}|${ab.join(',')}|${i}|${j}`,
      scenario: [
        `A sample of ${el.name} contains ${n} isotopes and has a relative atomic mass of ${fx(ArShown, 3)}.`,
        given.length === 1
          ? `The abundance of ${lab(given[0])} is ${fx(ab[given[0]], 1)} %.`
          : `The abundances of ${given.map((k) => `${lab(k)} (${fx(ab[k], 1)} %)`).join(', ')} are known.`,
      ],
      table: { headers: ['Isotope', 'Mass', 'Abundance / %'], rows: masses.map((m, k) => [lab(k), String(m), given.includes(k) ? fx(ab[k], 1) : (k === i ? 'x' : '?')]) },
      question: `Calculate the percentage abundances of ${lab(i)} and ${lab(j)}. Give your answers to 1 decimal place.`,
      steps: [
        num({
          prompt: `Total % of ${lab(i)} + ${lab(j)}`, answer: R, dp: 1, abs: 0.06, unit: '%',
          traps: [{ value: 100, message: 'Subtract the known abundances first: the unknown isotopes share what is left of 100 %.' }],
          working: [`100 − ${given.map((k) => fx(ab[k], 1)).join(' − ')} = ${fx(R, 1)} %, so ${lab(i)} = x and ${lab(j)} = ${fx(R, 1)} − x`],
        }),
        num({
          prompt: `% abundance of ${lab(i)}`, answer: x, dp: 1, abs: 0.15, unit: '%', percent: true,
          range: [0, R], rangeMsg: `Each unknown abundance must lie between 0 and ${fx(R, 1)} %. Check your equation.`,
          traps: [
            { value: R - x, message: `That is the abundance of ${lab(j)}. Check which isotope you called x.` },
            { value: (100 * (masses[j] - ArShown)) / (masses[j] - masses[i]), message: 'You treated it as a two-isotope problem. Include the known isotope(s) in the weighted mean and use (R − x) for the other unknown.' },
          ],
          working: [
            `${fx(ArShown * 100, 1)} = ${given.map((k) => `${masses[k]} × ${fx(ab[k], 1)}`).join(' + ')} + ${masses[i]}x + ${masses[j]}(${fx(R, 1)} − x)`,
            (() => {
              const lhs = ArShown * 100 - known - R * masses[j];
              const coef = masses[i] - masses[j];
              const sgn = coef < 0 ? -1 : 1;
              return `${sgn * coef === 1 ? '' : sgn * coef}x = ${fx(sgn * lhs, 1)}`;
            })(),
            `x = ${fx(x, 1)} %`,
          ],
        }),
        num({
          prompt: `% abundance of ${lab(j)}`, answer: R - x, dp: 1, abs: 0.15, unit: '%', percent: true,
          traps: [{ value: 100 - x, message: `Subtract from ${fx(R, 1)} %, not from 100 %: the known isotope(s) take up the rest.` }],
          working: [`${fx(R, 1)} − ${fx(x, 1)} = ${fx(R - x, 1)} %`],
        }),
      ],
    };
  },
});

/* ---------- PEAKS: chlorine and bromine isotope patterns ---------- */

const HAL = {
  Cl: { s: 'Cl', name: 'chlorine', m: [35, 37], w: [3, 1], Ar: 35.5, pctText: '³⁵Cl (75 %) and ³⁷Cl (25 %), a 3 : 1 ratio' },
  Br: { s: 'Br', name: 'bromine', m: [79, 81], w: [1, 1], Ar: 79.9, pctText: '⁷⁹Br (50 %) and ⁸¹Br (50 %), a 1 : 1 ratio' },
};

/** Combine isotope distributions of several atoms: returns [[mass offset, weight], ...] sorted. */
const combine = (atoms) => {
  let dist = new Map([[0, 1]]);
  for (const a of atoms) {
    const nd = new Map();
    for (const [m, w] of dist) for (const [am, aw] of a) nd.set(m + am, (nd.get(m + am) || 0) + w * aw);
    dist = nd;
  }
  return [...dist.entries()].sort((p, q) => p[0] - q[0]);
};
const ratioStr = (ws) => {
  const g = ws.reduce((a, b) => gcd(a, b));
  return ws.map((w) => w / g).join(' : ');
};

const ratioChoice = (t, correct, peaksMz, extra) => {
  const pool = [
    { label: '3 : 1', why: 'That is the ratio for ONE chlorine atom (M : M+2).' },
    { label: '1 : 1', why: 'That is the ratio for ONE bromine atom (M : M+2).' },
    { label: '1 : 3', why: 'Reversed: the lighter isotope is the more abundant, so the lower m/z peak is taller.' },
    { label: '9 : 6 : 1', why: 'That is the pattern for TWO chlorine atoms: (3 : 1) × (3 : 1).' },
    { label: '1 : 2 : 1', why: 'That is the pattern for TWO bromine atoms (equal isotope abundances).' },
    { label: '9 : 3 : 1', why: 'The middle peak can form two ways (heavy + light or light + heavy), so its probability is doubled: 2 × 3 × 1 = 6.' },
    { label: '3 : 4 : 1', why: 'That is the pattern for one chlorine AND one bromine atom.' },
    { label: '1 : 1 : 1', why: 'The peaks are not equal: the mixed-isotope peak can form two ways, so it is twice as likely.' },
  ];
  const seen = new Set([correct]);
  const uniq = (arr) => arr.filter((d) => (seen.has(d.label) ? false : (seen.add(d.label), true)));
  const ex = uniq(extra);
  const rest = uniq(pool);
  const distractors = [...ex, ...t.shuffle(rest)].slice(0, 3);
  return choice(t, {
    prompt: `What is the ratio of the heights of the peaks at m/z ${peaksMz.join(', ')}?`,
    correct,
    distractors,
    working: [`Peak heights ∝ probability of each isotope combination: ${correct}.`],
  });
};

T.push({
  id: 'pk-diatomic', mode: 'peaks', title: 'Molecular ion peaks of Cl₂ / Br₂',
  build: (t) => {
    const H = HAL[t.pick(['Cl', 'Br'])];
    const enriched = t.chance(0.35);
    let w = H.w;
    let intro = `${cap(H.name)} has two isotopes, ${H.pctText}.`;
    if (enriched) {
      const p = t.pick(Array.from({ length: 16 }, (_, k) => 5 * k + 15).filter((v) => v !== (H.s === 'Cl' ? 75 : 50)));
      w = [p, 100 - p];
      intro = `A sample of ${H.name} has been isotopically enriched: it contains ${p} % ${iso(H.m[0], H.s)} and ${100 - p} % ${iso(H.m[1], H.s)}.`;
    }
    const [m1, m2] = H.m;
    const dist = combine([[[m1, w[0]], [m2, w[1]]], [[m1, w[0]], [m2, w[1]]]]);
    const mzs = dist.map((d) => d[0]);
    const ws = dist.map((d) => d[1]);
    const correctRatio = ratioStr(ws);
    const hMax = Math.max(...ws);
    const askIdx = t.pick([0, 1, 2].filter((k) => ws[k] !== hMax));
    const height = (100 * ws[askIdx]) / hMax;
    const sp = [`${iso(m1, H.s)}₂⁺`, `${iso(m1, H.s)}${iso(m2, H.s)}⁺`, `${iso(m2, H.s)}₂⁺`];
    const spIdx = t.int(0, 2);
    const spDistr = [
      ...sp.filter((_, k) => k !== spIdx).map((s, k2) => ({ label: s, why: `That species is at m/z ${mzs[[0, 1, 2].filter((k) => k !== spIdx)[k2]]}.` })),
      { label: `${H.s}₂⁺`, why: 'You must say which isotopes are present: examiners do not credit a formula without isotope mass numbers here.' },
      { label: sp[spIdx].replace('⁺', ''), why: 'Only ions are detected by a mass spectrometer: include the + charge.' },
    ];
    const extraRatio = [
      { label: ratioStr(w), why: 'That is the ratio of the ISOTOPES (atoms). The molecule contains two atoms, so multiply the probabilities.' },
      { label: ratioStr([w[0] * w[0], w[0] * w[1], w[1] * w[1]]), why: 'The middle peak can form two ways (heavy + light or light + heavy), so its probability is doubled.' },
    ];
    return {
      sig: `${H.s}|${w.join(',')}|${askIdx}|${spIdx}`,
      scenario: [intro, `The mass spectrum of ${H.name} gas, ${H.s}₂, shows peaks in the molecular ion region.`],
      question: `Describe the molecular ion region of the mass spectrum of ${H.s}₂.`,
      steps: [
        choice(t, {
          prompt: `How many peaks are there in the molecular ion (${H.s}₂⁺) region?`,
          correct: '3',
          distractors: [
            { label: '2', why: `There are three combinations: ${sp.map((s) => s.replace('⁺', '')).join(', ')}. Don't forget the molecule with one of each isotope.` },
            { label: '4', why: `${iso(m1, H.s)}${iso(m2, H.s)} and ${iso(m2, H.s)}${iso(m1, H.s)} are the same molecule with the same m/z, so they give ONE peak.` },
            { label: '1', why: 'Each different combination of isotopes has a different mass, so it gives its own peak.' },
          ],
          working: [`m/z ${mzs.join(', ')}: ${sp.join(', ')}`],
        }),
        int({
          prompt: `m/z of the molecular ion peak with the greatest mass`, answer: 2 * m2,
          traps: [
            { value: m2, message: `That is a single ${iso(m2, H.s)} atom. The molecule ${H.s}₂ contains two atoms.` },
            { value: 2 * H.Ar, message: `Peaks are for individual isotopes, so use mass numbers, not Aᵣ = ${H.Ar}.` },
            { value: m1 + m2, message: 'That is the middle peak (one of each isotope). The heaviest has two heavy atoms.' },
            { value: 2 * m1, message: 'That is the lightest molecular ion. The heaviest has two of the heavier isotope.' },
          ],
          working: [`${iso(m2, H.s)}${iso(m2, H.s)}⁺: ${m2} + ${m2} = ${2 * m2}`],
        }),
        choice(t, {
          prompt: `Which species causes the peak at m/z ${mzs[spIdx]}?`,
          correct: sp[spIdx],
          distractors: spDistr,
          working: [`${mzs[spIdx]} = ${spIdx === 0 ? `${m1} + ${m1}` : spIdx === 1 ? `${m1} + ${m2}` : `${m2} + ${m2}`}, so ${sp[spIdx]}.`],
        }),
        ratioChoice(t, correctRatio, mzs, extraRatio),
        num({
          prompt: `If the tallest peak has a relative height of 100, what is the height of the peak at m/z ${mzs[askIdx]}?`, answer: height, dp: 1, abs: 0.15,
          traps: [
            { value: (100 * Math.min(...w)) / Math.max(...w), message: 'You used the isotope ratio. The molecule has two atoms: use the peak ratio (probabilities multiplied, with the mixed peak doubled).' },
            { value: askIdx === 1 ? (50 * ws[1]) / hMax : (200 * ws[askIdx]) / hMax, message: 'Remember the mixed-isotope peak (one of each) is formed two ways, so its probability is doubled.' },
          ],
          working: [
            `Probabilities ∝ ${w[0]}² : 2 × ${w[0]} × ${w[1]} : ${w[1]}² = ${ws.join(' : ')} = ${correctRatio}`,
            `Height = ${ws[askIdx]} ÷ ${hMax} × 100 = ${fx(height, 1)}`,
          ],
        }),
      ],
      finalNote: `Peak ratio = (a + b)² expansion: a² : 2ab : b² where a : b is the isotope ratio ${ratioStr(w)}.`,
    };
  },
});

const R_GROUPS = [
  { f: (X) => `CH₃${X}`, R: 15, n: (h) => `${h}omethane` },
  { f: (X) => `CH₃CH₂${X}`, R: 29, n: (h) => `${h}oethane` },
  { f: (X) => `CH₃CH₂CH₂${X}`, R: 43, n: (h) => `1-${h}opropane` },
  { f: (X) => `CH₃CH${X}CH₃`, R: 43, n: (h) => `2-${h}opropane` },
  { f: (X) => `CH₃CH₂CH₂CH₂${X}`, R: 57, n: (h) => `1-${h}obutane` },
  { f: (X) => `(CH₃)₃C${X}`, R: 57, n: (h) => `2-${h}o-2-methylpropane` },
  { f: (X) => `C₆H₅${X}`, R: 77, n: (h) => `${h}obenzene` },
  { f: (X) => `CH₂=CH${X}`, R: 27, n: (h) => `${h}oethene` },
  { f: (X) => `CH₃CO${X}`, R: 43, n: (h) => `ethanoyl ${h}ide` },
  { f: (X) => `${X}CH₂COOH`, R: 59, n: (h) => `${h}oethanoic acid` },
  { f: (X) => `C₆H₁₁${X}`, R: 83, n: (h) => `${h}ocyclohexane` },
  { f: (X) => `CH₃CH₂CH${X}CH₃`, R: 71 - 14, n: (h) => `2-${h}obutane` },
];
const stem = (s) => (s === 'Cl' ? 'chlor' : 'brom');

T.push({
  id: 'pk-mono', mode: 'peaks', title: 'M and M+2 peaks (one halogen)',
  build: (t) => {
    const H = HAL[t.pick(['Cl', 'Br'])];
    const g = t.pick(R_GROUPS);
    const [m1, m2] = H.m;
    const formula = g.f(H.s);
    const name = g.n(stem(H.s));
    const enriched = t.chance(0.35);
    const p = enriched ? t.pick(Array.from({ length: 16 }, (_, k) => 5 * k + 15).filter((v) => v !== (H.s === 'Cl' ? 75 : 50))) : null;
    const w = enriched ? [p, 100 - p] : H.w;
    const correct = ratioStr(w);
    const ratioDistr = [
      { label: ratioStr([w[1], w[0]]), why: `Reversed: the peak at m/z ${g.R + m1} contains ${iso(m1, H.s)}, so its height follows the abundance of ${iso(m1, H.s)}.` },
      ...(enriched ? [{ label: ratioStr(H.w), why: `That is the natural ${H.name} ratio. This sample is enriched: use the abundances given.` }] : []),
      H.s === 'Cl'
        ? { label: '1 : 1', why: 'That is the pattern for bromine (⁷⁹Br and ⁸¹Br are about 50 : 50).' }
        : { label: '3 : 1', why: 'That is the chlorine pattern. Use the bromine isotope abundances.' },
      { label: ratioStr([w[0] * w[0], 2 * w[0] * w[1], w[1] * w[1]]), why: `That is for TWO ${H.name} atoms. This molecule has one, so there are only two peaks.` },
    ];
    const isoIntro = enriched
      ? `This sample was made from isotopically enriched ${H.name} containing ${p} % ${iso(m1, H.s)} and ${100 - p} % ${iso(m2, H.s)}.`
      : `${cap(H.name)} has two isotopes, ${H.pctText}.`;
    const steps = [
      int({
        prompt: `m/z of the molecular ion containing ${iso(m1, H.s)}`, answer: g.R + m1,
        traps: [
          { value: g.R + H.Ar, message: `Use the mass of the isotope (${m1}), not Aᵣ = ${H.Ar}: each peak is one particular isotope.` },
          { value: g.R + m2, message: `That one contains ${iso(m2, H.s)} (the M+2 peak).` },
          { value: g.R, message: `That is the fragment left after losing the ${H.name} atom. Include ${H.s}.` },
        ],
        working: [`${formula} with ${iso(m1, H.s)}: ${g.R} + ${m1} = ${g.R + m1}`],
      }),
      int({
        prompt: `m/z of the molecular ion containing ${iso(m2, H.s)}`, answer: g.R + m2,
        traps: [
          { value: g.R + m1 + 1, message: `The two ${H.name} isotopes differ by 2 mass units (${m1} and ${m2}), so the peaks are 2 apart (M and M+2). M+1 is from ¹³C.` },
          { value: g.R + 2 * m2, message: 'There is only one halogen atom in this molecule.' },
        ],
        working: [`${g.R} + ${m2} = ${g.R + m2}`],
      }),
      choice(t, {
        prompt: `What is the ratio of the heights of the peaks at m/z ${g.R + m1} : ${g.R + m2}?`,
        correct,
        distractors: ratioDistr,
        working: [`One ${H.name} atom: peak heights follow the isotope ratio, ${correct}.`],
      }),
    ];
    if (w[0] !== w[1]) {
      const small = w[0] < w[1] ? 0 : 1;
      const height = (100 * w[small]) / w[1 - small];
      steps.push(num({
        prompt: `If the taller peak has a relative height of 100, what is the height of the peak at m/z ${g.R + H.m[small]}?`, answer: height, dp: 1, abs: 0.15,
        traps: [{ value: w[small], message: `That is the % abundance. Scale it so the taller peak is 100: ${w[small]} ÷ ${w[1 - small]} × 100.` }],
        working: [`${w[small]} ÷ ${w[1 - small]} × 100 = ${fx(height, 1)}`],
      }));
    }
    return {
      sig: `${H.s}|${formula}|${w.join(',')}`,
      scenario: [
        `The mass spectrum of ${name}, ${formula}, has two molecular ion peaks.`,
        `${isoIntro} Use C = 12, H = 1, O = 16.`,
      ],
      question: 'Give the m/z values of the molecular ion peaks and the ratio of their heights.',
      steps,
    };
  },
});

const DIHALO = [
  { pre: 'CH₂', post: '', R: 14, X: ['Cl', 'Cl'], name: 'dichloromethane' },
  { pre: 'C₂H₄', post: '', R: 28, X: ['Cl', 'Cl'], name: '1,2-dichloroethane' },
  { pre: 'CO', post: '', R: 28, X: ['Cl', 'Cl'], name: 'carbonyl chloride' },
  { pre: 'S', post: '', R: 32, X: ['Cl', 'Cl'], name: 'sulfur dichloride' },
  { pre: 'P', post: '', R: 31, X: ['Cl', 'Cl'], name: 'the PCl₂⁺ fragment of phosphorus trichloride', frag: true },
  { pre: 'SiH₂', post: '', R: 30, X: ['Cl', 'Cl'], name: 'dichlorosilane' },
  { pre: 'C', post: 'F₂', R: 50, X: ['Cl', 'Cl'], name: 'dichlorodifluoromethane' },
  { pre: 'CH₂', post: '', R: 14, X: ['Br', 'Br'], name: 'dibromomethane' },
  { pre: 'C₂H₄', post: '', R: 28, X: ['Br', 'Br'], name: '1,2-dibromoethane' },
  { pre: 'CH₂', post: '', R: 14, X: ['Br', 'Cl'], name: 'bromochloromethane' },
  { pre: 'C₂H₄', post: '', R: 28, X: ['Br', 'Cl'], name: '1-bromo-2-chloroethane' },
];

T.push({
  id: 'pk-di', mode: 'peaks', title: 'Peaks with two halogen atoms',
  build: (t) => {
    const c = t.pick(DIHALO);
    const atoms = c.X.map((s) => HAL[s].m.map((m, i) => [m, HAL[s].w[i]]));
    const dist = combine(atoms).map(([m, w]) => [m + c.R, w]);
    const mzs = dist.map((d) => d[0]);
    const ws = dist.map((d) => d[1]);
    const correctRatio = ratioStr(ws);
    const mixed = c.X[0] !== c.X[1];
    const X = c.X[0];
    const formula = mixed ? `${c.pre}BrCl${c.post}` : `${c.pre}${X}₂${c.post}`;
    const what = c.frag ? `the ${c.pre}${X}₂⁺ fragment` : `${c.name}, ${formula}`; // followed by a comma in the scenario
    const lightest = c.R + sum(c.X.map((s) => HAL[s].m[0]));
    const hMax = Math.max(...ws);
    const askIdx = t.pick(ws.map((_, k) => k).filter((k) => ws[k] !== hMax));
    const height = (100 * ws[askIdx]) / hMax;
    const steps = [
      int({
        prompt: 'm/z of the LOWEST mass peak in this group', answer: lightest,
        traps: [
          { value: c.R + sum(c.X.map((s) => HAL[s].Ar)), message: 'Use isotope mass numbers (³⁵Cl, ⁷⁹Br), not Aᵣ values: each peak contains particular isotopes.' },
          { value: c.R + HAL[c.X[0]].m[0], message: 'The species contains TWO halogen atoms.' },
        ],
        working: [`${c.R} + ${c.X.map((s) => HAL[s].m[0]).join(' + ')} = ${lightest}`],
      }),
      int({
        prompt: 'm/z of the HIGHEST mass peak in this group', answer: mzs[mzs.length - 1],
        traps: [{ value: lightest + 2, message: 'Each halogen atom can be the heavier isotope, so the heaviest peak is 4 units above the lightest.' }],
        working: [`${c.R} + ${c.X.map((s) => HAL[s].m[1]).join(' + ')} = ${mzs[mzs.length - 1]}`],
      }),
    ];
    if (!mixed) {
      const [m1, m2] = HAL[X].m;
      const sp = [`${c.pre}${iso(m1, X)}₂${c.post}⁺`, `${c.pre}${iso(m1, X)}${iso(m2, X)}${c.post}⁺`, `${c.pre}${iso(m2, X)}₂${c.post}⁺`];
      const k = t.int(0, 2);
      steps.push(choice(t, {
        prompt: `Which species causes the peak at m/z ${mzs[k]}?`,
        correct: sp[k],
        distractors: [
          ...sp.map((s, j) => ({ s, j })).filter(({ j }) => j !== k).map(({ s, j }) => ({ label: s, why: `That species is at m/z ${mzs[j]}.` })),
          { label: `${c.pre}${X}₂${c.post}⁺`, why: `You must state which isotope(s) of ${HAL[X].name} are present. Examiners report candidates losing the mark for this on the PCl₂⁺ peak.` },
          { label: sp[k].replace('⁺', ''), why: 'Only positive ions are detected: include the + charge.' },
        ],
        working: [`m/z ${mzs[k]} = ${c.R} + ${k === 0 ? `${m1} + ${m1}` : k === 1 ? `${m1} + ${m2}` : `${m2} + ${m2}`}`],
      }));
    } else {
      steps.push(choice(t, {
        prompt: `Which isotope combinations give the peak at m/z ${mzs[1]}?`,
        correct: `Both ${iso(35, 'Cl')} with ${iso(81, 'Br')} and ${iso(37, 'Cl')} with ${iso(79, 'Br')}`,
        distractors: [
          { label: `Only ${iso(35, 'Cl')} with ${iso(81, 'Br')}`, why: `³⁷Cl + ⁷⁹Br also adds up to the same mass (${37 + 79} = ${35 + 81}).` },
          { label: `Only ${iso(37, 'Cl')} with ${iso(79, 'Br')}`, why: `³⁵Cl + ⁸¹Br also adds up to the same mass (${35 + 81} = ${37 + 79}).` },
          { label: `${iso(37, 'Cl')} with ${iso(81, 'Br')}`, why: `That gives the heaviest peak, m/z ${mzs[2]}.` },
        ],
        working: ['Middle peak: ³⁵Cl⁸¹Br (3 × 1) + ³⁷Cl⁷⁹Br (1 × 1) = 4 parts, so the ratio is 3 : 4 : 1.'],
      }));
    }
    steps.push(ratioChoice(t, correctRatio, mzs, []));
    steps.push(num({
      prompt: `If the tallest peak in the group has a relative height of 100, what is the height of the peak at m/z ${mzs[askIdx]}?`, answer: height, dp: 1, abs: 0.15,
      traps: mixed ? [] : [{ value: (100 * HAL[X].w[1]) / HAL[X].w[0], message: 'You used the isotope ratio for one atom. With two halogen atoms, multiply the probabilities (and double the mixed peak).' }],
      working: [`Ratio ${correctRatio}: ${ws[askIdx]} ÷ ${hMax} × 100 = ${fx(height, 1)}`],
    }));
    return {
      sig: `${c.name}|${askIdx}|${steps[2].answer}`,
      scenario: [
        c.frag ? `The mass spectrum of phosphorus trichloride, PCl₃, includes a group of peaks due to ${what}.` : `The mass spectrum of ${what}, shows a group of molecular ion peaks.`,
        `Isotopes: ${c.X.filter((s, i, a) => a.indexOf(s) === i).map((s) => HAL[s].pctText).join('; ')}. Use C = 12, H = 1, O = 16, F = 19, Si = 28, P = 31, S = 32.`,
      ],
      question: `Interpret this group of peaks.`,
      steps,
      finalNote: mixed ? 'One Cl and one Br: (3 : 1) × (1 : 1) gives 3 : 4 : 1.' : `Two ${HAL[X].name} atoms: ${HAL[X].w[0]}² : 2 × ${HAL[X].w[0]} × ${HAL[X].w[1]} : ${HAL[X].w[1]}² = ${correctRatio}.`,
    };
  },
});

/* ---------- PEAKS: deduce abundance and Ar from peak heights ---------- */

T.push({
  id: 'pk-mono-deduce', mode: 'peaks', title: 'Isotope abundance from M : M+2',
  build: (t) => {
    const Xs = t.pick(['Cl', 'Br']);
    const H = HAL[Xs];
    const real = Xs === 'Cl' ? [75.8, 24.2] : [50.7, 49.3];
    const enriched = t.chance(0.3);
    const ab = enriched ? perturb(t, [t.int(20, 80), 50], 0.05) : perturb(t, real, 0.03);
    const mx = Math.max(...ab);
    const h = ab.map((a) => round((a / mx) * 100, 1));
    const g = t.pick(R_GROUPS);
    const [m1, m2] = H.m;
    const pct = (100 * h[0]) / (h[0] + h[1]);
    const Ar = (m1 * h[0] + m2 * h[1]) / (h[0] + h[1]);
    return {
      sig: `${Xs}|${h.join(',')}|${g.R}`,
      scenario: [
        `Compound Y has the formula ${g.f('X')}, where X is a halogen${enriched ? ' from an isotopically enriched source' : ''}. Its mass spectrum has two molecular ion peaks:`,
      ],
      spectrum: { yLabel: 'Relative abundance', bars: [{ mz: g.R + m1, h: h[0], label: fx(h[0], 1) }, { mz: g.R + m2, h: h[1], label: fx(h[1], 1) }] },
      question: 'Identify X, then use the peak heights to find the percentage abundance of its lighter isotope and its relative atomic mass.',
      steps: [
        choice(t, {
          prompt: 'Which halogen is X?',
          correct: cap(H.name),
          distractors: [
            { label: Xs === 'Cl' ? 'Bromine' : 'Chlorine', why: `M = ${g.R + m1}, and the rest of the molecule is ${g.R}, so X has a mass of ${m1}: ${Xs === 'Cl' ? 'chlorine (³⁵Cl)' : 'bromine (⁷⁹Br)'}.` },
            { label: 'Fluorine', why: 'Fluorine has only one isotope (¹⁹F), so it would give a single molecular ion peak.' },
            { label: 'Iodine', why: 'Iodine has only one natural isotope (¹²⁷I), so there would be no M+2 peak.' },
          ],
          working: [`${g.R + m1} − ${g.R} = ${m1}, and the M+2 peak at ${g.R + m2} shows a second isotope 2 units heavier: ${iso(m1, Xs)} and ${iso(m2, Xs)}.`],
        }),
        num({
          prompt: `% abundance of ${iso(m1, Xs)}`, answer: pct, dp: 1, abs: 0.15, unit: '%', percent: true,
          traps: [
            { value: h[0], message: 'Peak heights are relative, not percentages. % = height ÷ total height × 100.' },
            { value: 100 - pct, message: `That is the abundance of ${iso(m2, Xs)}, the heavier isotope.` },
            { value: (100 * h[1]) / h[0], message: 'That is the height ratio M+2 : M as a percentage, not the abundance. Divide by the TOTAL height.' },
          ],
          working: [`% ${iso(m1, Xs)} = ${fx(h[0], 1)} ÷ (${fx(h[0], 1)} + ${fx(h[1], 1)}) × 100 = ${fx(pct, 1)} %`],
        }),
        num({
          prompt: `Relative atomic mass of X`, answer: Ar, dp: 2, abs: 0.015, range: [m1, m2],
          traps: [
            { value: (m1 * h[0] + m2 * h[1]) / 100, message: `These are relative heights: divide by their total (${fx(h[0] + h[1], 1)}), not by 100.` },
            { value: (h[0] * (g.R + m1) + h[1] * (g.R + m2)) / (h[0] + h[1]), message: `That is the mean mass of the MOLECULE. Use the isotope masses ${m1} and ${m2}.` },
            { value: (m1 + m2) / 2, message: 'That is a simple mean. Weight each isotope by its peak height.' },
          ],
          working: [`Aᵣ = (${m1} × ${fx(h[0], 1)} + ${m2} × ${fx(h[1], 1)}) ÷ ${fx(h[0] + h[1], 1)} = ${fx(Ar, 2)}`],
        }),
      ],
    };
  },
});

T.push({
  id: 'pk-x2-deduce', mode: 'peaks', title: 'Isotope ratio from X₂ peaks', level: 'Challenge',
  build: (t) => {
    const H = HAL[t.pick(['Cl', 'Br'])];
    const p = t.pick(Array.from({ length: 71 }, (_, k) => k + 15).filter((v) => v !== 50 && (H.s === 'Cl' ? v !== 75 : true)));
    const a = p / 100;
    const b = 1 - a;
    const w = [a * a, 2 * a * b, b * b];
    const hMax = Math.max(...w);
    const h = w.map((x) => round((100 * x) / hMax, 1));
    const [m1, m2] = H.m;
    const mzs = [2 * m1, m1 + m2, 2 * m2];
    // From the shown heights: a/b = 2 h0 / h1
    const rAB = (2 * h[0]) / h[1];
    const pct = (100 * rAB) / (1 + rAB);
    const Ar = (m1 * pct + m2 * (100 - pct)) / 100;
    return {
      sig: `${H.s}|${p}`,
      scenario: [
        `A sample of ${H.name} gas, ${H.s}₂, made from an isotopically enriched source gives these molecular ion peaks:`,
      ],
      spectrum: { yLabel: 'Relative abundance', bars: mzs.map((mz, i) => ({ mz, h: h[i], label: fx(h[i], 1) })) },
      question: `Deduce the percentage abundance of ${iso(m1, H.s)} in this sample and the relative atomic mass of the ${H.name}.`,
      steps: [
        choice(t, {
          prompt: `The peak heights are in the ratio a² : 2ab : b², where a : b is the ratio of ${iso(m1, H.s)} : ${iso(m2, H.s)}. Which expression gives a ÷ b?`,
          correct: `2 × (height at ${mzs[0]}) ÷ (height at ${mzs[1]})`,
          distractors: [
            { label: `(height at ${mzs[0]}) ÷ (height at ${mzs[2]})`, why: 'That gives a² ÷ b². You would need the square root.' },
            { label: `(height at ${mzs[0]}) ÷ (height at ${mzs[1]})`, why: 'a² ÷ 2ab = a ÷ 2b, so you must multiply by 2.' },
            { label: `(height at ${mzs[1]}) ÷ 2`, why: 'A single peak height on its own cannot give the ratio.' },
          ],
          working: [`a² ÷ 2ab = a ÷ 2b, so a ÷ b = 2 × ${fx(h[0], 1)} ÷ ${fx(h[1], 1)} = ${fx(rAB, 3)}  (or √(${fx(h[0], 1)} ÷ ${fx(h[2], 1)}))`],
        }),
        num({
          prompt: `% abundance of ${iso(m1, H.s)}`, answer: pct, dp: 1, abs: 0.4, unit: '%', percent: true,
          traps: [
            { value: (100 * h[0]) / sum(h), message: `The peaks are MOLECULES (${H.s}₂), not atoms. The lightest peak needs two ${iso(m1, H.s)} atoms: its share is a², not a.` },
            { value: 100 - pct, message: `That is the abundance of ${iso(m2, H.s)}.` },
            { value: (100 * h[0]) / (h[0] + h[2]), message: 'You compared a² with b². Take the square root, or use a ÷ b = 2 × h(lightest) ÷ h(middle).' },
          ],
          working: [`% = a ÷ (a + b) × 100 = ${fx(rAB, 3)} ÷ ${fx(1 + rAB, 3)} × 100 = ${fx(pct, 1)} %`],
        }),
        num({
          prompt: `Relative atomic mass of the ${H.name}`, answer: Ar, dp: 1, abs: 0.1, range: [m1, m2],
          traps: [
            { value: sum(mzs.map((mz, i) => mz * h[i])) / sum(h), message: `That is the mean relative molecular mass of ${H.s}₂. Aᵣ is per atom: halve it, or use the isotope abundances.` },
            { value: (m1 + m2) / 2, message: 'That is a simple mean. Weight each isotope by its abundance.' },
          ],
          working: [`Aᵣ = (${m1} × ${fx(pct, 1)} + ${m2} × ${fx(100 - pct, 1)}) ÷ 100 = ${fx(Ar, 1)}`],
        }),
      ],
      finalNote: `The sample was made with ${p} % ${iso(m1, H.s)}.`,
    };
  },
});

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export const TEMPLATES = T;
export const MODES = ['ar', 'abundance', 'peaks'];

export function templatesFor(mode) {
  return mode === 'mixed' ? T : T.filter((x) => x.mode === mode);
}

/** Build a problem deterministically from template id + seed. */
export function buildProblem(templateId, seed) {
  const tpl = T.find((x) => x.id === templateId);
  if (!tpl) return null;
  const tools = makeTools(mulberry32(seed));
  const p = tpl.build(tools);
  // Drop traps that coincide with the correct answer (or an earlier trap),
  // so feedback is never contradictory.
  p.steps = p.steps.map((st) => {
    if (st.kind === 'choice') return st;
    const kept = [];
    for (const tr of st.traps) {
      if (!Number.isFinite(tr.value)) continue;
      const tol = Math.max(st.abs * 2, Math.abs(st.answer) * 0.002);
      if (Math.abs(tr.value - st.answer) <= tol) continue;
      if (kept.some((k) => Math.abs(k.value - tr.value) <= tol)) continue;
      kept.push(tr);
    }
    return { ...st, traps: kept };
  });
  const code = `${tpl.id}.${(seed >>> 0).toString(36)}`;
  return {
    ...p,
    table: p.table || null,
    spectrum: p.spectrum || null,
    templateId: tpl.id,
    mode: tpl.mode,
    title: tpl.title,
    level: tpl.level || null,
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

const HISTORY_KEY = 'chempanion_ram_isotopes_history_v1';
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
  const avoid = Math.min(pool.length - 1, mode === 'mixed' ? 6 : 2);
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
