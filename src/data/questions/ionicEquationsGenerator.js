// Randomised question engine for the Ionic Equations applet.
//
// Every question is a template + a numeric seed, so a question code such as
// "ppt.k3f9a2" always rebuilds the identical pair of reagents, palette and
// answer. Reagent pairs are not stored as a fixed list of questions: they are
// enumerated from ion and salt tables (solubility rules, reactivity series,
// halogen order), so the pool runs to several hundred distinct reactions.
//
// The student builds the net ionic equation from a palette of species. The
// palette deliberately contains the traps examiners keep reporting:
//   - spectator ions (e.g. Na⁺, NO₃⁻, K⁺) and whole soluble compounds
//   - wrong precipitate formulae (AgCl₂, PbI, FeOH₃ ...)
//   - strong acids written as molecules, weak acids written as H⁺
//   - insoluble solids split into ions, H₂CO₃ instead of CO₂ + H₂O
//   - single atoms in place of diatomic molecules (Cl, H), electrons left in
// and the checker reports unbalanced charge and missing / wrong state symbols.

/* ------------------------------------------------------------------ */
/* Seeded RNG                                                          */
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

const gcd = (a, b) => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/* ------------------------------------------------------------------ */
/* Formula display + atom counting                                     */
/* ------------------------------------------------------------------ */

const SUB = '₀₁₂₃₄₅₆₇₈₉';
const SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };

const subscriptify = (ascii) => ascii.replace(/\d/g, (d) => SUB[Number(d)]);

export const chargeLabel = (charge) => {
  if (!charge) return '';
  const sign = charge > 0 ? '⁺' : '⁻';
  const n = Math.abs(charge);
  return n === 1 ? sign : `${SUP[n]}${sign}`;
};

export const signedCharge = (c) => (c === 0 ? '0' : c > 0 ? `+${c}` : `−${Math.abs(c)}`);

/** Count atoms in an ASCII formula such as "Al2(SO4)3" or "CH3COOH". */
export function countAtoms(ascii) {
  let i = 0;
  const readGroup = () => {
    const counts = {};
    const add = (el, n) => { counts[el] = (counts[el] || 0) + n; };
    while (i < ascii.length) {
      const ch = ascii[i];
      if (ch === '(') {
        i++;
        const inner = readGroup();
        i++; // skip ')'
        let num = '';
        while (i < ascii.length && /\d/.test(ascii[i])) num += ascii[i++];
        const mult = num ? Number(num) : 1;
        Object.entries(inner).forEach(([el, n]) => add(el, n * mult));
      } else if (ch === ')') {
        return counts;
      } else if (/[A-Z]/.test(ch)) {
        let el = ch;
        i++;
        while (i < ascii.length && /[a-z]/.test(ascii[i])) el += ascii[i++];
        let num = '';
        while (i < ascii.length && /\d/.test(ascii[i])) num += ascii[i++];
        add(el, num ? Number(num) : 1);
      } else {
        i++;
      }
    }
    return counts;
  };
  return readGroup();
}

const STATE_BY_KIND = {
  ion: ['aq'],
  ppt: ['s'],
  solid: ['s'],
  metal: ['s'],
  water: ['l'],
  gas: ['g'],
  halogen: ['aq'],
  molecule: ['aq'],
  electron: [],
};

/** Build a palette species. */
function sp(id, ascii, charge, kind, extra = {}) {
  return {
    id,
    ascii,
    charge,
    kind,
    f: ascii === 'e' ? 'e⁻' : `${subscriptify(ascii)}${chargeLabel(charge)}`,
    atoms: ascii === 'e' ? {} : countAtoms(ascii),
    states: extra.states || STATE_BY_KIND[kind] || ['aq'],
    ...extra,
  };
}

/* ------------------------------------------------------------------ */
/* Ion + salt tables                                                   */
/* ------------------------------------------------------------------ */

// key: [ascii, charge, name, polyatomic?]
const IONS = {
  'Na+': ['Na', 1, 'sodium'],
  'K+': ['K', 1, 'potassium'],
  'NH4+': ['NH4', 1, 'ammonium', true],
  'H+': ['H', 1, 'hydrogen'],
  'Ag+': ['Ag', 1, 'silver'],
  'Ba2+': ['Ba', 2, 'barium'],
  'Ca2+': ['Ca', 2, 'calcium'],
  'Sr2+': ['Sr', 2, 'strontium'],
  'Mg2+': ['Mg', 2, 'magnesium'],
  'Pb2+': ['Pb', 2, 'lead(II)'],
  'Cu2+': ['Cu', 2, 'copper(II)'],
  'Fe2+': ['Fe', 2, 'iron(II)'],
  'Fe3+': ['Fe', 3, 'iron(III)'],
  'Zn2+': ['Zn', 2, 'zinc'],
  'Al3+': ['Al', 3, 'aluminium'],
  'Cr3+': ['Cr', 3, 'chromium(III)'],
  'Cl-': ['Cl', -1, 'chloride'],
  'Br-': ['Br', -1, 'bromide'],
  'I-': ['I', -1, 'iodide'],
  'NO3-': ['NO3', -1, 'nitrate', true],
  'SO42-': ['SO4', -2, 'sulfate', true],
  'CO32-': ['CO3', -2, 'carbonate', true],
  'OH-': ['OH', -1, 'hydroxide', true],
  'HCO3-': ['HCO3', -1, 'hydrogencarbonate', true],
  'CH3COO-': ['CH3COO', -1, 'ethanoate'],
};

const ionSp = (key, extra) => sp(key, IONS[key][0], IONS[key][1], 'ion', extra);

/** ASCII formula of the neutral compound made from a cation and an anion. */
function compoundAscii(cat, an) {
  const [ca, cc, , cPoly] = IONS[cat];
  const [aa, ac, , aPoly] = IONS[an];
  const p = cc;
  const q = -ac;
  const g = gcd(p, q);
  const nc = q / g;
  const na = p / g;
  const part = (ascii, n, poly) => (n === 1 ? ascii : poly ? `(${ascii})${n}` : `${ascii}${n}`);
  return { ascii: `${part(ca, nc, cPoly)}${part(aa, na, aPoly)}`, nc, na };
}

const ACID_NAMES = { 'Cl-': 'hydrochloric acid', 'NO3-': 'nitric acid', 'SO42-': 'sulfuric acid' };

function saltName(cat, an) {
  if (cat === 'H+') return ACID_NAMES[an];
  return `${IONS[cat][2]} ${IONS[an][2]}`;
}

/* Precipitates (insoluble combinations used in questions) and their colours. */
const PPT = {
  'Ag+': { 'Cl-': 'white', 'Br-': 'cream', 'I-': 'yellow' },
  'Pb2+': { 'Cl-': 'white', 'Br-': 'white', 'I-': 'yellow', 'SO42-': 'white' },
  'Ba2+': { 'SO42-': 'white', 'CO32-': 'white' },
  'Sr2+': { 'SO42-': 'white', 'CO32-': 'white' },
  'Ca2+': { 'CO32-': 'white' },
  'Mg2+': { 'OH-': 'white' },
  'Cu2+': { 'OH-': 'blue' },
  'Fe2+': { 'OH-': 'green' },
  'Fe3+': { 'OH-': 'orange-brown' },
  'Zn2+': { 'OH-': 'white' },
  'Al3+': { 'OH-': 'white' },
  'Cr3+': { 'OH-': 'grey-green' },
};

// Combinations that are sparingly soluble or give messy products at this
// level: never allowed as the "other" pair when two solutions are mixed.
const AVOID = {
  'Ag+': ['SO42-', 'CO32-', 'OH-'],
  'Pb2+': ['CO32-', 'OH-'],
  'Sr2+': ['OH-'],
  'Ca2+': ['SO42-', 'OH-'],
  'Mg2+': ['CO32-'],
  'Cu2+': ['CO32-'],
  'Fe2+': ['CO32-'],
  'Fe3+': ['CO32-'],
  'Zn2+': ['CO32-'],
  'Al3+': ['CO32-'],
  'Cr3+': ['CO32-'],
};

function pairReaction(cat, an) {
  if (PPT[cat]?.[an]) return 'ppt';
  if (cat === 'H+' && ['CO32-', 'OH-', 'HCO3-'].includes(an)) return 'acid';
  if (cat === 'NH4+' && an === 'OH-') return 'gas';
  if (AVOID[cat]?.includes(an)) return 'avoid';
  return null;
}

const SOLUTION_SALTS = [
  ['Na+', 'Cl-'], ['Na+', 'Br-'], ['Na+', 'I-'], ['Na+', 'SO42-'], ['Na+', 'CO32-'], ['Na+', 'OH-'], ['Na+', 'NO3-'],
  ['K+', 'Cl-'], ['K+', 'Br-'], ['K+', 'I-'], ['K+', 'SO42-'], ['K+', 'CO32-'], ['K+', 'OH-'], ['K+', 'NO3-'],
  ['NH4+', 'Cl-'], ['NH4+', 'SO42-'], ['NH4+', 'NO3-'],
  ['H+', 'Cl-'], ['H+', 'SO42-'], ['H+', 'NO3-'],
  ['Ag+', 'NO3-'],
  ['Pb2+', 'NO3-'],
  ['Ba2+', 'Cl-'], ['Ba2+', 'NO3-'],
  ['Sr2+', 'Cl-'], ['Sr2+', 'NO3-'],
  ['Ca2+', 'Cl-'], ['Ca2+', 'NO3-'],
  ['Mg2+', 'Cl-'], ['Mg2+', 'SO42-'], ['Mg2+', 'NO3-'],
  ['Cu2+', 'SO42-'], ['Cu2+', 'Cl-'], ['Cu2+', 'NO3-'],
  ['Fe2+', 'SO42-'], ['Fe2+', 'Cl-'],
  ['Fe3+', 'Cl-'], ['Fe3+', 'NO3-'], ['Fe3+', 'SO42-'],
  ['Zn2+', 'SO42-'], ['Zn2+', 'Cl-'], ['Zn2+', 'NO3-'],
  ['Al3+', 'SO42-'], ['Al3+', 'Cl-'], ['Al3+', 'NO3-'],
  ['Cr3+', 'Cl-'], ['Cr3+', 'NO3-'], ['Cr3+', 'SO42-'],
];

// Every unordered pair of solutions where exactly one cross-combination
// precipitates (and the other is an innocent spectator pair), plus pairs where
// nothing happens at all.
const PPT_POOL = [];
const NO_PPT_POOL = [];
for (let i = 0; i < SOLUTION_SALTS.length; i++) {
  for (let j = i + 1; j < SOLUTION_SALTS.length; j++) {
    const [c1, a1] = SOLUTION_SALTS[i];
    const [c2, a2] = SOLUTION_SALTS[j];
    if (c1 === c2 || a1 === a2) continue;
    const r1 = pairReaction(c1, a2);
    const r2 = pairReaction(c2, a1);
    if (r1 === 'ppt' && r2 === null) PPT_POOL.push({ cSalt: i, aSalt: j });
    else if (r2 === 'ppt' && r1 === null) PPT_POOL.push({ cSalt: j, aSalt: i });
    else if (r1 === null && r2 === null && c1 !== 'H+' && c2 !== 'H+') NO_PPT_POOL.push({ s1: i, s2: j });
  }
}

const POLY_ANIONS = ['NO3-', 'SO42-', 'CO32-', 'OH-', 'HCO3-'];
const isHydroxideSource = (salt) => salt[1] === 'OH-';

function reagentPhrase(salt, start) {
  const [cat, an] = salt;
  const name = saltName(cat, an);
  if (cat === 'H+') return `${start ? 'Dilute' : 'dilute'} ${name}`;
  return `${start ? 'Aqueous' : 'aqueous'} ${name}`;
}

/* ------------------------------------------------------------------ */
/* Messages                                                            */
/* ------------------------------------------------------------------ */

const spectatorMsg = (f) => `${f} is a spectator ion: it is in solution before and after mixing and takes no part in the reaction, so it is left out of an ionic equation.`;
const solubleCompoundMsg = (f) => `${f} is a soluble ionic compound, so in solution it exists as separate ions. An ionic equation shows only the ions that actually react, not whole compounds.`;
const strongAcidMsg = (f) => `${f} is a strong acid: it is fully ionised in water, so write it as H⁺(aq). Its anion is a spectator.`;
const insolubleSplitMsg = (f, solid) => `${f} should not be written as a separate ion here: ${solid} is an insoluble solid, so it is written in full with (s).`;
const electronMsg = 'Electrons appear in half-equations only. In the overall ionic equation the electrons lost and gained cancel, so none are left.';

/* ------------------------------------------------------------------ */
/* Template builders                                                   */
/* ------------------------------------------------------------------ */

const OBS_NONE = 'No visible change.';
const PPT_COLOURS = ['white', 'cream', 'yellow', 'blue', 'green', 'orange-brown', 'grey-green'];
const pptObs = (c) => `${/^[aeiou]/.test(c) ? 'An' : 'A'} ${c} precipitate forms.`;

function finishObs(t, correct, distractorPool) {
  const others = t.shuffle([...new Set(distractorPool.filter((d) => d !== correct))]).slice(0, 3);
  return { options: t.shuffle([correct, ...others]), answer: correct };
}

/* ---------- Precipitation ---------- */

function buildPpt(t) {
  const none = t.chance(0.1);
  if (none) {
    const pair = t.pick(NO_PPT_POOL);
    const order = t.chance(0.5);
    const s1 = SOLUTION_SALTS[order ? pair.s1 : pair.s2];
    const s2 = SOLUTION_SALTS[order ? pair.s2 : pair.s1];
    const species = [];
    const seen = new Set();
    [s1[0], s1[1], s2[0], s2[1]].forEach((k) => {
      if (!seen.has(k)) { seen.add(k); species.push(ionSp(k, { msg: spectatorMsg(sp(k, IONS[k][0], IONS[k][1], 'ion').f) })); }
    });
    // A tempting but wrong "precipitate" formed from the cross pair.
    const fake = compoundAscii(s1[0], s2[1]);
    species.push(sp('fake-ppt', fake.ascii, 0, 'ppt', { msg: `${subscriptify(fake.ascii)} is soluble, so no precipitate forms. Check the solubility rules: all nitrates and all sodium, potassium and ammonium compounds are soluble.` }));
    const names = [s1[0], s1[1], s2[0], s2[1]].map((k) => IONS[k][0] + chargeLabel(IONS[k][1]));
    return {
      sig: `none:${pair.s1}-${pair.s2}:${order ? 1 : 0}`,
      scenario: [`${reagentPhrase(s1, true)} is added to ${reagentPhrase(s2, false)}.`],
      noReaction: true,
      species: t.shuffle(species),
      observation: finishObs(t, OBS_NONE, PPT_COLOURS.map(pptObs).concat(['Effervescence (fizzing) is seen.'])),
      noReactionHint: 'Work out which new pairs of ions could meet. Neither combination is insoluble, so no precipitate forms.',
      reactHint: '',
      solution: [
        `Ions present: ${names.join(', ')}.`,
        'Check each new cation–anion combination against the solubility rules. Both are soluble, so every ion stays in solution.',
        'No precipitate, gas or water forms: there is no reaction and no ionic equation to write.',
      ],
      formulas: [`${saltName(...s1)}: ${subscriptify(compoundAscii(...s1).ascii)}`, `${saltName(...s2)}: ${subscriptify(compoundAscii(...s2).ascii)}`],
      level: 'AS',
    };
  }

  const entry = t.pick(PPT_POOL);
  const cs = SOLUTION_SALTS[entry.cSalt];
  const as = SOLUTION_SALTS[entry.aSalt];
  const cat = cs[0];
  const an = as[1];
  const colour = PPT[cat][an];
  const { ascii: pptAscii, nc, na } = compoundAscii(cat, an);
  const catSp = ionSp(cat);
  const anSp = ionSp(an);
  const ppt = sp('ppt', pptAscii, 0, 'ppt');
  const species = [catSp, anSp, ppt];

  // Spectators (the counter-ions).
  const specKeys = [as[0], cs[1]];
  specKeys.forEach((k) => species.push(ionSp(k, { msg: spectatorMsg(sp(k, IONS[k][0], IONS[k][1], 'ion').f) })));

  // Whole soluble compounds.
  const comp = [cs, as].map((s) => compoundAscii(s[0], s[1]).ascii);
  const prodSalt = compoundAscii(as[0], cs[1]).ascii;
  const compounds = t.shuffle([...comp, prodSalt]).slice(0, 2);
  compounds.forEach((c, i) => species.push(sp(`comp${i}`, c, 0, 'molecule', {
    msg: c === comp[0] && cs[0] === 'H+' ? strongAcidMsg(subscriptify(c)) : c === comp[1] && as[0] === 'H+' ? strongAcidMsg(subscriptify(c)) : solubleCompoundMsg(subscriptify(c)),
  })));

  // Wrong precipitate formulae.
  const [ca] = IONS[cat];
  const [aa, , , aPoly] = IONS[an];
  const ppF = subscriptify(pptAscii);
  const wrong = [];
  const isHalide = ['Cl-', 'Br-', 'I-'].includes(an);
  if (nc === 1 && na === 1) {
    wrong.push({ ascii: aPoly ? `${ca}(${aa})2` : `${ca}${aa}2`, msg: isHalide ? `${subscriptify(`${ca}${aa}2`)} is a very common error. The ${IONS[an][2]} ion is ${anSp.f}: a single atom with a 1− charge (${subscriptify(`${aa}2`)} is the element). ${catSp.f} and ${anSp.f} combine 1 : 1 to give ${ppF}.` : `Charges must cancel: ${catSp.f} and ${anSp.f} have equal and opposite charges, so they combine 1 : 1 to give ${ppF}.` });
    wrong.push({ ascii: `${ca}2${aPoly ? `(${aa})` : aa}`, msg: `Charges must cancel: ${catSp.f} and ${anSp.f} combine 1 : 1 to give ${ppF}.` });
  } else {
    wrong.push({ ascii: `${ca}${aa}`, msg: `Charges must cancel: ${catSp.f} needs ${na} × ${anSp.f} to make a neutral compound, giving ${ppF}.` });
    if (aPoly && na > 1) {
      wrong.push({ ascii: `${ca}${aa}${na}`, msg: `Brackets matter: ${ppF} contains ${na} whole ${anSp.f} groups. Without brackets the subscript only multiplies the last atom.` });
    } else {
      wrong.push({ ascii: `${ca}${na}${aa}`, msg: `The ratio is the wrong way round: ${catSp.f} needs ${na} × ${anSp.f}, giving ${ppF}.` });
    }
  }
  wrong.forEach((w, i) => species.push(sp(`wrong${i}`, w.ascii, 0, 'ppt', { msg: w.msg })));

  // Iron charge trap.
  if (cat === 'Fe3+' || cat === 'Fe2+') {
    const other = cat === 'Fe3+' ? 'Fe2+' : 'Fe3+';
    species.push(ionSp(other, { msg: `The salt is ${IONS[cat][2]}, so the ion is ${catSp.f}, not ${sp(other, 'Fe', IONS[other][1], 'ion').f}. The Roman numeral gives the charge.` }));
  }
  if (t.chance(0.5)) species.push(sp('h2o', 'H2O', 0, 'water', { msg: 'No water is formed in a precipitation reaction: only the two ions that make the solid react.' }));

  const hydroxide = isHydroxideSource(as);
  const order = hydroxide ? 1 : t.chance(0.5) ? 1 : 0;
  const scenario = hydroxide
    ? `A few drops of ${reagentPhrase(as, false)} are added to ${reagentPhrase(cs, false)}.`
    : order
      ? `${reagentPhrase(as, true)} is added to ${reagentPhrase(cs, false)}.`
      : `${reagentPhrase(cs, true)} is added to ${reagentPhrase(as, false)}.`;

  const eqLeft = [{ id: catSp.id, coef: nc }, { id: anSp.id, coef: na }];
  const eqRight = [{ id: 'ppt', coef: 1 }];
  const specF = specKeys.map((k) => ionSp(k).f);
  const level = cat === 'Cr3+' ? 'A2' : 'AS';

  return {
    sig: `ppt:${entry.cSalt}-${entry.aSalt}:${order}`,
    scenario: [scenario],
    noReaction: false,
    species: t.shuffle(species),
    equation: { left: eqLeft, right: eqRight },
    observation: finishObs(t, pptObs(colour), PPT_COLOURS.map(pptObs).concat([OBS_NONE, 'Effervescence (fizzing) is seen.'])),
    reactHint: 'Look at the two new cation–anion pairs that could form. One of them is insoluble.',
    solution: [
      `Ions present: ${ionSp(cs[0]).f} and ${ionSp(cs[1]).f} from ${saltName(...cs)}; ${ionSp(as[0]).f} and ${ionSp(as[1]).f} from ${saltName(...as)}.`,
      `${catSp.f} and ${anSp.f} form an insoluble ${colour} precipitate of ${ppF}.`,
      `${specF.join(' and ')} stay dissolved before and after: they are spectator ions, so leave them out.`,
      nc === 1 && na === 1
        ? `Charges ${signedCharge(IONS[cat][1])} and ${signedCharge(IONS[an][1])} cancel 1 : 1.`
        : `Balance charge: ${nc > 1 ? `${nc} × ` : ''}${catSp.f} (${signedCharge(IONS[cat][1] * nc)}) and ${na > 1 ? `${na} × ` : ''}${anSp.f} (${signedCharge(IONS[an][1] * na)}) give a neutral solid.`,
      'States: ions in solution are (aq); the precipitate is (s).',
    ],
    formulas: [`${saltName(...cs)}: ${subscriptify(compoundAscii(...cs).ascii)}`, `${saltName(...as)}: ${subscriptify(compoundAscii(...as).ascii)}`],
    level,
  };
}

/* ---------- Acids: shared helpers ---------- */

const STRONG_ACIDS = ['Cl-', 'NO3-', 'SO42-'];
const ACID_CHOICES = ['Cl-', 'NO3-', 'SO42-', 'weak'];

function acidParts(acid, nH) {
  // Returns reactant/product terms + species for the acid side.
  if (acid === 'weak') {
    return {
      left: [{ id: 'ch3cooh', coef: nH }],
      right: [{ id: 'CH3COO-', coef: nH }],
      species: [
        sp('ch3cooh', 'CH3COOH', 0, 'molecule'),
        ionSp('CH3COO-'),
        ionSp('H+', { msg: 'Ethanoic acid is a weak acid: it is only slightly dissociated, so it is written as CH₃COOH(aq), not H⁺(aq). The ethanoate ion is a product.' }),
      ],
      name: 'aqueous ethanoic acid',
      cap: 'Aqueous ethanoic acid',
      specs: [],
      level: 'A2',
    };
  }
  const acidAscii = compoundAscii('H+', acid).ascii;
  return {
    left: [{ id: 'H+', coef: nH }],
    right: [],
    species: [
      ionSp('H+'),
      ionSp(acid, { msg: spectatorMsg(ionSp(acid).f) }),
      sp('acidmol', acidAscii, 0, 'molecule', { msg: strongAcidMsg(subscriptify(acidAscii)) }),
    ],
    name: `dilute ${ACID_NAMES[acid]}`,
    cap: `Dilute ${ACID_NAMES[acid]}`,
    specs: [acid],
    level: 'AS',
  };
}

const h2o = () => sp('h2o', 'H2O', 0, 'water');
const co2 = () => sp('co2', 'CO2', 0, 'gas');
const h2co3Trap = () => sp('h2co3', 'H2CO3', 0, 'molecule', { msg: 'Carbonic acid, H₂CO₃, is unstable and immediately breaks down. Write the products as CO₂(g) + H₂O(l).' });

/* ---------- Acid + alkali / carbonate solution ---------- */

const SOLUBLE_BASES = [
  { cat: 'Na+', an: 'OH-' }, { cat: 'K+', an: 'OH-' },
  { cat: 'Na+', an: 'CO32-' }, { cat: 'K+', an: 'CO32-' },
  { cat: 'Na+', an: 'HCO3-' }, { cat: 'K+', an: 'HCO3-' },
];
const NEUT_POOL = [];
ACID_CHOICES.forEach((acid) => SOLUBLE_BASES.forEach((b, bi) => NEUT_POOL.push({ acid, bi })));

const BASE_STOICH = {
  'OH-': { nH: 1, water: 1, co2: 0 },
  'CO32-': { nH: 2, water: 1, co2: 1 },
  'HCO3-': { nH: 1, water: 1, co2: 1 },
};

function buildNeut(t) {
  const entry = t.pick(NEUT_POOL);
  const base = SOLUBLE_BASES[entry.bi];
  const st = BASE_STOICH[base.an];
  const a = acidParts(entry.acid, st.nH);
  const baseSp = ionSp(base.an);
  const species = [...a.species, baseSp, h2o()];
  const right = [...a.right];
  if (st.co2) { species.push(co2()); right.unshift({ id: 'co2', coef: 1 }); }
  right.push({ id: 'h2o', coef: st.water });
  species.push(ionSp(base.cat, { msg: spectatorMsg(ionSp(base.cat).f) }));
  const baseAscii = compoundAscii(base.cat, base.an).ascii;
  species.push(sp('basecomp', baseAscii, 0, 'molecule', { msg: solubleCompoundMsg(subscriptify(baseAscii)) }));
  if (st.co2) species.push(h2co3Trap());
  if (entry.acid !== 'weak' && t.chance(0.6)) {
    const salt = compoundAscii(base.cat, entry.acid).ascii;
    species.push(sp('saltprod', salt, 0, 'molecule', { msg: `${subscriptify(salt)} stays dissolved as separate ions. Its ions are spectators, so it does not appear in the ionic equation.` }));
  }
  if (base.an !== 'OH-') species.push(ionSp('OH-', { msg: 'There are no hydroxide ions in this mixture: the base is a carbonate or hydrogencarbonate.' }));

  const baseName = `aqueous ${saltName(base.cat, base.an)}`;
  const scenario = `${a.cap} is added to ${baseName}.`;
  const obs = st.co2 ? 'Effervescence (fizzing) as a colourless gas is given off.' : 'No visible change, but the mixture warms up.';
  const acidF = entry.acid === 'weak' ? 'CH₃COOH' : 'H⁺';
  const specs = [base.cat, ...a.specs].map((k) => ionSp(k).f);

  return {
    sig: `neut:${entry.acid}:${entry.bi}`,
    scenario: [scenario],
    noReaction: false,
    species: t.shuffle(species),
    equation: { left: [...a.left, { id: base.an, coef: 1 }], right },
    observation: finishObs(t, obs, ['Effervescence (fizzing) as a colourless gas is given off.', 'No visible change, but the mixture warms up.', 'A white precipitate forms.', 'A brown gas is given off.', 'The solution turns blue.']),
    reactHint: 'An acid always reacts with a hydroxide, carbonate or hydrogencarbonate.',
    solution: [
      entry.acid === 'weak'
        ? 'Ethanoic acid is a weak acid, so it is written as CH₃COOH(aq) molecules and becomes CH₃COO⁻(aq).'
        : `${ACID_NAMES[entry.acid]} is a strong acid: it provides H⁺(aq).`,
      `${saltName(base.cat, base.an)} provides ${baseSp.f}(aq).`,
      `Spectator ions: ${specs.join(', ')}. Leave them out.`,
      st.co2
        ? `${acidF} reacts with ${baseSp.f} to give CO₂(g) and H₂O(l) (not H₂CO₃). ${st.nH === 2 ? `Two ${acidF} are needed to balance the 2− charge.` : ''}`
        : `${acidF} reacts with OH⁻ to form water.`,
    ],
    formulas: [entry.acid === 'weak' ? 'ethanoic acid: CH₃COOH' : `${ACID_NAMES[entry.acid]}: ${subscriptify(compoundAscii('H+', entry.acid).ascii)}`, `${saltName(base.cat, base.an)}: ${subscriptify(baseAscii)}`],
    level: a.level,
  };
}

/* ---------- Acid + insoluble base / carbonate ---------- */

const SOLIDS = [
  { ascii: 'CuO', metal: 'Cu2+', name: 'copper(II) oxide', type: 'oxide', colour: 'black', split: ['O', -2] },
  { ascii: 'MgO', metal: 'Mg2+', name: 'magnesium oxide', type: 'oxide', colour: 'white', split: ['O', -2] },
  { ascii: 'ZnO', metal: 'Zn2+', name: 'zinc oxide', type: 'oxide', colour: 'white', split: ['O', -2] },
  { ascii: 'Mg(OH)2', metal: 'Mg2+', name: 'magnesium hydroxide', type: 'hydroxide', colour: 'white', split: ['OH', -1] },
  { ascii: 'Cu(OH)2', metal: 'Cu2+', name: 'copper(II) hydroxide', type: 'hydroxide', colour: 'blue', split: ['OH', -1] },
  { ascii: 'CaCO3', metal: 'Ca2+', name: 'calcium carbonate', type: 'carbonate', colour: 'white', split: ['CO3', -2], noSulfuric: true },
  { ascii: 'MgCO3', metal: 'Mg2+', name: 'magnesium carbonate', type: 'carbonate', colour: 'white', split: ['CO3', -2] },
  { ascii: 'ZnCO3', metal: 'Zn2+', name: 'zinc carbonate', type: 'carbonate', colour: 'white', split: ['CO3', -2] },
  { ascii: 'CuCO3', metal: 'Cu2+', name: 'copper(II) carbonate', type: 'carbonate', colour: 'green', split: ['CO3', -2] },
];
const SOLID_POOL = [];
ACID_CHOICES.forEach((acid) => SOLIDS.forEach((s, si) => {
  if (s.noSulfuric && acid === 'SO42-') return;
  SOLID_POOL.push({ acid, si });
}));

const SOLID_STOICH = {
  oxide: { water: 1, co2: 0 },
  hydroxide: { water: 2, co2: 0 },
  carbonate: { water: 1, co2: 1 },
};

const solutionColour = (ion) => (ion === 'Cu2+' ? 'blue' : ion === 'Fe2+' ? 'pale green' : ion === 'Fe3+' ? 'yellow-brown' : 'colourless');

function buildSolid(t) {
  const entry = t.pick(SOLID_POOL);
  const s = SOLIDS[entry.si];
  const st = SOLID_STOICH[s.type];
  const a = acidParts(entry.acid, 2);
  const solidSp = sp('solid', s.ascii, 0, 'solid');
  const metalSp = ionSp(s.metal);
  const species = [...a.species, solidSp, metalSp, h2o()];
  const right = [{ id: s.metal, coef: 1 }, ...a.right];
  if (st.co2) { species.push(co2()); right.push({ id: 'co2', coef: 1 }); species.push(h2co3Trap()); }
  right.push({ id: 'h2o', coef: st.water });
  const splitSp = sp('split', s.split[0], s.split[1], 'ion', { msg: insolubleSplitMsg(subscriptify(s.split[0]) + chargeLabel(s.split[1]), s.name) });
  species.push(splitSp);
  if (entry.acid !== 'weak') {
    const salt = compoundAscii(s.metal, entry.acid).ascii;
    species.push(sp('saltprod', salt, 0, 'molecule', { msg: `${subscriptify(salt)} is soluble: it is present as ${metalSp.f}(aq) and ${ionSp(entry.acid).f}(aq). Only ${metalSp.f} belongs in the ionic equation.` }));
  }

  const colour = solutionColour(s.metal);
  const obs = `${st.co2 ? 'Effervescence (fizzing); the' : 'The'} ${s.colour} solid dissolves, forming a ${colour} solution.`;
  const pool = [];
  ['black', 'white', 'green', 'blue'].forEach((sc) => ['blue', 'colourless'].forEach((c) => {
    pool.push(`Effervescence (fizzing); the ${sc} solid dissolves, forming a ${c} solution.`);
    pool.push(`The ${sc} solid dissolves, forming a ${c} solution.`);
  }));
  pool.push('A white precipitate forms.');
  const acidF = entry.acid === 'weak' ? 'CH₃COOH' : 'H⁺';

  return {
    sig: `solid:${entry.acid}:${entry.si}`,
    scenario: [`Solid ${s.name} is added to ${a.name}${s.type === 'oxide' ? ' and warmed' : ''}.`],
    noReaction: false,
    species: t.shuffle(species),
    equation: { left: [{ id: 'solid', coef: 1 }, ...a.left], right },
    observation: finishObs(t, obs, pool),
    reactHint: 'Insoluble bases and carbonates react with acids even though they are solids.',
    solution: [
      `${s.name} is insoluble, so it is written in full as ${subscriptify(s.ascii)}(s), not as ions.`,
      entry.acid === 'weak' ? 'Ethanoic acid is weak: write CH₃COOH(aq); it becomes CH₃COO⁻(aq).' : `${ACID_NAMES[entry.acid]} provides H⁺(aq); ${ionSp(entry.acid).f} is a spectator ion.`,
      `The solid dissolves to give ${metalSp.f}(aq)${st.co2 ? ', CO₂(g)' : ''} and water.`,
      `Two ${acidF} are needed to balance the 2+ charge of ${metalSp.f}${s.type === 'hydroxide' ? ', and they form two H₂O' : ''}.`,
    ],
    formulas: [entry.acid === 'weak' ? 'ethanoic acid: CH₃COOH' : `${ACID_NAMES[entry.acid]}: ${subscriptify(compoundAscii('H+', entry.acid).ascii)}`, `${s.name}: ${subscriptify(s.ascii)}`],
    level: a.level,
  };
}

/* ---------- Ammonium + hydroxide ---------- */

const AMMONIUM_POOL = [];
['Cl-', 'SO42-', 'NO3-'].forEach((an) => ['Na+', 'K+'].forEach((cat) => AMMONIUM_POOL.push({ an, cat })));

function buildAmmonium(t) {
  const e = t.pick(AMMONIUM_POOL);
  const salt = compoundAscii('NH4+', e.an).ascii;
  const species = [
    ionSp('NH4+'), ionSp('OH-'),
    sp('nh3', 'NH3', 0, 'gas', { states: ['g', 'aq'] }),
    h2o(),
    ionSp(e.cat, { msg: spectatorMsg(ionSp(e.cat).f) }),
    ionSp(e.an, { msg: spectatorMsg(ionSp(e.an).f) }),
    sp('nh4oh', 'NH4OH', 0, 'molecule', { msg: 'NH₄OH is not used: the products are ammonia gas, NH₃(g), and water.' }),
    sp('h2', 'H2', 0, 'gas', { msg: 'No hydrogen is produced. NH₄⁺ gives its H⁺ to OH⁻, forming NH₃ and H₂O.' }),
  ];
  if (t.chance(0.5)) species.push(sp('saltmol', salt, 0, 'molecule', { msg: solubleCompoundMsg(subscriptify(salt)) }));
  const first = t.chance(0.5);
  const ammName = `aqueous ${saltName('NH4+', e.an)}`;
  const hydName = `aqueous ${saltName(e.cat, 'OH-')}`;
  return {
    sig: `nh4:${e.an}:${e.cat}:${first ? 1 : 0}`,
    scenario: [first ? `Aqueous ${saltName('NH4+', e.an)} is warmed with ${hydName}.` : `Aqueous ${saltName(e.cat, 'OH-')} is added to ${ammName} and the mixture is warmed.`],
    noReaction: false,
    species: t.shuffle(species),
    equation: { left: [{ id: 'NH4+', coef: 1 }, { id: 'OH-', coef: 1 }], right: [{ id: 'nh3', coef: 1 }, { id: 'h2o', coef: 1 }] },
    observation: finishObs(t, 'A gas with a pungent smell is given off that turns damp red litmus paper blue.', [
      'A gas is given off that turns damp blue litmus paper red.',
      'Effervescence; the gas turns limewater milky.',
      'A white precipitate forms.',
      'A gas is given off that relights a glowing splint.',
      OBS_NONE,
    ]),
    reactHint: 'This is the test for the ammonium ion.',
    solution: [
      `${saltName('NH4+', e.an)} provides NH₄⁺(aq); ${saltName(e.cat, 'OH-')} provides OH⁻(aq).`,
      `${ionSp(e.cat).f} and ${ionSp(e.an).f} are spectator ions.`,
      'NH₄⁺ donates H⁺ to OH⁻: ammonia gas and water form. On warming, NH₃ is given off as a gas (NH₃(aq) is also accepted).',
    ],
    formulas: [`${saltName('NH4+', e.an)}: ${subscriptify(salt)}`, `${saltName(e.cat, 'OH-')}: ${subscriptify(compoundAscii(e.cat, 'OH-').ascii)}`],
    level: 'AS',
  };
}

/* ---------- Metal displacement ---------- */

const METALS = {
  Mg: { ion: 'Mg2+', cap: 'Magnesium ribbon is', deposit: 'a grey solid', rank: 1 },
  Al: { ion: 'Al3+', cap: 'Aluminium powder is', deposit: 'a grey solid', rank: 2 },
  Zn: { ion: 'Zn2+', cap: 'Zinc granules are', deposit: 'a grey solid', rank: 3 },
  Fe: { ion: 'Fe2+', cap: 'Iron filings are', deposit: 'a grey solid', rank: 4 },
  Pb: { ion: 'Pb2+', cap: 'A strip of lead is', deposit: 'a grey solid', rank: 5 },
  Cu: { ion: 'Cu2+', cap: 'A strip of copper is', deposit: 'a red-brown (pink) solid', rank: 6 },
  Ag: { ion: 'Ag+', cap: '', deposit: 'silvery-grey crystals', rank: 7 },
};
const DISPLACE_SOLUTIONS = [
  ['Cu2+', 'SO42-'], ['Cu2+', 'NO3-'], ['Ag+', 'NO3-'], ['Fe2+', 'SO42-'], ['Zn2+', 'SO42-'], ['Zn2+', 'NO3-'], ['Pb2+', 'NO3-'], ['Mg2+', 'SO42-'],
];
const METAL_POOL = [];
const METAL_NONE_POOL = [];
['Mg', 'Al', 'Zn', 'Fe', 'Cu'].forEach((m) => DISPLACE_SOLUTIONS.forEach((sol, si) => {
  const target = Object.keys(METALS).find((k) => METALS[k].ion === sol[0]);
  if (target === m) return;
  if (m === 'Fe' && target === 'Ag') return; // can give Fe³⁺: avoid
  if (METALS[m].rank < METALS[target].rank) METAL_POOL.push({ m, si });
  else METAL_NONE_POOL.push({ m, si });
}));

function solutionChange(start, end) {
  if (start === end) return start === 'colourless' ? 'the solution stays colourless' : `the solution stays ${start}`;
  if (start === 'colourless') return `the colourless solution turns ${end}`;
  if (end === 'colourless') return `the ${start} solution fades to colourless`;
  return `the ${start} solution turns ${end}`;
}

function depositSentence(dep) {
  const plural = dep.startsWith('silvery');
  const capDep = dep.startsWith('a ') ? `A ${dep.slice(2)}` : 'Silvery-grey crystals';
  return `${capDep} ${plural ? 'form' : 'forms'} on the metal`;
}

function buildMetal(t) {
  const none = t.chance(0.12);
  const e = t.pick(none ? METAL_NONE_POOL : METAL_POOL);
  const sol = DISPLACE_SOLUTIONS[e.si];
  const M = METALS[e.m];
  const targetKey = Object.keys(METALS).find((k) => METALS[k].ion === sol[0]);
  const solName = `aqueous ${saltName(sol[0], sol[1])}`;
  const scenario = `${M.cap} added to ${solName}.`;
  const metalSp = sp('metal', e.m, 0, 'metal');
  const metalIon = ionSp(M.ion);
  const xIon = ionSp(sol[0]);
  const xMetal = sp('xmetal', targetKey, 0, 'metal');
  const anSpec = ionSp(sol[1], { msg: spectatorMsg(ionSp(sol[1]).f) });
  const solAscii = compoundAscii(sol[0], sol[1]).ascii;

  const obsPool = [];
  Object.values(METALS).forEach((mm) => ['blue', 'pale green', 'colourless'].forEach((s1) => ['blue', 'pale green', 'colourless'].forEach((s2) => {
    obsPool.push(`${depositSentence(mm.deposit)} and ${solutionChange(s1, s2)}.`);
  })));
  obsPool.push('Effervescence (fizzing); the metal dissolves.', OBS_NONE);

  if (none) {
    const species = [metalSp, xIon, metalIon, xMetal, anSpec].map((s) => ({ ...s, msg: s.msg || `${e.m} is less reactive than ${targetKey}, so it cannot displace ${xIon.f} from solution.` }));
    return {
      sig: `metalnone:${e.m}:${e.si}`,
      scenario: [scenario],
      noReaction: true,
      species: t.shuffle(species),
      observation: finishObs(t, OBS_NONE, obsPool),
      noReactionHint: `Compare the reactivity of ${e.m} and ${targetKey}.`,
      solution: [
        `Reactivity order: Mg > Al > Zn > Fe > Pb > Cu > Ag.`,
        `${e.m} is less reactive than ${targetKey}, so it cannot reduce ${xIon.f}. There is no reaction and no equation.`,
      ],
      formulas: [`${saltName(sol[0], sol[1])}: ${subscriptify(solAscii)}`],
      level: 'AS',
    };
  }

  const m = IONS[M.ion][1];
  const n = IONS[sol[0]][1];
  const g = gcd(m, n);
  const cM = n / g;
  const cX = m / g;
  const species = [metalSp, metalIon, xIon, xMetal, anSpec];
  species.push(sp('solcomp', solAscii, 0, 'molecule', { msg: solubleCompoundMsg(subscriptify(solAscii)) }));
  const prodAscii = compoundAscii(M.ion, sol[1]).ascii;
  if (t.chance(0.5)) species.push(sp('prodcomp', prodAscii, 0, 'molecule', { msg: solubleCompoundMsg(subscriptify(prodAscii)) }));
  if (e.m === 'Fe') species.push(ionSp('Fe3+', { msg: 'Iron forms Fe²⁺ (iron(II)) when it displaces a less reactive metal from solution, so the product is Fe²⁺(aq).' }));
  if (t.chance(0.6)) species.push(sp('e', 'e', -1, 'electron', { msg: electronMsg }));

  const obs = `${depositSentence(METALS[targetKey].deposit)} and ${solutionChange(solutionColour(sol[0]), solutionColour(M.ion))}.`;
  return {
    sig: `metal:${e.m}:${e.si}`,
    scenario: [scenario],
    noReaction: false,
    species: t.shuffle(species),
    equation: { left: [{ id: 'metal', coef: cM }, { id: sol[0], coef: cX }], right: [{ id: M.ion, coef: cM }, { id: 'xmetal', coef: cX }] },
    observation: finishObs(t, obs, obsPool),
    reactHint: 'Compare the reactivity of the two metals.',
    solution: [
      `${e.m} is more reactive than ${targetKey}, so it displaces ${targetKey} from solution.`,
      `${e.m}(s) is oxidised to ${metalIon.f}(aq); ${xIon.f}(aq) is reduced to ${targetKey}(s). ${anSpec.f} is a spectator ion.`,
      cM === 1 && cX === 1
        ? 'Each atom loses and each ion gains the same number of electrons, so the ratio is 1 : 1.'
        : `Balance charge (electrons): ${cM} × ${metalIon.f} has the same total charge (${signedCharge(cM * m)}) as ${cX} × ${xIon.f} (${signedCharge(cX * n)}).`,
      'States: metals (s); ions (aq).',
    ],
    formulas: [`${saltName(sol[0], sol[1])}: ${subscriptify(solAscii)}`],
    level: 'AS',
  };
}

/* ---------- Halogen displacement ---------- */

const HALOGENS = {
  Cl: { cap: 'Chlorine water', ion: 'Cl-', rank: 1 },
  Br: { cap: 'Bromine water', ion: 'Br-', rank: 2 },
  I: { cap: 'Aqueous iodine', ion: 'I-', rank: 3 },
};
const HALIDE_SALTS = [['Na+', 'Cl-'], ['K+', 'Cl-'], ['Na+', 'Br-'], ['K+', 'Br-'], ['Na+', 'I-'], ['K+', 'I-']];
const HAL_POOL = [];
const HAL_NONE_POOL = [];
Object.keys(HALOGENS).forEach((x) => HALIDE_SALTS.forEach((s, si) => {
  const y = IONS[s[1]][0];
  if (x === y) return;
  if (HALOGENS[x].rank < HALOGENS[y].rank) HAL_POOL.push({ x, si });
  else HAL_NONE_POOL.push({ x, si });
}));
HAL_POOL.push({ x: 'Cl', fe: true }, { x: 'Cl', fe: true, cl: true });

function buildHalogen(t) {
  const none = t.chance(0.12);
  const e = t.pick(none ? HAL_NONE_POOL : HAL_POOL);
  const X = HALOGENS[e.x];
  const x2 = sp('x2', `${e.x}2`, 0, 'halogen');
  const xIon = ionSp(X.ion);
  const halPool = [
    'The solution turns from colourless to yellow-orange.',
    'The solution turns from colourless to brown.',
    'The solution turns purple.',
    'A white precipitate forms.',
    'The pale green solution turns yellow-brown.',
    'Effervescence (fizzing) is seen.',
    OBS_NONE,
  ];

  if (e.fe) {
    const feSalt = e.cl ? ['Fe2+', 'Cl-'] : ['Fe2+', 'SO42-'];
    const species = [
      x2, ionSp('Fe2+'), ionSp('Fe3+'), xIon,
      sp('clatom', 'Cl', 0, 'halogen', { msg: 'Chlorine exists as Cl₂ molecules. The single atom Cl is not a species you can write in an equation.' }),
      sp('e', 'e', -1, 'electron', { msg: electronMsg }),
    ];
    if (!e.cl) species.push(ionSp(feSalt[1], { msg: spectatorMsg(ionSp(feSalt[1]).f) }));
    return {
      sig: `hal:fe:${e.cl ? 'cl' : 'so4'}`,
      scenario: [`Chlorine water is added to aqueous ${saltName(...feSalt)}.`],
      noReaction: false,
      species: t.shuffle(species),
      equation: { left: [{ id: 'Fe2+', coef: 2 }, { id: 'x2', coef: 1 }], right: [{ id: 'Fe3+', coef: 2 }, { id: 'Cl-', coef: 2 }] },
      observation: finishObs(t, 'The pale green solution turns yellow-brown.', halPool),
      reactHint: 'Chlorine is a strong oxidising agent. What can iron(II) be oxidised to?',
      solution: [
        'Cl₂ oxidises Fe²⁺ to Fe³⁺ and is itself reduced to Cl⁻.',
        'Half-equations: Fe²⁺ → Fe³⁺ + e⁻ (×2) and Cl₂ + 2e⁻ → 2Cl⁻.',
        'Add them so the electrons cancel. Check charge: left 2 × (+2) = +4; right 2 × (+3) + 2 × (−1) = +4.',
        e.cl ? 'The chloride ions already in solution are not part of the reaction; only the 2Cl⁻ formed from Cl₂ appear.' : 'SO₄²⁻ is a spectator ion.',
      ],
      formulas: [`${saltName(...feSalt)}: ${subscriptify(compoundAscii(...feSalt).ascii)}`, 'chlorine water: Cl₂(aq)'],
      level: 'A2',
    };
  }

  const salt = HALIDE_SALTS[e.si];
  const yKey = salt[1];
  const yIon = ionSp(yKey);
  const yEl = IONS[yKey][0];
  const y2 = sp('y2', `${yEl}2`, 0, 'halogen');
  const catSpec = ionSp(salt[0], { msg: spectatorMsg(ionSp(salt[0]).f) });
  const saltAscii = compoundAscii(...salt).ascii;
  const scenario = `${X.cap} is added to aqueous ${saltName(...salt)}.`;

  if (none) {
    const species = [x2, yIon, xIon, y2, catSpec].map((s) => ({ ...s, msg: s.msg || `${e.x}₂ is a weaker oxidising agent than ${yEl}₂, so it cannot oxidise ${yIon.f}.` }));
    return {
      sig: `halnone:${e.x}:${e.si}`,
      scenario: [scenario],
      noReaction: true,
      species: t.shuffle(species),
      observation: finishObs(t, OBS_NONE, halPool),
      noReactionHint: 'Oxidising power decreases down Group 7. Is this halogen above or below the halide in the group?',
      solution: [
        'Oxidising power: Cl₂ > Br₂ > I₂.',
        `${e.x}₂ is below ${yEl} in Group 7, so it cannot displace ${yIon.f}. No reaction, so no equation.`,
      ],
      formulas: [`${saltName(...salt)}: ${subscriptify(saltAscii)}`],
      level: 'AS',
    };
  }

  const species = [
    x2, yIon, xIon, y2, catSpec,
    sp('yatom', yEl, 0, 'halogen', { msg: `${yEl} on its own is not right: the halogen formed is the diatomic molecule ${subscriptify(`${yEl}2`)}.` }),
  ];
  if (t.chance(0.6)) species.push(sp('saltcomp', saltAscii, 0, 'molecule', { msg: solubleCompoundMsg(subscriptify(saltAscii)) }));
  if (t.chance(0.5)) species.push(sp('e', 'e', -1, 'electron', { msg: electronMsg }));
  const obs = yKey === 'I-' ? 'The solution turns from colourless to brown.' : 'The solution turns from colourless to yellow-orange.';
  return {
    sig: `hal:${e.x}:${e.si}`,
    scenario: [scenario],
    noReaction: false,
    species: t.shuffle(species),
    equation: { left: [{ id: 'x2', coef: 1 }, { id: yKey, coef: 2 }], right: [{ id: X.ion, coef: 2 }, { id: 'y2', coef: 1 }] },
    observation: finishObs(t, obs, halPool),
    reactHint: 'Oxidising power decreases down Group 7.',
    solution: [
      `${e.x}₂ is a stronger oxidising agent than ${yEl}₂, so it displaces ${yEl}₂ from ${yIon.f}.`,
      `${catSpec.f} is a spectator ion.`,
      `Halogens are diatomic: one ${e.x}₂ gains 2 electrons to make 2${xIon.f}; 2${yIon.f} lose 2 electrons to make one ${subscriptify(`${yEl}2`)}.`,
      'States: everything is dissolved in water, so all species are (aq).',
    ],
    formulas: [`${saltName(...salt)}: ${subscriptify(saltAscii)}`, `${e.x === 'I' ? 'aqueous iodine' : e.x === 'Br' ? 'bromine water' : 'chlorine water'}: ${subscriptify(`${e.x}2`)}(aq)`],
    level: 'AS',
  };
}

/* ---------- Metal + acid ---------- */

const METAL_ACID_POOL = [];
['Mg', 'Zn', 'Fe', 'Al'].forEach((m) => ['Cl-', 'SO42-'].forEach((acid) => METAL_ACID_POOL.push({ m, acid })));

function buildMetalAcid(t) {
  const e = t.pick(METAL_ACID_POOL);
  const M = METALS[e.m];
  const charge = IONS[M.ion][1];
  // M + charge H+ -> M^charge+ + charge/2 H2, scaled to whole numbers
  const k = charge % 2 === 0 ? 1 : 2;
  const acidAscii = compoundAscii('H+', e.acid).ascii;
  const metalIon = ionSp(M.ion);
  const species = [
    sp('metal', e.m, 0, 'metal'),
    ionSp('H+'),
    metalIon,
    sp('h2', 'H2', 0, 'gas'),
    ionSp(e.acid, { msg: spectatorMsg(ionSp(e.acid).f) }),
    sp('acidmol', acidAscii, 0, 'molecule', { msg: strongAcidMsg(subscriptify(acidAscii)) }),
    sp('hatom', 'H', 0, 'gas', { msg: 'Hydrogen gas is diatomic: write H₂(g), not H.' }),
  ];
  const salt = compoundAscii(M.ion, e.acid).ascii;
  if (t.chance(0.6)) species.push(sp('saltprod', salt, 0, 'molecule', { msg: solubleCompoundMsg(subscriptify(salt)) }));
  if (e.m === 'Fe') species.push(ionSp('Fe3+', { msg: 'Iron reacts with dilute acids to form iron(II) ions, Fe²⁺(aq), giving a pale green solution.' }));
  if (t.chance(0.4)) species.push(sp('e', 'e', -1, 'electron', { msg: electronMsg }));
  const colour = solutionColour(M.ion);
  return {
    sig: `macid:${e.m}:${e.acid}`,
    scenario: [`${M.cap} added to dilute ${ACID_NAMES[e.acid]}.`],
    noReaction: false,
    species: t.shuffle(species),
    equation: { left: [{ id: 'metal', coef: k }, { id: 'H+', coef: charge * k }], right: [{ id: M.ion, coef: k }, { id: 'h2', coef: (charge * k) / 2 }] },
    observation: finishObs(t, `Effervescence (fizzing); the metal dissolves, forming a ${colour} solution.`, [
      'Effervescence (fizzing); the metal dissolves, forming a colourless solution.',
      'Effervescence (fizzing); the metal dissolves, forming a pale green solution.',
      'Effervescence (fizzing); the metal dissolves, forming a blue solution.',
      'A white precipitate forms.',
      'Brown fumes are given off.',
      OBS_NONE,
    ]),
    reactHint: 'Metals above hydrogen in the reactivity series react with dilute acids.',
    solution: [
      `${ACID_NAMES[e.acid]} is a strong acid: it provides H⁺(aq); ${ionSp(e.acid).f} is a spectator ion.`,
      `${e.m}(s) is oxidised to ${metalIon.f}(aq); H⁺ is reduced to H₂(g).`,
      k === 2
        ? `Each Al gives 3 electrons but each H₂ needs 2, so double everything: 2Al + 6H⁺ → 2Al³⁺ + 3H₂. Charge: +6 on both sides.`
        : `Charge check: left ${signedCharge(charge)} (from ${charge}H⁺), right ${signedCharge(charge)} (from ${metalIon.f}).`,
    ],
    formulas: [`${ACID_NAMES[e.acid]}: ${subscriptify(acidAscii)}`],
    level: 'AS',
  };
}

/* ------------------------------------------------------------------ */
/* Templates, codes and history                                        */
/* ------------------------------------------------------------------ */

const T = [
  { id: 'ppt', mode: 'precipitation', title: 'Precipitation', build: buildPpt, size: PPT_POOL.reduce((n, e) => n + (isHydroxideSource(SOLUTION_SALTS[e.aSalt]) ? 1 : 2), 0) + NO_PPT_POOL.length * 2 },
  { id: 'neut', mode: 'acidbase', title: 'Acid + alkali / carbonate', build: buildNeut, size: NEUT_POOL.length },
  { id: 'solid', mode: 'acidbase', title: 'Acid + insoluble base', build: buildSolid, size: SOLID_POOL.length },
  { id: 'nh4', mode: 'acidbase', title: 'Ammonium ion test', build: buildAmmonium, size: AMMONIUM_POOL.length * 2 },
  { id: 'metal', mode: 'redox', title: 'Metal displacement', build: buildMetal, size: METAL_POOL.length + METAL_NONE_POOL.length },
  { id: 'halogen', mode: 'redox', title: 'Halogen displacement', build: buildHalogen, size: HAL_POOL.length + HAL_NONE_POOL.length },
  { id: 'macid', mode: 'redox', title: 'Metal + acid', build: buildMetalAcid, size: METAL_ACID_POOL.length },
];

export const TEMPLATES = T;
export const TOTAL_REACTIONS = T.reduce((s, x) => s + x.size, 0);

export function templatesFor(mode) {
  return mode === 'mixed' ? T : T.filter((x) => x.mode === mode);
}

export function buildProblem(templateId, seed) {
  const tpl = T.find((x) => x.id === templateId);
  if (!tpl) return null;
  const p = tpl.build(makeTools(mulberry32(seed)));
  return {
    ...p,
    templateId: tpl.id,
    mode: tpl.mode,
    title: tpl.title,
    seed,
    code: `${tpl.id}.${(seed >>> 0).toString(36)}`,
    signature: p.sig,
  };
}

export function parseCode(code) {
  const m = String(code || '').trim().match(/^([a-z0-9]+)\.([a-z0-9]+)$/i);
  if (!m) return null;
  const tpl = T.find((x) => x.id === m[1].toLowerCase());
  if (!tpl) return null;
  const seed = parseInt(m[2].toLowerCase(), 36);
  if (!Number.isFinite(seed)) return null;
  return { templateId: tpl.id, seed: seed >>> 0 };
}

const HISTORY_KEY = 'chempanion_ionic_history_v1';
const MAX_SIGS = 500;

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
    /* storage unavailable */
  }
}

const randomSeed = () => {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) return crypto.getRandomValues(new Uint32Array(1))[0];
  return Math.floor(Math.random() * 4294967296);
};

/**
 * Next problem for a mode: rotates through templates and avoids any reaction
 * (signature) the student has already met on this device.
 */
export function nextProblem(mode, history = loadHistory()) {
  const pool = templatesFor(mode);
  const avoid = Math.min(pool.length - 1, mode === 'mixed' ? 4 : 2);
  const recent = history.recentTemplates.slice(-avoid);
  const fresh = pool.filter((x) => !recent.includes(x.id));
  const candidates = fresh.length ? fresh : pool;
  // Weight by pool size so large pools (precipitation) come up proportionally.
  const total = candidates.reduce((s, x) => s + Math.sqrt(x.size), 0);
  let r = Math.random() * total;
  let tpl = candidates[0];
  for (const c of candidates) { r -= Math.sqrt(c.size); if (r <= 0) { tpl = c; break; } }
  let problem = null;
  for (let i = 0; i < 40; i++) {
    problem = buildProblem(tpl.id, randomSeed());
    if (!history.sigs.includes(problem.signature)) break;
  }
  const updated = { sigs: [...history.sigs, problem.signature], recentTemplates: [...history.recentTemplates, tpl.id] };
  saveHistory(updated);
  return { problem, history: updated };
}

/* ------------------------------------------------------------------ */
/* Equation formatting + checking                                      */
/* ------------------------------------------------------------------ */

export function formatSide(terms, byId, withStates = true) {
  return terms.map((term) => {
    const s = byId[term.id];
    const st = withStates ? (term.state ? `(${term.state})` : (s.states[0] ? `(${s.states[0]})` : '')) : '';
    return `${term.coef > 1 ? term.coef : ''}${s.f}${st}`;
  }).join(' + ');
}

export function correctEquationString(problem) {
  if (problem.noReaction) return 'No reaction';
  const byId = Object.fromEntries(problem.species.map((s) => [s.id, s]));
  return `${formatSide(problem.equation.left, byId)} → ${formatSide(problem.equation.right, byId)}`;
}

const STATE_REASON = {
  ion: 'ions dissolved in water are (aq)',
  ppt: 'a precipitate is a solid, (s)',
  solid: 'an insoluble solid reactant is (s)',
  metal: 'a metal is (s)',
  water: 'water is a liquid, (l)',
  gas: 'a gas given off is (g)',
  halogen: 'the halogen is dissolved in water, (aq)',
  molecule: 'it is dissolved in water, (aq)',
};

/**
 * Check a student's equation.
 * terms: [{ id, side: 'left'|'right', coef, state }]
 * Returns { correct, issues: [{ kind: 'trap'|'error'|'state'|'balance', text }], note }
 */
export function checkEquation(problem, terms, saysNoReaction) {
  const byId = Object.fromEntries(problem.species.map((s) => [s.id, s]));
  if (problem.noReaction) {
    if (saysNoReaction) return { correct: true, issues: [] };
    return { correct: false, issues: [{ kind: 'trap', text: `Look again: there is no reaction here. ${problem.noReactionHint}` }] };
  }
  if (saysNoReaction) {
    return { correct: false, issues: [{ kind: 'error', text: `A reaction does take place. ${problem.reactHint}` }] };
  }
  if (!terms.length) return { correct: false, issues: [{ kind: 'error', text: 'Add species to both sides of the equation first.' }] };

  const issues = [];
  const correctSide = {};
  problem.equation.left.forEach((x) => { correctSide[x.id] = { side: 'left', coef: x.coef }; });
  problem.equation.right.forEach((x) => { correctSide[x.id] = { side: 'right', coef: x.coef }; });

  // 1. Traps: species that do not belong.
  terms.forEach((term) => {
    if (correctSide[term.id]) return;
    const s = byId[term.id];
    issues.push({ kind: 'trap', text: s.msg || `${s.f} does not take part in this reaction.` });
  });

  // 2. Wrong side / missing species.
  let structureOk = !issues.length;
  terms.forEach((term) => {
    const c = correctSide[term.id];
    if (c && c.side !== term.side) {
      structureOk = false;
      issues.push({ kind: 'error', text: `${byId[term.id].f} is on the wrong side: it is a ${c.side === 'left' ? 'reactant' : 'product'}.` });
    }
  });
  const used = new Set(terms.map((x) => x.id));
  const missingL = problem.equation.left.filter((x) => !used.has(x.id)).length;
  const missingR = problem.equation.right.filter((x) => !used.has(x.id)).length;
  if (missingL || missingR) {
    structureOk = false;
    const parts = [];
    if (missingL) parts.push(`${missingL} reactant${missingL > 1 ? 's' : ''}`);
    if (missingR) parts.push(`${missingR} product${missingR > 1 ? 's' : ''}`);
    issues.push({ kind: 'error', text: `Your equation is missing ${parts.join(' and ')}. Think about which species actually react and what forms.` });
  }

  // 3. Balance (only meaningful once the right species are on the right sides).
  let note = '';
  if (structureOk) {
    const ratios = terms.map((x) => x.coef / correctSide[x.id].coef);
    const same = ratios.every((r) => Math.abs(r - ratios[0]) < 1e-9);
    if (!same) {
      const atoms = { left: {}, right: {} };
      const charge = { left: 0, right: 0 };
      terms.forEach((x) => {
        const s = byId[x.id];
        Object.entries(s.atoms).forEach(([el, n]) => { atoms[x.side][el] = (atoms[x.side][el] || 0) + n * x.coef; });
        charge[x.side] += s.charge * x.coef;
      });
      const els = [...new Set([...Object.keys(atoms.left), ...Object.keys(atoms.right)])];
      const badEls = els.filter((el) => (atoms.left[el] || 0) !== (atoms.right[el] || 0));
      if (badEls.length) {
        issues.push({ kind: 'balance', text: `Atoms are not balanced: ${badEls.map((el) => `${el} ${atoms.left[el] || 0} on the left, ${atoms.right[el] || 0} on the right`).join('; ')}.` });
      }
      if (charge.left !== charge.right) {
        issues.push({ kind: 'trap', text: `Charge is not balanced: total charge is ${signedCharge(charge.left)} on the left but ${signedCharge(charge.right)} on the right. An ionic equation must balance charge as well as atoms.` });
      }
      if (!badEls.length && charge.left === charge.right) {
        issues.push({ kind: 'balance', text: 'The balancing numbers are not in the right ratio.' });
      }
    } else if (ratios[0] !== 1) {
      note = 'Correct, although examiners expect the simplest whole-number ratio: divide every balancing number by the same factor.';
    }
  }

  // 4. State symbols (for species that belong in the equation).
  const missingStates = [];
  terms.forEach((x) => {
    if (!correctSide[x.id]) return;
    const s = byId[x.id];
    if (!x.state) { missingStates.push(s.f); return; }
    if (!s.states.includes(x.state)) {
      issues.push({ kind: 'state', text: `Wrong state symbol for ${s.f}: ${STATE_REASON[s.kind] || `it should be (${s.states[0]})`}.` });
    }
  });
  if (missingStates.length) {
    issues.push({ kind: 'state', text: `State symbols are missing for ${missingStates.join(', ')}. When a question asks for them, the mark is lost without them.` });
  }

  return { correct: issues.length === 0, issues, note };
}
