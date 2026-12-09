// Randomised question engine for the Le Chatelier Explanations applet.
//
// Every question is built from a template + a numeric seed, so a question
// code (e.g. "temp.k3f9a2") always rebuilds the identical problem. Problems
// are drawn from a pool of real and made-up equilibria crossed with changes
// in temperature, pressure, concentration and catalysts, plus "use the data"
// questions with randomised yields, Kc values and colour observations.
//
// Each problem is a chain of multiple-choice steps (direction of shift, best
// explanation, effect on Kc, effect on an amount or colour) followed by a
// written explanation that is marked against mark-scheme-style points.
// Wrong options carry examiner-report feedback: "the endothermic side",
// "the system shifts" without referring to equilibrium, counting solids in
// gas moles, saying Kc changes with pressure, ignoring the data given, etc.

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
  const pick = (arr) => arr[Math.floor(rng() * arr.length)];
  const int = (min, max) => min + Math.floor(rng() * (max - min + 1));
  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  return { rng, pick, int, shuffle, chance: (p) => rng() < p };
};

const SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
const sci = (x, sf = 2) => {
  const [m, e] = x.toExponential(sf - 1).split('e');
  const n = parseInt(e, 10);
  if (n >= -1 && n <= 2) return Number(x.toPrecision(sf)).toString();
  return `${m} × 10${String(n).split('').map((c) => SUP[c] || c).join('')}`;
};

/* ------------------------------------------------------------------ */
/* Equilibrium pool                                                    */
/* ------------------------------------------------------------------ */
// sp(formula, state, coefficient, name)
const sp = (f, s, n = 1, name = f) => ({ f, s, n, name });

/*
 * dH: kJ mol⁻¹ for the forward reaction as written (null = sign only via dHSign,
 * or no temperature questions if both are missing).
 * colours: { left, right } describes what is seen when that side is favoured.
 * add / remove: species ids (index into all species, "r0", "p1"...) allowed.
 * reagents: substances added that react with or supply one species.
 */
const EQ = [
  {
    id: 'haber', context: 'the Haber process', dH: -92,
    r: [sp('N₂', 'g', 1, 'nitrogen'), sp('H₂', 'g', 3, 'hydrogen')], p: [sp('NH₃', 'g', 2, 'ammonia')],
    add: ['r0', 'r1'], remove: ['p0'], catalyst: 'an iron catalyst', target: 'p0',
  },
  {
    id: 'contact', context: 'the Contact process', dH: -197,
    r: [sp('SO₂', 'g', 2, 'sulfur dioxide'), sp('O₂', 'g', 1, 'oxygen')], p: [sp('SO₃', 'g', 2, 'sulfur trioxide')],
    add: ['r0', 'r1'], remove: ['p0'], catalyst: 'a vanadium(V) oxide catalyst', target: 'p0',
  },
  {
    id: 'methanol', context: 'methanol manufacture', dH: -91,
    r: [sp('CO', 'g', 1, 'carbon monoxide'), sp('H₂', 'g', 2, 'hydrogen')], p: [sp('CH₃OH', 'g', 1, 'methanol')],
    add: ['r0', 'r1'], remove: ['p0'], catalyst: 'a copper-based catalyst', target: 'p0',
  },
  {
    id: 'hi', context: 'a sealed flask of hydrogen and iodine vapour', dH: -9.4,
    r: [sp('H₂', 'g', 1, 'hydrogen'), sp('I₂', 'g', 1, 'iodine')], p: [sp('HI', 'g', 2, 'hydrogen iodide')],
    add: ['r0', 'p0'], remove: [], catalyst: 'a platinum catalyst', target: 'p0',
    colours: { right: 'the purple colour fades', left: 'the purple colour deepens' },
  },
  {
    id: 'n2o4', context: 'a sealed syringe of nitrogen dioxide', dH: 57,
    r: [sp('N₂O₄', 'g', 1, 'dinitrogen tetroxide')], p: [sp('NO₂', 'g', 2, 'nitrogen dioxide')],
    add: ['r0', 'p0'], remove: [], target: 'p0',
    colours: { right: 'the gas becomes a darker brown', left: 'the brown colour becomes paler' },
  },
  {
    id: 'pcl5', context: 'the decomposition of phosphorus(V) chloride', dH: 88,
    r: [sp('PCl₅', 'g', 1, 'phosphorus(V) chloride')], p: [sp('PCl₃', 'g', 1, 'phosphorus(III) chloride'), sp('Cl₂', 'g', 1, 'chlorine')],
    add: ['r0', 'p1'], remove: ['p1'], target: 'p0',
  },
  {
    id: 'shift', context: 'the water-gas shift reaction', dH: -41,
    r: [sp('CO', 'g', 1, 'carbon monoxide'), sp('H₂O', 'g', 1, 'steam')], p: [sp('CO₂', 'g', 1, 'carbon dioxide'), sp('H₂', 'g', 1, 'hydrogen')],
    add: ['r1', 'r0'], remove: ['p0'], catalyst: 'an iron oxide catalyst', target: 'p1',
  },
  {
    id: 'steamreform', context: 'steam reforming of methane', dH: 206,
    r: [sp('CH₄', 'g', 1, 'methane'), sp('H₂O', 'g', 1, 'steam')], p: [sp('CO', 'g', 1, 'carbon monoxide'), sp('H₂', 'g', 3, 'hydrogen')],
    add: ['r1', 'r0'], remove: ['p1'], catalyst: 'a nickel catalyst', target: 'p1',
  },
  {
    id: 'no', context: 'the formation of nitrogen monoxide in a car engine', dH: 181,
    r: [sp('N₂', 'g', 1, 'nitrogen'), sp('O₂', 'g', 1, 'oxygen')], p: [sp('NO', 'g', 2, 'nitrogen monoxide')],
    add: ['r0', 'r1'], remove: ['p0'], target: 'p0',
  },
  {
    id: 'no2', context: 'the oxidation of nitrogen monoxide', dH: -114,
    r: [sp('NO', 'g', 2, 'nitrogen monoxide'), sp('O₂', 'g', 1, 'oxygen')], p: [sp('NO₂', 'g', 2, 'nitrogen dioxide')],
    add: ['r0', 'r1'], remove: ['p0'], target: 'p0',
  },
  {
    id: 'watergas', context: 'passing steam over hot coke', dH: 131,
    r: [sp('C', 's', 1, 'carbon'), sp('H₂O', 'g', 1, 'steam')], p: [sp('CO', 'g', 1, 'carbon monoxide'), sp('H₂', 'g', 1, 'hydrogen')],
    add: ['r1'], remove: ['p1'], target: 'p1',
  },
  {
    id: 'caco3', context: 'heating limestone in a closed kiln', dH: 178,
    r: [sp('CaCO₃', 's', 1, 'calcium carbonate')], p: [sp('CaO', 's', 1, 'calcium oxide'), sp('CO₂', 'g', 1, 'carbon dioxide')],
    add: ['p1'], remove: ['p1'], target: 'p0',
  },
  {
    id: 'hydration', context: 'the hydration of ethene', dH: -45,
    r: [sp('C₂H₄', 'g', 1, 'ethene'), sp('H₂O', 'g', 1, 'steam')], p: [sp('C₂H₅OH', 'g', 1, 'ethanol')],
    add: ['r1', 'r0'], remove: ['p0'], catalyst: 'a phosphoric acid catalyst', target: 'p0',
  },
  {
    id: 'ostwald', context: 'the oxidation of ammonia', dH: -906,
    r: [sp('NH₃', 'g', 4, 'ammonia'), sp('O₂', 'g', 5, 'oxygen')], p: [sp('NO', 'g', 4, 'nitrogen monoxide'), sp('H₂O', 'g', 6, 'steam')],
    add: ['r1'], remove: ['p1'], catalyst: 'a platinum–rhodium catalyst', target: 'p0',
  },
  {
    id: 'deacon', context: 'the Deacon process', dH: -115,
    r: [sp('HCl', 'g', 4, 'hydrogen chloride'), sp('O₂', 'g', 1, 'oxygen')], p: [sp('Cl₂', 'g', 2, 'chlorine'), sp('H₂O', 'g', 2, 'steam')],
    add: ['r1', 'r0'], remove: ['p1'], catalyst: 'a copper(II) chloride catalyst', target: 'p0',
  },
  {
    id: 'dryreform', context: 'dry reforming of methane', dH: 247,
    r: [sp('CH₄', 'g', 1, 'methane'), sp('CO₂', 'g', 1, 'carbon dioxide')], p: [sp('CO', 'g', 2, 'carbon monoxide'), sp('H₂', 'g', 2, 'hydrogen')],
    add: ['r1'], remove: ['p1'], catalyst: 'a nickel catalyst', target: 'p1',
  },
  {
    id: 'so2cl2', context: 'the decomposition of sulfuryl chloride', dH: 67,
    r: [sp('SO₂Cl₂', 'g', 1, 'sulfuryl chloride')], p: [sp('SO₂', 'g', 1, 'sulfur dioxide'), sp('Cl₂', 'g', 1, 'chlorine')],
    add: ['r0', 'p1'], remove: ['p1'], target: 'p0',
  },
  {
    id: 'nocl', context: 'the decomposition of nitrosyl chloride', dH: 77,
    r: [sp('NOCl', 'g', 2, 'nitrosyl chloride')], p: [sp('NO', 'g', 2, 'nitrogen monoxide'), sp('Cl₂', 'g', 1, 'chlorine')],
    add: ['r0', 'p1'], remove: ['p1'], target: 'p0',
  },
  {
    id: 'ethane', context: 'cracking ethane to make ethene', dH: 137,
    r: [sp('C₂H₆', 'g', 1, 'ethane')], p: [sp('C₂H₄', 'g', 1, 'ethene'), sp('H₂', 'g', 1, 'hydrogen')],
    add: ['r0', 'p1'], remove: ['p1'], target: 'p0',
  },
  {
    id: 'cobalt', context: 'a solution of cobalt(II) chloride', dHSign: 1,
    r: [sp('[Co(H₂O)₆]²⁺', 'aq', 1, 'hexaaquacobalt(II) ions'), sp('Cl⁻', 'aq', 4, 'chloride ions')], p: [sp('[CoCl₄]²⁻', 'aq', 1, 'tetrachlorocobaltate(II) ions'), sp('H₂O', 'l', 6, 'water')],
    add: [], remove: [], target: 'p0',
    colours: { right: 'the solution turns blue', left: 'the solution turns pink' },
    reagents: [
      { text: 'concentrated hydrochloric acid is added', ion: 'r1', effect: 'add', ionWords: ['cl', 'chloride'], why: 'adds Cl⁻ ions' },
      { text: 'silver nitrate solution is added', ion: 'r1', effect: 'remove', ionWords: ['cl', 'chloride', 'agcl', 'silver'], why: 'removes Cl⁻ ions as a precipitate of AgCl' },
    ],
  },
  {
    id: 'copper', context: 'a solution of copper(II) chloride', dHSign: 1,
    r: [sp('[Cu(H₂O)₆]²⁺', 'aq', 1, 'hexaaquacopper(II) ions'), sp('Cl⁻', 'aq', 4, 'chloride ions')], p: [sp('[CuCl₄]²⁻', 'aq', 1, 'tetrachlorocuprate(II) ions'), sp('H₂O', 'l', 6, 'water')],
    add: [], remove: [], target: 'p0',
    colours: { right: 'the solution turns yellow-green', left: 'the solution turns blue' },
    reagents: [
      { text: 'concentrated hydrochloric acid is added', ion: 'r1', effect: 'add', ionWords: ['cl', 'chloride'], why: 'adds Cl⁻ ions' },
    ],
  },
  {
    id: 'chromate', context: 'a solution of potassium chromate(VI)',
    r: [sp('CrO₄²⁻', 'aq', 2, 'chromate(VI) ions'), sp('H⁺', 'aq', 2, 'hydrogen ions')], p: [sp('Cr₂O₇²⁻', 'aq', 1, 'dichromate(VI) ions'), sp('H₂O', 'l', 1, 'water')],
    add: [], remove: [], target: 'p0',
    colours: { right: 'the solution turns orange', left: 'the solution turns yellow' },
    reagents: [
      { text: 'dilute sulfuric acid is added', ion: 'r1', effect: 'add', ionWords: ['h+', 'h⁺', 'hydrogen ion', 'acid', 'h3o'], why: 'adds H⁺ ions' },
      { text: 'sodium hydroxide solution is added', ion: 'r1', effect: 'remove', ionWords: ['h+', 'h⁺', 'hydrogen ion', 'acid', 'oh', 'hydroxide', 'neutralis'], why: 'removes H⁺ ions (OH⁻ + H⁺ → H₂O)' },
    ],
  },
  {
    id: 'thiocyanate', context: 'a solution of iron(III) ions and thiocyanate ions',
    r: [sp('Fe³⁺', 'aq', 1, 'iron(III) ions'), sp('SCN⁻', 'aq', 1, 'thiocyanate ions')], p: [sp('[FeSCN]²⁺', 'aq', 1, 'thiocyanatoiron(III) ions')],
    add: ['r0', 'r1'], remove: [], target: 'p0',
    colours: { right: 'the blood-red colour deepens', left: 'the red colour fades' },
  },
  {
    id: 'chlorinewater', context: 'chlorine water',
    r: [sp('Cl₂', 'aq', 1, 'chlorine'), sp('H₂O', 'l', 1, 'water')], p: [sp('HOCl', 'aq', 1, 'chloric(I) acid'), sp('H⁺', 'aq', 1, 'hydrogen ions'), sp('Cl⁻', 'aq', 1, 'chloride ions')],
    add: [], remove: [], target: 'p0',
    colours: { right: 'the pale green colour fades', left: 'the pale green colour deepens' },
    reagents: [
      { text: 'sodium hydroxide solution is added', ion: 'p1', effect: 'remove', ionWords: ['h+', 'h⁺', 'hydrogen ion', 'acid', 'oh', 'hydroxide', 'neutralis'], why: 'removes H⁺ ions (OH⁻ + H⁺ → H₂O)' },
    ],
  },
  {
    id: 'ester', context: 'the preparation of ethyl ethanoate',
    r: [sp('CH₃COOH', 'l', 1, 'ethanoic acid'), sp('C₂H₅OH', 'l', 1, 'ethanol')], p: [sp('CH₃COOC₂H₅', 'l', 1, 'ethyl ethanoate'), sp('H₂O', 'l', 1, 'water')],
    add: ['r1', 'r0'], remove: ['p0'], catalyst: 'a few drops of concentrated sulfuric acid as a catalyst', target: 'p0', liquidMix: true,
  },
  {
    id: 'ocean', context: 'carbon dioxide dissolving in sea water',
    r: [sp('CO₂', 'aq', 1, 'dissolved carbon dioxide'), sp('H₂O', 'l', 1, 'water')], p: [sp('HCO₃⁻', 'aq', 1, 'hydrogencarbonate ions'), sp('H⁺', 'aq', 1, 'hydrogen ions')],
    add: ['r0'], remove: [], target: 'p1',
  },
  {
    id: 'carbonate', context: 'carbonate ions in sea water',
    r: [sp('CO₃²⁻', 'aq', 1, 'carbonate ions'), sp('H⁺', 'aq', 1, 'hydrogen ions')], p: [sp('HCO₃⁻', 'aq', 1, 'hydrogencarbonate ions')],
    add: ['r1'], remove: [], target: 'r0',
  },
];

/* ---------- equilibrium helpers ---------- */

const allSpecies = (eq) => [
  ...eq.r.map((s, i) => ({ ...s, key: `r${i}`, side: 'left' })),
  ...eq.p.map((s, i) => ({ ...s, key: `p${i}`, side: 'right' })),
];
const getSp = (eq, key) => allSpecies(eq).find((s) => s.key === key);
const termStr = (s) => `${s.n > 1 ? s.n : ''}${s.f}(${s.s})`;
export const equationStr = (eq) => `${eq.r.map(termStr).join(' + ')} ⇌ ${eq.p.map(termStr).join(' + ')}`;
const gasMoles = (list) => list.filter((s) => s.s === 'g').reduce((t, s) => t + s.n, 0);
const allMoles = (list) => list.reduce((t, s) => t + s.n, 0);
const hasGas = (eq) => [...eq.r, ...eq.p].some((s) => s.s === 'g');
const dHSign = (eq) => (eq.dH != null ? Math.sign(eq.dH) : eq.dHSign || 0);
const dHText = (eq) => {
  if (eq.dH != null) return `ΔH = ${eq.dH > 0 ? '+' : '−'}${Math.abs(eq.dH)} kJ mol⁻¹`;
  if (eq.dHSign) return `ΔH is ${eq.dHSign > 0 ? 'positive' : 'negative'} for the forward reaction`;
  return null;
};
const other = (d) => (d === 'right' ? 'left' : 'right');
const thermoOf = (eq, dir) => {
  // which thermal direction is "dir"? forward is endo if dH > 0
  const fwdEndo = dHSign(eq) > 0;
  const isEndo = dir === 'right' ? fwdEndo : !fwdEndo;
  return isEndo ? 'endothermic' : 'exothermic';
};

/* ------------------------------------------------------------------ */
/* Written-explanation marking                                         */
/* ------------------------------------------------------------------ */

export const normalise = (raw) => ` ${String(raw || '')
  .toLowerCase()
  .replace(/[‘’`]/g, "'")
  .replace(/[–—]/g, '-')
  .replace(/\s+/g, ' ')
  .trim()} `;

const NO_SHIFT = /(no (overall )?(effect|change|shift|difference)|(does not|doesn't|doesnt|will not|won't|wont|would not|wouldn't|is not|isn't|not) (be )?(shift|move|change|affect|alter|favour)|unchanged|not affected|unaffected|stays? (the )?same|remains? (the )?same|neither direction)/;

/**
 * Work out which way a written answer says the equilibrium shifts.
 * thermo: { endothermic: 'left'|'right', exothermic: 'left'|'right' } lets
 * "moves in the endothermic direction" count as a direction.
 */
export function detectDirection(t, thermo) {
  const toR = /(to|towards) the right|right[- ]hand|\bright\b|\brhs\b/.test(t);
  const toL = /(to|towards) the left|left[- ]hand|\bleft\b|\blhs\b/.test(t);
  if (toR && !toL) return 'right';
  if (toL && !toR) return 'left';
  if (toR && toL) {
    const r2 = /(shift|move|lie|favour|go)\w*\s+(\w+\s+){0,4}(to|towards) the right/.test(t);
    const l2 = /(shift|move|lie|favour|go)\w*\s+(\w+\s+){0,4}(to|towards) the left/.test(t);
    if (r2 && !l2) return 'right';
    if (l2 && !r2) return 'left';
    return 'both';
  }
  if (thermo) {
    const endo = /endothermic (direction|way|reaction is favoured)/.test(t) || /favou?rs? the endothermic/.test(t);
    const exo = /exothermic (direction|way|reaction is favoured)/.test(t) || /favou?rs? the exothermic/.test(t);
    if (endo && !exo) return thermo.endothermic;
    if (exo && !endo) return thermo.exothermic;
  }
  const fwd = /(shift|move|lie|favour|go)\w*\s+(\w+\s+){0,4}(forwards?|towards? (the )?products?|in the forward direction)/.test(t) || /forward reaction is favou?red|favou?rs? the forward/.test(t) || /more products?/.test(t);
  const back = /(shift|move|lie|favour|go)\w*\s+(\w+\s+){0,4}(backwards?|towards? (the )?reactants?|in the (reverse|backward) direction)/.test(t) || /(reverse|backward) reaction is favou?red|favou?rs? the (reverse|backward)/.test(t) || /more reactants?/.test(t);
  if (fwd && !back) return 'right';
  if (back && !fwd) return 'left';
  if (NO_SHIFT.test(t)) return 'none';
  return null;
}

const OPPOSE = /(oppos|minimi[sz]|counteract|counter |absorb|take[sn]? in|taking in|take[sn]? up|use[sd]? up|using up|remov|releas|give[sn]? out|giving out|produce[sd]? (more )?heat|lower the temperature|raise the temperature|reduce the temperature|decrease the temperature|restore)/;
const SYSTEM_ONLY = (t) => /\bsystem\b/.test(t) && !/equilibri/.test(t);

const mentionsEquilibrium = {
  label: 'Refers to the position of equilibrium (not just "the system" or "the reaction")',
  test: (t) => /equilibri/.test(t),
  miss: 'Name the equilibrium: write "the position of equilibrium shifts …". Examiners do not credit "the system shifts" or "it moves right".',
};
const directionPoint = (dir, eq) => ({
  label: `States that the position of equilibrium shifts to the ${dir}`,
  test: (t) => detectDirection(t, eq ? { endothermic: thermoDir(eq, 'endothermic'), exothermic: thermoDir(eq, 'exothermic') } : null) === dir,
  miss: `State the direction clearly: the position of equilibrium shifts to the ${dir}.`,
});
const thermoDir = (eq, kind) => (thermoOf(eq, 'right') === kind ? 'right' : 'left');

/** Mark a written explanation. Returns { score, max, points:[{label, ok, miss}], warnings:[] } */
export function markExplanation(writeStep, raw) {
  const t = normalise(raw);
  const words = t.trim().split(' ').filter(Boolean).length;
  if (words < 6) return { invalid: true, message: 'Write a full explanation (at least one complete sentence).' };
  const points = writeStep.points.map((p) => ({ label: p.label, ok: !!p.test(t), miss: p.miss }));
  const warnings = writeStep.warnings.filter((w) => w.test(t)).map((w) => w.message);
  return { score: points.filter((p) => p.ok).length, max: points.length, points, warnings };
}

/* ------------------------------------------------------------------ */
/* Shared distractor / feedback text                                   */
/* ------------------------------------------------------------------ */

const KC_ONLY_T = 'Kc only changes when the temperature changes. Changing pressure or concentration (or adding a catalyst) shifts the position of equilibrium, but the ratio of concentrations returns to the same value of Kc.';

const mcq = (prompt, options, explain) => ({ kind: 'mcq', prompt, options, explain });
const opt = (text, correct = false, feedback = '') => ({ text, correct, feedback });

const DIR_LABELS = { right: 'Shifts to the right', left: 'Shifts to the left', none: 'No change in position' };
const dirOptions = (correct, fb) => ['right', 'left', 'none'].map((d) => opt(DIR_LABELS[d], d === correct, fb[d] || ''));

const kcStep = (kcEffect, fb) => mcq(
  'What is the effect on the value of Kc?',
  [
    opt('Kc increases', kcEffect === 'up', fb.up || ''),
    opt('Kc decreases', kcEffect === 'down', fb.down || ''),
    opt('Kc does not change', kcEffect === 'same', fb.same || ''),
  ],
  kcEffect === 'same' ? KC_ONLY_T : `Temperature is the only change that alters Kc. The position of equilibrium shifts ${kcEffect === 'up' ? 'right, so the equilibrium concentrations of products increase and Kc increases' : 'left, so the equilibrium concentrations of products decrease and Kc decreases'}.`,
);

/** Amount of a species (or the colour) after the change. */
const outcomeStep = (eq, dir, change, tools, addedKey) => {
  if (eq.colours && dir !== 'none' && !(change === 'catalyst')) {
    const right = eq.colours.right;
    const left = eq.colours.left;
    return mcq(
      'What would you observe?',
      tools.shuffle([
        opt(dir === 'right' ? right : left, true),
        opt(dir === 'right' ? left : right, false, `That is what you would see if the position of equilibrium shifted to the ${other(dir)}. Work out the direction first, then use the colours of the species on that side.`),
        opt('No visible change', false, 'The position of equilibrium shifts, so the amounts of the coloured species change and the colour changes.'),
      ]),
      `The position shifts to the ${dir}, so ${dir === 'right' ? right : left}.`,
    );
  }
  let key = eq.target;
  if (key === addedKey) key = allSpecies(eq).find((s) => s.key !== addedKey && s.s !== 's' && !(s.s === 'l' && s.f === 'H₂O'))?.key || key;
  const s = getSp(eq, key);
  let effect = 'same';
  if (dir !== 'none') effect = s.side === dir ? 'up' : 'down';
  const name = s.name;
  const wrongDir = `If the position shifts to the ${dir}, species on the ${dir} increase and species on the ${other(dir)} decrease. ${s.f} is on the ${s.side === 'right' ? 'right' : 'left'}.`;
  return mcq(
    `What happens to the amount of ${name} (${s.f}) in the new equilibrium mixture?`,
    [
      opt('It increases', effect === 'up', effect === 'same' ? 'The position of equilibrium does not move, so the equilibrium amount does not change.' : wrongDir),
      opt('It decreases', effect === 'down', effect === 'same' ? 'The position of equilibrium does not move, so the equilibrium amount does not change.' : wrongDir),
      opt('No change', effect === 'same', change === 'catalyst' ? 'Correct for the amount, but remember the catalyst still lets equilibrium be reached faster.' : 'The position of equilibrium has moved, so the equilibrium amounts change.'),
    ],
    effect === 'same'
      ? 'The equilibrium amounts are unchanged.'
      : `${s.f} is on the ${s.side === 'right' ? 'right' : 'left'}-hand side, so its equilibrium amount ${effect === 'up' ? 'increases' : 'decreases'}.`,
  );
};

/* ------------------------------------------------------------------ */
/* Predict templates                                                   */
/* ------------------------------------------------------------------ */

const commonIntro = (eq) => {
  const lines = [`Consider ${eq.context}:`];
  return lines;
};

function buildTemperature(tools) {
  const pool = EQ.filter((e) => dHSign(e) !== 0);
  const eq = tools.pick(pool);
  const change = tools.pick(['increase', 'decrease']);
  const favoured = change === 'increase' ? 'endothermic' : 'exothermic';
  const disfavoured = favoured === 'endothermic' ? 'exothermic' : 'endothermic';
  const dir = thermoOf(eq, 'right') === favoured ? 'right' : 'left';
  const fwd = dHSign(eq) > 0 ? 'endothermic' : 'exothermic';
  const kcEffect = dir === 'right' ? 'up' : 'down';
  const heat = change === 'increase' ? 'taking in heat' : 'releasing heat';
  const changeText = change === 'increase' ? 'The temperature is increased' : 'The temperature is decreased';
  const oppose = change === 'increase' ? 'increase' : 'decrease';

  const correct = `The forward reaction is ${fwd}. The position of equilibrium shifts in the ${favoured} direction, to the ${dir}, to oppose the ${oppose} in temperature by ${heat}.`;
  const traps = [
    opt(`The position of equilibrium shifts to the ${favoured} side, to the ${dir}, to oppose the ${oppose} in temperature.`, false,
      'Examiners penalise "the endothermic/exothermic side". A side is not endothermic: a DIRECTION is. Write "shifts in the endothermic direction".'),
    opt(`The system shifts to the ${dir} to ${change === 'increase' ? 'absorb the extra heat' : 'replace the heat lost'}.`, false,
      'This never mentions the position of equilibrium. Examiners repeatedly report candidates losing the mark for writing that "the system shifts" instead of "the position of equilibrium shifts".'),
    opt(`The forward reaction is ${fwd} so the backward reaction is ${fwd === 'endothermic' ? 'exothermic' : 'endothermic'}.`, false,
      'True, but too vague: it does not say which way the position of equilibrium moves or why. Examiners quote this exact answer as not scoring.'),
    opt(`The position of equilibrium shifts in the ${disfavoured} direction, to the ${other(dir)}, so that ${change === 'increase' ? 'even more heat is released' : 'more heat is absorbed'}.`, false,
      `This supports the change instead of opposing it. ${change === 'increase' ? 'Increasing' : 'Decreasing'} the temperature favours the ${favoured} direction.`),
    opt(`${change === 'increase' ? 'Increasing' : 'Decreasing'} the temperature ${change === 'increase' ? 'increases' : 'decreases'} the rate of the forward reaction only, so the position of equilibrium shifts to the ${change === 'increase' ? 'right' : 'left'}.`, false,
      'Temperature changes the rates of BOTH the forward and backward reactions. Use Le Chatelier\'s principle (which direction is endothermic) rather than rate arguments.'),
  ];
  const chosen = tools.shuffle([opt(correct, true), ...tools.shuffle(traps).slice(0, 3)]);

  const steps = [
    mcq('Which way does the position of equilibrium shift?', dirOptions(dir, {
      [other(dir)]: `${change === 'increase' ? 'Raising' : 'Lowering'} the temperature favours the ${favoured} direction. The forward reaction is ${fwd} (${dHText(eq)}), so the ${favoured} direction is to the ${dir}. Use the ΔH value given.`,
      none: 'Changing the temperature always shifts the position of equilibrium (unless ΔH = 0). Use the sign of ΔH.',
    }), `Forward is ${fwd}, so the ${favoured} direction is to the ${dir}.`),
    mcq('Which explanation would score full marks?', chosen, correct),
    kcStep(kcEffect, {
      same: 'Temperature is the one change that DOES alter Kc.',
      [kcEffect === 'up' ? 'down' : 'up']: `The position shifts to the ${dir}, so the equilibrium ratio of products to reactants ${dir === 'right' ? 'increases' : 'decreases'}: Kc ${dir === 'right' ? 'increases' : 'decreases'}.`,
    }),
    outcomeStep(eq, dir, 'temperature', tools),
    {
      kind: 'write',
      prompt: `Explain the effect of ${change === 'increase' ? 'increasing' : 'decreasing'} the temperature on the position of equilibrium.`,
      points: [
        directionPoint(dir, eq),
        mentionsEquilibrium,
        {
          label: `Says the ${favoured} direction is favoured to oppose the ${oppose} in temperature`,
          test: (t) => new RegExp(`${favoured} (direction|reaction|way|process|change)`).test(t) && OPPOSE.test(t),
          miss: `Give the reason: the ${favoured} direction is favoured to oppose the change (it ${change === 'increase' ? 'takes in heat' : 'releases heat'}).`,
        },
      ],
      warnings: [
        { test: (t) => /(endo|exo)thermic side/.test(t), message: 'You wrote "endothermic/exothermic side". Examiners penalise this: write "direction".' },
        { test: SYSTEM_ONLY, message: 'You wrote "the system" without mentioning equilibrium. Say "the position of equilibrium shifts".' },
        { test: (t) => new RegExp(`${disfavoured} direction`).test(t) && !new RegExp(`${favoured} direction`).test(t), message: `${change === 'increase' ? 'Increasing' : 'Decreasing'} the temperature favours the ${favoured} direction, not the ${disfavoured} direction.` },
      ],
      model: `${correct} So Kc ${kcEffect === 'up' ? 'increases' : 'decreases'}.`,
    },
  ];
  return {
    sig: `${eq.id}|${change}`,
    eq,
    scenario: commonIntro(eq),
    change: changeText,
    question: `${changeText}. Predict and explain the effect on the position of equilibrium and on Kc.`,
    steps,
  };
}

function buildPressure(tools) {
  const pool = EQ.filter((e) => hasGas(e) && !e.liquidMix);
  const eq = tools.pick(pool);
  const change = tools.pick(['increase', 'decrease']);
  const gl = gasMoles(eq.r);
  const gr = gasMoles(eq.p);
  const al = allMoles(eq.r);
  const ar = allMoles(eq.p);
  let dir = 'none';
  if (gl !== gr) {
    const fewer = gl < gr ? 'left' : 'right';
    dir = change === 'increase' ? fewer : other(fewer);
  }
  // counting every species (incl. solids/liquids) — the classic error
  let wrongAllDir = 'none';
  if (al !== ar) {
    const fewerAll = al < ar ? 'left' : 'right';
    wrongAllDir = change === 'increase' ? fewerAll : other(fewerAll);
  }
  const solidsCount = wrongAllDir !== dir;
  const moreFewer = change === 'increase' ? 'fewer' : 'more';
  const changeText = change === 'increase' ? 'The total pressure is increased' : 'The total pressure is decreased';
  const countStr = `${gl} mol of gas on the left, ${gr} mol of gas on the right`;

  const correct = dir === 'none'
    ? `There are equal numbers of moles of gas on each side (${gl} and ${gr}), so changing the pressure has no effect on the position of equilibrium.`
    : `The position of equilibrium shifts to the ${dir}, the side with ${moreFewer} moles of gas (${countStr}), to oppose the ${change} in pressure.`;

  const traps = [];
  if (dir !== 'none') {
    traps.push(opt(`The system moves to the ${dir} to ${change === 'increase' ? 'reduce' : 'increase'} the pressure.`, false,
      'No mention of the position of equilibrium, and no reason (moles of gas). Examiners report "the system shifts" losing the mark.'));
    traps.push(opt(`The position of equilibrium shifts to the ${other(dir)}, the side with ${change === 'increase' ? 'more' : 'fewer'} moles of gas.`, false,
      `This supports the change. ${change === 'increase' ? 'Increasing' : 'Decreasing'} the pressure favours the side with ${moreFewer} gas molecules.`));
    traps.push(opt(`${change === 'increase' ? 'Higher' : 'Lower'} pressure ${change === 'increase' ? 'increases' : 'decreases'} the rate of reaction, so ${change === 'increase' ? 'more' : 'less'} product is formed.`, false,
      'This is a rate argument. The question is about the position of equilibrium, which depends on the number of moles of gas on each side.'));
    traps.push(opt(`The position of equilibrium shifts to the ${dir} so Kc ${dir === 'right' ? 'increases' : 'decreases'}.`, false, KC_ONLY_T));
  } else {
    traps.push(opt(`The position of equilibrium shifts to the ${change === 'increase' ? 'right' : 'left'} because ${change === 'increase' ? 'higher' : 'lower'} pressure ${change === 'increase' ? 'pushes the reactants together' : 'spreads out the molecules'}.`, false,
      `Count moles of gas: ${countStr}. They are equal, so pressure has no effect on the position.`));
    traps.push(opt(`The ${change === 'increase' ? 'higher' : 'lower'} pressure ${change === 'increase' ? 'increases' : 'decreases'} the rate, so the yield ${change === 'increase' ? 'increases' : 'decreases'}.`, false,
      'Rate and position of equilibrium are different things. With equal moles of gas the yield is unchanged.'));
    traps.push(opt('Kc changes, so the position of equilibrium changes.', false, KC_ONLY_T));
  }
  if (solidsCount) {
    traps.unshift(opt(
      wrongAllDir === 'none'
        ? `There are ${al} moles on each side, so pressure has no effect on the position of equilibrium.`
        : `The position of equilibrium shifts to the ${wrongAllDir}, the side with ${moreFewer} moles (${al} on the left, ${ar} on the right).`,
      false,
      'You counted solids or liquids. Only moles of GAS count when deciding the effect of pressure.',
    ));
  }
  const chosen = tools.shuffle([opt(correct, true), ...(solidsCount ? [traps[0], ...tools.shuffle(traps.slice(1)).slice(0, 2)] : tools.shuffle(traps).slice(0, 3))]);

  const dirFb = {};
  for (const d of ['right', 'left', 'none']) {
    if (d === dir) continue;
    dirFb[d] = d === wrongAllDir && solidsCount
      ? 'You have counted the solid or liquid species. Only gas moles matter for pressure: ' + countStr + '.'
      : dir === 'none'
        ? `Count only gas moles: ${countStr}. Equal numbers mean pressure has no effect on the position.`
        : `Count gas moles: ${countStr}. ${change === 'increase' ? 'Higher' : 'Lower'} pressure favours the side with ${moreFewer} moles of gas.`;
  }

  const writeStep = dir === 'none'
    ? {
      kind: 'write',
      prompt: `Explain the effect of ${change === 'increase' ? 'increasing' : 'decreasing'} the pressure on the position of equilibrium.`,
      points: [
        { label: 'States there is no effect on the position of equilibrium', test: (t) => detectDirection(t) === 'none' || NO_SHIFT.test(t), miss: 'State that the position of equilibrium does not change.' },
        { label: 'Gives the reason: equal numbers of moles of gas on each side', test: (t) => /(same|equal)/.test(t) && /(mol|molecule|particle)/.test(t), miss: 'Give the reason: there are equal numbers of moles of gas on both sides.' },
        mentionsEquilibrium,
      ],
      warnings: [
        { test: SYSTEM_ONLY, message: 'Say "the position of equilibrium", not "the system".' },
        { test: (t) => /kc/.test(t) && /(kc (increase|decrease|change|goes))/.test(t), message: KC_ONLY_T },
      ],
      model: `${correct} Kc does not change.`,
    }
    : {
      kind: 'write',
      prompt: `Explain the effect of ${change === 'increase' ? 'increasing' : 'decreasing'} the pressure on the position of equilibrium.`,
      points: [
        directionPoint(dir),
        mentionsEquilibrium,
        {
          label: `Gives the reason: the ${dir} has ${moreFewer} moles of gas`,
          test: (t) => (change === 'increase' ? /(fewer|less|smaller|lower)/ : /(more|greater|larger|higher|most)/).test(t) && /(mol|molecule|particle)/.test(t) && /gas/.test(t),
          miss: `Give the reason in terms of GAS: the ${dir}-hand side has ${moreFewer} moles of gas (${countStr}).`,
        },
      ],
      warnings: [
        { test: (t) => /(mol|molecule|particle)/.test(t) && !/gas/.test(t), message: 'Say moles of GAS. Solids and liquids do not count for pressure.' },
        { test: SYSTEM_ONLY, message: 'Say "the position of equilibrium shifts", not "the system shifts".' },
        { test: (t) => /(kc (increase|decrease|change|goes))/.test(t), message: KC_ONLY_T },
      ],
      model: `${correct} Kc does not change.`,
    };

  const steps = [
    mcq('Which way does the position of equilibrium shift?', dirOptions(dir, dirFb), dir === 'none' ? `Equal moles of gas (${gl} = ${gr}): no change.` : `${countStr}: the ${dir} has ${moreFewer} gas moles.`),
    mcq('Which explanation would score full marks?', chosen, correct),
    kcStep('same', {
      up: KC_ONLY_T,
      down: KC_ONLY_T,
    }),
    outcomeStep(eq, dir, 'pressure', tools),
    writeStep,
  ];
  return {
    sig: `${eq.id}|${change}`,
    eq,
    scenario: commonIntro(eq),
    change: changeText,
    question: `${changeText} at constant temperature. Predict and explain the effect on the position of equilibrium and on Kc.`,
    steps,
  };
}

function buildConcentration(tools) {
  // Build list of (eq, action) options
  const actions = [];
  for (const eq of EQ) {
    for (const k of eq.add || []) actions.push({ eq, type: 'add', key: k });
    for (const k of eq.remove || []) actions.push({ eq, type: 'remove', key: k });
    for (const [i, rg] of (eq.reagents || []).entries()) actions.push({ eq, type: 'reagent', idx: i, rg });
  }
  const a = tools.pick(actions);
  const { eq } = a;
  let s;
  let dir;
  let changeText;
  let reasonCorrect;
  let reasonPoint;
  let addOrRemove;
  if (a.type === 'reagent') {
    s = getSp(eq, a.rg.ion);
    addOrRemove = a.rg.effect;
    dir = addOrRemove === 'add' ? other(s.side) : s.side;
    changeText = `${a.rg.text.charAt(0).toUpperCase()}${a.rg.text.slice(1)}`;
    reasonCorrect = `The added substance ${a.rg.why}. The position of equilibrium shifts to the ${dir} to ${addOrRemove === 'add' ? `use up some of the extra ${s.f}` : `replace some of the ${s.f} removed`}, opposing the change.`;
    reasonPoint = {
      label: `Explains that the reagent ${a.rg.why}`,
      test: (t) => a.rg.ionWords.some((w) => t.includes(w)) && (addOrRemove === 'add' ? /(increas|add|more|higher|extra|supplies|provides)/ : /(react|remov|neutrali|precipitat|use[sd]? up|decreas|lower|reduc)/).test(t),
      miss: `Say what the added substance does to the equilibrium: it ${a.rg.why}.`,
    };
  } else {
    s = getSp(eq, a.key);
    addOrRemove = a.type;
    dir = addOrRemove === 'add' ? other(s.side) : s.side;
    changeText = addOrRemove === 'add'
      ? `More ${s.name} (${s.f}) is added${s.s === 'g' ? ' at constant volume' : ''}`
      : `${s.name.charAt(0).toUpperCase()}${s.name.slice(1)} (${s.f}) is removed as it forms`;
    reasonCorrect = addOrRemove === 'add'
      ? `The position of equilibrium shifts to the ${dir} to use up some of the added ${s.f}, opposing the increase in its concentration.`
      : `The position of equilibrium shifts to the ${dir} to replace some of the ${s.f} that has been removed, opposing the decrease in its concentration.`;
    reasonPoint = addOrRemove === 'add'
      ? {
        label: `Gives the reason: to use up / reduce the concentration of the added ${s.f}`,
        test: (t) => /(remov|use[sd]? up|using up|reduc|decreas|lower|oppos|minimi|counteract|react\w* with)/.test(t),
        miss: `Give the reason: the shift uses up some of the added ${s.f}, opposing the increase in its concentration.`,
      }
      : {
        label: `Gives the reason: to replace the ${s.f} removed`,
        test: (t) => /(replac|replenish|produc|make[s]? more|form[s]? more|oppos|minimi|counteract|increas)/.test(t),
        miss: `Give the reason: the shift replaces some of the ${s.f} removed, opposing the decrease in its concentration.`,
      };
  }

  const traps = [
    opt(`${addOrRemove === 'add' ? 'Adding' : 'Removing'} ${s.f} ${addOrRemove === 'add' ? 'increases' : 'decreases'} the concentration of the ${s.side === 'left' ? 'reactants' : 'products'}.`, false,
      'True, but it is not an explanation. Examiners quote "the concentration of the reactants increases" as a typical answer that scored no marks: say which way the position of equilibrium shifts and why.'),
    opt(`The system shifts to the ${dir}.`, false,
      'No reference to the position of equilibrium and no reason. Write "the position of equilibrium shifts to the … to oppose the change by …".'),
    opt(`The position of equilibrium shifts to the ${dir} because Kc ${dir === 'right' ? 'increases' : 'decreases'}.`, false, KC_ONLY_T),
    opt(`The position of equilibrium shifts to the ${other(dir)} to ${addOrRemove === 'add' ? `make even more ${s.f}` : `remove even more ${s.f}`}.`, false,
      'This reinforces the change instead of opposing it. Le Chatelier: the position shifts to counteract the change.'),
  ];
  if (a.type === 'reagent' && a.rg.effect === 'remove') {
    traps.push(opt(`The ${a.rg.text.replace(/ is added$/, '')} reacts with ${eq.r[0].f}, so the position of equilibrium shifts to the left.`, false,
      `Use the information in the question: the added substance ${a.rg.why}, so the position shifts to the ${dir}. Examiners report candidates ignoring the reaction the question describes and inventing a different one.`));
  }
  const chosen = tools.shuffle([opt(reasonCorrect, true), ...tools.shuffle(traps).slice(0, 3)]);

  const steps = [
    mcq('Which way does the position of equilibrium shift?', dirOptions(dir, {
      [other(dir)]: `${s.f} is on the ${s.side} of the equation. ${addOrRemove === 'add' ? 'Adding it shifts the position AWAY from it' : 'Removing it shifts the position TOWARDS it'}, i.e. to the ${dir}.`,
      none: `Changing the concentration of ${s.f} does shift the position of equilibrium (only Kc stays the same).`,
    }), `${s.f} is on the ${s.side}: ${addOrRemove === 'add' ? 'adding' : 'removing'} it shifts the position to the ${dir}.`),
    mcq('Which explanation would score full marks?', chosen, reasonCorrect),
    kcStep('same', { up: KC_ONLY_T, down: KC_ONLY_T }),
    outcomeStep(eq, dir, 'concentration', tools, s.key),
    {
      kind: 'write',
      prompt: 'Explain the effect of this change on the position of equilibrium.',
      points: [directionPoint(dir), mentionsEquilibrium, reasonPoint],
      warnings: [
        { test: SYSTEM_ONLY, message: 'Say "the position of equilibrium shifts", not "the system shifts".' },
        { test: (t) => /(kc (increase|decrease|change|goes))/.test(t), message: KC_ONLY_T },
      ],
      model: `${reasonCorrect} Kc does not change.`,
    },
  ];
  return {
    sig: `${eq.id}|${a.type}|${a.key || a.idx}`,
    eq,
    scenario: commonIntro(eq),
    change: changeText,
    question: `${changeText}. Predict and explain the effect on the position of equilibrium and on Kc.`,
    steps,
  };
}

function buildCatalyst(tools) {
  const pool = EQ.filter((e) => e.catalyst);
  const eq = tools.pick(pool);
  const changeText = `${eq.catalyst.charAt(0).toUpperCase()}${eq.catalyst.slice(1)} is used`;
  const correct = 'A catalyst has no effect on the position of equilibrium. It increases the rates of the forward and backward reactions equally, so equilibrium is reached faster.';
  const traps = [
    opt('The position of equilibrium shifts to the right because the catalyst speeds up the forward reaction.', false,
      'A catalyst speeds up the forward AND backward reactions by the same factor, so the position does not change.'),
    opt('The catalyst lowers the activation energy, so more product is formed at equilibrium.', false,
      'Lower activation energy means equilibrium is reached faster, not that the yield is higher.'),
    opt('A catalyst is not used up, so the yield increases.', false,
      'Not being used up is part of the definition of a catalyst, but it does not change the equilibrium yield.'),
    opt('The catalyst increases Kc so the position of equilibrium shifts to the right.', false, KC_ONLY_T),
  ];
  const chosen = tools.shuffle([opt(correct, true), ...tools.shuffle(traps).slice(0, 3)]);
  const steps = [
    mcq('Which way does the position of equilibrium shift?', dirOptions('none', {
      right: 'A catalyst speeds up the forward and backward reactions equally, so the position of equilibrium does not move.',
      left: 'A catalyst speeds up the forward and backward reactions equally, so the position of equilibrium does not move.',
    }), 'No change: forward and backward rates increase equally.'),
    mcq('Which explanation would score full marks?', chosen, correct),
    kcStep('same', { up: KC_ONLY_T, down: KC_ONLY_T }),
    outcomeStep(eq, 'none', 'catalyst', tools),
    {
      kind: 'write',
      prompt: 'Explain the effect of the catalyst on this equilibrium.',
      points: [
        { label: 'States there is no effect on the position of equilibrium (or the yield)', test: (t) => detectDirection(t) === 'none' || NO_SHIFT.test(t), miss: 'State that the position of equilibrium (and the equilibrium yield) does not change.' },
        { label: 'Says the forward and backward rates are increased equally', test: (t) => /(both|forwards? and (the )?(reverse|backward)|forwards? and backwards?|equally|same (extent|amount|factor|proportion))/.test(t) && /(rate|speed|fast|quick)/.test(t), miss: 'Give the reason: the rates of the forward and backward reactions are increased equally.' },
        { label: 'Says equilibrium is reached faster', test: (t) => /(faster|quicker|sooner|less time|more quickly|more rapidly|shorter time)/.test(t), miss: 'Say what the catalyst DOES achieve: equilibrium is reached faster.' },
      ],
      warnings: [
        { test: (t) => /(shift|move)\w* (to )?(the )?(right|left)/.test(t) && !NO_SHIFT.test(t), message: 'A catalyst does not shift the position of equilibrium.' },
      ],
      model: `${correct} Kc and the equilibrium yield are unchanged.`,
    },
  ];
  return { sig: `${eq.id}|cat`, eq, scenario: commonIntro(eq), change: changeText, question: `${changeText}. Explain the effect on the position of equilibrium, the yield and Kc.`, steps };
}

/* ------------------------------------------------------------------ */
/* "Use the data" templates                                            */
/* ------------------------------------------------------------------ */

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'G', 'J', 'L', 'M', 'Q', 'R', 'X', 'Y', 'Z'];
/** Make-up gas-phase equilibrium with chosen gas mole counts. */
const madeUp = (tools, leftMoles, rightMoles) => {
  const ls = tools.shuffle(LETTERS);
  const split = (total) => {
    if (total === 1) return [1];
    if (tools.chance(0.5) || total > 4) {
      const a = tools.int(1, total - 1);
      return [a, total - a];
    }
    return [total];
  };
  let i = 0;
  const r = split(leftMoles).map((n) => sp(ls[i++], 'g', n, ls[i - 1]));
  const p = split(rightMoles).map((n) => sp(ls[i++], 'g', n, ls[i - 1]));
  return { id: `x${r.map((x) => x.n).join('')}-${p.map((x) => x.n).join('')}`, context: 'this gas-phase equilibrium', r, p, target: 'p0' };
};

const trendOpts = (correctUp, what) => [
  opt(`${what} increases`, correctUp, correctUp ? '' : 'Look at the numbers in the table again: read the trend directly from the data before applying any theory.'),
  opt(`${what} decreases`, !correctUp, !correctUp ? '' : 'Look at the numbers in the table again: read the trend directly from the data before applying any theory.'),
  opt('There is no clear trend', false, 'There is a clear trend in the data. Examiners report that many candidates do not use the data given: always start by quoting the trend.'),
];

function buildDataYieldT(tools) {
  const real = tools.chance(0.5);
  let eq;
  if (real) eq = tools.pick(EQ.filter((e) => e.dH != null && hasGas(e) && e.r.every((s) => s.s === 'g') && e.p.every((s) => s.s === 'g')));
  else {
    eq = madeUp(tools, tools.int(1, 4), tools.int(1, 4));
    eq.dH = tools.chance(0.5) ? -tools.int(20, 150) : tools.int(20, 150);
  }
  const target = getSp(eq, 'p0');
  const fwdExo = dHSign(eq) < 0;
  const yieldUp = !fwdExo; // with increasing T
  const T0 = tools.pick([300, 350, 400, 450, 500]);
  const temps = [0, 1, 2, 3].map((k) => T0 + k * 100);
  let y = yieldUp ? tools.int(10, 40) : tools.int(60, 90);
  const ys = [];
  for (let k = 0; k < 4; k++) {
    ys.push(y);
    y += (yieldUp ? 1 : -1) * tools.int(6, 14);
  }
  const dir = yieldUp ? 'right' : 'left';
  const fwd = fwdExo ? 'exothermic' : 'endothermic';
  const table = { headers: ['Temperature / K', `% of ${target.f} at equilibrium`], rows: temps.map((T, k) => [String(T), String(ys[k])]) };
  const correctTrend = `As the temperature increases, the percentage of ${target.f} at equilibrium ${yieldUp ? 'increases' : 'decreases'}`;
  const model = `${correctTrend}, so increasing the temperature shifts the position of equilibrium to the ${dir}. Increasing the temperature favours the endothermic direction (it opposes the change by taking in heat), so the ${dir === 'right' ? 'forward' : 'backward'} reaction is endothermic and the forward reaction is ${fwd} (ΔH is ${fwdExo ? 'negative' : 'positive'}).`;
  const steps = [
    mcq('What does the data show as the temperature increases?', trendOpts(yieldUp, `The % of ${target.f}`), correctTrend + '.'),
    mcq('So increasing the temperature shifts the position of equilibrium…', dirOptions(dir, {
      [other(dir)]: `The % of the product ${target.f} ${yieldUp ? 'goes up' : 'goes down'}, so the position must move towards the ${dir === 'right' ? 'products (right)' : 'reactants (left)'}.`,
      none: 'The equilibrium composition changes with temperature, so the position must have shifted.',
    }), `More ${target.f} means the position has moved ${dir === 'right' ? 'right' : 'left'}.`),
    mcq('What can you deduce about the forward reaction?', [
      opt('The forward reaction is exothermic (ΔH negative)', fwdExo, fwdExo ? '' : `Increasing T favours the endothermic direction. The data show the position moves ${dir}, so the ${dir === 'right' ? 'forward' : 'backward'} reaction is endothermic.`),
      opt('The forward reaction is endothermic (ΔH positive)', !fwdExo, !fwdExo ? '' : 'Increasing T favours the endothermic direction. The data show the position moves left, so the BACKWARD reaction is endothermic and the forward reaction is exothermic. A common error is to reverse this link.'),
      opt('It cannot be deduced without the ΔH value', false, 'It can: Le Chatelier\'s principle links the effect of temperature on the position of equilibrium to the sign of ΔH. Use the data.'),
    ], `Increasing T favours the endothermic direction; here that is to the ${dir}.`),
    kcStep(yieldUp ? 'up' : 'down', {
      same: 'Temperature changes Kc. More products at higher temperature means a larger Kc, fewer means a smaller Kc.',
      [yieldUp ? 'down' : 'up']: `The data show ${yieldUp ? 'more' : 'less'} product at higher temperature, so Kc ${yieldUp ? 'increases' : 'decreases'}.`,
    }),
    {
      kind: 'write',
      prompt: 'Use the data to deduce whether the forward reaction is exothermic or endothermic. Explain your answer.',
      points: [
        {
          label: 'Uses the data: quotes the trend in the % of product with temperature',
          test: (t) => (yieldUp ? /(%|percent|yield|amount|proportion|product).{0,40}(increas|rise|rises|higher|greater|more|goes up)|(increas|rise|higher|greater|more).{0,30}(%|percent|yield|amount|proportion)/ : /(%|percent|yield|amount|proportion|product).{0,40}(decreas|fall|falls|lower|less|smaller|drops|goes down|reduc)|(decreas|fall|lower|less|smaller|reduc).{0,30}(%|percent|yield|amount|proportion)/).test(t),
          miss: `Start from the data: "${correctTrend}".`,
        },
        {
          label: `Says the position of equilibrium shifts to the ${dir} as temperature increases`,
          test: (t) => /equilibri/.test(t) && detectDirection(t) === dir,
          miss: `Link the data to equilibrium: the position of equilibrium shifts to the ${dir} on heating.`,
        },
        {
          label: `Concludes that the forward reaction is ${fwd}`,
          test: (t) => new RegExp(`(forward|reaction is|δh is|reaction must be|so it is|is) ${fwd}|${fwd}.{0,20}forward|(δh|enthalpy change).{0,20}${fwdExo ? 'negative' : 'positive'}`).test(t) && !new RegExp(`forward (reaction )?(is|must be) ${fwdExo ? 'endothermic' : 'exothermic'}`).test(t),
          miss: `Finish with the conclusion: the forward reaction is ${fwd}.`,
        },
      ],
      warnings: [
        { test: (t) => !/(%|percent|yield|data|table|\d)/.test(t), message: 'You have not used the data. Examiners report candidates losing a mark for ignoring the data provided: quote the trend (or figures) from the table.' },
        { test: (t) => /(endo|exo)thermic side/.test(t), message: 'Write "endothermic direction", not "endothermic side".' },
        { test: SYSTEM_ONLY, message: 'Say "the position of equilibrium", not "the system".' },
      ],
      model,
    },
  ];
  return {
    sig: `${eq.id}|${T0}|${ys.join(',')}|${eq.dH > 0 ? 1 : 0}`,
    eq: { ...eq, hideDH: true },
    scenario: [`The table shows the percentage of ${target.f} in the equilibrium mixture at different temperatures, at constant pressure.`],
    table,
    change: null,
    question: 'Use the data to deduce the sign of ΔH for the forward reaction.',
    steps,
  };
}

function buildDataYieldP(tools) {
  // choose made-up equilibrium with unequal gas moles
  let lm = tools.int(1, 4);
  let rm = tools.int(1, 4);
  while (rm === lm) rm = tools.int(1, 4);
  const real = tools.chance(0.4);
  let eq;
  if (real) {
    eq = tools.pick(EQ.filter((e) => hasGas(e) && gasMoles(e.r) !== gasMoles(e.p) && e.r.every((s) => s.s === 'g') && e.p.every((s) => s.s === 'g')));
    lm = gasMoles(eq.r);
    rm = gasMoles(eq.p);
  } else eq = madeUp(tools, lm, rm);
  const target = getSp(eq, 'p0');
  const fewer = lm < rm ? 'left' : 'right';
  const yieldUp = fewer === 'right';
  const P = tools.pick([[50, 100, 150, 200], [100, 200, 300, 400], [1, 2, 5, 10]]);
  const unit = P[0] === 1 ? 'MPa' : 'atm';
  let y = tools.int(15, 45);
  const ys = [];
  for (let k = 0; k < 4; k++) {
    ys.push(y);
    y += tools.int(5, 13);
    y = Math.min(96, y);
  }
  if (!yieldUp) ys.reverse();
  const table = { headers: [`Pressure / ${unit}`, `% of ${target.f} at equilibrium`], rows: P.map((p, k) => [String(p), String(ys[k])]) };
  const dir = fewer; // increasing pressure
  const correctTrend = `As the pressure increases, the percentage of ${target.f} ${yieldUp ? 'increases' : 'decreases'}`;

  // Equation options for step 4: correct (shown), one with reversed mole sides, one with equal
  const candidates = [];
  const showEq = !real;
  const steps = [
    mcq('What does the data show as the pressure increases?', trendOpts(yieldUp, `The % of ${target.f}`), correctTrend + '.'),
    mcq('So increasing the pressure shifts the position of equilibrium…', dirOptions(dir, {
      [other(dir)]: `The % of ${target.f} (a product) ${yieldUp ? 'increases' : 'decreases'}, so the position moves ${yieldUp ? 'right' : 'left'}.`,
      none: 'The composition changes with pressure, so the position has shifted.',
    }), `The position moves ${dir}.`),
    mcq('Which side of the equation must have fewer moles of gas?', [
      opt('The left-hand side (reactants)', fewer === 'left', fewer === 'left' ? '' : 'Higher pressure favours the side with FEWER moles of gas. The data show the position moves right on increasing pressure, so the right has fewer.'),
      opt('The right-hand side (products)', fewer === 'right', fewer === 'right' ? '' : 'Higher pressure favours the side with FEWER moles of gas. The data show the position moves left on increasing pressure, so the left has fewer.'),
      opt('Both sides have the same number of moles of gas', false, 'If the moles of gas were equal, pressure would have no effect and the % would not change.'),
    ], `Higher pressure favours fewer gas moles, so the ${fewer} has fewer.`),
  ];
  if (showEq) {
    const right = sp(target.f, 'g', 1, target.f);
    const spare = LETTERS.filter((x) => x !== target.f);
    const build = (l, r) => {
      const left = madeUp(tools, l, 1).r.map((s, i) => ({ ...s, f: spare[i], name: spare[i] }));
      const rs = [{ ...right, n: r }];
      return `${left.map(termStr).join(' + ')} ⇌ ${rs.map(termStr).join(' + ')}`;
    };
    // fixed-target style options
    const nFewer = fewer === 'right';
    const optsEq = [];
    const a1 = nFewer ? [tools.int(2, 4), 1] : [1, tools.int(2, 3)];
    optsEq.push(opt(build(a1[0], a1[1]), true));
    const a2 = nFewer ? [1, tools.int(2, 3)] : [tools.int(2, 4), 1];
    optsEq.push(opt(build(a2[0], a2[1]), false, `Count the moles of gas: this equation has ${a2[0]} on the left and ${a2[1]} on the right, so higher pressure would ${nFewer ? 'decrease' : 'increase'} the yield of ${target.f}. That does not fit the data.`));
    const eqm = tools.int(1, 2);
    optsEq.push(opt(build(eqm, eqm), false, 'Equal moles of gas on each side: pressure would have no effect on the % of product, which does not fit the data.'));
    candidates.push(...tools.shuffle(optsEq));
    steps.push(mcq(`Which equation is consistent with the data? (all species are gases)`, candidates, 'Choose the equation in which the side the data favours at high pressure has fewer moles of gas.'));
    eq.hidden = true;
  } else {
    steps.push(kcStep('same', { up: KC_ONLY_T, down: KC_ONLY_T }));
  }
  const model = `${correctTrend}, so increasing the pressure shifts the position of equilibrium to the ${dir}. Increasing pressure favours the side with fewer moles of gas (to oppose the increase in pressure), so the ${fewer}-hand side has fewer moles of gas.`;
  steps.push({
    kind: 'write',
    prompt: 'Use the data to explain which side of the equilibrium has fewer moles of gas.',
    points: [
      {
        label: 'Uses the data: quotes the trend in the % of product with pressure',
        test: (t) => (yieldUp ? /(%|percent|yield|amount|proportion|product).{0,40}(increas|rise|rises|higher|greater|more|goes up)|(increas|rise|higher|greater|more).{0,30}(%|percent|yield|amount|proportion)/ : /(%|percent|yield|amount|proportion|product).{0,40}(decreas|fall|falls|lower|less|smaller|drops|goes down|reduc)|(decreas|fall|lower|less|smaller|reduc).{0,30}(%|percent|yield|amount|proportion)/).test(t),
        miss: `Start from the data: "${correctTrend}".`,
      },
      {
        label: `Says the position of equilibrium shifts to the ${dir} as pressure increases`,
        test: (t) => /equilibri/.test(t) && detectDirection(t) === dir,
        miss: `Link the data to equilibrium: the position of equilibrium shifts to the ${dir} at higher pressure.`,
      },
      {
        label: `Concludes the ${fewer}-hand side has fewer moles of gas`,
        test: (t) => /(fewer|less|smaller)/.test(t) && /(mol|molecule|particle)/.test(t) && /gas/.test(t),
        miss: `Finish with the conclusion: the ${fewer}-hand side has fewer moles of GAS.`,
      },
    ],
    warnings: [
      { test: (t) => !/(%|percent|yield|data|table|\d)/.test(t), message: 'You have not used the data. Quote the trend (or figures) from the table.' },
      { test: (t) => /(mol|molecule|particle)/.test(t) && !/gas/.test(t), message: 'Say moles of GAS.' },
      { test: SYSTEM_ONLY, message: 'Say "the position of equilibrium", not "the system".' },
    ],
    model,
  });
  return {
    sig: `${eq.id}|P|${ys.join(',')}`,
    eq: { ...eq, hideDH: true, hidden: showEq },
    scenario: [showEq
      ? `A gas-phase equilibrium produces ${target.f}. The table shows the percentage of ${target.f} in the equilibrium mixture at different pressures, at constant temperature.`
      : `The table shows the percentage of ${target.f} in the equilibrium mixture at different pressures, at constant temperature.`],
    table,
    change: null,
    question: 'Use the data to deduce which side of the equilibrium has fewer moles of gas.',
    steps,
  };
}

function buildDataKc(tools) {
  const real = tools.chance(0.5);
  let eq;
  if (real) eq = tools.pick(EQ.filter((e) => e.dH != null && hasGas(e)));
  else {
    eq = madeUp(tools, tools.int(1, 3), tools.int(1, 3));
    eq.dH = tools.chance(0.5) ? -tools.int(20, 150) : tools.int(20, 150);
  }
  const fwdExo = dHSign(eq) < 0;
  const T1 = tools.pick([300, 400, 500, 600]);
  const T2 = T1 + tools.pick([100, 200, 300]);
  const k1 = (tools.int(11, 99) / 10) * 10 ** tools.int(-3, 4);
  const ratio = tools.int(3, 40);
  const k2 = fwdExo ? k1 / ratio : k1 * ratio;
  const swap = tools.chance(0.5); // show higher T first?
  const rows = swap ? [[String(T2), sci(k2)], [String(T1), sci(k1)]] : [[String(T1), sci(k1)], [String(T2), sci(k2)]];
  const kcUp = !fwdExo;
  const dir = kcUp ? 'right' : 'left';
  const fwd = fwdExo ? 'exothermic' : 'endothermic';
  const target = getSp(eq, 'p0');
  const trend = `As the temperature increases (from ${T1} K to ${T2} K), Kc ${kcUp ? 'increases' : 'decreases'}`;
  const model = `${trend}, so the position of equilibrium shifts to the ${dir} at the higher temperature. Increasing the temperature favours the endothermic direction, so the forward reaction is ${fwd}.`;
  const steps = [
    mcq('What does the data show as the temperature increases?', trendOpts(kcUp, 'Kc'), trend + '.'),
    mcq('So at the higher temperature the position of equilibrium lies further…', [
      opt('to the right (more products)', dir === 'right', dir === 'right' ? '' : 'A smaller Kc means a smaller ratio of products to reactants: the position lies further to the left.'),
      opt('to the left (more reactants)', dir === 'left', dir === 'left' ? '' : 'A larger Kc means a larger ratio of products to reactants: the position lies further to the right.'),
      opt('in the same place', false, 'Kc has changed, so the equilibrium composition has changed.'),
    ], `Kc ${kcUp ? 'increases' : 'decreases'}, so the position lies further ${dir}.`),
    mcq('What can you deduce about the forward reaction?', [
      opt('The forward reaction is exothermic (ΔH negative)', fwdExo, fwdExo ? '' : 'Kc increases with temperature, so heating favours the forward reaction: forward is endothermic.'),
      opt('The forward reaction is endothermic (ΔH positive)', !fwdExo, !fwdExo ? '' : 'Kc decreases with temperature, so heating favours the backward reaction (the endothermic direction): forward is exothermic.'),
      opt('Kc is not affected by temperature, so nothing can be deduced', false, 'Temperature is the ONLY factor that changes Kc. Use the data.'),
    ], `Heating favours the endothermic direction; here that is to the ${dir}.`),
    mcq(`How does the equilibrium yield of ${target.f} at ${T2} K compare with ${T1} K?`, [
      opt('Higher at the higher temperature', kcUp, kcUp ? '' : 'Smaller Kc at higher temperature means less product at equilibrium.'),
      opt('Lower at the higher temperature', !kcUp, !kcUp ? '' : 'Larger Kc at higher temperature means more product at equilibrium.'),
      opt('The same, because only the rate changes', false, 'Kc has changed, so the equilibrium yield changes too.'),
    ], `Kc ${kcUp ? 'larger' : 'smaller'} at ${T2} K, so the yield is ${kcUp ? 'higher' : 'lower'}.`),
    {
      kind: 'write',
      prompt: 'Use the data to deduce whether the forward reaction is exothermic or endothermic. Explain your answer.',
      points: [
        {
          label: 'Uses the data: quotes the trend in Kc with temperature',
          test: (t) => /kc/.test(t) && (kcUp ? /(increas|rise|rises|higher|greater|larger|bigger|goes up)/ : /(decreas|fall|falls|lower|less|smaller|drops|goes down|reduc)/).test(t),
          miss: `Start from the data: "${trend}".`,
        },
        {
          label: `Says the position of equilibrium shifts to the ${dir} at higher temperature`,
          test: (t) => /equilibri/.test(t) && detectDirection(t) === dir,
          miss: `Link Kc to the position: at higher temperature the position of equilibrium is further to the ${dir}.`,
        },
        {
          label: `Concludes that the forward reaction is ${fwd}`,
          test: (t) => new RegExp(`(forward|reaction is|δh is|reaction must be|so it is|is) ${fwd}|${fwd}.{0,20}forward|(δh|enthalpy change).{0,20}${fwdExo ? 'negative' : 'positive'}`).test(t) && !new RegExp(`forward (reaction )?(is|must be) ${fwdExo ? 'endothermic' : 'exothermic'}`).test(t),
          miss: `Finish with the conclusion: the forward reaction is ${fwd}.`,
        },
      ],
      warnings: [
        { test: (t) => !/kc/.test(t), message: 'Use the data: refer to how Kc changes with temperature.' },
        { test: SYSTEM_ONLY, message: 'Say "the position of equilibrium", not "the system".' },
      ],
      model,
    },
  ];
  return {
    sig: `${eq.id}|kc|${T1}|${T2}|${k1}|${ratio}`,
    eq: { ...eq, hideDH: true },
    scenario: ['The value of Kc for this equilibrium was measured at two temperatures. (Values are for this question only.)'],
    table: { headers: ['Temperature / K', 'Kc'], rows },
    change: null,
    question: 'Use the data to deduce the sign of ΔH for the forward reaction.',
    steps,
  };
}

function buildDataColour(tools) {
  const realPool = EQ.filter((e) => e.colours && dHSign(e) !== 0);
  const real = tools.chance(0.6);
  let eq;
  if (real) eq = tools.pick(realPool);
  else {
    const colours = tools.shuffle([['colourless', 'deep purple'], ['pale yellow', 'orange-red'], ['colourless', 'brown'], ['pale pink', 'deep blue']]);
    const [cl, cr] = colours[0];
    eq = madeUp(tools, tools.int(1, 2), tools.int(1, 2));
    eq.dH = tools.chance(0.5) ? -tools.int(20, 120) : tools.int(20, 120);
    eq.colourNote = `${eq.r.map((s) => s.f).join(' and ')} ${eq.r.length > 1 ? 'are' : 'is'} ${cl}; ${eq.p.map((s) => s.f).join(' and ')} ${eq.p.length > 1 ? 'are' : 'is'} ${cr}.`;
    eq.colours = { right: `the mixture becomes more ${cr}`, left: `the ${cr} colour fades` };
  }
  const change = tools.pick(['increase', 'decrease']);
  const favoured = change === 'increase' ? 'endothermic' : 'exothermic';
  const dir = thermoOf(eq, 'right') === favoured ? 'right' : 'left';
  const fwdExo = dHSign(eq) < 0;
  const fwd = fwdExo ? 'exothermic' : 'endothermic';
  const obs = eq.colours[dir];
  const action = change === 'increase' ? 'heated' : 'cooled in ice';
  const kcEffect = dir === 'right' ? 'up' : 'down';
  const model = `When the mixture is ${action}, ${obs}, so the position of equilibrium shifts to the ${dir}. ${change === 'increase' ? 'Increasing' : 'Decreasing'} the temperature favours the ${favoured} direction (to oppose the change), so the ${dir === 'right' ? 'forward' : 'backward'} reaction is ${favoured} and the forward reaction is ${fwd}.`;
  const steps = [
    mcq('Use the observation: which way has the position of equilibrium shifted?', dirOptions(dir, {
      [other(dir)]: `The observation (${obs}) shows the species on the ${dir} have increased.`,
      none: 'The colour changes, so the position of equilibrium has shifted.',
    }), `${obs.charAt(0).toUpperCase()}${obs.slice(1)}: the ${dir}-hand species increase.`),
    mcq(`${change === 'increase' ? 'Increasing' : 'Decreasing'} the temperature favours which direction?`, [
      opt('The endothermic direction', favoured === 'endothermic', favoured === 'endothermic' ? '' : 'Heating favours the direction that takes in heat: the endothermic direction.'),
      opt('The exothermic direction', favoured === 'exothermic', favoured === 'exothermic' ? '' : 'Cooling favours the direction that releases heat: the exothermic direction.'),
      opt('Neither: temperature only changes the rate', false, 'Temperature changes both the rate and the position of equilibrium (and Kc).'),
    ], `${change === 'increase' ? 'Heating' : 'Cooling'} favours the ${favoured} direction.`),
    mcq('So the forward reaction is…', [
      opt('Exothermic (ΔH negative)', fwdExo, fwdExo ? '' : `The ${favoured} direction is to the ${dir}, so the forward reaction is endothermic.`),
      opt('Endothermic (ΔH positive)', !fwdExo, !fwdExo ? '' : `The ${favoured} direction is to the ${dir}${dir === 'left' ? ' (the backward reaction)' : ''}, so the forward reaction is exothermic.`),
    ], `The ${favoured} direction is to the ${dir}, so forward is ${fwd}.`),
    kcStep(kcEffect, {
      same: 'Temperature is the one change that alters Kc.',
      [kcEffect === 'up' ? 'down' : 'up']: `The position shifts ${dir}, so Kc ${kcEffect === 'up' ? 'increases' : 'decreases'}.`,
    }),
    {
      kind: 'write',
      prompt: 'Use the observation to deduce whether the forward reaction is exothermic or endothermic. Explain your answer.',
      points: [
        { ...directionPoint(dir), label: `Uses the observation to say the position of equilibrium shifts to the ${dir}`, test: (t) => /equilibri/.test(t) && detectDirection(t) === dir },
        {
          label: `Says ${change === 'increase' ? 'increasing' : 'decreasing'} the temperature favours the ${favoured} direction`,
          test: (t) => new RegExp(`${favoured} (direction|reaction|way)`).test(t),
          miss: `Apply the principle: ${change === 'increase' ? 'heating' : 'cooling'} favours the ${favoured} direction.`,
        },
        {
          label: `Concludes that the forward reaction is ${fwd}`,
          test: (t) => new RegExp(`(forward|reaction is|δh is|reaction must be|so it is|is) ${fwd}|${fwd}.{0,20}forward|(δh|enthalpy change).{0,20}${fwdExo ? 'negative' : 'positive'}`).test(t) && !new RegExp(`forward (reaction )?(is|must be) ${fwdExo ? 'endothermic' : 'exothermic'}`).test(t),
          miss: `Finish with the conclusion: the forward reaction is ${fwd}.`,
        },
      ],
      warnings: [
        { test: (t) => /(endo|exo)thermic side/.test(t), message: 'Write "endothermic direction", not "endothermic side".' },
        { test: SYSTEM_ONLY, message: 'Say "the position of equilibrium", not "the system".' },
        { test: (t) => !/(colour|blue|pink|brown|purple|orange|yellow|green|red|paler|darker|fade|deep)/.test(t), message: 'Use the observation given in the question: refer to the colour change.' },
      ],
      model,
    },
  ];
  return {
    sig: `${eq.id}|col|${change}|${eq.dH > 0 ? 1 : 0}`,
    eq: { ...eq, hideDH: true },
    scenario: [
      ...(eq.colourNote ? [eq.colourNote] : []),
      `The equilibrium mixture is ${action}. Observation: ${obs}.`,
    ],
    change: null,
    question: 'Use the observation to deduce the sign of ΔH for the forward reaction.',
    steps,
  };
}

/* ------------------------------------------------------------------ */
/* Templates, codes, history                                           */
/* ------------------------------------------------------------------ */

const T = [
  { id: 'temp', mode: 'temperature', title: 'Change in temperature', build: buildTemperature },
  { id: 'pres', mode: 'pressure', title: 'Change in pressure', build: buildPressure },
  { id: 'conc', mode: 'concentration', title: 'Change in concentration', build: buildConcentration },
  { id: 'cat', mode: 'concentration', title: 'Adding a catalyst', build: buildCatalyst },
  { id: 'data-t', mode: 'data', title: 'Use the data: yield and temperature', build: buildDataYieldT },
  { id: 'data-p', mode: 'data', title: 'Use the data: yield and pressure', build: buildDataYieldP },
  { id: 'data-kc', mode: 'data', title: 'Use the data: Kc and temperature', build: buildDataKc },
  { id: 'data-col', mode: 'data', title: 'Use the observation: colour change', build: buildDataColour },
];

export const TEMPLATES = T;
export const EQUILIBRIA_COUNT = EQ.length;
export const MODES = ['temperature', 'pressure', 'concentration', 'data'];

export function templatesFor(mode) {
  return mode === 'mixed' ? T : T.filter((x) => x.mode === mode);
}

export function buildProblem(templateId, seed) {
  const tpl = T.find((x) => x.id === templateId);
  if (!tpl) return null;
  const tools = makeTools(mulberry32(seed));
  const p = tpl.build(tools);
  const eq = p.eq;
  return {
    ...p,
    equation: eq.hidden ? null : equationStr(eq),
    dHText: eq.hideDH ? null : dHText(eq),
    templateId: tpl.id,
    mode: tpl.mode,
    title: tpl.title,
    seed,
    code: `${tpl.id}.${(seed >>> 0).toString(36)}`,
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

const HISTORY_KEY = 'chempanion_lechatelier_history_v1';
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

/** Next problem for a mode: rotate templates and avoid exact repeats. */
export function nextProblem(mode, history = loadHistory()) {
  const pool = templatesFor(mode);
  const avoid = Math.min(pool.length - 1, mode === 'mixed' ? 4 : 1);
  const recent = avoid > 0 ? history.recentTemplates.slice(-avoid) : [];
  const fresh = pool.filter((x) => !recent.includes(x.id));
  const candidates = fresh.length ? fresh : pool;
  const tpl = candidates[Math.floor(Math.random() * candidates.length)];
  let problem = null;
  for (let i = 0; i < 40; i++) {
    problem = buildProblem(tpl.id, randomSeed());
    if (!history.sigs.includes(problem.signature)) break;
  }
  const updated = { sigs: [...history.sigs, problem.signature], recentTemplates: [...history.recentTemplates, tpl.id] };
  saveHistory(updated);
  return { problem, history: updated };
}
