// Organic functional-group tests: compound pool, test rules and seeded question generators.
// Covers WJEC 2015 spec 2.5(h) alkenes, 2.6(f) alcohols/carboxylic acids, 4.3(d) phenols,
// 4.4(b,e,f) carbonyl tests, plus halogenoalkane and acyl chloride tests used in Unit 5 practicals.
//
// Every observation is derived from a compound's functional-group flags by `getResult`, so
// adding a compound to the pool never needs hand-written observations. A result of
// AMBIGUOUS means the test is not a reliable WJEC test for that compound; those
// compound/test pairs are never asked about.

export const AMBIGUOUS = 'ambiguous';

// ---------------------------------------------------------------------------
// Seeded random numbers
// ---------------------------------------------------------------------------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randomSeed = () => Math.floor(Math.random() * 900000) + 100000;

const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
const shuffle = (rng, arr) => {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

// ---------------------------------------------------------------------------
// Compound pool
// ---------------------------------------------------------------------------
const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };
const subscript = (n) => String(n).split('').map((d) => SUB[d]).join('');

export function molecularFormula(atoms) {
  const order = ['C', 'H', 'Br', 'Cl', 'I', 'O'];
  return order
    .filter((el) => atoms[el])
    .map((el) => `${el}${atoms[el] === 1 ? '' : subscript(atoms[el])}`)
    .join('');
}

const STEMS = { 1: 'meth', 2: 'eth', 3: 'prop', 4: 'but', 5: 'pent', 6: 'hex' };
const ch2 = (k) => 'CH₂'.repeat(Math.max(0, k));
const HALO_NAMES = { Cl: 'chloro', Br: 'bromo', I: 'iodo' };

const base = {
  alkene: false,
  alcohol: null, // 'primary' | 'secondary' | 'tertiary'
  aldehyde: false,
  aromaticAldehyde: false,
  ketone: false,
  acid: false,
  phenol: false,
  ester: false,
  halo: null, // 'Cl' | 'Br' | 'I'
  acylChloride: false,
  methylCarbonyl: false, // CH3CO– or CH3CH(OH)– present (positive triiodomethane test)
};

const make = (id, name, formula, atoms, flags) => ({ id, name, formula, atoms, f: { ...base, ...flags } });

function buildSeriesCompounds() {
  const list = [];
  for (let n = 1; n <= 6; n += 1) {
    const name = n === 1 ? 'methanol' : n === 2 ? 'ethanol' : `${STEMS[n]}an-1-ol`;
    const formula = n === 1 ? 'CH₃OH' : `CH₃${ch2(n - 2)}CH₂OH`;
    list.push(make(`1ol-${n}`, name, formula, { C: n, H: 2 * n + 2, O: 1 }, { alcohol: 'primary', methylCarbonyl: n === 2 }));
  }
  for (let n = 3; n <= 6; n += 1) {
    list.push(make(`2ol-${n}`, `${STEMS[n]}an-2-ol`, `CH₃CH(OH)${ch2(n - 3)}CH₃`, { C: n, H: 2 * n + 2, O: 1 }, { alcohol: 'secondary', methylCarbonyl: true }));
  }
  for (let n = 5; n <= 6; n += 1) {
    list.push(make(`3ol-${n}`, `${STEMS[n]}an-3-ol`, `CH₃CH₂CH(OH)${ch2(n - 4)}CH₃`, { C: n, H: 2 * n + 2, O: 1 }, { alcohol: 'secondary' }));
  }
  for (let n = 2; n <= 6; n += 1) {
    list.push(make(`al-${n}`, `${STEMS[n]}anal`, `CH₃${ch2(n - 2)}CHO`, { C: n, H: 2 * n, O: 1 }, { aldehyde: true, methylCarbonyl: n === 2 }));
  }
  for (let n = 3; n <= 6; n += 1) {
    const name = n === 3 ? 'propanone' : n === 4 ? 'butanone' : `${STEMS[n]}an-2-one`;
    list.push(make(`2one-${n}`, name, `CH₃CO${ch2(n - 3)}CH₃`, { C: n, H: 2 * n, O: 1 }, { ketone: true, methylCarbonyl: true }));
  }
  for (let n = 5; n <= 6; n += 1) {
    list.push(make(`3one-${n}`, `${STEMS[n]}an-3-one`, `CH₃CH₂CO${ch2(n - 4)}CH₃`, { C: n, H: 2 * n, O: 1 }, { ketone: true }));
  }
  for (let n = 2; n <= 6; n += 1) {
    list.push(make(`acid-${n}`, `${STEMS[n]}anoic acid`, `CH₃${ch2(n - 2)}COOH`, { C: n, H: 2 * n, O: 2 }, { acid: true }));
  }
  const haloRanges = { Cl: [3, 5], Br: [2, 5], I: [2, 5] };
  Object.entries(haloRanges).forEach(([x, [lo, hi]]) => {
    for (let n = lo; n <= hi; n += 1) {
      const name = n === 2 ? `${HALO_NAMES[x]}ethane` : `1-${HALO_NAMES[x]}${STEMS[n]}ane`;
      list.push(make(`1${x}-${n}`, name, `CH₃${ch2(n - 2)}CH₂${x}`, { C: n, H: 2 * n + 1, [x]: 1 }, { halo: x }));
    }
    for (let n = 3; n <= 4; n += 1) {
      list.push(make(`2${x}-${n}`, `2-${HALO_NAMES[x]}${STEMS[n]}ane`, `CH₃CH${x}${ch2(n - 3)}CH₃`, { C: n, H: 2 * n + 1, [x]: 1 }, { halo: x }));
    }
  });
  for (let n = 5; n <= 6; n += 1) {
    list.push(make(`1ene-${n}`, `${STEMS[n]}-1-ene`, `CH₂=CH${ch2(n - 3)}CH₃`, { C: n, H: 2 * n }, { alkene: true }));
  }
  return list;
}

const CURATED = [
  // Alkenes
  make('pent-2-ene', 'pent-2-ene', 'CH₃CH=CHCH₂CH₃', { C: 5, H: 10 }, { alkene: true }),
  make('2mb2ene', '2-methylbut-2-ene', '(CH₃)₂C=CHCH₃', { C: 5, H: 10 }, { alkene: true }),
  make('cyclohexene', 'cyclohexene', 'C₆H₁₀ (six-membered ring containing one C=C)', { C: 6, H: 10 }, { alkene: true }),
  // Alcohols
  make('2mp1ol', '2-methylpropan-1-ol', '(CH₃)₂CHCH₂OH', { C: 4, H: 10, O: 1 }, { alcohol: 'primary' }),
  make('2mp2ol', '2-methylpropan-2-ol', '(CH₃)₃COH', { C: 4, H: 10, O: 1 }, { alcohol: 'tertiary' }),
  make('2mb2ol', '2-methylbutan-2-ol', 'CH₃CH₂C(OH)(CH₃)₂', { C: 5, H: 12, O: 1 }, { alcohol: 'tertiary' }),
  make('3mb2ol', '3-methylbutan-2-ol', '(CH₃)₂CHCH(OH)CH₃', { C: 5, H: 12, O: 1 }, { alcohol: 'secondary', methylCarbonyl: true }),
  make('cyclohexanol', 'cyclohexanol', 'C₆H₁₁OH (OH on a six-membered carbon ring)', { C: 6, H: 12, O: 1 }, { alcohol: 'secondary' }),
  make('cyclopentanol', 'cyclopentanol', 'C₅H₉OH (OH on a five-membered carbon ring)', { C: 5, H: 10, O: 1 }, { alcohol: 'secondary' }),
  make('phenylmethanol', 'phenylmethanol', 'C₆H₅CH₂OH', { C: 7, H: 8, O: 1 }, { alcohol: 'primary' }),
  make('1phenylethanol', '1-phenylethanol', 'C₆H₅CH(OH)CH₃', { C: 8, H: 10, O: 1 }, { alcohol: 'secondary', methylCarbonyl: true }),
  make('2phenylethanol', '2-phenylethanol', 'C₆H₅CH₂CH₂OH', { C: 8, H: 10, O: 1 }, { alcohol: 'primary' }),
  // Aldehydes & ketones
  make('2mpropanal', '2-methylpropanal', '(CH₃)₂CHCHO', { C: 4, H: 8, O: 1 }, { aldehyde: true }),
  make('3mb2one', '3-methylbutan-2-one', '(CH₃)₂CHCOCH₃', { C: 5, H: 10, O: 1 }, { ketone: true, methylCarbonyl: true }),
  make('cyclohexanone', 'cyclohexanone', 'C₆H₁₀O (C=O in a six-membered carbon ring)', { C: 6, H: 10, O: 1 }, { ketone: true }),
  make('phenylethanone', 'phenylethanone', 'C₆H₅COCH₃', { C: 8, H: 8, O: 1 }, { ketone: true, methylCarbonyl: true }),
  make('benzaldehyde', 'benzaldehyde', 'C₆H₅CHO', { C: 7, H: 6, O: 1 }, { aldehyde: true, aromaticAldehyde: true }),
  make('phenylethanal', 'phenylethanal', 'C₆H₅CH₂CHO', { C: 8, H: 8, O: 1 }, { aldehyde: true }),
  // Carboxylic acids
  make('2mpacid', '2-methylpropanoic acid', '(CH₃)₂CHCOOH', { C: 4, H: 8, O: 2 }, { acid: true }),
  make('benzoic', 'benzoic acid', 'C₆H₅COOH', { C: 7, H: 6, O: 2 }, { acid: true }),
  make('phenylethanoic', 'phenylethanoic acid', 'C₆H₅CH₂COOH', { C: 8, H: 8, O: 2 }, { acid: true }),
  make('propenoic', 'propenoic acid', 'CH₂=CHCOOH', { C: 3, H: 4, O: 2 }, { acid: true, alkene: true }),
  make('lactic', '2-hydroxypropanoic acid', 'CH₃CH(OH)COOH', { C: 3, H: 6, O: 3 }, { acid: true, alcohol: 'secondary', methylCarbonyl: true }),
  make('salicylic', '2-hydroxybenzoic acid', 'HOC₆H₄COOH', { C: 7, H: 6, O: 3 }, { acid: true, phenol: true }),
  // Phenols
  make('phenol', 'phenol', 'C₆H₅OH', { C: 6, H: 6, O: 1 }, { phenol: true }),
  make('2mphenol', '2-methylphenol', 'CH₃C₆H₄OH (CH₃ and OH on neighbouring ring carbons)', { C: 7, H: 8, O: 1 }, { phenol: true }),
  make('4mphenol', '4-methylphenol', 'CH₃C₆H₄OH (CH₃ and OH on opposite ring carbons)', { C: 7, H: 8, O: 1 }, { phenol: true }),
  make('4ephenol', '4-ethylphenol', 'CH₃CH₂C₆H₄OH', { C: 8, H: 10, O: 1 }, { phenol: true }),
  make('4hpe', '4-hydroxyphenylethanone', 'HOC₆H₄COCH₃', { C: 8, H: 8, O: 2 }, { phenol: true, ketone: true, methylCarbonyl: true }),
  // Esters
  make('meetanoate', 'methyl ethanoate', 'CH₃COOCH₃', { C: 3, H: 6, O: 2 }, { ester: true }),
  make('etetanoate', 'ethyl ethanoate', 'CH₃COOCH₂CH₃', { C: 4, H: 8, O: 2 }, { ester: true }),
  make('mepropanoate', 'methyl propanoate', 'CH₃CH₂COOCH₃', { C: 4, H: 8, O: 2 }, { ester: true }),
  make('etpropanoate', 'ethyl propanoate', 'CH₃CH₂COOCH₂CH₃', { C: 5, H: 10, O: 2 }, { ester: true }),
  make('prethanoate', 'propyl ethanoate', 'CH₃COOCH₂CH₂CH₃', { C: 5, H: 10, O: 2 }, { ester: true }),
  make('mebenzoate', 'methyl benzoate', 'C₆H₅COOCH₃', { C: 8, H: 8, O: 2 }, { ester: true }),
  // Unsaturated / bifunctional
  make('allyl', 'prop-2-en-1-ol', 'CH₂=CHCH₂OH', { C: 3, H: 6, O: 1 }, { alkene: true, alcohol: 'primary' }),
  make('b3en2ol', 'but-3-en-2-ol', 'CH₂=CHCH(OH)CH₃', { C: 4, H: 8, O: 1 }, { alkene: true, alcohol: 'secondary', methylCarbonyl: true }),
  make('b3en2one', 'but-3-en-2-one', 'CH₂=CHCOCH₃', { C: 4, H: 6, O: 1 }, { alkene: true, ketone: true, methylCarbonyl: true }),
  // Acyl chlorides
  make('ethanoylcl', 'ethanoyl chloride', 'CH₃COCl', { C: 2, H: 3, Cl: 1, O: 1 }, { acylChloride: true }),
  make('propanoylcl', 'propanoyl chloride', 'CH₃CH₂COCl', { C: 3, H: 5, Cl: 1, O: 1 }, { acylChloride: true }),
];

export const COMPOUNDS = [...buildSeriesCompounds(), ...CURATED].map((c) => ({
  ...c,
  molFormula: molecularFormula(c.atoms),
}));

export const COMPOUND_BY_ID = Object.fromEntries(COMPOUNDS.map((c) => [c.id, c]));

// ---------------------------------------------------------------------------
// Tests, observations and inferences
// ---------------------------------------------------------------------------
export const TESTS = {
  br2: {
    reagent: 'Bromine water, Br₂(aq)',
    short: 'Bromine water',
    spec: 'AS 2.5(h) / A2 4.3(c)',
    negative: 'nochange',
    observations: {
      decolour: 'Orange solution turns colourless',
      decolour_ppt: 'Orange solution turns colourless and a white precipitate forms',
      nochange: 'No visible change: solution stays orange',
      purple_colourless: 'Purple solution turns colourless',
    },
    inferences: {
      decolour: 'cc',
      decolour_ppt: 'phenol',
      nochange: 'no_cc',
    },
    inferenceOptions: ['cc', 'phenol', 'no_cc', 'halide_ion'],
  },
  cr2o7: {
    reagent: 'Acidified potassium dichromate(VI), warm',
    short: 'Acidified dichromate(VI)',
    spec: 'AS 2.6(f)',
    negative: 'orange',
    observations: {
      green: 'Orange solution turns green',
      orange: 'No change: solution stays orange',
      turns_green: 'Solution turns green',
      green_orange: 'Green solution turns orange',
    },
    inferences: { green: 'oxidisable', orange: 'no_oxidisable' },
    inferenceOptions: ['oxidisable', 'no_oxidisable', 'carbonyl_any', 'tertiary'],
  },
  dnph: {
    reagent: '2,4-dinitrophenylhydrazine (2,4-DNPH / Brady’s reagent)',
    short: '2,4-DNPH',
    spec: 'A2 4.4(e)',
    negative: 'none',
    observations: {
      ppt: 'Yellow/orange precipitate forms',
      none: 'No precipitate forms',
      orange_soln: 'An orange solution forms',
      mirror: 'Silver mirror forms',
    },
    inferences: { ppt: 'carbonyl', none: 'no_carbonyl' },
    inferenceOptions: ['carbonyl', 'no_carbonyl', 'aldehyde_only', 'alcohol'],
  },
  tollens: {
    reagent: 'Tollens’ reagent (ammoniacal silver nitrate), warm',
    short: 'Tollens’ reagent',
    spec: 'A2 4.4(b)',
    negative: 'none',
    observations: {
      mirror: 'Silver mirror forms on the inside of the tube',
      none: 'No silver mirror: solution stays colourless',
      red: 'Brick-red precipitate forms',
      green: 'Colourless solution turns green',
    },
    inferences: { mirror: 'aldehyde', none: 'no_aldehyde' },
    inferenceOptions: ['aldehyde', 'no_aldehyde', 'ketone', 'carbonyl_any'],
  },
  fehling: {
    reagent: 'Fehling’s solution, warm',
    short: 'Fehling’s solution',
    spec: 'A2 4.4(b)',
    negative: 'blue',
    observations: {
      red: 'Blue solution gives a brick-red precipitate',
      blue: 'No change: solution stays blue',
      mirror: 'Silver mirror forms',
      green: 'Blue solution turns green',
    },
    inferences: { red: 'aldehyde', blue: 'no_aldehyde' },
    inferenceOptions: ['aldehyde', 'no_aldehyde', 'ketone', 'carbonyl_any'],
  },
  iodoform: {
    reagent: 'Iodine and sodium hydroxide solution, warm (triiodomethane test)',
    short: 'I₂ / NaOH(aq)',
    spec: 'A2 4.4(f)',
    negative: 'none',
    observations: {
      yellowppt: 'Pale yellow precipitate forms (antiseptic smell)',
      none: 'No precipitate forms',
      yellow_soln: 'A yellow solution forms',
      purple: 'Purple colour forms',
    },
    inferences: { yellowppt: 'methylcarbonyl', none: 'no_methylcarbonyl' },
    inferenceOptions: ['methylcarbonyl', 'no_methylcarbonyl', 'carbonyl_any', 'secondary'],
  },
  nahco3: {
    reagent: 'Sodium hydrogencarbonate solution, NaHCO₃(aq)',
    short: 'NaHCO₃(aq)',
    spec: 'AS 2.6(f)',
    negative: 'none',
    observations: {
      fizz: 'Effervescence: the gas turns limewater milky',
      none: 'No effervescence',
      white: 'White precipitate forms',
      fumes: 'Steamy fumes given off',
    },
    inferences: { fizz: 'acid', none: 'no_acid' },
    inferenceOptions: ['acid', 'no_acid', 'phenol', 'alcohol'],
  },
  fecl3: {
    reagent: 'Neutral iron(III) chloride solution, FeCl₃(aq)',
    short: 'FeCl₃(aq)',
    spec: 'A2 4.3(d)',
    negative: 'none',
    observations: {
      purple: 'Purple colour forms in the solution',
      none: 'No change: solution stays yellow-orange',
      purple_ppt: 'Purple precipitate forms',
      white: 'White precipitate forms',
    },
    inferences: { purple: 'phenol', none: 'no_phenol' },
    inferenceOptions: ['phenol', 'no_phenol', 'alcohol', 'acid'],
  },
  agno3: {
    reagent: 'Warm with NaOH(aq), acidify with dilute HNO₃(aq), then add AgNO₃(aq)',
    short: 'NaOH, HNO₃ then AgNO₃',
    spec: 'AS 2.7 / Unit 5',
    negative: 'none',
    observations: {
      white: 'White precipitate forms',
      cream: 'Cream precipitate forms',
      yellow: 'Yellow precipitate forms',
      none: 'No precipitate forms',
    },
    inferences: { white: 'chloro', cream: 'bromo', yellow: 'iodo', none: 'no_halo' },
    inferenceOptions: ['chloro', 'bromo', 'iodo', 'no_halo', 'halide_ion'],
  },
  water: {
    reagent: 'Add a few drops of water',
    short: 'Water',
    spec: 'A2 4.5',
    negative: 'none',
    observations: {
      fumes: 'Steamy (misty) fumes given off',
      none: 'No visible change',
      fizz: 'Effervescence: the gas turns limewater milky',
      white: 'White precipitate forms',
    },
    inferences: { fumes: 'acylcl', none: 'no_acylcl' },
    inferenceOptions: ['acylcl', 'no_acylcl', 'acid', 'chloro'],
  },
};

export const TEST_IDS = Object.keys(TESTS);

export const INFERENCES = {
  cc: 'C=C double bond present (alkene)',
  no_cc: 'No C=C double bond present (and not a phenol)',
  phenol: 'Phenol present (–OH bonded directly to a benzene ring)',
  no_phenol: 'No phenol group present',
  halide_ion: 'Halide ions present in the sample',
  oxidisable: 'Primary or secondary alcohol, or an aldehyde, present',
  no_oxidisable: 'No primary/secondary alcohol or aldehyde present',
  carbonyl_any: 'Aldehyde or ketone present',
  tertiary: 'Tertiary alcohol present',
  carbonyl: 'Carbonyl group (C=O of an aldehyde or ketone) present',
  no_carbonyl: 'No aldehyde or ketone present',
  aldehyde_only: 'Aldehyde present (not a ketone)',
  alcohol: 'Alcohol (–OH) group present',
  aldehyde: 'Aldehyde (–CHO) present',
  no_aldehyde: 'No aldehyde present (a ketone would also give this)',
  ketone: 'Ketone present',
  methylcarbonyl: 'CH₃CO– group (or CH₃CH(OH)– group) present',
  no_methylcarbonyl: 'No CH₃CO– or CH₃CH(OH)– group present',
  secondary: 'Secondary alcohol present',
  acid: 'Carboxylic acid (–COOH) present',
  no_acid: 'No carboxylic acid present',
  chloro: 'Chloroalkane present (C–Cl bond)',
  bromo: 'Bromoalkane present (C–Br bond)',
  iodo: 'Iodoalkane present (C–I bond)',
  no_halo: 'No halogenoalkane present',
  acylcl: 'Acyl chloride present (HCl gas released)',
  no_acylcl: 'No acyl chloride present',
};

// Reagent menu for exam-style and "tell apart" questions. 'iodoform_word' is the
// examiner-reported error of naming the product as the reagent.
export const REAGENT_MENU = [
  ...TEST_IDS.map((id) => ({ value: id, label: TESTS[id].reagent })),
  { value: 'iodoform_word', label: 'Iodoform' },
  { value: 'kmno4', label: 'Acidified potassium manganate(VII)' },
];

export function getResult(c, testId) {
  const f = c.f;
  if (f.acylChloride) return testId === 'water' ? 'fumes' : AMBIGUOUS;
  switch (testId) {
    case 'br2':
      if (f.phenol) return 'decolour_ppt';
      if (f.alkene) return 'decolour';
      if (f.aldehyde) return AMBIGUOUS; // aldehydes slowly decolourise bromine water by oxidation
      return 'nochange';
    case 'cr2o7':
      if (f.alcohol === 'primary' || f.alcohol === 'secondary' || f.aldehyde) return 'green';
      if (f.alkene || f.phenol || f.ester) return AMBIGUOUS;
      return 'orange';
    case 'dnph':
      return f.aldehyde || f.ketone ? 'ppt' : 'none';
    case 'tollens':
      if (f.aldehyde) return 'mirror';
      if (f.halo) return AMBIGUOUS; // Ag⁺ in the reagent can precipitate silver halide
      return 'none';
    case 'fehling':
      if (f.aromaticAldehyde) return AMBIGUOUS;
      return f.aldehyde ? 'red' : 'blue';
    case 'iodoform':
      if (f.methylCarbonyl) return 'yellowppt';
      if (f.phenol || f.ester || f.halo) return AMBIGUOUS; // ring iodination / hydrolysis in hot alkali
      return 'none';
    case 'nahco3':
      return f.acid ? 'fizz' : 'none';
    case 'fecl3':
      if (f.phenol) return 'purple';
      if (f.acid) return AMBIGUOUS;
      return 'none';
    case 'agno3':
      if (f.halo === 'Cl') return 'white';
      if (f.halo === 'Br') return 'cream';
      if (f.halo === 'I') return 'yellow';
      return 'none';
    case 'water':
      return AMBIGUOUS; // only used as a positive test for acyl chlorides
    default:
      return AMBIGUOUS;
  }
}

export const isPositive = (testId, result) => result !== AMBIGUOUS && result !== TESTS[testId].negative;

// ---------------------------------------------------------------------------
// Examiner-report feedback for specific wrong choices
// ---------------------------------------------------------------------------
export const OBSERVATION_ERRORS = {
  'br2:decolour@decolour_ppt':
    'Examiner report: “brown to colourless with no mention of a white precipitate” got no credit for a phenol. Phenol decolourises bromine water AND gives a white precipitate of the tribromophenol.',
  'br2:decolour_ppt@decolour':
    'An alkene only decolourises bromine water. The white precipitate is the extra observation for a phenol (substitution onto the activated ring).',
  'br2:purple_colourless':
    'Purple to colourless is the observation for acidified potassium manganate(VII), not bromine water. Bromine water is orange.',
  'cr2o7:turns_green':
    'Examiner report: the most common error was “turned green”. Give the colour change in full: orange to green. A final colour on its own does not get the mark.',
  'cr2o7:green_orange':
    'The colour change is the wrong way round. Cr₂O₇²⁻ (orange) is reduced to Cr³⁺ (green), so it goes orange to green.',
  'dnph:orange_soln':
    'Examiner report: candidates who gave the colour but did not say it was a solid lost the mark. 2,4-DNPH gives a yellow/orange/red precipitate.',
  'dnph:mirror': 'A silver mirror is the Tollens’ reagent observation, not 2,4-DNPH.',
  'tollens:red': 'A brick-red precipitate is Fehling’s solution. Tollens’ reagent gives a silver mirror.',
  'fehling:mirror': 'A silver mirror is Tollens’ reagent. Fehling’s solution goes from blue to a brick-red precipitate.',
  'iodoform:yellow_soln':
    'Examiner report: some gave the triiodomethane observation as a yellow “solution”. It is a pale yellow precipitate of CHI₃.',
  'fecl3:purple_ppt':
    'Examiner report: “purple precipitate with FeCl₃” got no credit. Phenols give a purple colour in solution, not a precipitate.',
  'nahco3:white': 'Carboxylic acids give effervescence of CO₂ with NaHCO₃(aq). No precipitate forms.',
  'water:fumes@none': 'Only acyl chlorides react vigorously with cold water to give steamy fumes of HCl.',
};

export const INFERENCE_ERRORS = {
  carbonyl_any_cr2o7:
    'Examiner report: “aldehyde or ketone” lost the mark. Ketones are NOT oxidised by acidified dichromate(VI). A positive result means a primary/secondary alcohol or an aldehyde.',
  tertiary_cr2o7:
    'A negative dichromate test does not prove a tertiary alcohol: ketones, carboxylic acids and many other compounds also leave it orange. Infer only what the test shows.',
  carbonyl_any_iodoform:
    'Examiner report: “carbonyl bond” was a common wrong inference. The triiodomethane test is specific to the CH₃CO– group (or CH₃CH(OH)–, which is oxidised to it).',
  secondary_iodoform:
    'Examiner report: “secondary alcohol” was a common wrong inference. Pentan-3-ol is a secondary alcohol but gives no precipitate. The test needs CH₃CO– or CH₃CH(OH)–.',
  halide_ion_agno3:
    'Examiner report: answers that referred to halide ions rather than the halogenoalkane, or that only named the silver halide precipitate, got no credit. Infer the C–X functional group in the organic compound.',
  halide_ion_br2:
    'Examiner report: bromine water is a test for C=C (and phenols), not for halide ions.',
  ketone_tollens:
    'A negative Tollens’ test only shows there is no aldehyde. The compound could be a ketone, but it could also be something else; you need 2,4-DNPH to show a C=O is present.',
  ketone_fehling:
    'A negative Fehling’s test only shows there is no aldehyde. You need 2,4-DNPH as well to show a ketone.',
  carbonyl_any_tollens: 'Tollens’ reagent distinguishes aldehydes from ketones. Only aldehydes are oxidised and give the silver mirror.',
  carbonyl_any_fehling: 'Fehling’s solution distinguishes aldehydes from ketones. Only aldehydes are oxidised and give the brick-red precipitate.',
  aldehyde_only_dnph: '2,4-DNPH reacts with both aldehydes and ketones, so it cannot tell them apart. Use Tollens’ or Fehling’s for that.',
  phenol_nahco3: 'Phenols are too weakly acidic to release CO₂ from NaHCO₃(aq). Effervescence shows a carboxylic acid.',
  alcohol_fecl3: 'Alcohols do not give a purple colour with FeCl₃(aq). Only an –OH bonded directly to the benzene ring (a phenol) does.',
};

export const REAGENT_ERRORS = {
  iodoform_word:
    'Examiner report: “iodoform” as the reagent gained no credit. Iodoform (CHI₃) is the yellow product. The reagents are iodine and sodium hydroxide (or KI and NaOCl).',
  kmno4:
    'Acidified manganate(VII) also oxidises alcohols and aldehydes, so a positive result is not specific. Use the reagent named in the WJEC specification for this group.',
};

// Positive reagents for each functional group, with how the group is phrased in a prompt.
export const GROUP_TARGETS = {
  alkene: { label: 'a C=C double bond', tests: ['br2'], has: (f) => f.alkene && !f.phenol },
  phenol: { label: 'a phenol group', tests: ['fecl3', 'br2'], has: (f) => f.phenol },
  acid: { label: 'a carboxylic acid group', tests: ['nahco3'], has: (f) => f.acid },
  aldehyde: { label: 'an aldehyde group', tests: ['tollens', 'fehling'], has: (f) => f.aldehyde },
  carbonyl: { label: 'a carbonyl (C=O) group of an aldehyde or ketone', tests: ['dnph'], has: (f) => f.aldehyde || f.ketone },
  methylCarbonyl: { label: 'a CH₃CO– or CH₃CH(OH)– group', tests: ['iodoform'], has: (f) => f.methylCarbonyl },
  oxidisable: { label: 'a primary or secondary alcohol group', tests: ['cr2o7'], has: (f) => f.alcohol === 'primary' || f.alcohol === 'secondary' },
  halo: { label: 'a halogen atom bonded to carbon', tests: ['agno3'], has: (f) => Boolean(f.halo) },
  acylChloride: { label: 'an acyl chloride group', tests: ['water'], has: (f) => f.acylChloride },
};

// ---------------------------------------------------------------------------
// Question generators
// ---------------------------------------------------------------------------
export const MODES = [
  { value: 'observe', label: 'Predict the observation' },
  { value: 'infer', label: 'Make the inference' },
  { value: 'exam', label: 'Reagent, observation, inference' },
  { value: 'distinguish', label: 'Tell isomers apart' },
  { value: 'unknown', label: 'Identify the unknown' },
];

const usableTests = (c) => TEST_IDS.filter((t) => getResult(c, t) !== AMBIGUOUS);

function pickTestForCompound(rng, c) {
  const usable = usableTests(c);
  if (!usable.length) return null;
  const positives = usable.filter((t) => isPositive(t, getResult(c, t)));
  if (positives.length && rng() < 0.65) return pick(rng, positives);
  return pick(rng, usable);
}

function genObserve(rng) {
  const c = pick(rng, COMPOUNDS);
  const testId = pickTestForCompound(rng, c);
  if (!testId) return null;
  const result = getResult(c, testId);
  const options = shuffle(rng, Object.keys(TESTS[testId].observations));
  return { mode: 'observe', key: `observe:${c.id}:${testId}`, compoundId: c.id, testId, answer: result, options };
}

function genInfer(rng) {
  const c = pick(rng, COMPOUNDS);
  const testId = pickTestForCompound(rng, c);
  if (!testId) return null;
  const result = getResult(c, testId);
  const answer = TESTS[testId].inferences[result];
  const options = shuffle(rng, TESTS[testId].inferenceOptions);
  return { mode: 'infer', key: `infer:${c.id}:${testId}`, compoundId: c.id, testId, result, answer, options };
}

function genExam(rng) {
  const c = pick(rng, COMPOUNDS);
  const groups = Object.keys(GROUP_TARGETS).filter((g) => GROUP_TARGETS[g].has(c.f)
    && GROUP_TARGETS[g].tests.some((t) => isPositive(t, getResult(c, t))));
  if (!groups.length) return null;
  const group = pick(rng, groups);
  const reagentOptions = shuffle(rng, REAGENT_MENU.map((r) => r.value));
  return { mode: 'exam', key: `exam:${c.id}:${group}`, compoundId: c.id, group, reagentOptions };
}

const discriminatingTests = (a, b) => TEST_IDS.filter((t) => {
  const ra = getResult(a, t);
  const rb = getResult(b, t);
  return ra !== AMBIGUOUS && rb !== AMBIGUOUS && ra !== rb;
});

const ISOMER_GROUPS = (() => {
  const byFormula = {};
  COMPOUNDS.forEach((c) => { (byFormula[c.molFormula] = byFormula[c.molFormula] || []).push(c); });
  return Object.values(byFormula).filter((g) => g.length >= 2);
})();

export const ISOMER_PAIRS = (() => {
  const pairs = [];
  ISOMER_GROUPS.forEach((g) => {
    for (let i = 0; i < g.length; i += 1) {
      for (let j = i + 1; j < g.length; j += 1) {
        if (discriminatingTests(g[i], g[j]).length) pairs.push([g[i].id, g[j].id]);
      }
    }
  });
  return pairs;
})();

function genDistinguish(rng) {
  const pair = shuffle(rng, pick(rng, ISOMER_PAIRS));
  const [a, b] = pair.map((id) => COMPOUND_BY_ID[id]);
  const reagentOptions = shuffle(rng, REAGENT_MENU.map((r) => r.value));
  const key = `distinguish:${[a.id, b.id].sort().join('|')}`;
  return { mode: 'distinguish', key, compoundIds: [a.id, b.id], validTests: discriminatingTests(a, b), reagentOptions };
}

function genUnknown(rng) {
  const target = pick(rng, COMPOUNDS.filter((c) => !c.f.acylChloride));
  const isomers = COMPOUNDS.filter((c) => c.id !== target.id && c.molFormula === target.molFormula && discriminatingTests(target, c).length);
  let others = shuffle(rng, isomers).slice(0, 3);
  if (others.length < 3) {
    const fill = shuffle(rng, COMPOUNDS.filter((c) => c.id !== target.id && !c.f.acylChloride
      && !others.includes(c) && discriminatingTests(target, c).length));
    others = [...others, ...fill.slice(0, 3 - others.length)];
  }
  // Greedily choose tests until every distractor is ruled out by at least one shown test.
  const shown = [];
  let remaining = [...others];
  const candidateTests = shuffle(rng, usableTests(target));
  while (remaining.length) {
    let best = null;
    let bestCount = 0;
    candidateTests.forEach((t) => {
      if (shown.includes(t)) return;
      const count = remaining.filter((o) => discriminatingTests(target, o).includes(t)).length;
      if (count > bestCount) { best = t; bestCount = count; }
    });
    if (!best) return null;
    shown.push(best);
    remaining = remaining.filter((o) => !discriminatingTests(target, o).includes(best));
  }
  // Pad to at least three tests where possible so the deduction is not trivial.
  candidateTests.forEach((t) => {
    if (shown.length < 3 && !shown.includes(t)) shown.push(t);
  });
  const options = shuffle(rng, [target.id, ...others.map((o) => o.id)]);
  return { mode: 'unknown', key: `unknown:${target.id}`, compoundId: target.id, tests: shuffle(rng, shown), options };
}

const GENERATORS = { observe: genObserve, infer: genInfer, exam: genExam, distinguish: genDistinguish, unknown: genUnknown };

/**
 * Build a question. `mode` may be 'mixed'. `seen` is a Set of question keys to avoid;
 * the generator retries with fresh draws from the same seeded stream before accepting a repeat.
 */
export function generateQuestion(mode, seed, seen = new Set()) {
  const rng = mulberry32(seed);
  let fallback = null;
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const m = mode === 'mixed' ? pick(rng, MODES).value : mode;
    const q = GENERATORS[m](rng);
    if (!q) continue;
    if (!fallback) fallback = q;
    if (!seen.has(q.key)) return q;
  }
  return fallback;
}

// Approximate number of distinct questions per mode, for the "question bank" badge.
export const QUESTION_BANK_SIZE = (() => {
  let observe = 0;
  let exam = 0;
  COMPOUNDS.forEach((c) => {
    observe += usableTests(c).length;
    exam += Object.keys(GROUP_TARGETS).filter((g) => GROUP_TARGETS[g].has(c.f)
      && GROUP_TARGETS[g].tests.some((t) => isPositive(t, getResult(c, t)))).length;
  });
  return {
    compounds: COMPOUNDS.length,
    observe,
    infer: observe,
    exam,
    distinguish: ISOMER_PAIRS.length,
    unknown: COMPOUNDS.length,
  };
})();
