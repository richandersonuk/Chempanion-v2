// Randomised question engine for the Rates from Graphs applet.
//
// Every question is built from a template + a numeric seed, so a "question code"
// (e.g. "rg-initial-gas.k3f9a2") always regenerates the identical problem and graph.
// Curves come from real rate laws (first / second / zero order, product growth),
// so tangents, half-lives and Arrhenius gradients are chemically consistent.
//
// Traps come from WJEC examiner reports (2017–2025):
//  - dividing a concentration (or volume) read off the curve by the time instead of
//    drawing a tangent and finding its gradient
//  - calculating the rate at a different point (e.g. not at t = 0 for an initial rate)
//  - mean rate over the wrong interval (e.g. the whole reaction instead of the first 10 s)
//  - rates per minute quoted with s⁻¹ units (no ÷ 60), cm³ not converted to dm³
//  - rate of decomposition of H₂O₂ = 2 × rate of O₂ formation (stoichiometry)
//  - clock reactions: rate ∝ 1/t (not t), and concentrations not needed
//  - order from tangents: halving [X] halves the rate (first order) / constant half-life
//  - Arrhenius plot: gradient = −Ea/R, the 10⁻³ on the 1/T axis, J → kJ
//  - "fewer particles" is too vague: say concentration falls → fewer collisions per second

import { checkStep as baseCheckStep, fmt as baseFmt, parseNumber } from './uncertaintyGenerator';

/** 3 s.f. display; values from 1000 to 99 999 are written out in full (e.g. −11400, not 1.14e+4). */
export const fmt = (x, sf = 3) => {
  const a = Math.abs(x);
  if (Number.isFinite(x) && a >= 1000 && a < 100000) return String(Number(x.toPrecision(sf))).replace('-', '−');
  return baseFmt(x, sf).replace(/^-/, '−');
};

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

const roundDp = (x, dp) => {
  const f = 10 ** dp;
  return Math.round((x + Number.EPSILON * Math.sign(x)) * f) / f;
};
const roundTo = (x, step) => roundDp(Math.round(x / step) * step, 6);
/** Short plain number for working lines and axis values (no trailing zeros). */
const num = (x) => String(roundDp(x, 4));
const R_GAS = 8.31;

const SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
const sup = (n) => String(n).split('').map((c) => SUP[c] || c).join('');
/** "10⁻³ " prefix for scaled axis labels (empty when the scale exponent is 0). */
const scalePrefix = (e) => (e === 0 ? '' : `10${sup(e)} `);

/* ------------------------------------------------------------------ */
/* Graph geometry (shared with the RateGraph component)                */
/* ------------------------------------------------------------------ */

export const GRAPH_DIMS = { W: 360, H: 272, L: 54, R: 14, T: 14, B: 46 };
export const PLOT_W = GRAPH_DIMS.W - GRAPH_DIMS.L - GRAPH_DIMS.R;
export const PLOT_H = GRAPH_DIMS.H - GRAPH_DIMS.T - GRAPH_DIMS.B;

/** Angle (degrees, anticlockwise from horizontal) at which a line of this data gradient appears on screen. */
export function screenAngle(graph, slope) {
  const kx = PLOT_W / (graph.x.max - graph.x.min);
  const ky = PLOT_H / (graph.y.max - graph.y.min);
  return (Math.atan((slope * ky) / kx) * 180) / Math.PI;
}

const axis = (min, max, major, label, minorDiv = 5) => ({ min, max, major, minor: roundDp(major / minorDiv, 6), label });

const sample = (fn, x0, x1, n = 140) => {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    pts.push([x, fn(x)]);
  }
  return pts;
};

/* ------------------------------------------------------------------ */
/* Checking                                                            */
/* ------------------------------------------------------------------ */

/**
 * Check one numeric or choice step (tangent steps are checked by angle in the applet).
 * Adds a sign check on top of the shared checker: rates are positive, gradients of
 * falling lines are negative.
 */
export function checkStep(st, raw) {
  if (st.kind === 'num') {
    const v = parseNumber(raw);
    if (v !== null && st.signMessage && v !== 0 && Math.sign(v) !== Math.sign(st.answer)) {
      const res = baseCheckStep(st, String(-v));
      if (res.status === 'correct') return { status: 'trap', message: st.signMessage };
    }
  }
  return baseCheckStep(st, raw);
}

/** Tangent step: compare the student's on-screen angle with the true tangent. */
export function checkTangent(graph, st, angle) {
  const target = screenAngle(graph, st.slope);
  const diff = angle - target;
  if (Math.abs(diff) <= st.tolDeg) return { status: 'correct' };
  for (const tr of st.trapSlopes || []) {
    const a = screenAngle(graph, tr.slope);
    if (Math.abs(angle - a) <= 3 && Math.abs(a - target) > st.tolDeg + 2) return { status: 'trap', message: tr.message };
  }
  if (Math.sign(angle) !== Math.sign(target) && Math.abs(target) > 3) {
    return { status: 'wrong', message: target > 0 ? 'The curve is going UP at this point, so the tangent must slope upwards.' : 'The curve is going DOWN at this point, so the tangent must slope downwards.' };
  }
  const steeper = Math.abs(angle) > Math.abs(target);
  return {
    status: 'wrong',
    message: steeper
      ? 'Too steep: your line cuts into the curve. A tangent touches the curve at the point and has the same steepness there.'
      : 'Not steep enough: your line crosses the curve. Rotate it until it just touches the curve at the point, matching its steepness.',
  };
}

/* ------------------------------------------------------------------ */
/* Step builders                                                       */
/* ------------------------------------------------------------------ */

const step = (s) => ({ kind: 'num', mode: 'rel', tol: 0.02, traps: [], alts: [], unit: '', ...s });

const choice = (t, { prompt, correct, distractors, working }) => {
  const opts = t.shuffle([{ label: correct, ok: true }, ...distractors.map((d) => ({ label: d.label, why: d.why }))]);
  return {
    kind: 'choice',
    prompt,
    options: opts.map((o) => ({ label: o.label, why: o.why })),
    answer: opts.findIndex((o) => o.ok),
    working,
    traps: [],
    alts: [],
    unit: '',
  };
};

const tangentStep = ({ prompt, x, y, slope, traps = [], working, tolDeg = 4 }) => ({
  kind: 'tangent',
  prompt,
  at: [x, y],
  slope,
  trapSlopes: traps,
  tolDeg,
  working,
  traps: [],
  alts: [],
  unit: '',
});

/* ------------------------------------------------------------------ */
/* Shared pools                                                        */
/* ------------------------------------------------------------------ */

const TIME_S = [[60, 10], [100, 20], [120, 20], [150, 30], [180, 30], [200, 40], [240, 40], [300, 50]];
const TIME_MIN = [[5, 1], [6, 1], [8, 2], [10, 2], [12, 2]];

const pickTime = (t, allowMin = true) => {
  const useMin = allowMin && t.chance(0.35);
  const [max, major] = t.pick(useMin ? TIME_MIN : TIME_S);
  const unit = useMin ? 'min' : 's';
  return { ...axis(0, max, major, `Time / ${unit}`), unit };
};

/** Concentration axis with a random scale factor (10⁰, 10⁻², 10⁻³). c0 is in plotted units. */
const pickConc = (t, sp, quarterable = false) => {
  const e = t.pick([0, -2, -3, -3]);
  let c0; let max; let major;
  if (e === -3) {
    c0 = quarterable ? t.pick([20, 24, 32, 40, 48]) : t.int(3, 10) * 5;
    max = Math.ceil((c0 + 0.1) / 10) * 10; major = 10;
  } else if (e === -2) {
    c0 = quarterable ? t.pick([2.0, 2.4, 3.2, 4.0, 4.8, 6.0, 8.0]) : t.int(8, 18) * 0.5;
    max = Math.ceil(c0 + 0.1); major = max > 5 ? 2 : 1;
    if (max % major) max += major - (max % major);
  } else {
    c0 = quarterable ? t.pick([0.8, 1.2, 1.6, 2.0, 2.4]) : roundDp(t.int(5, 25) * 0.1, 1);
    max = Math.ceil((c0 + 0.05) * 2) / 2; major = 0.5;
  }
  return { e, c0, y: axis(0, max, major, `[${sp}] / ${scalePrefix(e)}mol dm⁻³`) };
};

const GAS_CONTEXTS = [
  { id: 'caco3', text: 'Hydrochloric acid was added to excess marble chips (calcium carbonate).', gas: 'carbon dioxide', eq: 'CaCO₃(s) + 2HCl(aq) → CaCl₂(aq) + H₂O(l) + CO₂(g)' },
  { id: 'mg', text: 'A piece of magnesium ribbon was added to excess hydrochloric acid.', gas: 'hydrogen', eq: 'Mg(s) + 2HCl(aq) → MgCl₂(aq) + H₂(g)' },
  { id: 'h2o2', text: 'A small amount of manganese(IV) oxide catalyst was added to hydrogen peroxide solution.', gas: 'oxygen', eq: '2H₂O₂(aq) → 2H₂O(l) + O₂(g)' },
  { id: 'zn', text: 'Zinc granules were added to excess dilute sulfuric acid.', gas: 'hydrogen', eq: 'Zn(s) + H₂SO₄(aq) → ZnSO₄(aq) + H₂(g)' },
];

const REACTANTS = [
  { id: 'br2', sp: 'Br₂', order: 1, text: 'Bromine reacts with excess methanoic acid at constant temperature. The concentration of bromine was followed using a colorimeter.', eq: 'Br₂(aq) + HCOOH(aq) → 2Br⁻(aq) + 2H⁺(aq) + CO₂(g)' },
  { id: 'n2o5', sp: 'N₂O₅', order: 1, text: 'Dinitrogen pentoxide decomposes at constant temperature.', eq: '2N₂O₅(g) → 4NO₂(g) + O₂(g)' },
  { id: 'h2o2', sp: 'H₂O₂', order: 1, text: 'Hydrogen peroxide decomposes in the presence of a catalyst. Samples were withdrawn at intervals, quenched and titrated to find the hydrogen peroxide concentration.', eq: '2H₂O₂(aq) → 2H₂O(l) + O₂(g)' },
  { id: 'tbbr', sp: '(CH₃)₃CBr', order: 1, text: '2-bromo-2-methylpropane is hydrolysed by a large excess of aqueous sodium hydroxide. Samples were withdrawn, quenched with excess acid and titrated.', eq: '(CH₃)₃CBr + OH⁻ → (CH₃)₃COH + Br⁻' },
  { id: 'no2', sp: 'NO₂', order: 2, text: 'Nitrogen dioxide decomposes at a high, constant temperature.', eq: '2NO₂(g) → 2NO(g) + O₂(g)' },
  { id: 'ester', sp: 'OH⁻', order: 2, text: 'Ethyl ethanoate is hydrolysed by aqueous sodium hydroxide, both starting at the same concentration. Samples were withdrawn, quenched and titrated to find the hydroxide ion concentration.', eq: 'CH₃COOC₂H₅ + OH⁻ → CH₃COO⁻ + C₂H₅OH' },
];
const ZERO_ORDER = { id: 'iodine', sp: 'I₂', order: 0, text: 'Iodine reacts with propanone in the presence of an acid catalyst (propanone and acid in large excess). The concentration of iodine was followed using a colorimeter.', eq: 'CH₃COCH₃ + I₂ → CH₃COCH₂I + HI' };

/** Concentration–time law in plotted units. */
const decayLaw = (order, c0, k) => {
  if (order === 0) return { c: (x) => Math.max(0, c0 - k * x), d: (x) => (c0 - k * x > 0 ? -k : 0) };
  if (order === 1) return { c: (x) => c0 * Math.exp(-k * x), d: (x) => -k * c0 * Math.exp(-k * x) };
  return { c: (x) => c0 / (1 + c0 * k * x), d: (x) => -k * (c0 / (1 + c0 * k * x)) ** 2 };
};

const rateUnitsChoice = (t, u = 's') => choice(t, {
  prompt: 'Which units are correct for this rate?',
  correct: `mol dm⁻³ ${u}⁻¹`,
  distractors: [
    { label: 'mol dm⁻³', why: 'That is a concentration. A rate is a change in concentration PER unit time.' },
    { label: `${u}⁻¹`, why: 'That is the unit of a first-order rate constant, not of a rate.' },
    { label: `mol⁻¹ dm³ ${u}⁻¹`, why: 'That is the unit of a second-order rate constant. Rate is always concentration ÷ time.' },
  ],
  working: [`Rate = change in concentration ÷ time → mol dm⁻³ ${u}⁻¹`],
});

const minToSecStep = (value, unitBase, prev) => step({
  prompt: `Convert this rate to ${unitBase} s⁻¹`,
  answer: value / 60,
  unit: `${unitBase} s⁻¹`,
  tol: 0.1,
  display: fmt(value / 60, 3),
  working: [`1 min = 60 s, so rate per second = ${prev} ÷ 60 = ${fmt(value / 60, 3)} ${unitBase} s⁻¹`],
  traps: [
    { value: value * 60, message: 'You multiplied by 60. In one second much less happens than in one minute, so the rate per second is SMALLER: divide by 60.' },
    { value, message: 'That is still the rate per minute. Divide by 60 to change min⁻¹ into s⁻¹ (examiners penalise s⁻¹ units on an unconverted value).' },
  ],
});

const whyRateFalls = (t) => choice(t, {
  prompt: 'Why does the rate of reaction decrease as the reaction proceeds?',
  correct: 'The concentration of reactant decreases as it is used up, so there are fewer collisions (and fewer successful collisions) per second.',
  distractors: [
    { label: 'There are fewer particles left to react.', why: 'Too vague for the mark at A level. Say that the CONCENTRATION of reactant falls, so the frequency of successful collisions falls.' },
    { label: 'The activation energy increases as the reaction proceeds.', why: 'Activation energy is fixed for a given pathway; it only changes if a catalyst is added.' },
    { label: 'The particles lose kinetic energy as time goes on.', why: 'At constant temperature the mean kinetic energy of the particles does not change.' },
  ],
  working: ['Rate depends on concentration: as reactant is used up, collision frequency falls.'],
});

/* ------------------------------------------------------------------ */
/* Templates                                                           */
/* ------------------------------------------------------------------ */

const T = [];

/* ---------- INITIAL: initial rate from a tangent at t = 0 (gas volume) ---------- */

T.push({
  id: 'rg-initial-gas', mode: 'initial', title: 'Initial rate from a gas volume graph',
  build: (t) => {
    const ctx = t.pick(GAS_CONTEXTS);
    const x = pickTime(t);
    const Vmax = t.int(6, 18) * 5;
    const ymax = Math.ceil((Vmax + 4) / 10) * 10;
    const y = axis(0, ymax, 10, `Volume of ${ctx.gas} / cm³`);
    const yC = [];
    for (let v = Math.ceil((Vmax * 0.7) / 10) * 10; v <= ymax; v += 10) yC.push(v);
    const Yt = t.pick(yC);
    const lo = (Yt * x.max) / (Vmax * 7);
    const hi = (Yt * x.max) / (Vmax * 3);
    const nLo = Math.max(1, Math.ceil(lo / x.minor - 1e-9));
    const nHi = Math.floor(hi / x.minor + 1e-9);
    if (nLo > nHi) return null;
    const Xt = roundDp(t.int(nLo, nHi) * x.minor, 4);
    const r0 = Yt / Xt;
    const k = r0 / Vmax;
    const V = (tt) => Vmax * (1 - Math.exp(-k * tt));
    const vEnd = V(x.max);
    const u = x.unit;
    const rateU = `cm³ ${u}⁻¹`;
    const firstMean = V(x.major) / x.major;

    const steps = [
      choice(t, {
        prompt: 'How do you find the initial rate from this graph?',
        correct: 'Draw a tangent to the curve at t = 0 and calculate its gradient.',
        distractors: [
          { label: 'Divide the final volume of gas by the time when the reaction stops.', why: 'That gives the MEAN rate over the whole reaction, which is much lower than the initial rate.' },
          { label: `Divide the volume at ${x.major} ${u} by ${x.major} ${u}.`, why: 'That is a mean rate over the first interval. The rate is already falling during that time, so it underestimates the initial rate. A tangent at t = 0 is needed.' },
          { label: 'Find the gradient of a tangent where the curve levels off.', why: 'Where the curve is flat the rate is almost zero: the reaction has finished. The initial rate is the gradient at t = 0, where the curve is steepest.' },
        ],
        working: ['Initial rate = gradient of the tangent drawn at t = 0 (the steepest part of the curve).'],
      }),
      tangentStep({
        prompt: 'Draw the tangent to the curve at t = 0.',
        x: 0, y: 0, slope: r0,
        traps: [{ slope: vEnd / x.max, message: 'Your line joins the origin to the end of the reaction. That chord gives a mean rate over the whole reaction. A tangent just touches the curve at t = 0 and follows its initial steepness.' }],
        working: [`The tangent at t = 0 passes through (0, 0) and (${num(Xt)}, ${Yt}).`],
      }),
      step({
        prompt: 'Initial rate (gradient of your tangent)',
        answer: r0, unit: rateU, tol: 0.1, display: fmt(r0, 3),
        working: [`Gradient = Δy ÷ Δx = ${Yt} ÷ ${num(Xt)} = ${fmt(r0, 3)} ${rateU}`],
        traps: [
          { value: vEnd / x.max, message: 'That is the mean rate over the whole reaction (final volume ÷ total time). The initial rate is the gradient of the tangent at t = 0.' },
          { value: firstMean, message: `That is the mean rate over the first ${x.major} ${u}, which is lower than the initial rate because the rate is already falling. Use the gradient of the tangent at t = 0.` },
          { value: Xt / Yt, message: 'You divided Δx by Δy. Gradient = change in volume (y) ÷ change in time (x).' },
        ],
      }),
    ];

    if (u === 'min') {
      steps.push(minToSecStep(r0, 'cm³', fmt(r0, 3)));
    } else {
      const mol = r0 / 24000;
      steps.push(step({
        prompt: `Initial rate of formation of ${ctx.gas} in mol s⁻¹ (gas volume measured at RTP, 24.0 dm³ mol⁻¹)`,
        answer: mol, unit: 'mol s⁻¹', tol: 0.1, display: fmt(mol, 3),
        working: [`24.0 dm³ = 24 000 cm³, so rate = ${fmt(r0, 3)} ÷ 24 000 = ${fmt(mol, 3)} mol s⁻¹`],
        traps: [
          { value: r0 / 24, message: 'Your rate is in cm³ s⁻¹ but the molar volume is in dm³. Use 24 000 cm³ mol⁻¹ (or convert cm³ to dm³ first).' },
          { value: r0 / 22400, message: 'Use the molar volume at RTP (24.0 dm³ mol⁻¹), not 22.4 dm³ mol⁻¹ (which is for 273 K).' },
          { value: r0 * 24000, message: 'Divide by the molar volume (n = V ÷ 24 000), do not multiply.' },
        ],
      }));
      if (ctx.id === 'h2o2') {
        steps.push(step({
          prompt: 'Initial rate of decomposition of H₂O₂ in mol s⁻¹',
          answer: 2 * mol, unit: 'mol s⁻¹', tol: 0.1, display: fmt(2 * mol, 3),
          working: ['2H₂O₂ → 2H₂O + O₂: two moles of H₂O₂ are used for every mole of O₂ formed.', `Rate of H₂O₂ decomposition = 2 × ${fmt(mol, 3)} = ${fmt(2 * mol, 3)} mol s⁻¹`],
          traps: [
            { value: mol, message: 'Use the equation. 2 mol H₂O₂ give 1 mol O₂, so H₂O₂ is used up twice as fast as O₂ forms.' },
            { value: mol / 2, message: 'Wrong way round: 2H₂O₂ → O₂, so multiply the rate of O₂ formation by 2.' },
          ],
        }));
      }
    }

    return {
      steps,
      sig: `${ctx.id}|${x.max}${u}|${Vmax}|${Xt}|${Yt}`,
      scenario: [
        `${ctx.text} The total volume of ${ctx.gas} collected in a gas syringe was recorded at regular intervals and the results were plotted.`,
        ctx.eq,
      ],
      question: 'Use the graph to find the initial rate of reaction.',
      graph: {
        x, y,
        curve: sample(V, 0, x.max),
        points: (() => { const p = []; for (let i = 1; i * x.major <= x.max + 1e-9; i++) p.push([i * x.major, V(i * x.major)]); return p; })(),
        tangents: [{ x: 0, y: 0, slope: r0, after: 1, label: 'tangent' }],
        marks: [],
      },
      finalNote: `Initial rate ≈ ${fmt(r0, 3)} ${rateU} (tangent readings within about 10% are accepted).`,
    };
  },
});

/* ---------- INITIAL: rate at a later time from a tangent (concentration) ---------- */

T.push({
  id: 'rg-tangent-later', mode: 'initial', title: 'Rate at a chosen time from a tangent',
  build: (t) => {
    const ctx = t.pick(REACTANTS);
    const x = pickTime(t);
    const { e, c0, y } = pickConc(t, ctx.sp);
    const k = ctx.order === 1 ? t.uniform(2.2, 3.5) / x.max : t.uniform(4, 9) / (c0 * x.max);
    const law = decayLaw(ctx.order, c0, k);
    const nLo = Math.ceil((0.15 * x.max) / x.minor);
    const nHi = Math.floor((0.45 * x.max) / x.minor);
    const T0 = roundDp(t.int(nLo, nHi) * x.minor, 4);
    const cT = law.c(T0);
    const slope = law.d(T0);
    const sc = 10 ** e;
    const u = x.unit;
    const R = -slope * sc;
    const plottedUnit = `${e === 0 ? '' : `× 10${sup(e)} `}mol dm⁻³ ${u}⁻¹`;

    const traps = [
      { value: (cT * sc) / T0, message: 'You divided the concentration at that time by the time. Examiners see this every year: the rate at an instant is the gradient of the TANGENT drawn at that point.' },
      { value: ((c0 - cT) * sc) / T0, message: 'That is the mean rate from t = 0 to this time, not the rate at this instant. Use the gradient of the tangent.' },
      { value: -law.d(0) * sc, message: `That is the initial rate (the tangent at t = 0). The question asks for the rate at t = ${num(T0)} ${u}.` },
    ];
    if (e !== 0) traps.push({ value: -slope, message: `Check the axis label: concentrations are in ${scalePrefix(e)}mol dm⁻³, so multiply your gradient by 10${sup(e)}.` });

    const steps = [
      choice(t, {
        prompt: `How do you find the rate of reaction at t = ${num(T0)} ${u}?`,
        correct: `Draw a tangent to the curve at t = ${num(T0)} ${u} and find its gradient.`,
        distractors: [
          { label: `Read [${ctx.sp}] at t = ${num(T0)} ${u} and divide it by ${num(T0)} ${u}.`, why: 'Concentration ÷ time is not a rate at an instant. Weaker candidates do this every year; the first step must be to draw a tangent at that point.' },
          { label: `Find the change in [${ctx.sp}] from t = 0 to ${num(T0)} ${u} and divide by ${num(T0)} ${u}.`, why: 'That gives the MEAN rate over the first part of the reaction, not the rate at this moment.' },
          { label: 'Find the gradient of the tangent at t = 0.', why: 'That is the initial rate. The rate falls as the reactant is used up, so the rate at a later time is smaller.' },
        ],
        working: ['Rate at a given time = −(gradient of the tangent to the concentration–time curve at that time).'],
      }),
      tangentStep({
        prompt: `Draw the tangent to the curve at t = ${num(T0)} ${u}.`,
        x: T0, y: cT, slope,
        traps: [{ slope: (cT - c0) / T0, message: 'Your line joins the start of the curve to this point. That chord gives a mean rate. A tangent touches the curve only at the point and has the same steepness there.' }],
        working: [`The tangent at t = ${num(T0)} ${u} has gradient ${fmt(slope, 3)} ${plottedUnit}.`],
      }),
      step({
        prompt: `Rate at t = ${num(T0)} ${u}`,
        answer: R, unit: `mol dm⁻³ ${u}⁻¹`, tol: 0.12, display: fmt(R, 3),
        signMessage: `The gradient is negative because [${ctx.sp}] falls, but the rate of reaction is quoted as a positive value: rate = −gradient.`,
        working: [
          `Gradient of tangent = Δ[${ctx.sp}] ÷ Δt ≈ ${fmt(slope, 3)} ${plottedUnit}`,
          ...(e !== 0 ? [`× 10${sup(e)} → rate = ${fmt(R, 3)} mol dm⁻³ ${u}⁻¹`] : [`Rate = ${fmt(R, 3)} mol dm⁻³ ${u}⁻¹`]),
        ],
        traps,
      }),
    ];
    if (u === 'min') steps.push(minToSecStep(R, 'mol dm⁻³', fmt(R, 3)));
    else steps.push(rateUnitsChoice(t, 's'));

    return {
      steps,
      sig: `${ctx.id}|${x.max}${u}|${e}|${c0}|${roundDp(k * x.max, 3)}|${T0}`,
      scenario: [ctx.text, ctx.eq],
      question: `Use the graph to find the rate of reaction at t = ${num(T0)} ${u}.`,
      graph: {
        x, y,
        curve: sample(law.c, 0, x.max),
        points: [],
        tangents: [{ x: T0, y: cT, slope, after: 1, label: 'tangent' }],
        marks: [{ x: T0, y: cT, label: '' }],
      },
      finalNote: `Rate ≈ ${fmt(R, 3)} mol dm⁻³ ${u}⁻¹ (tangent readings within about 12% are accepted).`,
    };
  },
});

/* ---------- MEAN: mean rate over an interval ---------- */

T.push({
  id: 'rg-mean-interval', mode: 'mean', title: 'Mean rate over a time interval',
  build: (t) => {
    const kind = t.pick(['gas', 'gas', 'mass', 'conc']);
    const x = pickTime(t, kind !== 'mass');
    const u = x.unit;
    let y; let fn; let yRound; let quantity; let qUnit; let scenario; let growth = true; let sc = 1;
    const kk = t.uniform(2.5, 4.5) / x.max;
    if (kind === 'gas') {
      const ctx = t.pick(GAS_CONTEXTS);
      const Vmax = t.int(6, 18) * 5;
      y = axis(0, Math.ceil((Vmax + 4) / 10) * 10, 10, `Volume of ${ctx.gas} / cm³`);
      fn = (tt) => Vmax * (1 - Math.exp(-kk * tt));
      yRound = 1; quantity = `volume of ${ctx.gas}`; qUnit = 'cm³';
      scenario = [`${ctx.text} The volume of ${ctx.gas} collected was measured at regular intervals.`, ctx.eq];
    } else if (kind === 'mass') {
      const mMax = t.pick([1.2, 1.5, 1.8, 2.2, 2.6, 3.4, 3.8]);
      const ymax = Math.ceil((mMax + 0.1) * 2) / 2;
      y = axis(0, ymax, ymax > 2.5 ? 1 : 0.5, 'Mass of carbon dioxide lost / g');
      fn = (tt) => mMax * (1 - Math.exp(-kk * tt));
      yRound = y.minor / 2; quantity = 'mass of carbon dioxide lost'; qUnit = 'g';
      scenario = ['Marble chips were added to hydrochloric acid in a conical flask on a balance, with a cotton wool plug in the neck. The mass lost (carbon dioxide escaping) was recorded at regular intervals.', 'CaCO₃(s) + 2HCl(aq) → CaCl₂(aq) + H₂O(l) + CO₂(g)'];
    } else {
      const ctx = t.pick(REACTANTS.filter((r) => r.order === 1));
      const pc = pickConc(t, ctx.sp);
      y = pc.y; sc = 10 ** pc.e;
      fn = (tt) => pc.c0 * Math.exp(-kk * tt);
      yRound = y.minor / 2; quantity = `[${ctx.sp}]`; qUnit = `${scalePrefix(pc.e)}mol dm⁻³`;
      scenario = [ctx.text, ctx.eq];
      growth = false;
    }
    const pointAt = (tt) => roundTo(fn(tt), yRound);
    const majors = [];
    for (let i = 0; i * x.major <= x.max + 1e-9; i++) majors.push(roundDp(i * x.major, 4));
    const fromZero = t.chance(0.5);
    let t1; let t2;
    if (fromZero) { t1 = 0; t2 = majors[t.int(1, Math.min(3, majors.length - 1))]; } else {
      const i1 = t.int(1, majors.length - 3);
      t1 = majors[i1]; t2 = majors[Math.min(majors.length - 1, i1 + t.int(1, 2))];
    }
    const y1 = pointAt(t1);
    const y2 = pointAt(t2);
    const dY = Math.abs(y2 - y1);
    if (dY <= 0) return null;
    const dt = t2 - t1;
    const mean = dY / dt;
    const tolR = Math.max(0.03, ((yRound * 1.05) / dY));
    const yEnd = pointAt(x.max);
    const realU = kind === 'conc' ? `mol dm⁻³ ${u}⁻¹` : `${qUnit} ${u}⁻¹`;
    const meanReal = mean * sc;

    const traps1 = [];
    const traps2 = [
      { value: (Math.abs(yEnd - pointAt(0)) / x.max) * sc, message: 'That is the mean rate over the whole time shown on the graph. Use only the interval in the question (a common error is to use a longer period than asked).' },
    ];
    if (!fromZero) {
      traps1.push({ value: growth ? y2 : Math.abs(pointAt(0) - y2), message: `That is the change from t = 0. The interval starts at t = ${num(t1)} ${u}: subtract the reading at ${num(t1)} ${u}.` });
      traps2.push({ value: (growth ? y2 / t2 : Math.abs(pointAt(0) - y2) / t2) * sc, message: `That is the mean rate from t = 0 to ${num(t2)} ${u}. The question asks about the interval ${num(t1)} to ${num(t2)} ${u} only.` });
      traps2.push({ value: (dY / t2) * sc, message: `Divide by the time interval (${num(t2)} − ${num(t1)} = ${num(dt)} ${u}), not by ${num(t2)} ${u}.` });
    }
    traps2.push({ value: (dt / dY) * (sc === 1 ? 1 : 1 / sc), message: 'You divided time by the change. Mean rate = change in quantity ÷ time taken.' });
    if (sc !== 1) traps2.push({ value: mean, message: `The concentration axis is in ${qUnit}: multiply by 10${sup(Math.round(Math.log10(sc)))} to give the rate in mol dm⁻³ ${u}⁻¹.` });

    const steps = [
      step({
        prompt: `Change in ${quantity} between ${num(t1)} ${u} and ${num(t2)} ${u}`,
        answer: dY, unit: qUnit, tol: tolR, display: num(dY),
        working: [`Reading at ${num(t1)} ${u}: ${num(y1)} ${qUnit}; at ${num(t2)} ${u}: ${num(y2)} ${qUnit}`, `Change = ${num(Math.max(y1, y2))} − ${num(Math.min(y1, y2))} = ${num(dY)} ${qUnit}`],
        traps: traps1,
      }),
      step({
        prompt: 'Mean rate over this interval',
        answer: meanReal, unit: realU, tol: tolR, display: fmt(meanReal, 3),
        signMessage: 'Quote a rate as a positive value: the size of the change ÷ time.',
        working: [`Mean rate = ${num(dY)} ÷ (${num(t2)} − ${num(t1)}) = ${fmt(mean, 3)} ${qUnit} ${u}⁻¹${sc !== 1 ? ` = ${fmt(meanReal, 3)} mol dm⁻³ ${u}⁻¹` : ''}`],
        traps: traps2,
      }),
      whyRateFalls(t),
    ];

    const points = majors.map((tt) => [tt, pointAt(tt)]);
    return {
      steps,
      sig: `${kind}|${x.max}${u}|${y.max}|${roundDp(kk * x.max, 2)}|${t1}-${t2}|${y1}|${y2}`,
      scenario,
      question: fromZero
        ? `Use the graph to calculate the mean rate of reaction during the first ${num(t2)} ${u}.`
        : `Use the graph to calculate the mean rate of reaction between ${num(t1)} ${u} and ${num(t2)} ${u}.`,
      graph: { x, y, curve: sample(fn, 0, x.max), points, tangents: [], marks: [] },
      finalNote: `Mean rate = ${fmt(meanReal, 3)} ${realU}.`,
    };
  },
});

/* ---------- CLOCK: rate ∝ 1/t from a table ---------- */

const CLOCKS = [
  { id: 'h2o2-i', name: 'an iodine clock reaction between hydrogen peroxide and acidified iodide ions', eq: 'H₂O₂(aq) + 2I⁻(aq) + 2H⁺(aq) → I₂(aq) + 2H₂O(l)', end: 'A small, fixed amount of sodium thiosulfate and some starch were added. The time taken for the blue-black colour to appear was recorded.', vary: [{ sp: 'I⁻', reagent: 'potassium iodide solution', order: 1 }, { sp: 'H₂O₂', reagent: 'hydrogen peroxide solution', order: 1 }, { sp: 'H⁺', reagent: 'sulfuric acid', order: 0 }] },
  { id: 's2o8', name: 'the reaction between peroxodisulfate ions and iodide ions', eq: 'S₂O₈²⁻(aq) + 2I⁻(aq) → 2SO₄²⁻(aq) + I₂(aq)', end: 'A small, fixed amount of sodium thiosulfate and some starch were added. The time taken for the blue-black colour to appear was recorded.', vary: [{ sp: 'S₂O₈²⁻', reagent: 'potassium peroxodisulfate solution', order: 1 }, { sp: 'I⁻', reagent: 'potassium iodide solution', order: 1 }] },
  { id: 'bro3', name: 'the reaction between bromate(V) ions and bromide ions in acid', eq: 'BrO₃⁻(aq) + 5Br⁻(aq) + 6H⁺(aq) → 3Br₂(aq) + 3H₂O(l)', end: 'A small, fixed amount of phenol and some methyl orange were added. The time taken for the methyl orange colour to disappear was recorded.', vary: [{ sp: 'BrO₃⁻', reagent: 'potassium bromate(V) solution', order: 1 }, { sp: 'Br⁻', reagent: 'potassium bromide solution', order: 1 }, { sp: 'H⁺', reagent: 'hydrochloric acid', order: 2 }] },
  { id: 'thio', name: 'the reaction between sodium thiosulfate and hydrochloric acid', eq: 'S₂O₃²⁻(aq) + 2H⁺(aq) → S(s) + SO₂(g) + H₂O(l)', end: 'The flask stood on a printed cross. The time taken for the sulfur precipitate to hide the cross was recorded.', vary: [{ sp: 'S₂O₃²⁻', reagent: 'sodium thiosulfate solution', order: 1 }] },
  { id: 'prop', name: 'the acid-catalysed reaction between propanone and iodine', eq: 'CH₃COCH₃(aq) + I₂(aq) → CH₃COCH₂I(aq) + HI(aq)', end: 'A small, fixed amount of iodine was used. The time taken for the iodine colour to disappear was recorded.', vary: [{ sp: 'CH₃COCH₃', reagent: 'propanone solution', order: 1 }, { sp: 'H⁺', reagent: 'hydrochloric acid', order: 1 }] },
];
const VOL_SETS = [[5, 10, 15, 20], [10, 15, 20, 25], [4, 8, 12, 16], [6, 9, 12, 15], [8, 12, 16, 20]];

const orderChoice = (t, order, sp, how) => choice(t, {
  prompt: `What is the order of reaction with respect to ${sp}?`,
  correct: ['Zero order', 'First order', 'Second order'][order],
  distractors: [0, 1, 2].filter((o) => o !== order).map((o) => ({
    label: ['Zero order', 'First order', 'Second order'][o],
    why: `${how} For ${['zero', 'first', 'second'][o]} order, doubling [${sp}] would ${['leave the rate unchanged', 'double the rate', 'quadruple the rate (× 2²)'][o]}.`,
  })),
  working: [`Doubling [${sp}] ${['does not change', 'doubles', 'quadruples'][order]} the rate, so the reaction is ${['zero', 'first', 'second'][order]} order with respect to ${sp}.`],
});

T.push({
  id: 'rg-clock-order', mode: 'clock', title: 'Clock reaction: order from 1/t',
  build: (t) => {
    const ctx = t.pick(CLOCKS);
    const v = t.pick(ctx.vary);
    const vols = t.pick(VOL_SETS);
    const vMax = vols[vols.length - 1];
    const pairs = [];
    vols.forEach((a, i) => vols.forEach((b, j) => { if (b === 2 * a) pairs.push([i, j]); }));
    const [ia, ib] = t.pick(pairs);
    const tBase = t.uniform(12, 40);
    const times = vols.map((vol) => Math.max(5, Math.round(tBase * (vMax / vol) ** v.order * (1 + t.uniform(-0.025, 0.025)))));
    const ta = times[ia]; const tb = times[ib];
    const ratio = ta / tb;
    const ordFromRatio = Math.round(Math.log2(ratio));
    if (ordFromRatio !== v.order) return null;
    const inv = 1 / tb;

    const steps = [
      choice(t, {
        prompt: 'Why can 1/t be used as a measure of the rate of reaction?',
        correct: 'The same fixed amount of product forms before the change is seen in every run, so rate ≈ amount ÷ t, which is proportional to 1/t.',
        distractors: [
          { label: 'The time is directly proportional to the rate.', why: 'A longer time means a SLOWER reaction. Rate is inversely proportional to the time, which is why 1/t is used.' },
          { label: 'Because 1/t has the units s⁻¹, the same as every rate constant.', why: 'Rate constants have different units depending on the overall order. The reason is that the same amount of product forms each time.' },
          { label: 'Because the concentrations of all the reactants are the same in each run.', why: 'One concentration is changed on purpose. 1/t works because a fixed amount of product is formed before the end point every time.' },
        ],
        working: ['Fixed amount of product at the end point ⇒ rate ∝ 1/t (concentrations are not needed in the calculation).'],
      }),
      step({
        prompt: `1/t for run ${ib + 1}`,
        answer: inv, unit: 's⁻¹', tol: 0.015, display: fmt(inv, 3),
        working: [`1/t = 1 ÷ ${tb} = ${fmt(inv, 3)} s⁻¹`],
        traps: [{ value: tb, message: 'That is the time. The rate is proportional to 1/t: calculate 1 ÷ time.' }],
      }),
      step({
        prompt: `Rate in run ${ib + 1} ÷ rate in run ${ia + 1} (ratio of the 1/t values)`,
        answer: ratio, tol: 0.06, display: fmt(ratio, 3),
        working: [`(1/${tb}) ÷ (1/${ta}) = ${ta} ÷ ${tb} = ${fmt(ratio, 3)}`],
        traps: [{ value: tb / ta, message: `Inverted. Run ${ib + 1} has double the concentration and the shorter (or equal) time, so its 1/t is the larger value: divide ${ta} by ${tb}.` }],
      }),
      orderChoice(t, v.order, v.sp, `Doubling the volume of ${v.reagent} (constant total volume) multiplied the rate by about ${fmt(ratio, 2)}.`),
    ];

    return {
      steps,
      sig: `${ctx.id}|${v.sp}|${vols.join(',')}|${times.join(',')}`,
      scenario: [
        `A student investigated ${ctx.name}:`,
        ctx.eq,
        `${ctx.end} The volume of ${v.reagent} was varied. Water was added so that the total volume was the same in every run; all other volumes and the temperature were kept constant.`,
      ],
      table: {
        headers: ['Run', `Volume of ${v.reagent} / cm³`, 'Volume of water / cm³', 'Time / s'],
        rows: vols.map((vol, i) => [String(i + 1), String(vol), String(vMax - vol), String(times[i])]),
      },
      question: `Use 1/t as a measure of rate to deduce the order of reaction with respect to ${v.sp}.`,
      finalNote: `${['Zero', 'First', 'Second'][v.order]} order with respect to ${v.sp}.`,
    };
  },
});

/* ---------- CLOCK: 1/t against volume graph ---------- */

T.push({
  id: 'rg-clock-graph', mode: 'clock', title: 'Clock reaction: reading a 1/t graph',
  build: (t) => {
    const ctx = t.pick(CLOCKS);
    const v = t.pick(ctx.vary);
    const order = v.order;
    const vMax = t.pick([20, 25, 30]);
    const xs = vMax === 20 ? [4, 8, 12, 16, 20] : vMax === 25 ? [5, 10, 15, 20, 25] : [6, 12, 18, 24, 30];
    const tMin = t.uniform(10, 30);
    const yTop = 1000 / tMin; // 10⁻³ s⁻¹
    const f = (vol) => yTop * (vol / vMax) ** order;
    const majY = yTop > 60 ? 20 : 10;
    const ymax = Math.ceil((yTop * 1.08) / majY) * majY;
    const x = axis(0, vMax, 5, `Volume of ${v.reagent} / cm³`);
    const y = axis(0, ymax, majY, '1/t / 10⁻³ s⁻¹');
    const pts = xs.map((vol) => [vol, roundDp(f(vol) * (1 + t.uniform(-0.03, 0.03)), 1)]);
    const cand = [];
    for (let vol = 2; vol < vMax; vol++) if (!xs.includes(vol) && (order === 0 || vol >= vMax * 0.3)) cand.push(vol);
    const vStar = t.pick(cand);
    const yStar = f(vStar);
    const inv = yStar / 1000;
    const time = 1 / inv;

    const steps = [
      choice(t, {
        prompt: `What does the shape of the graph show about the order with respect to ${v.sp}?`,
        correct: ['Horizontal line: rate does not depend on the concentration, so zero order.', 'Straight line through the origin: rate ∝ concentration, so first order.', 'Curve getting steeper: rate ∝ concentration², so second order.'][order],
        distractors: [0, 1, 2].filter((o) => o !== order).map((o) => ({
          label: ['Horizontal line: rate does not depend on the concentration, so zero order.', 'Straight line through the origin: rate ∝ concentration, so first order.', 'Curve getting steeper: rate ∝ concentration², so second order.'][o],
          why: `Look again at the shape. ${['A zero-order graph is flat', 'A first-order graph is a straight line through the origin', 'A second-order graph curves upwards'][o]}, which is not what this graph shows.`,
        })),
        working: [`Since the total volume is constant, volume of ${v.reagent} ∝ [${v.sp}], and 1/t ∝ rate.`],
      }),
      step({
        prompt: `Use the graph to find 1/t when ${vStar} cm³ of ${v.reagent} is used, in s⁻¹`,
        answer: inv, unit: 's⁻¹', tol: 0.07, display: fmt(inv, 3),
        working: [`Reading from the line at ${vStar} cm³: 1/t ≈ ${num(roundDp(yStar, 1))} × 10⁻³ s⁻¹ = ${fmt(inv, 3)} s⁻¹`],
        traps: [{ value: yStar, message: 'Check the axis label: 1/t is plotted in 10⁻³ s⁻¹, so a reading of 40 means 40 × 10⁻³ = 0.040 s⁻¹.' }],
      }),
      step({
        prompt: 'Predicted time for this run',
        answer: time, unit: 's', tol: 0.08, display: fmt(time, 3),
        working: [`t = 1 ÷ (1/t) = 1 ÷ ${fmt(inv, 3)} = ${fmt(time, 3)} s`],
        traps: [
          { value: inv, message: 'That is 1/t. Invert it to get the time: t = 1 ÷ (1/t).' },
          { value: 1 / yStar, message: 'You used the axis reading without the 10⁻³. 1/t = reading × 10⁻³ s⁻¹, so t = 1000 ÷ reading.' },
        ],
      }),
    ];

    return {
      steps,
      sig: `${ctx.id}|${v.sp}|${vMax}|${roundDp(tMin, 1)}|${vStar}`,
      scenario: [
        `A student investigated ${ctx.name}:`,
        ctx.eq,
        `${ctx.end} The volume of ${v.reagent} was varied at constant total volume, and 1/t was plotted against the volume used.`,
      ],
      question: `Use the graph to deduce the order with respect to ${v.sp} and predict the time taken when ${vStar} cm³ of ${v.reagent} is used.`,
      graph: { x, y, curve: sample(f, 0, vMax), points: pts, tangents: [], marks: [] },
      finalNote: `Predicted time ≈ ${fmt(time, 3)} s.`,
    };
  },
});

/* ---------- ORDER: tangents at two concentrations ---------- */

T.push({
  id: 'rg-order-tangents', mode: 'order', title: 'Order from two tangents',
  build: (t) => {
    const ctx = t.chance(0.2) ? ZERO_ORDER : t.pick(REACTANTS);
    const order = ctx.order;
    const x = pickTime(t, false);
    const { e, c0, y } = pickConc(t, ctx.sp);
    // A at c1 (a gridline value), B at c1/2
    const c1Opts = [];
    for (let c = y.major; c <= c0 + 1e-9; c = roundDp(c + y.major, 6)) if (c > 0.55 * c0) c1Opts.push(c);
    if (!c1Opts.length) return null;
    const c1 = t.pick(c1Opts);
    const c2 = c1 / 2;
    let k; let tA; let tB;
    if (order === 0) {
      k = (c0 - c2) / (t.uniform(0.6, 0.85) * x.max);
      tA = (c0 - c1) / k; tB = (c0 - c2) / k;
    } else if (order === 1) {
      k = Math.log((2 * c0) / c1) / (t.uniform(0.35, 0.6) * x.max);
      tA = Math.log(c0 / c1) / k; tB = Math.log((2 * c0) / c1) / k;
    } else {
      k = (2 / c1 - 1 / c0) / (t.uniform(0.35, 0.6) * x.max);
      tA = (1 / c1 - 1 / c0) / k; tB = (2 / c1 - 1 / c0) / k;
    }
    const law = decayLaw(order, c0, k);
    const sA = law.d(tA); const sB = law.d(tB);
    const rA = -sA; const rB = -sB;
    const ratio = rA / rB;
    const pu = `${e === 0 ? '' : `× 10${sup(e)} `}mol dm⁻³ ${x.unit}⁻¹`;

    const steps = [
      step({
        prompt: `Rate at A (size of the gradient of tangent A), [${ctx.sp}] = ${num(c1)}`,
        answer: rA, unit: pu, tol: 0.1, display: fmt(rA, 3),
        signMessage: 'Rate = −gradient: give the rate as a positive value.',
        working: [`Gradient of tangent A ≈ ${fmt(sA, 3)}, so rate at A ≈ ${fmt(rA, 3)} ${pu}`],
        traps: [{ value: c1 / tA, message: 'You divided the concentration at A by the time. Use the gradient of the tangent that has been drawn at A (Δy ÷ Δx of the straight line).' }],
      }),
      step({
        prompt: `Rate at B, [${ctx.sp}] = ${num(c2)}`,
        answer: rB, unit: pu, tol: 0.1, display: fmt(rB, 3),
        signMessage: 'Rate = −gradient: give the rate as a positive value.',
        working: [`Gradient of tangent B ≈ ${fmt(sB, 3)}, so rate at B ≈ ${fmt(rB, 3)} ${pu}`],
        traps: [{ value: c2 / tB, message: 'You divided the concentration at B by the time. Use the gradient of tangent B.' }],
      }),
      step({
        prompt: 'Rate at A ÷ rate at B',
        answer: ratio, tol: 0.15, display: fmt(ratio, 2),
        working: [`${fmt(rA, 3)} ÷ ${fmt(rB, 3)} = ${fmt(ratio, 2)}`],
        traps: order === 0 ? [] : [{ value: 1 / ratio, message: 'Inverted: A has the higher concentration, so it should have the larger (or equal) rate. Divide rate A by rate B.' }],
      }),
      orderChoice(t, order, ctx.sp, `Halving [${ctx.sp}] from A to B changed the rate by a factor of about ${fmt(ratio, 2)}.`),
    ];

    return {
      steps,
      sig: `${ctx.id}|${x.max}|${e}|${c0}|${c1}|${roundDp(tB, 2)}`,
      scenario: [ctx.text, ctx.eq, `Tangents have been drawn at A, where [${ctx.sp}] = ${num(c1)} ${scalePrefix(e)}mol dm⁻³, and at B, where it has halved to ${num(c2)} ${scalePrefix(e)}mol dm⁻³.`],
      question: `Use the tangents to deduce the order of reaction with respect to ${ctx.sp}.`,
      graph: {
        x, y,
        curve: sample(law.c, 0, x.max),
        points: [],
        tangents: [
          { x: tA, y: c1, slope: sA, label: 'A' },
          { x: tB, y: c2, slope: sB, label: 'B' },
        ],
        marks: [{ x: tA, y: c1, label: 'A' }, { x: tB, y: c2, label: 'B' }],
      },
      finalNote: `Halving the concentration ${['leaves the rate unchanged', 'halves the rate', 'quarters the rate'][order]}: ${['zero', 'first', 'second'][order]} order.`,
    };
  },
});

/* ---------- ORDER: successive half-lives ---------- */

T.push({
  id: 'rg-order-halflife', mode: 'order', title: 'Order from successive half-lives',
  build: (t) => {
    const ctx = t.pick(REACTANTS);
    const order = ctx.order;
    const x = pickTime(t);
    const { e, c0, y } = pickConc(t, ctx.sp, true);
    const span = order === 1 ? 2 : 3; // c0 → c0/4 takes 2 t½ (1st) or 3 t½₁ (2nd)
    const nLo = Math.ceil((0.12 * x.max) / x.minor);
    const nHi = Math.floor(((order === 1 ? 0.3 : 0.26) * x.max) / x.minor);
    if (nLo > nHi) return null;
    const h1 = roundDp(t.int(nLo, nHi) * x.minor, 4);
    const k = order === 1 ? Math.LN2 / h1 : 1 / (c0 * h1);
    const law = decayLaw(order, c0, k);
    const h2 = order === 1 ? h1 : 2 * h1;
    const tQuarter = h1 + h2;
    if (tQuarter * (span === 2 ? 1.6 : 1.1) > x.max) return null;
    const u = x.unit;
    const cu = `${scalePrefix(e)}mol dm⁻³`;
    const tolH = Math.max(0.05, (x.minor * 0.6) / h1);

    const steps = [
      step({
        prompt: `First half-life: time for [${ctx.sp}] to fall from ${num(c0)} to ${num(c0 / 2)}`,
        answer: h1, unit: u, tol: tolH, display: num(h1),
        working: [`[${ctx.sp}] = ${num(c0 / 2)} ${cu} at t = ${num(h1)} ${u}, so t½ = ${num(h1)} ${u}`],
        traps: [{ value: tQuarter, message: `That is when [${ctx.sp}] reaches ${num(c0 / 4)}, a quarter of the starting value. The first half-life ends at ${num(c0 / 2)}.` }],
      }),
      step({
        prompt: `Second half-life: time for [${ctx.sp}] to fall from ${num(c0 / 2)} to ${num(c0 / 4)}`,
        answer: h2, unit: u, tol: tolH, display: num(h2),
        working: [`[${ctx.sp}] = ${num(c0 / 4)} ${cu} at t = ${num(tQuarter)} ${u}`, `Second half-life = ${num(tQuarter)} − ${num(h1)} = ${num(h2)} ${u}`],
        traps: [{ value: tQuarter, message: `That is the time from the start. The second half-life is measured from when [${ctx.sp}] = ${num(c0 / 2)}: subtract the first half-life.` }],
      }),
      choice(t, {
        prompt: `What do the half-lives tell you about the order with respect to ${ctx.sp}?`,
        correct: order === 1 ? 'The half-life is constant, so the reaction is first order.' : 'The half-life doubles as the concentration halves, so it is not first order (it is second order).',
        distractors: [
          order === 1
            ? { label: 'The half-life doubles each time, so the reaction is second order.', why: 'Compare your two half-lives: they are (about) the same. A constant half-life is the signature of a first-order reaction.' }
            : { label: 'The half-life is constant, so the reaction is first order.', why: 'Compare your two half-lives: the second one is about twice the first. Only first-order reactions have a constant half-life.' },
          { label: 'The half-life is constant, so the reaction is zero order.', why: 'For zero order the concentration falls in a straight line and each half-life is HALF the previous one. A constant half-life means first order.' },
          { label: 'Half-lives cannot be used to find an order; only initial rates can.', why: 'Examiners accept a constant half-life from a concentration–time graph as evidence of first order.' },
        ],
        working: [order === 1 ? `Both half-lives ≈ ${num(h1)} ${u}: constant half-life ⇒ first order.` : `Half-lives ${num(h1)} then ${num(h2)} ${u}: the half-life doubles ⇒ not first order (second order).`],
      }),
    ];

    return {
      steps,
      sig: `${ctx.id}|${x.max}${u}|${e}|${c0}|${h1}`,
      scenario: [ctx.text, ctx.eq],
      question: `Use two successive half-lives from the graph to deduce the order with respect to ${ctx.sp}.`,
      graph: { x, y, curve: sample(law.c, 0, x.max), points: [], tangents: [], marks: [] },
      finalNote: order === 1 ? 'Constant half-life: first order.' : 'Half-life doubles: second order.',
    };
  },
});

/* ---------- ORDER: rate–concentration graph ---------- */

T.push({
  id: 'rg-rate-conc', mode: 'order', title: 'Rate–concentration graph: order and k',
  build: (t) => {
    const order = t.pick([0, 1, 1, 2]);
    const sp = t.pick(['X', 'A', 'B', 'Q']);
    const other = sp === 'B' ? 'C' : 'B';
    const e = t.pick([-3, -4, -5]);
    const ymax = t.pick([5, 10, 20, 25, 40, 50]);
    const xMaxC = t.pick([0.5, 0.25, 1.0]);
    const xMajor = xMaxC === 0.25 ? 0.05 : xMaxC === 0.5 ? 0.1 : 0.2;
    const x = axis(0, xMaxC, xMajor, `[${sp}] / mol dm⁻³`);
    const y = axis(0, ymax, ymax / 5, `Initial rate / 10${sup(e)} mol dm⁻³ s⁻¹`);
    const level = t.uniform(order === 0 ? 0.4 : 0.6, order === 0 ? 0.8 : 0.92) * ymax;
    const f = order === 0 ? () => level : (c) => level * (c / xMaxC) ** order;
    const xs = [1, 2, 3, 4, 5].map((i) => roundDp((i * xMaxC) / 5.5 + xMaxC * 0.04, 4));
    const pts = xs.map((c) => [c, roundDp(f(c) * (1 + t.uniform(-0.025, 0.025)), 2)]);
    const sc = 10 ** e;
    const cRead = roundDp(xMajor * t.int(Math.ceil(2.5), Math.floor(xMaxC / xMajor)), 4);
    let k; let working; let traps = [];
    const yRead = f(cRead);
    if (order === 0) {
      k = level * sc;
      working = [`Rate is constant at ≈ ${fmt(level, 3)} × 10${sup(e)} mol dm⁻³ s⁻¹; rate = k, so k = ${fmt(k, 3)}`];
      traps = [{ value: level, message: `Include the axis scale factor: the rate axis is in 10${sup(e)} mol dm⁻³ s⁻¹.` }];
    } else if (order === 1) {
      k = (yRead / cRead) * sc;
      working = [`Gradient of the line = rate ÷ [${sp}] = ${fmt(yRead, 3)} × 10${sup(e)} ÷ ${num(cRead)} = ${fmt(k, 3)}`, 'For a first-order reaction, rate = k[X], so k = gradient.'];
      traps = [
        { value: yRead / cRead, message: `Include the axis scale factor: the rate axis is in 10${sup(e)} mol dm⁻³ s⁻¹.` },
        { value: (cRead / yRead) / sc, message: 'Inverted: k = rate ÷ concentration (the gradient is Δy ÷ Δx).' },
      ];
    } else {
      k = (yRead / cRead ** 2) * sc;
      working = [`At [${sp}] = ${num(cRead)} mol dm⁻³, rate ≈ ${fmt(yRead, 3)} × 10${sup(e)} mol dm⁻³ s⁻¹`, `rate = k[${sp}]², so k = ${fmt(yRead * sc, 3)} ÷ ${num(cRead)}² = ${fmt(k, 3)}`];
      traps = [
        { value: (yRead / cRead) * sc, message: `The reaction is second order, so divide by [${sp}]², not [${sp}].` },
        { value: yRead / cRead ** 2, message: `Include the axis scale factor: the rate axis is in 10${sup(e)} mol dm⁻³ s⁻¹.` },
      ];
    }
    const unitsK = ['mol dm⁻³ s⁻¹', 's⁻¹', 'mol⁻¹ dm³ s⁻¹', 'mol⁻² dm⁶ s⁻¹'];

    const steps = [
      choice(t, {
        prompt: `What is the order with respect to ${sp}?`,
        correct: ['Zero order: the rate does not change with concentration.', 'First order: rate is directly proportional to concentration (straight line through the origin).', 'Second order: the curve gets steeper; rate ∝ concentration².'][order],
        distractors: [0, 1, 2].filter((o) => o !== order).map((o) => ({
          label: ['Zero order: the rate does not change with concentration.', 'First order: rate is directly proportional to concentration (straight line through the origin).', 'Second order: the curve gets steeper; rate ∝ concentration².'][o],
          why: `Look at the shape: ${['zero order gives a horizontal line', 'first order gives a straight line through the origin', 'second order gives an upward curve'][o]}.`,
        })),
        working: [`Shape of the rate–[${sp}] graph ⇒ ${['zero', 'first', 'second'][order]} order.`],
      }),
      step({
        prompt: order === 2 ? `Rate constant k (use the line at [${sp}] = ${num(cRead)} mol dm⁻³)` : order === 1 ? 'Rate constant k (from the gradient of the line)' : 'Rate constant k',
        answer: k, tol: 0.08, display: fmt(k, 3),
        working,
        traps,
      }),
      choice(t, {
        prompt: 'Units of k',
        correct: unitsK[order],
        distractors: unitsK.filter((_, i) => i !== order).map((lab) => ({
          label: lab,
          why: `Rearrange: k = rate ÷ [${sp}]${order === 2 ? '²' : order === 1 ? '' : '⁰'} = (mol dm⁻³ s⁻¹) ÷ (mol dm⁻³)${order === 2 ? '²' : order === 1 ? '' : '⁰'}, then cancel.`,
        })),
        working: [`k = rate ÷ [${sp}]${order === 2 ? '²' : order === 1 ? '' : '⁰'} → ${unitsK[order]}`],
      }),
    ];

    return {
      steps,
      sig: `${order}|${sp}|${e}|${ymax}|${xMaxC}|${roundDp(level, 2)}|${cRead}`,
      scenario: [`The initial rate of the reaction between ${sp} and ${other} was measured for different starting concentrations of ${sp}. ${other} was in large excess and the temperature was kept constant.`],
      question: `Use the graph to deduce the order with respect to ${sp} and find the rate constant, k.`,
      graph: { x, y, curve: sample(f, 0, xMaxC), points: pts, tangents: [], marks: [] },
      finalNote: `k = ${fmt(k, 3)} ${unitsK[order]}`,
    };
  },
});

/* ---------- ARRHENIUS: ln k against 1/T ---------- */

const yAxisFor = (vals, label) => {
  const lo = Math.min(...vals); const hi = Math.max(...vals);
  const major = hi - lo > 3 ? 1 : 0.5;
  const min = Math.floor((lo - 0.15) / major) * major;
  const max = Math.ceil((hi + 0.15) / major) * major;
  return axis(roundDp(min, 4), roundDp(max, 4), major, label);
};
const xAxisInvT = (xs) => {
  const min = Math.floor((Math.min(...xs) - 0.02) * 10) / 10;
  const max = Math.ceil((Math.max(...xs) + 0.02) * 10) / 10;
  return axis(roundDp(min, 4), roundDp(max, 4), 0.1, '1/T / 10⁻³ K⁻¹');
};
const fitLine = (pts) => {
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p[0], 0) / n;
  const my = pts.reduce((s, p) => s + p[1], 0) / n;
  let sxy = 0; let sxx = 0;
  pts.forEach(([px, py]) => { sxy += (px - mx) * (py - my); sxx += (px - mx) ** 2; });
  const m = sxy / sxx;
  return { m, c: my - m * mx };
};

const arrheniusSteps = (t, mPlot, yName) => {
  const m = mPlot * 1000; // K
  const Ea = (-m * R_GAS) / 1000; // kJ mol⁻¹
  return [
    step({
      prompt: 'Gradient of the line (in K)',
      answer: m, unit: 'K', tol: 0.08, display: fmt(m, 3),
      signMessage: 'The line slopes downwards, so its gradient is negative.',
      working: [`Gradient = Δ(${yName}) ÷ Δ(1/T) ≈ ${fmt(mPlot, 3)} ÷ 10⁻³ = ${fmt(m, 3)} K`],
      traps: [{ value: mPlot, message: 'The x-axis is 1/T in 10⁻³ K⁻¹: a change of 0.20 on the axis is 0.20 × 10⁻³ K⁻¹. Your gradient should be 1000 times bigger. Examiners highlighted this exact error.' }],
    }),
    step({
      prompt: 'Activation energy, Ea',
      answer: Ea, unit: 'kJ mol⁻¹', tol: 0.08, display: fmt(Ea, 3),
      signMessage: 'Ea = −gradient × R, which is positive.',
      working: [`Gradient = −Ea/R, so Ea = −(${fmt(m, 3)}) × 8.31 = ${fmt(Ea * 1000, 3)} J mol⁻¹ = ${fmt(Ea, 3)} kJ mol⁻¹`],
      traps: [
        { value: Ea * 1000, message: 'That is in J mol⁻¹. Divide by 1000 to give kJ mol⁻¹.' },
        { value: Ea / 1000, message: 'Your value is 1000 times too small: check the 10⁻³ on the 1/T axis when you found the gradient.' },
        { value: -m / R_GAS / 1000, message: 'Gradient = −Ea/R, so Ea = −gradient × R. Multiply by 8.31, do not divide.' },
        { value: -m / R_GAS, message: 'Gradient = −Ea/R, so Ea = −gradient × R. Multiply by 8.31, do not divide.' },
      ],
    }),
  ];
};

T.push({
  id: 'rg-arrhenius-k', mode: 'arrhenius', title: 'Arrhenius plot: Ea from ln k against 1/T',
  build: (t) => {
    const EaJ = t.int(35, 110) * 1000;
    const T0 = t.int(288, 305);
    const dT = t.pick([5, 8, 10]);
    const n = t.pick([5, 6]);
    const temps = Array.from({ length: n }, (_, i) => T0 + i * dT);
    const lnk0 = t.uniform(-9, -2);
    const lnA = lnk0 + EaJ / (R_GAS * T0);
    const pts = temps.map((T) => [1000 / T, lnA - EaJ / (R_GAS * T) + t.uniform(-0.05, 0.05)]);
    const mPlot = -EaJ / R_GAS / 1000;
    const line = (xv) => lnA + mPlot * xv;
    const x = xAxisInvT(pts.map((p) => p[0]));
    const y = yAxisFor([...pts.map((p) => p[1]), line(x.min), line(x.max)], 'ln k');
    const withA = t.chance(0.5);
    const xRef = roundDp((x.min + x.max) / 2, 2);

    const steps = [
      choice(t, {
        prompt: 'ln k = ln A − Ea/RT. A graph of ln k against 1/T is a straight line. What is its gradient?',
        correct: '−Ea/R',
        distractors: [
          { label: 'Ea/R', why: 'The equation has −Ea/RT, so the gradient is negative: −Ea/R.' },
          { label: '−Ea/RT', why: 'Compare with y = mx + c: y = ln k, x = 1/T, so m is what multiplies 1/T, which is −Ea/R.' },
          { label: 'ln A', why: 'ln A is the intercept (c in y = mx + c), not the gradient.' },
        ],
        working: ['ln k = (−Ea/R) × (1/T) + ln A  ↔  y = mx + c, so gradient = −Ea/R and intercept = ln A.'],
      }),
      ...arrheniusSteps(t, mPlot, 'ln k'),
    ];
    if (withA) {
      steps.push(step({
        prompt: 'ln A (the intercept), using your gradient and a point on the line',
        answer: lnA, tol: 0.08, display: fmt(lnA, 3),
        working: [
          `Point on the line: 1/T = ${num(xRef)} × 10⁻³ K⁻¹, ln k = ${fmt(line(xRef), 3)}`,
          `ln A = ln k − gradient × (1/T) = ${fmt(line(xRef), 3)} − (${fmt(mPlot * 1000, 3)} × ${num(xRef)} × 10⁻³) = ${fmt(lnA, 3)}`,
          `A = e^${fmt(lnA, 3)} ≈ ${fmt(Math.exp(lnA), 2)} (same units as k)`,
        ],
      }));
    }

    return {
      steps,
      sig: `${EaJ}|${temps.join(',')}|${roundDp(lnk0, 2)}|${withA ? 'A' : ''}`,
      scenario: [
        `The rate constant, k, of a reaction was measured at ${n} temperatures between ${temps[0]} K and ${temps[n - 1]} K. A graph of ln k against 1/T was plotted with a line of best fit.`,
        'Arrhenius equation: k = A e^(−Ea/RT), so ln k = ln A − Ea/RT.  R = 8.31 J K⁻¹ mol⁻¹',
      ],
      question: withA ? 'Use the graph to find the activation energy, Ea, and ln A.' : 'Use the graph to find the activation energy, Ea, in kJ mol⁻¹.',
      graph: { x, y, curve: sample(line, x.min, x.max, 2), points: pts, tangents: [], marks: [], straight: true },
      finalNote: `Ea ≈ ${fmt(EaJ / 1000, 3)} kJ mol⁻¹ (gradients within about 8% accepted).`,
    };
  },
});

/* ---------- ARRHENIUS: clock reaction at different temperatures ---------- */

T.push({
  id: 'rg-arrhenius-clock', mode: 'arrhenius', title: 'Arrhenius plot from a clock reaction',
  build: (t) => {
    const ctx = t.pick([CLOCKS[0], CLOCKS[1], CLOCKS[3]]);
    const EaJ = t.int(40, 70) * 1000;
    const th0 = t.pick([15, 20, 25]);
    const dth = t.pick([7, 8, 10]);
    const n = 5;
    const thetas = Array.from({ length: n }, (_, i) => th0 + i * dth);
    const t0 = t.uniform(110, 200);
    const T0 = th0 + 273;
    const times = thetas.map((th) => Math.max(4, Math.round(t0 * Math.exp((EaJ / R_GAS) * (1 / (th + 273) - 1 / T0)) * (1 + t.uniform(-0.02, 0.02)))));
    const pts = thetas.map((th, i) => [1000 / (th + 273), Math.log(1 / times[i])]);
    const { m: mPlot, c } = fitLine(pts);
    const line = (xv) => c + mPlot * xv;
    const x = xAxisInvT(pts.map((p) => p[0]));
    const y = yAxisFor([...pts.map((p) => p[1]), line(x.min), line(x.max)], 'ln(1/t)');
    const j = t.int(0, n - 1);
    const invT = 1000 / (thetas[j] + 273);
    const lnInv = Math.log(1 / times[j]);

    const steps = [
      step({
        prompt: `1/T for run ${j + 1} (${thetas[j]} °C), in 10⁻³ K⁻¹`,
        answer: invT, unit: '10⁻³ K⁻¹', tol: 0.003, display: invT.toFixed(3),
        working: [`T = ${thetas[j]} + 273 = ${thetas[j] + 273} K;  1/T = 1 ÷ ${thetas[j] + 273} = ${(invT / 1000).toExponential(3).replace('e-3', ' × 10⁻³')} K⁻¹ = ${invT.toFixed(3)} × 10⁻³ K⁻¹`],
        traps: [
          { value: 1000 / thetas[j], message: 'Convert the temperature to kelvin first: T = θ + 273.' },
          { value: invT / 1000, message: 'Right value, but give it in units of 10⁻³ K⁻¹ as plotted (e.g. 3.354, not 0.003354).' },
        ],
      }),
      step({
        prompt: `ln(1/t) for run ${j + 1}`,
        answer: lnInv, tol: 0.01, display: lnInv.toFixed(2),
        working: [`1/t = 1 ÷ ${times[j]} = ${fmt(1 / times[j], 3)} s⁻¹;  ln(1/t) = ${lnInv.toFixed(2)}`],
        traps: [
          { value: Math.log10(1 / times[j]), message: 'Use the natural logarithm (ln), not log₁₀.' },
          { value: 1 / times[j], message: 'That is 1/t. Now take its natural log: ln(1/t).' },
        ],
        signMessage: 'ln(1/t) = −ln t. Because 1/t is less than 1, its natural log is negative.',
      }),
      ...arrheniusSteps(t, mPlot, 'ln(1/t)'),
    ];

    return {
      steps,
      sig: `${ctx.id}|${EaJ}|${thetas.join(',')}|${times.join(',')}|${j}`,
      scenario: [
        `${ctx.name.charAt(0).toUpperCase()}${ctx.name.slice(1)} was carried out at different temperatures, with all volumes kept the same.`,
        ctx.eq,
        `${ctx.end} Since 1/t ∝ rate ∝ k, a graph of ln(1/t) against 1/T has gradient −Ea/R.  R = 8.31 J K⁻¹ mol⁻¹`,
      ],
      table: {
        headers: ['Run', 'Temperature / °C', 'Time, t / s'],
        rows: thetas.map((th, i) => [String(i + 1), String(th), String(times[i])]),
      },
      question: 'Complete the values for one run, then use the graph to find the activation energy.',
      graph: { x, y, curve: sample(line, x.min, x.max, 2), points: pts, tangents: [], marks: [], straight: true },
      finalNote: `Ea ≈ ${fmt((-mPlot * 1000 * R_GAS) / 1000, 3)} kJ mol⁻¹ from the line of best fit.`,
    };
  },
});

/* ------------------------------------------------------------------ */
/* Public API                                                          */
/* ------------------------------------------------------------------ */

export const TEMPLATES = T;
export const MODES = ['initial', 'mean', 'clock', 'order', 'arrhenius'];

export function templatesFor(mode) {
  return mode === 'mixed' ? T : T.filter((x) => x.mode === mode);
}

/** Build a problem deterministically from template id + seed. Returns null if the seed gives unusable data. */
export function buildProblem(templateId, seed) {
  const tpl = T.find((x) => x.id === templateId);
  if (!tpl) return null;
  const tools = makeTools(mulberry32(seed));
  const p = tpl.build(tools);
  if (!p) return null;
  // Drop traps that coincide with the correct answer (or an earlier trap), so feedback is never contradictory.
  p.steps = p.steps.map((st) => {
    if (st.kind !== 'num') return st;
    const kept = [];
    for (const tr of st.traps) {
      if (!Number.isFinite(tr.value) || tr.value === 0 || !tr.message) continue;
      if (Math.abs(tr.value - st.answer) <= Math.abs(st.answer) * Math.max(0.05, st.tol * 1.8)) continue;
      if (kept.some((k) => Math.abs(k.value - tr.value) <= Math.abs(tr.value) * 0.01)) continue;
      kept.push(tr);
    }
    return { ...st, traps: kept, trapTol: Math.max(0.015, st.tol * 0.8) };
  });
  const code = `${tpl.id}.${(seed >>> 0).toString(36)}`;
  return { ...p, templateId: tpl.id, mode: tpl.mode, title: tpl.title, seed, code, signature: `${tpl.id}|${p.sig}` };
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

const HISTORY_KEY = 'chempanion_rates_graphs_history_v1';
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
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) return crypto.getRandomValues(new Uint32Array(1))[0];
  return Math.floor(Math.random() * 4294967296);
};

/** Pick the next problem for a mode, rotating scenario types and avoiding exact repeats on this device. */
export function nextProblem(mode, history = loadHistory()) {
  const pool = templatesFor(mode);
  const avoid = Math.min(pool.length - 1, mode === 'mixed' ? 5 : 1);
  const recent = history.recentTemplates.slice(-avoid);
  const fresh = pool.filter((x) => !recent.includes(x.id));
  const candidates = fresh.length ? fresh : pool;
  const tpl = candidates[Math.floor(Math.random() * candidates.length)];
  let problem = null;
  for (let i = 0; i < 80; i++) {
    const p = buildProblem(tpl.id, randomSeed());
    if (!p) continue;
    problem = p;
    if (!history.sigs.includes(p.signature)) break;
  }
  const updated = { sigs: [...history.sigs, problem.signature], recentTemplates: [...history.recentTemplates, tpl.id] };
  saveHistory(updated);
  return { problem, history: updated };
}
