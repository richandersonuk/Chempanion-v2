// Randomised question engine for the Photon & Spectra Calculations applet
// (WJEC Unit 1.2 (h)–(l): emission/absorption spectra, E = hf, c = fλ,
// convergence limit of the Lyman series; plus Unit 3/4 origin of colour).
//
// Every question is built from a template + a numeric seed, so a question code
// (e.g. "mol-e-from-wl.k3f9a2") always regenerates the identical problem.
// Answers are recomputed from the rounded data shown to the student.
//
// Each step carries examiner-report traps: values a student gets by making a
// specific, commonly reported mistake. From the WJEC examiner reports 2017–2025:
//  - not converting nm → m (and not converting m back to nm at the end)
//  - not converting kJ → J (or J → kJ for a kJ mol⁻¹ answer)
//  - forgetting to multiply (or divide) by the Avogadro constant
//  - using the Planck constant to find a frequency from a wavelength
//  - using the wrong wave equation (f = λ/c or f = cλ)
//  - not converting Hz → MHz
//  - not realising frequency and energy are inversely proportional to wavelength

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

const roundSf = (x, sf) => (x === 0 ? 0 : Number(x.toPrecision(sf)));

const SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
const sup = (n) => String(n).split('').map((c) => SUP[c] || c).join('');

/** Format to n significant figures, using × 10ⁿ for very small/large values. */
export function fmt(x, sf = 3) {
  if (!Number.isFinite(x)) return '—';
  if (x === 0) return '0';
  const abs = Math.abs(x);
  if (abs < 0.01 || abs >= 100000) {
    const [m, e] = x.toExponential(sf - 1).split('e');
    return `${m} × 10${sup(parseInt(e, 10))}`;
  }
  if (abs >= 10 ** sf) return String(Number(x.toPrecision(sf)));
  return x.toPrecision(sf);
}

/* ------------------------------------------------------------------ */
/* WJEC data booklet constants                                         */
/* ------------------------------------------------------------------ */

export const H = 6.63e-34; // J s
export const C = 3.0e8; // m s⁻¹
export const NA = 6.02e23; // mol⁻¹

const hS = '6.63 × 10⁻³⁴';
const cS = '3.00 × 10⁸';
const naS = '6.02 × 10²³';

/* ------------------------------------------------------------------ */
/* Answer checking                                                     */
/* ------------------------------------------------------------------ */

export function parseNumber(raw) {
  if (raw === null || raw === undefined) return null;
  let s = String(raw).trim().replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/,/g, '');
  if (!s) return null;
  const supMap = { '⁻': '-', '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };
  s = s.replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => supMap[c]);
  const m = s.match(/^(-?\d*\.?\d+)(?:[x×*]10\^?(-?\d+))$/i);
  if (m) return parseFloat(m[1]) * 10 ** parseInt(m[2], 10);
  if (!/^-?\d*\.?\d+(e[-+]?\d+)?$/i.test(s)) return null;
  const v = parseFloat(s);
  return Number.isFinite(v) ? v : null;
}

const within = (x, target, rel) => Math.abs(x - target) <= Math.abs(target) * rel;

/** Power-of-ten slips that are worth naming even when no specific trap matches. */
const GENERIC_FACTORS = [
  { k: 1e9, msg: 'Out by a factor of 10⁹. Check your nm ↔ m conversion: 1 nm = 1 × 10⁻⁹ m.' },
  { k: 1e-9, msg: 'Out by a factor of 10⁹. Check your nm ↔ m conversion: 1 nm = 1 × 10⁻⁹ m.' },
  { k: 1e3, msg: 'Out by a factor of 1000. Check your kJ ↔ J conversion.' },
  { k: 1e-3, msg: 'Out by a factor of 1000. Check your kJ ↔ J conversion.' },
  { k: 1e6, msg: 'Out by a factor of 10⁶. Check your Hz ↔ MHz conversion: 1 MHz = 10⁶ Hz.' },
  { k: 1e-6, msg: 'Out by a factor of 10⁶. Check your Hz ↔ MHz conversion: 1 MHz = 10⁶ Hz.' },
  { k: NA, msg: 'Out by a factor of the Avogadro constant. Per photon (or per atom) → per mole: × 6.02 × 10²³. Per mole → per photon: ÷ 6.02 × 10²³.' },
  { k: 1 / NA, msg: 'Out by a factor of the Avogadro constant. Per photon (or per atom) → per mole: × 6.02 × 10²³. Per mole → per photon: ÷ 6.02 × 10²³.' },
];

/**
 * Check one step. Returns { status: 'correct'|'trap'|'wrong'|'invalid', message }.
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
  if (v === null) return { status: 'invalid', message: 'Enter a number. For standard form type 4.57e14 or 4.57 × 10^14.' };
  const ans = st.answer;
  if (within(v, ans, st.tol)) return { status: 'correct' };
  if (v < 0 && within(-v, ans, st.tol)) {
    return { status: 'trap', message: 'Energies, frequencies and wavelengths of light here are positive quantities. Drop the minus sign.' };
  }
  for (const t of st.traps) {
    if (!Number.isFinite(t.value) || t.value === 0) continue;
    if (within(v, t.value, 0.02)) return { status: 'trap', message: t.message };
  }
  for (const g of GENERIC_FACTORS) {
    if (within(v, ans * g.k, 0.02)) return { status: 'trap', message: g.msg };
  }
  // Right digits, wrong power of ten (standard form slip)
  for (let e = -40; e <= 40; e++) {
    if (e === 0) continue;
    if (within(v, ans * 10 ** e, 0.015)) {
      return { status: 'trap', message: `The digits are right but the power of ten is wrong (out by 10${sup(Math.abs(e))}). Check how you typed standard form and any unit conversions.` };
    }
  }
  return { status: 'wrong', message: null };
}

/* ------------------------------------------------------------------ */
/* Step builders                                                       */
/* ------------------------------------------------------------------ */

const step = (s) => ({ kind: 'num', tol: 0.02, traps: [], unit: '', sf: 3, ...s });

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

const TRAP = {
  nmNotM: 'You used the wavelength in nm. Convert to metres first (1 nm = 1 × 10⁻⁹ m). Examiners report this error almost every year.',
  fOverC: 'Wrong rearrangement. The wave equation is c = fλ, so f = c ÷ λ. You calculated λ ÷ c.',
  fTimes: 'Wrong rearrangement. The wave equation is c = fλ, so f = c ÷ λ, not c × λ.',
  lamOverC: 'Wrong rearrangement. c = fλ, so λ = c ÷ f. You calculated f ÷ c.',
  usedH: 'You used the Planck constant. A frequency from a wavelength only needs the wave equation, f = c ÷ λ. Examiners report this mix-up: h is only for energy (E = hf).',
  eOverH: 'E = hf, so multiply the frequency by h. You divided.',
  hOverF: 'E = hf, so multiply h by f. You divided h by the frequency.',
  fFromETimes: 'E = hf rearranges to f = E ÷ h. You multiplied by h.',
  fFromHOverE: 'E = hf rearranges to f = E ÷ h, not h ÷ E.',
  noNA: 'That is the energy of ONE photon (one atom or molecule). The answer is per mole, so multiply by the Avogadro constant (6.02 × 10²³). Examiners say most students lose this mark.',
  noKJ: 'That value is in J mol⁻¹. The question wants kJ mol⁻¹, so divide by 1000.',
  noNAnoKJ: 'That is the energy of one photon in J. You need to multiply by the Avogadro constant AND divide by 1000 to reach kJ mol⁻¹.',
  noDivNA: 'E = hf works for ONE photon (one atom or molecule). Divide the molar energy by the Avogadro constant first. Examiners report this as the most commonly missed step.',
  noKJtoJ: 'You did not convert kJ to J. Multiply by 1000 first: the Planck constant is in J s.',
  mNotNm: 'That is the wavelength in metres. The question asks for nm, so multiply by 10⁹ (examiners report many candidates forget this last step).',
  HzNotMHz: 'That frequency is in Hz. 1 MHz = 10⁶ Hz, so divide by 10⁶.',
  MHzWrongWay: 'Wrong direction. MHz is a bigger unit than Hz, so the number gets smaller: divide by 10⁶.',
  usedNAextra: 'The energy here is already for one photon, so the Avogadro constant is not needed. Examiners report candidates using Nₐ as well as h when it is not required.',
};

/* ------------------------------------------------------------------ */
/* Data                                                                */
/* ------------------------------------------------------------------ */

const regionOf = (nm) => (nm < 400 ? 'ultraviolet' : nm <= 700 ? 'visible' : 'infrared');

const regionChoice = (t, nm, what = 'this radiation') => {
  const r = regionOf(nm);
  const all = ['ultraviolet', 'visible', 'infrared'];
  const why = {
    ultraviolet: 'Ultraviolet is below about 400 nm (higher energy than violet light).',
    visible: 'Visible light is roughly 400–700 nm.',
    infrared: 'Infrared is above about 700 nm (lower energy than red light).',
  };
  const label = { ultraviolet: 'Ultraviolet', visible: 'Visible', infrared: 'Infrared' };
  return choice(t, {
    prompt: `Which region of the electromagnetic spectrum is ${what} in?`,
    correct: label[r],
    distractors: all.filter((x) => x !== r).map((x) => ({ label: label[x], why: `${why[x]} This wavelength is ${Math.round(nm)} nm.` })),
    working: [`${Math.round(nm)} nm is ${r}. Order of increasing energy: infrared < visible < ultraviolet.`],
  });
};

const EMISSION_LINES = [
  { src: 'sodium', nm: 589, note: 'the yellow line (seen in sodium street lamps)' },
  { src: 'lithium', nm: 671, note: 'the red line (seen in a lithium flame test)' },
  { src: 'potassium', nm: 766, note: 'the line behind the lilac flame colour' },
  { src: 'strontium', nm: 461, note: 'a blue line' },
  { src: 'calcium', nm: 423, note: 'a violet line' },
  { src: 'barium', nm: 554, note: 'the green line (seen in a barium flame test)' },
  { src: 'copper', nm: 510, note: 'a green line' },
  { src: 'copper', nm: 325, note: 'an ultraviolet line' },
  { src: 'mercury', nm: 254, note: 'the ultraviolet line (used in germicidal lamps)' },
  { src: 'mercury', nm: 436, note: 'the blue line (seen in mercury vapour lamps)' },
  { src: 'mercury', nm: 546, note: 'the green line (seen in mercury vapour lamps)' },
  { src: 'neon', nm: 640, note: 'a red line (seen in neon signs)' },
  { src: 'hydrogen', nm: 656, note: 'the red line in the Balmer series' },
  { src: 'hydrogen', nm: 486, note: 'the blue-green line in the Balmer series' },
  { src: 'hydrogen', nm: 434, note: 'the blue-violet line in the Balmer series' },
  { src: 'hydrogen', nm: 122, note: 'the first line of the Lyman series' },
  { src: 'helium', nm: 588, note: 'a yellow line' },
];

/** Random wavelength (nm, 3 s.f.) not tied to a real line. */
const randomNm = (t, min = 95, max = 950) => roundSf(t.uniform(min, max), 3);

/** Real first ionisation energies / kJ mol⁻¹ */
const IE1 = [
  { el: 'hydrogen', s: 'H', ie: 1312 }, { el: 'helium', s: 'He', ie: 2372 }, { el: 'lithium', s: 'Li', ie: 520 },
  { el: 'beryllium', s: 'Be', ie: 900 }, { el: 'boron', s: 'B', ie: 801 }, { el: 'carbon', s: 'C', ie: 1086 },
  { el: 'nitrogen', s: 'N', ie: 1402 }, { el: 'oxygen', s: 'O', ie: 1314 }, { el: 'fluorine', s: 'F', ie: 1681 },
  { el: 'neon', s: 'Ne', ie: 2081 }, { el: 'sodium', s: 'Na', ie: 496 }, { el: 'magnesium', s: 'Mg', ie: 738 },
  { el: 'aluminium', s: 'Al', ie: 578 }, { el: 'silicon', s: 'Si', ie: 789 }, { el: 'phosphorus', s: 'P', ie: 1012 },
  { el: 'sulfur', s: 'S', ie: 1000 }, { el: 'chlorine', s: 'Cl', ie: 1251 }, { el: 'argon', s: 'Ar', ie: 1521 },
  { el: 'potassium', s: 'K', ie: 419 }, { el: 'calcium', s: 'Ca', ie: 590 },
];

const BONDS = [
  { b: 'Cl–Cl', e: 243, ctx: 'Chlorine molecules are split into radicals by light in the initiation step of radical substitution.' },
  { b: 'Br–Br', e: 193, ctx: 'Bromine molecules are split into radicals by light in the initiation step of radical substitution.' },
  { b: 'I–I', e: 151, ctx: 'Iodine molecules can be split into atoms by light.' },
  { b: 'F–F', e: 158, ctx: 'Fluorine molecules can be split into atoms by light.' },
  { b: 'C–Cl', e: 338, ctx: 'In the stratosphere, CFCs break down when a C–Cl bond is broken by radiation, releasing Cl• radicals.' },
  { b: 'C–Br', e: 276, ctx: 'Halons release Br• radicals in the stratosphere when a C–Br bond is broken by radiation.' },
  { b: 'C–F', e: 484, ctx: 'C–F bonds in CFCs are much harder to break with radiation than C–Cl bonds.' },
  { b: 'C–I', e: 238, ctx: 'Iodoalkanes are light-sensitive because the C–I bond is broken by radiation.' },
  { b: 'O=O', e: 498, ctx: 'In the stratosphere, oxygen molecules are split into O atoms by radiation, which leads to ozone formation.' },
  { b: 'C–H', e: 413, ctx: 'Breaking a C–H bond directly with radiation needs high-energy photons.' },
  { b: 'H–H', e: 436, ctx: 'Hydrogen molecules can be split into atoms by high-energy radiation.' },
  { b: 'H–Cl', e: 432, ctx: 'Hydrogen chloride molecules can be split into H• and Cl• radicals by radiation.' },
  { b: 'H–Br', e: 366, ctx: 'Hydrogen bromide molecules can be split into H• and Br• radicals by radiation.' },
  { b: 'H–I', e: 298, ctx: 'Hydrogen iodide molecules can be split into H• and I• radicals by radiation.' },
  { b: 'O–H', e: 464, ctx: 'Water molecules in the upper atmosphere can be split into H• and •OH radicals by radiation.' },
  { b: 'C–C', e: 347, ctx: 'Polymers such as poly(ethene) degrade in sunlight when C–C bonds are broken by radiation.' },
  { b: 'N≡N', e: 945, ctx: 'Nitrogen molecules are very hard to split with radiation because of the strong triple bond.' },
  { b: 'N–N', e: 163, ctx: 'The N–N single bond in hydrazine is weak and can be broken by radiation.' },
  { b: 'O–O', e: 146, ctx: 'The O–O bond in peroxides is weak, which is why peroxides are used as radical initiators.' },
];

// λmax values (nm) are typical; jitter keeps questions varied.
const COMPLEXES = [
  { f: '[Co(H₂O)₆]²⁺', name: 'hexaaquacobalt(II)', lo: 505, hi: 525, seen: 'pink' },
  { f: '[Ti(H₂O)₆]³⁺', name: 'hexaaquatitanium(III)', lo: 490, hi: 510, seen: 'purple' },
  { f: '[Cu(NH₃)₄(H₂O)₂]²⁺', name: 'tetraamminediaquacopper(II)', lo: 590, hi: 610, seen: 'deep blue' },
  { f: 'MnO₄⁻', name: 'manganate(VII)', lo: 520, hi: 545, seen: 'purple' },
  { f: '[CoCl₄]²⁻', name: 'tetrachlorocobaltate(II)', lo: 660, hi: 700, seen: 'blue' },
  { f: '[Fe(SCN)(H₂O)₅]²⁺', name: 'thiocyanatoiron(III)', lo: 450, hi: 480, seen: 'blood-red' },
  { f: '[CuCl₄]²⁻', name: 'tetrachlorocuprate(II)', lo: 405, hi: 425, seen: 'yellow' },
];

const absorbedColour = (nm) => (nm < 450 ? 'violet' : nm < 495 ? 'blue' : nm < 570 ? 'green' : nm < 590 ? 'yellow' : nm < 620 ? 'orange' : 'red');

/* ------------------------------------------------------------------ */
/* Reusable chains                                                     */
/* ------------------------------------------------------------------ */

/** λ(nm) → λ(m) step */
const stepNmToM = (nm) => step({
  prompt: 'Wavelength in metres', answer: nm * 1e-9, unit: 'm',
  working: [`λ = ${fmt(nm)} nm = ${fmt(nm)} × 10⁻⁹ m = ${fmt(nm * 1e-9)} m`],
  traps: [{ value: nm * 1e-6, message: 'Not quite: 1 nm = 10⁻⁹ m (10⁻⁶ m is a micrometre).' }, { value: nm * 1e9, message: 'Wrong direction. A nanometre is tiny, so the number of metres must be very small: multiply by 10⁻⁹.' }],
});

/** λ(m) → f step */
const stepFfromLam = (lamM) => {
  const f = C / lamM;
  return step({
    prompt: 'Frequency, f', answer: f, unit: 'Hz',
    working: [`f = c ÷ λ = ${cS} ÷ ${fmt(lamM)} = ${fmt(f)} Hz`],
    traps: [
      { value: C / (lamM * 1e9), message: TRAP.nmNotM },
      { value: lamM / C, message: TRAP.fOverC },
      { value: C * lamM, message: TRAP.fTimes },
      { value: (H * C) / lamM, message: TRAP.usedH },
      { value: H / lamM, message: TRAP.usedH },
    ],
  });
};

/** f → E per photon */
const stepEfromF = (f, label = 'Energy of one photon, E') => {
  const E = H * f;
  return step({
    prompt: label, answer: E, unit: 'J',
    working: [`E = hf = ${hS} × ${fmt(f)} = ${fmt(E)} J`],
    traps: [{ value: f / H, message: TRAP.eOverH }, { value: H / f, message: TRAP.hOverF }, { value: E * NA, message: TRAP.usedNAextra }],
  });
};

/* ------------------------------------------------------------------ */
/* Templates                                                           */
/* ------------------------------------------------------------------ */

const T = [];

/* ---------- PHOTON: E = hf, c = fλ ---------- */

T.push({
  id: 'ph-f-from-wl', mode: 'photon', title: 'Frequency from wavelength',
  build: (t) => {
    const useLine = t.chance(0.5);
    const line = t.pick(EMISSION_LINES);
    const nm = useLine ? line.nm : randomNm(t);
    const lam = nm * 1e-9;
    const f = C / lam;
    const intro = useLine
      ? `In the ${line.src} emission spectrum, ${line.note} has a wavelength of ${fmt(nm)} nm.`
      : t.pick([
        `A line in the emission spectrum of an element has a wavelength of ${fmt(nm)} nm.`,
        `The visible-UV spectrum of a dye shows maximum absorption at ${fmt(nm)} nm.`,
        `A laser produces radiation of wavelength ${fmt(nm)} nm.`,
      ]);
    return {
      sig: `${nm}`,
      scenario: [intro, `c = ${cS} m s⁻¹`],
      question: 'Calculate the frequency of this radiation.',
      steps: [stepNmToM(nm), stepFfromLam(lam)],
      finalNote: `Check: shorter wavelength → higher frequency. ${fmt(nm)} nm gives ${fmt(f)} Hz.`,
    };
  },
});

T.push({
  id: 'ph-f-mhz', mode: 'photon', title: 'Frequency in MHz',
  build: (t) => {
    const nm = randomNm(t, 80, 700);
    const lam = nm * 1e-9;
    const f = C / lam;
    const mhz = f / 1e6;
    return {
      sig: `${nm}`,
      scenario: [`A line in the emission spectrum of an element has a wavelength of ${fmt(nm)} nm.`, `c = ${cS} m s⁻¹`],
      question: 'Calculate the frequency of this line in megahertz, MHz.',
      steps: [
        stepNmToM(nm),
        stepFfromLam(lam),
        step({
          prompt: 'Frequency in MHz', answer: mhz, unit: 'MHz',
          working: [`1 MHz = 10⁶ Hz, so f = ${fmt(f)} ÷ 10⁶ = ${fmt(mhz)} MHz`],
          traps: [
            { value: f, message: TRAP.HzNotMHz },
            { value: f * 1e6, message: TRAP.MHzWrongWay },
            { value: C / nm / 1e6, message: TRAP.nmNotM },
            { value: f / 1e3, message: 'That is kHz. Mega means 10⁶, so divide the frequency in Hz by 10⁶.' },
            { value: (H * C / lam) / 1e6, message: TRAP.usedH },
          ],
        }),
      ],
    };
  },
});

T.push({
  id: 'ph-e-from-wl', mode: 'photon', title: 'Photon energy from wavelength',
  build: (t) => {
    const useLine = t.chance(0.5);
    const line = t.pick(EMISSION_LINES);
    const nm = useLine ? line.nm : randomNm(t);
    const lam = nm * 1e-9;
    const f = C / lam;
    const E = H * f;
    return {
      sig: `${nm}|${useLine}`,
      scenario: [
        useLine ? `In the ${line.src} emission spectrum, ${line.note} has a wavelength of ${fmt(nm)} nm.` : `Radiation of wavelength ${fmt(nm)} nm is emitted when an electron falls from a higher to a lower energy level.`,
        `h = ${hS} J s;  c = ${cS} m s⁻¹`,
      ],
      question: 'Calculate the energy of one photon of this radiation.',
      steps: [
        stepNmToM(nm),
        stepFfromLam(lam),
        step({
          ...stepEfromF(f),
          traps: [
            ...stepEfromF(f).traps,
            { value: H * C / nm, message: TRAP.nmNotM },
            { value: H * lam / C, message: 'E = hf and f = c ÷ λ, so E = hc ÷ λ. You calculated hλ ÷ c.' },
            { value: H * C * lam, message: 'E = hc ÷ λ: divide by the wavelength, don\'t multiply.' },
          ],
        }),
        regionChoice(t, nm),
      ],
    };
  },
});

T.push({
  id: 'ph-e-from-f', mode: 'photon', title: 'Photon energy from frequency',
  build: (t) => {
    const f = roundSf(t.uniform(0.35, 3.3), 3) * 1e15;
    const fs = roundSf(f, 3);
    const E = H * fs;
    const nm = C / fs * 1e9;
    return {
      sig: `${fs}`,
      scenario: [`A line in the atomic emission spectrum of an element has a frequency of ${fmt(fs)} Hz.`, `h = ${hS} J s`],
      question: 'Calculate the energy of one photon of this frequency, then give its wavelength in nm.',
      steps: [
        stepEfromF(fs),
        step({
          prompt: 'Wavelength, λ', answer: nm, unit: 'nm',
          working: [`λ = c ÷ f = ${cS} ÷ ${fmt(fs)} = ${fmt(nm * 1e-9)} m`, `= ${fmt(nm * 1e-9)} × 10⁹ nm = ${fmt(nm)} nm`],
          traps: [{ value: nm * 1e-9, message: TRAP.mNotNm }, { value: fs / C * 1e9, message: TRAP.lamOverC }, { value: fs / C, message: TRAP.lamOverC }],
        }),
      ],
    };
  },
});

T.push({
  id: 'ph-wl-from-e', mode: 'photon', title: 'Wavelength from photon energy',
  build: (t) => {
    const E = roundSf(t.uniform(2.2, 19.5), 3) * 1e-19;
    const Es = roundSf(E, 3);
    const f = Es / H;
    const lam = C / f;
    const nm = lam * 1e9;
    return {
      sig: `${Es}`,
      scenario: [
        t.pick([
          `An electron in an atom falls between two energy levels that differ by ${fmt(Es)} J.`,
          `A photon has an energy of ${fmt(Es)} J.`,
          `A molecule absorbs a photon of energy ${fmt(Es)} J.`,
        ]),
        `h = ${hS} J s;  c = ${cS} m s⁻¹`,
      ],
      question: 'Calculate the wavelength of the radiation, in nm.',
      steps: [
        step({
          prompt: 'Frequency, f', answer: f, unit: 'Hz',
          working: [`f = E ÷ h = ${fmt(Es)} ÷ ${hS} = ${fmt(f)} Hz`],
          traps: [{ value: Es * H, message: TRAP.fFromETimes }, { value: H / Es, message: TRAP.fFromHOverE }, { value: Es / H / NA, message: TRAP.usedNAextra }],
        }),
        step({
          prompt: 'Wavelength in metres', answer: lam, unit: 'm',
          working: [`λ = c ÷ f = ${cS} ÷ ${fmt(f)} = ${fmt(lam)} m`],
          traps: [{ value: f / C, message: TRAP.lamOverC }, { value: C * f, message: 'λ = c ÷ f: divide, don\'t multiply.' }],
        }),
        step({
          prompt: 'Wavelength in nm', answer: nm, unit: 'nm',
          working: [`λ = ${fmt(lam)} m × 10⁹ = ${fmt(nm)} nm`],
          traps: [{ value: lam, message: TRAP.mNotNm }, { value: lam * 1e-9, message: 'Wrong direction: there are 10⁹ nm in a metre, so multiply by 10⁹.' }],
        }),
        regionChoice(t, nm),
      ],
    };
  },
});

T.push({
  id: 'ph-wl-from-f', mode: 'photon', title: 'Wavelength from frequency',
  build: (t) => {
    const fs = roundSf(t.uniform(3.2, 30), 3) * 1e14;
    const f = roundSf(fs, 3);
    const lam = C / f;
    const nm = lam * 1e9;
    return {
      sig: `${f}`,
      scenario: [
        t.pick([
          `A line in the hydrogen emission spectrum has a frequency of ${fmt(f)} Hz.`,
          `A compound absorbs radiation of frequency ${fmt(f)} Hz.`,
          `A lamp emits radiation with a frequency of ${fmt(f)} Hz.`,
        ]),
        `c = ${cS} m s⁻¹`,
      ],
      question: 'Calculate the wavelength of this radiation in nm and state the region of the spectrum.',
      steps: [
        step({
          prompt: 'Wavelength in metres', answer: lam, unit: 'm',
          working: [`λ = c ÷ f = ${cS} ÷ ${fmt(f)} = ${fmt(lam)} m`],
          traps: [{ value: f / C, message: TRAP.lamOverC }, { value: C * f, message: 'λ = c ÷ f: divide, don\'t multiply.' }, { value: H * f, message: TRAP.usedH }],
        }),
        step({
          prompt: 'Wavelength in nm', answer: nm, unit: 'nm',
          working: [`λ = ${fmt(lam)} × 10⁹ = ${fmt(nm)} nm`],
          traps: [{ value: lam, message: TRAP.mNotNm }],
        }),
        regionChoice(t, nm),
      ],
    };
  },
});

/* ---------- MOLAR: × Nₐ and kJ ↔ J ---------- */

const molarChainFromNm = (nm) => {
  const lam = nm * 1e-9;
  const f = C / lam;
  const E = H * f;
  const Jmol = E * NA;
  const kJ = Jmol / 1000;
  return {
    values: { lam, f, E, Jmol, kJ },
    steps: [
      stepNmToM(nm),
      stepFfromLam(lam),
      stepEfromF(f),
      step({
        prompt: 'Energy per mole', answer: Jmol, unit: 'J mol⁻¹',
        working: [`E = ${fmt(E)} × ${naS} = ${fmt(Jmol)} J mol⁻¹`],
        traps: [{ value: E, message: TRAP.noNA }, { value: E / NA, message: 'You divided by the Avogadro constant. Going from ONE photon to a MOLE of photons, the energy must get bigger: multiply by Nₐ.' }, { value: H * C / nm * NA, message: TRAP.nmNotM }],
      }),
      step({
        prompt: 'Energy per mole in kJ mol⁻¹', answer: kJ, unit: 'kJ mol⁻¹',
        working: [`${fmt(Jmol)} ÷ 1000 = ${fmt(kJ)} kJ mol⁻¹`],
        traps: [
          { value: Jmol, message: TRAP.noKJ },
          { value: Jmol * 1000, message: 'Wrong direction: a kJ is bigger than a J, so the number gets smaller. Divide by 1000.' },
          { value: E, message: TRAP.noNAnoKJ },
          { value: E / 1000, message: TRAP.noNA },
          { value: (H * C / nm) * NA / 1000, message: TRAP.nmNotM },
        ],
      }),
    ],
  };
};

T.push({
  id: 'mol-e-from-wl', mode: 'molar', title: 'Energy in kJ mol⁻¹ from wavelength',
  build: (t) => {
    const useLine = t.chance(0.55);
    const line = t.pick(EMISSION_LINES);
    const nm = useLine ? line.nm : randomNm(t);
    const chain = molarChainFromNm(nm);
    return {
      sig: `${nm}|${useLine}`,
      scenario: [
        useLine ? `In the ${line.src} emission spectrum, ${line.note} has a wavelength of ${fmt(nm)} nm.` : `An atomic emission line has a wavelength of ${fmt(nm)} nm.`,
        `h = ${hS} J s;  c = ${cS} m s⁻¹;  Nₐ = ${naS} mol⁻¹`,
      ],
      question: 'Calculate the energy of this radiation, in kJ mol⁻¹.',
      steps: chain.steps,
      finalNote: 'Exam tip: the "× Nₐ" step is the mark most often lost (only about a fifth of candidates got it in one recent paper).',
    };
  },
});

T.push({
  id: 'mol-wl-from-ie', mode: 'molar', title: 'Wavelength from an energy in kJ mol⁻¹',
  build: (t) => {
    const atom = t.pick(IE1);
    const useIE = t.chance(0.6);
    const kJ = useIE ? atom.ie : roundSf(t.uniform(150, 1400), 3);
    const Jmol = kJ * 1000;
    const E = Jmol / NA;
    const f = E / H;
    const lam = C / f;
    const nm = lam * 1e9;
    return {
      sig: `${kJ}|${useIE ? atom.s : 'x'}`,
      scenario: [
        useIE
          ? `The first ionisation energy of ${atom.el} is ${kJ} kJ mol⁻¹.`
          : `An electron transition in an atom corresponds to an energy change of ${kJ} kJ mol⁻¹.`,
        `h = ${hS} J s;  c = ${cS} m s⁻¹;  Nₐ = ${naS} mol⁻¹`,
      ],
      question: useIE
        ? `Calculate the wavelength, in nm, of radiation with just enough energy to ionise one ${atom.el} atom.`
        : 'Calculate the wavelength, in nm, of the radiation emitted.',
      steps: [
        step({
          prompt: 'Energy per mole in J mol⁻¹', answer: Jmol, unit: 'J mol⁻¹',
          working: [`${kJ} kJ mol⁻¹ × 1000 = ${fmt(Jmol)} J mol⁻¹`],
          traps: [{ value: kJ / 1000, message: 'Wrong direction: there are 1000 J in a kJ, so multiply by 1000.' }],
        }),
        step({
          prompt: useIE ? 'Energy to ionise ONE atom' : 'Energy of ONE photon', answer: E, unit: 'J',
          working: [`E = ${fmt(Jmol)} ÷ ${naS} = ${fmt(E)} J`],
          traps: [{ value: kJ / NA, message: TRAP.noKJtoJ }, { value: Jmol * NA, message: 'You multiplied by Nₐ. One atom needs far less energy than a mole of atoms: divide by Nₐ.' }],
        }),
        step({
          prompt: 'Frequency, f', answer: f, unit: 'Hz',
          working: [`f = E ÷ h = ${fmt(E)} ÷ ${hS} = ${fmt(f)} Hz`],
          traps: [
            { value: Jmol / H, message: TRAP.noDivNA },
            { value: kJ / NA / H, message: TRAP.noKJtoJ },
            { value: E * H, message: TRAP.fFromETimes },
          ],
        }),
        step({
          prompt: 'Wavelength in metres', answer: lam, unit: 'm',
          working: [`λ = c ÷ f = ${cS} ÷ ${fmt(f)} = ${fmt(lam)} m`],
          traps: [{ value: f / C, message: TRAP.lamOverC }, { value: C / (Jmol / H), message: TRAP.noDivNA }],
        }),
        step({
          prompt: 'Wavelength in nm', answer: nm, unit: 'nm',
          working: [`λ = ${fmt(lam)} × 10⁹ = ${fmt(nm)} nm`],
          traps: [
            { value: lam, message: TRAP.mNotNm },
            { value: C / (Jmol / H) * 1e9, message: TRAP.noDivNA },
            { value: C / (kJ / NA / H) * 1e9, message: TRAP.noKJtoJ },
          ],
        }),
      ],
    };
  },
});

T.push({
  id: 'mol-f-from-e', mode: 'molar', title: 'Minimum frequency from kJ mol⁻¹',
  build: (t) => {
    const atom = t.pick(IE1);
    const isH = t.chance(0.25);
    const a = isH ? IE1[0] : atom;
    const gap = t.chance(0.5);
    const kJ = gap ? roundSf(t.uniform(120, 1300), 3) : a.ie;
    const E = kJ * 1000 / NA;
    const f = E / H;
    return {
      sig: gap ? `gap|${kJ}` : `${a.s}`,
      scenario: [
        gap
          ? `Two electron energy levels in ${a.el === 'hydrogen' ? 'an atom' : `a ${a.el} atom`} differ in energy by ${kJ} kJ mol⁻¹.`
          : `The first ionisation energy of ${a.el} is ${kJ} kJ mol⁻¹.`,
        `h = ${hS} J s;  Nₐ = ${naS} mol⁻¹`,
      ],
      question: gap
        ? 'Calculate the frequency of the line produced when an electron falls from the higher to the lower of these levels.'
        : `Calculate the minimum frequency of radiation needed to ionise one gaseous ${a.el} atom in its ground state.`,
      steps: [
        step({
          prompt: gap ? 'Energy of ONE photon, in J' : 'Energy to ionise ONE atom, in J', answer: E, unit: 'J',
          working: [`E = ${kJ} × 1000 ÷ ${naS} = ${fmt(E)} J`],
          traps: [{ value: kJ / NA, message: TRAP.noKJtoJ }, { value: kJ * 1000, message: 'That is the energy per mole in J. One atom: divide by the Avogadro constant.' }, { value: kJ * 1000 * NA, message: 'You multiplied by Nₐ. One atom needs far less energy than a mole: divide by Nₐ.' }],
        }),
        step({
          prompt: gap ? 'Frequency, f' : 'Minimum frequency, f', answer: f, unit: 'Hz',
          working: [`f = E ÷ h = ${fmt(E)} ÷ ${hS} = ${fmt(f)} Hz`],
          traps: [
            { value: kJ * 1000 / H, message: TRAP.noDivNA },
            { value: kJ / NA / H, message: TRAP.noKJtoJ },
            { value: kJ / H, message: 'Two slips: convert kJ → J (× 1000) and divide by Nₐ to get the energy for one atom.' },
            { value: E * H, message: TRAP.fFromETimes },
            { value: H / E, message: TRAP.fFromHOverE },
          ],
        }),
      ],
      finalNote: gap ? 'The bigger the gap between levels, the higher the frequency of the line.' : 'Frequency is "minimum" because any photon with a higher frequency has more than enough energy.',
    };
  },
});

T.push({
  id: 'mol-bond', mode: 'molar', title: 'Breaking a bond with light',
  build: (t) => {
    const bond = t.pick(BONDS);
    const e = bond.e;
    const E = e * 1000 / NA;
    const f = E / H;
    const lam = C / f;
    const nm = lam * 1e9;
    const askF = t.chance(0.35);
    if (askF) {
      return {
        sig: `${bond.b}|f`,
        scenario: [bond.ctx, `The bond enthalpy of ${bond.b} is ${e} kJ mol⁻¹.`, `h = ${hS} J s;  Nₐ = ${naS} mol⁻¹`],
        question: `Calculate the minimum frequency of radiation that can break one ${bond.b} bond.`,
        steps: [
          step({
            prompt: `Energy to break ONE ${bond.b} bond`, answer: E, unit: 'J',
            working: [`E = ${e} × 1000 ÷ ${naS} = ${fmt(E)} J`],
            traps: [{ value: e / NA, message: TRAP.noKJtoJ }, { value: e * 1000, message: 'That is per mole. One bond: divide by the Avogadro constant.' }],
          }),
          step({
            prompt: 'Minimum frequency, f', answer: f, unit: 'Hz',
            working: [`f = E ÷ h = ${fmt(E)} ÷ ${hS} = ${fmt(f)} Hz`],
            traps: [{ value: e * 1000 / H, message: TRAP.noDivNA }, { value: e / NA / H, message: TRAP.noKJtoJ }, { value: e / H, message: 'Two slips: convert kJ → J (× 1000) and divide by Nₐ to get the energy for one bond.' }, { value: E * H, message: TRAP.fFromETimes }, { value: H / E, message: TRAP.fFromHOverE }],
          }),
        ],
        finalNote: 'Any higher frequency carries more than enough energy, so this is the MINIMUM frequency.',
      };
    }
    return {
      sig: bond.b,
      scenario: [bond.ctx, `The bond enthalpy of ${bond.b} is ${e} kJ mol⁻¹.`, `h = ${hS} J s;  c = ${cS} m s⁻¹;  Nₐ = ${naS} mol⁻¹`],
      question: `Calculate the maximum wavelength, in nm, of radiation that can break one ${bond.b} bond.`,
      steps: [
        step({
          prompt: `Energy to break ONE ${bond.b} bond`, answer: E, unit: 'J',
          working: [`E = ${e} × 1000 ÷ ${naS} = ${fmt(E)} J`],
          traps: [{ value: e / NA, message: TRAP.noKJtoJ }, { value: e * 1000, message: 'That is per mole. One bond: divide by the Avogadro constant.' }],
        }),
        step({
          prompt: 'Minimum frequency, f', answer: f, unit: 'Hz',
          working: [`f = E ÷ h = ${fmt(E)} ÷ ${hS} = ${fmt(f)} Hz`],
          traps: [{ value: e * 1000 / H, message: TRAP.noDivNA }, { value: e / NA / H, message: TRAP.noKJtoJ }, { value: E * H, message: TRAP.fFromETimes }],
        }),
        step({
          prompt: 'Maximum wavelength in nm', answer: nm, unit: 'nm',
          working: [`λ = c ÷ f = ${cS} ÷ ${fmt(f)} = ${fmt(lam)} m = ${fmt(nm)} nm`],
          traps: [{ value: lam, message: TRAP.mNotNm }, { value: f / C * 1e9, message: TRAP.lamOverC }, { value: C / (e * 1000 / H) * 1e9, message: TRAP.noDivNA }],
        }),
        regionChoice(t, nm, 'this wavelength'),
      ],
      finalNote: 'Longer wavelength means lower energy, so any wavelength longer than this cannot break the bond: that is why it is a MAXIMUM.',
    };
  },
});

T.push({
  id: 'mol-photons', mode: 'molar', title: 'Counting photons and moles of photons',
  build: (t) => {
    const nm = randomNm(t, 200, 520);
    const totalkJ = roundSf(t.uniform(0.5, 40), 3);
    const lam = nm * 1e-9;
    const E = H * C / lam;
    const N = totalkJ * 1000 / E;
    const mol = N / NA;
    const ctx = t.pick([
      { s: `A sample of chlorine gas absorbs ${fmt(totalkJ)} kJ of radiation of wavelength ${fmt(nm)} nm. Each photon absorbed splits one Cl₂ molecule into two Cl• radicals.`, last: 'Moles of Cl₂ split (= moles of photons)' },
      { s: `A lamp delivers ${fmt(totalkJ)} kJ of radiation of wavelength ${fmt(nm)} nm to a solution.`, last: 'Moles of photons' },
      { s: `A photochemical reaction absorbs ${fmt(totalkJ)} kJ of light of wavelength ${fmt(nm)} nm.`, last: 'Moles of photons absorbed' },
    ]);
    return {
      sig: `${nm}|${totalkJ}`,
      scenario: [ctx.s, `h = ${hS} J s;  c = ${cS} m s⁻¹;  Nₐ = ${naS} mol⁻¹`],
      question: 'Calculate the number of photons absorbed and the amount, in moles, of photons.',
      steps: [
        step({
          prompt: 'Energy of one photon', answer: E, unit: 'J',
          working: [`E = hc ÷ λ = ${hS} × ${cS} ÷ ${fmt(lam)} = ${fmt(E)} J`],
          traps: [{ value: H * C / nm, message: TRAP.nmNotM }, { value: H * lam / C, message: 'E = hc ÷ λ. You calculated hλ ÷ c.' }],
        }),
        step({
          prompt: 'Number of photons', answer: N, unit: 'photons',
          working: [`N = total energy ÷ energy per photon = ${fmt(totalkJ)} × 1000 ÷ ${fmt(E)} = ${fmt(N)}`],
          traps: [
            { value: totalkJ / E, message: TRAP.noKJtoJ },
            { value: E / (totalkJ * 1000), message: 'Upside down: number of photons = total energy ÷ energy of one photon.' },
            { value: totalkJ * 1000 * E, message: 'Divide the total energy by the energy of one photon; don\'t multiply.' },
          ],
        }),
        step({
          prompt: ctx.last, answer: mol, unit: 'mol',
          working: [`n = N ÷ Nₐ = ${fmt(N)} ÷ ${naS} = ${fmt(mol)} mol`],
          traps: [{ value: N * NA, message: 'You multiplied by Nₐ. Number of particles → moles: DIVIDE by 6.02 × 10²³.' }, { value: totalkJ / E / NA, message: TRAP.noKJtoJ }],
        }),
      ],
    };
  },
});

/* ---------- SPECTRA: hydrogen spectrum, convergence limit, colour ---------- */

const LIMIT_MEANING = (t) => choice(t, {
  prompt: 'What does the convergence limit represent?',
  correct: 'The energy (frequency) needed to remove an electron from the ground state completely: the ionisation energy',
  distractors: [
    { label: 'The energy released when an electron drops from n = 2 to n = 1', why: 'That is the first (lowest-energy) line of the Lyman series, not the convergence limit. At the convergence limit the electron comes from n = ∞.' },
    { label: 'The point where the electron gains enough energy to reach n = 2', why: 'Excitation to n = 2 gives the first line. The limit is where the energy levels converge at n = ∞, i.e. the electron is lost.' },
    { label: 'The wavelength at which the lines become too faint to detect', why: 'The lines get closer together, not fainter. The limit marks the transition from n = ∞ to the ground state: the ionisation energy.' },
  ],
  working: ['Lines converge because energy levels get closer together at higher n. At the limit the electron has come from n = ∞, so the energy equals the first ionisation energy.'],
});

T.push({
  id: 'sp-convergence', mode: 'spectra', title: 'Convergence limit → ionisation energy',
  build: (t) => {
    const unknown = t.chance(0.4);
    const pool = IE1.filter((a) => a.s !== 'He');
    const atom = unknown ? t.pick(pool) : (t.chance(0.5) ? IE1[0] : t.pick(pool));
    const exactNm = (H * C * NA) / (atom.ie * 1000) * 1e9;
    const giveFreq = t.chance(0.4);
    const nm = roundSf(exactNm, 3);
    const fGiven = roundSf(C / (exactNm * 1e-9), 3);
    const f = giveFreq ? fGiven : C / (nm * 1e-9);
    const E = H * f;
    const kJ = E * NA / 1000;
    const isH = atom.s === 'H';
    const name = unknown ? 'element X' : atom.el;
    const seriesTxt = isH ? 'the Lyman series in the emission spectrum of hydrogen' : `the series of lines ending at the ground state in the emission spectrum of ${name}`;
    const steps = [];
    if (!giveFreq) {
      steps.push(stepNmToM(nm), stepFfromLam(nm * 1e-9));
    }
    steps.push(
      stepEfromF(f, 'Energy for ONE atom, E'),
      step({
        prompt: 'Ionisation energy', answer: kJ, unit: 'kJ mol⁻¹',
        working: [`IE = ${fmt(E)} × ${naS} ÷ 1000 = ${fmt(kJ)} kJ mol⁻¹`],
        traps: [
          { value: E * NA, message: TRAP.noKJ },
          { value: E, message: TRAP.noNAnoKJ },
          { value: E / 1000, message: TRAP.noNA },
          ...(giveFreq ? [] : [{ value: H * C / nm * NA / 1000, message: TRAP.nmNotM }]),
        ],
      }),
    );
    let table = null;
    if (unknown) {
      const others = t.shuffle(pool.filter((a) => a.s !== atom.s && Math.abs(a.ie - atom.ie) > 60)).slice(0, 3);
      const opts = t.shuffle([atom, ...others]);
      table = { headers: ['Element', 'First IE / kJ mol⁻¹'], rows: opts.map((o) => [o.el, String(o.ie)]) };
      steps.push(choice(t, {
        prompt: 'Use the table to identify element X.',
        correct: atom.el,
        distractors: others.map((o) => ({ label: o.el, why: `${o.el} has a first IE of ${o.ie} kJ mol⁻¹. Compare it with your calculated value of ${fmt(kJ)} kJ mol⁻¹.` })),
        working: [`${fmt(kJ)} kJ mol⁻¹ matches ${atom.el} (${atom.ie} kJ mol⁻¹).`],
      }));
    }
    steps.unshift(LIMIT_MEANING(t));
    return {
      sig: `${atom.s}|${giveFreq}|${unknown}`,
      scenario: [
        `The convergence limit of ${seriesTxt} occurs at ${giveFreq ? `a frequency of ${fmt(fGiven)} Hz` : `a wavelength of ${fmt(nm)} nm`}.`,
        `h = ${hS} J s;${giveFreq ? '' : `  c = ${cS} m s⁻¹;`}  Nₐ = ${naS} mol⁻¹`,
      ],
      table,
      question: `State what the limit represents, then calculate the first ionisation energy of ${name}, in kJ mol⁻¹${unknown ? ', and identify X' : ''}.`,
      steps,
    };
  },
});

const H_LEVEL = (n) => -1312 / (n * n);
const SERIES = { 1: { name: 'Lyman', region: 'ultraviolet' }, 2: { name: 'Balmer', region: 'visible' }, 3: { name: 'Paschen', region: 'infrared' } };

T.push({
  id: 'sp-h-levels', mode: 'spectra', title: 'Hydrogen energy levels and spectral lines',
  build: (t) => {
    const lower = t.pick([1, 1, 2, 2, 2, 3]);
    const upper = t.int(lower + 1, lower === 2 ? 6 : lower + 4);
    const absorb = t.chance(0.3);
    const perAtom = t.chance(0.4); // table in J per atom instead of kJ mol⁻¹
    const ns = [1, 2, 3, 4, 5, 6, 7];
    const ser = SERIES[lower];
    const move = absorb
      ? `An electron in a hydrogen atom absorbs a photon and is promoted from n = ${lower} to n = ${upper}.`
      : `An electron falls from n = ${upper} to n = ${lower}, emitting a photon.`;
    const question = `Calculate the wavelength of the ${absorb ? 'absorbed radiation' : 'emitted line'}, in nm${absorb ? '' : ', and name the series it belongs to'}.`;
    const seriesChoice = choice(t, {
      prompt: 'Which series (and region) does this line belong to?',
      correct: `${ser.name} (${ser.region})`,
      distractors: Object.entries(SERIES).filter(([k]) => Number(k) !== lower).map(([k, sr]) => ({
        label: `${sr.name} (${sr.region})`,
        why: `The ${sr.name} series is transitions DOWN TO n = ${k}. This electron finishes at n = ${lower}.`,
      })),
      working: [`Lines ending at n = 1: Lyman (UV); n = 2: Balmer (visible); n = 3: Paschen (IR). This line ends at n = ${lower}.`],
    });

    if (perAtom) {
      const levels = ns.map((n) => ({ n, e: roundSf(-2.18e-18 / (n * n), 3) }));
      const eU = levels[upper - 1].e;
      const eL = levels[lower - 1].e;
      const E = eU - eL;
      const f = E / H;
      const nm = C / f * 1e9;
      return {
        sig: `${upper}-${lower}|J|${absorb}`,
        scenario: [
          'The table shows the energies of some electron energy levels in a hydrogen atom (n = ∞ is 0 J).',
          move,
          `h = ${hS} J s;  c = ${cS} m s⁻¹`,
        ],
        table: { headers: ['Level, n', 'Energy / J'], rows: levels.map((l) => [String(l.n), fmt(l.e)]) },
        question,
        steps: [
          step({
            prompt: 'Energy of the photon, ΔE', answer: E, unit: 'J',
            working: [`ΔE = (${fmt(eU)}) − (${fmt(eL)}) = ${fmt(E)} J`],
            traps: [
              { value: Math.abs(eU), message: `You used only the energy of n = ${upper}. The photon carries the DIFFERENCE between the two levels.` },
              { value: Math.abs(eL), message: `You used only the energy of n = ${lower}. The photon carries the DIFFERENCE between the two levels.` },
              { value: Math.abs(eU) + Math.abs(eL), message: 'You added the two energies. Subtract them: ΔE = E(upper) − E(lower).' },
            ],
          }),
          step({
            prompt: 'Frequency, f', answer: f, unit: 'Hz',
            working: [`f = E ÷ h = ${fmt(E)} ÷ ${hS} = ${fmt(f)} Hz`],
            traps: [{ value: E * H, message: TRAP.fFromETimes }, { value: E / H / NA, message: TRAP.usedNAextra }],
          }),
          step({
            prompt: 'Wavelength in nm', answer: nm, unit: 'nm',
            working: [`λ = c ÷ f = ${cS} ÷ ${fmt(f)} = ${fmt(nm * 1e-9)} m = ${fmt(nm)} nm`],
            traps: [{ value: nm * 1e-9, message: TRAP.mNotNm }, { value: f / C * 1e9, message: TRAP.lamOverC }],
          }),
          absorb ? regionChoice(t, nm, 'the absorbed radiation') : seriesChoice,
        ],
      };
    }

    const levels = ns.map((n) => ({ n, e: roundSf(H_LEVEL(n), 4) }));
    const eU = levels[upper - 1].e;
    const eL = levels[lower - 1].e;
    const dE = eU - eL; // kJ mol⁻¹, positive
    const E = dE * 1000 / NA;
    const f = E / H;
    const nm = C / f * 1e9;
    return {
      sig: `${upper}-${lower}|kJ|${absorb}`,
      scenario: [
        'The table shows the energies of some electron energy levels in a hydrogen atom (n = ∞ is 0 kJ mol⁻¹).',
        move,
        `h = ${hS} J s;  c = ${cS} m s⁻¹;  Nₐ = ${naS} mol⁻¹`,
      ],
      table: { headers: ['Level, n', 'Energy / kJ mol⁻¹'], rows: levels.map((l) => [String(l.n), l.e.toFixed(1)]) },
      question,
      steps: [
        step({
          prompt: 'Energy change, ΔE', answer: dE, unit: 'kJ mol⁻¹',
          working: [`ΔE = (${eU.toFixed(1)}) − (${eL.toFixed(1)}) = ${dE.toFixed(1)} kJ mol⁻¹`],
          traps: [
            { value: Math.abs(eU), message: `You used only the energy of n = ${upper}. The photon carries the DIFFERENCE between the two levels.` },
            { value: Math.abs(eL), message: `You used only the energy of n = ${lower}. That is the energy to ionise from n = ${lower}; the photon carries the DIFFERENCE between the levels.` },
            { value: Math.abs(eU) + Math.abs(eL), message: 'You added the two energies. Subtract them: ΔE = E(upper) − E(lower).' },
          ],
        }),
        step({
          prompt: 'Energy of ONE photon', answer: E, unit: 'J',
          working: [`E = ${dE.toFixed(1)} × 1000 ÷ ${naS} = ${fmt(E)} J`],
          traps: [{ value: dE / NA, message: TRAP.noKJtoJ }, { value: dE * 1000, message: 'That is per mole. One photon: divide by the Avogadro constant.' }],
        }),
        step({
          prompt: 'Frequency, f', answer: f, unit: 'Hz',
          working: [`f = E ÷ h = ${fmt(E)} ÷ ${hS} = ${fmt(f)} Hz`],
          traps: [{ value: dE * 1000 / H, message: TRAP.noDivNA }, { value: E * H, message: TRAP.fFromETimes }],
        }),
        step({
          prompt: 'Wavelength in nm', answer: nm, unit: 'nm',
          working: [`λ = c ÷ f = ${cS} ÷ ${fmt(f)} = ${fmt(nm * 1e-9)} m = ${fmt(nm)} nm`],
          traps: [{ value: nm * 1e-9, message: TRAP.mNotNm }, { value: f / C * 1e9, message: TRAP.lamOverC }],
        }),
        absorb ? regionChoice(t, nm, 'the absorbed radiation') : seriesChoice,
      ],
    };
  },
});

T.push({
  id: 'sp-compare', mode: 'spectra', title: 'Comparing lines: energy, frequency and wavelength',
  build: (t) => {
    let a = randomNm(t, 100, 900);
    let b = randomNm(t, 100, 900);
    while (Math.abs(a - b) / Math.max(a, b) < 0.15) b = randomNm(t, 100, 900);
    if (t.chance(0.5)) [a, b] = [b, a];
    const shorter = Math.min(a, b);
    const longer = Math.max(a, b);
    const askHigherF = t.chance(0.5);
    const ratio = longer / shorter; // E(shorter) / E(longer)
    return {
      sig: `${a}|${b}|${askHigherF}`,
      scenario: [`Two lines in an emission spectrum, A and B, have wavelengths of ${fmt(a)} nm (line A) and ${fmt(b)} nm (line B).`],
      question: `Decide which line has the ${askHigherF ? 'higher frequency' : 'lower energy'}, then find how many times greater the photon energy of the shorter-wavelength line is.`,
      steps: [
        choice(t, {
          prompt: `Which line has the ${askHigherF ? 'higher frequency' : 'lower energy'}?`,
          correct: askHigherF ? `Line ${a === shorter ? 'A' : 'B'} (${fmt(shorter)} nm)` : `Line ${a === longer ? 'A' : 'B'} (${fmt(longer)} nm)`,
          distractors: [{
            label: askHigherF ? `Line ${a === longer ? 'A' : 'B'} (${fmt(longer)} nm)` : `Line ${a === shorter ? 'A' : 'B'} (${fmt(shorter)} nm)`,
            why: 'Frequency and energy are INVERSELY proportional to wavelength (f = c ÷ λ, E = hc ÷ λ). Examiners report most candidates miss this: the shorter wavelength has the higher frequency and energy.',
          }],
          working: ['f = c ÷ λ and E = hc ÷ λ, so the shorter the wavelength, the higher the frequency and energy.'],
        }),
        step({
          prompt: 'E(shorter λ) ÷ E(longer λ)', answer: ratio, unit: '',
          working: [`E ∝ 1/λ, so E₁ ÷ E₂ = λ₂ ÷ λ₁ = ${fmt(longer)} ÷ ${fmt(shorter)} = ${fmt(ratio)}`, 'h and c cancel, so there is no need to use them: treat it as a simple ratio.'],
          traps: [{ value: shorter / longer, message: 'Upside down. Energy is inversely proportional to wavelength, so the ratio of energies is the INVERSE ratio of wavelengths: λ(longer) ÷ λ(shorter).' }],
        }),
      ],
    };
  },
});

T.push({
  id: 'sp-colour', mode: 'spectra', title: 'Absorption and colour of complex ions', level: 'A2',
  build: (t) => {
    const cx = t.pick(COMPLEXES);
    const nm = t.int(cx.lo, cx.hi);
    const chain = molarChainFromNm(nm);
    const absC = absorbedColour(nm);
    return {
      sig: `${cx.f}|${nm}`,
      scenario: [
        `An aqueous solution containing the ${cx.name} ion, ${cx.f}, is ${cx.seen}. Its visible spectrum shows maximum absorbance at ${nm} nm.`,
        `h = ${hS} J s;  c = ${cS} m s⁻¹;  Nₐ = ${naS} mol⁻¹`,
      ],
      question: 'Calculate the energy of this absorbance in kJ mol⁻¹, and explain the colour of the solution.',
      steps: [
        ...chain.steps,
        choice(t, {
          prompt: `Why does the solution appear ${cx.seen}?`,
          correct: `It absorbs ${absC} light (around ${nm} nm); the remaining wavelengths are transmitted, which we see as ${cx.seen}.`,
          distractors: [
            { label: `It absorbs ${cx.seen} light, so we see ${cx.seen}.`, why: `The colour we see is the light NOT absorbed. The ion absorbs ${absC} light (${nm} nm), and the rest is transmitted.` },
            { label: `Electrons drop to lower energy levels and emit ${cx.seen} light.`, why: 'Solution colour comes from ABSORPTION: electrons are promoted between split d-orbitals, and the transmitted light gives the colour. Emission is what happens in flame tests and emission spectra.' },
            { label: `It reflects ${absC} light and absorbs everything else.`, why: `The ${nm} nm band is ABSORBED (that is what the spectrum's maximum shows). The other wavelengths pass through.` },
          ],
          working: [`${nm} nm is ${absC} light. The complementary (unabsorbed) light gives the observed colour: ${cx.seen}.`],
        }),
      ],
    };
  },
});

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export const TEMPLATES = T;
export const MODES = ['photon', 'molar', 'spectra'];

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
      if (!Number.isFinite(tr.value) || tr.value <= 0) continue;
      if (Math.abs(tr.value - st.answer) <= Math.abs(st.answer) * 0.05) continue;
      if (kept.some((k) => Math.abs(k.value - tr.value) <= Math.abs(tr.value) * 0.03)) continue;
      kept.push(tr);
    }
    return { ...st, traps: kept };
  });
  const code = `${tpl.id}.${(seed >>> 0).toString(36)}`;
  return {
    ...p,
    table: p.table || null,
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

const HISTORY_KEY = 'chempanion_photon_history_v1';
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
  const avoid = Math.min(pool.length - 1, mode === 'mixed' ? 7 : 2);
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
