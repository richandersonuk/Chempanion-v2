// Reacting Masses, % Yield, Atom Economy, Limiting Reagent & Gas Volume generator
// WJEC 2015 GCE Chemistry, Unit 1.3 (j) stoichiometry, (h) molar volume, (k) atom economy & % yield.
//
// Every question is generated deterministically from (mode, seed) so a question code such as
// "Y-3KF9QZ" always rebuilds the same question. Each question carries the correct answer,
// a worked solution, and a set of "trap" answers that reproduce the errors WJEC examiner
// reports flag year after year (mass ÷ mass % yield, ignored mole ratio, hydrate / aromatic Mr
// slips, tonnes not converted, wrong molar volume).

// WJEC data booklet relative atomic masses
export const AR = {
  H: 1.01, Li: 6.94, C: 12.0, N: 14.0, O: 16.0, Na: 23.0, Mg: 24.3, Al: 27.0, P: 31.0,
  S: 32.1, Cl: 35.5, K: 39.1, Ca: 40.1, Ti: 47.9, Mn: 54.9, Fe: 55.8, Cu: 63.5, Zn: 65.4,
  Br: 79.9, Ag: 107.9, I: 126.9, Ba: 137.3, Pb: 207.2,
};

export const MOLAR_VOLUME = {
  rtp: { value: 24.0, label: 'room temperature and pressure (RTP)' },
  stp: { value: 22.4, label: 's.t.p. (273 K, 1 atm)' },
};

// ---------------------------------------------------------------------------
// Seeded PRNG (mulberry32) – deterministic per seed
// ---------------------------------------------------------------------------
export const createRng = (seed) => {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    float: (min, max) => min + next() * (max - min),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
  };
};

export const randomSeed = () => Math.floor(Math.random() * 0x7fffffff) + 1;

// ---------------------------------------------------------------------------
// Formula parsing & display
// ---------------------------------------------------------------------------
const parseGroup = (str) => {
  const counts = {};
  const add = (el, n) => { counts[el] = (counts[el] || 0) + n; };
  let i = 0;
  const readNum = () => {
    let s = '';
    while (i < str.length && /[0-9]/.test(str[i])) s += str[i++];
    return s ? parseInt(s, 10) : 1;
  };
  const stack = [{}];
  while (i < str.length) {
    const ch = str[i];
    if (ch === '(') {
      stack.push({});
      i += 1;
    } else if (ch === ')') {
      i += 1;
      const mult = readNum();
      const inner = stack.pop();
      const top = stack[stack.length - 1];
      Object.entries(inner).forEach(([el, n]) => { top[el] = (top[el] || 0) + n * mult; });
    } else if (/[A-Z]/.test(ch)) {
      let el = ch;
      i += 1;
      while (i < str.length && /[a-z]/.test(str[i])) el += str[i++];
      const n = readNum();
      const top = stack[stack.length - 1];
      top[el] = (top[el] || 0) + n;
    } else {
      i += 1;
    }
  }
  Object.entries(stack[0]).forEach(([el, n]) => add(el, n));
  return counts;
};

export const parseFormula = (formula) => {
  const counts = {};
  formula.split('.').forEach((part) => {
    const m = part.match(/^(\d+)(.*)$/);
    const mult = m ? parseInt(m[1], 10) : 1;
    const body = m ? m[2] : part;
    Object.entries(parseGroup(body)).forEach(([el, n]) => { counts[el] = (counts[el] || 0) + n * mult; });
  });
  return counts;
};

export const molarMass = (formula) => {
  const counts = parseFormula(formula);
  return Object.entries(counts).reduce((sum, [el, n]) => {
    if (AR[el] === undefined) throw new Error(`No Ar for ${el} in ${formula}`);
    return sum + AR[el] * n;
  }, 0);
};

const SUB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉' };

// "CuSO4.5H2O" -> "CuSO₄·5H₂O"; leading water-of-crystallisation numbers stay full size
export const prettyFormula = (formula) => formula
  .split('.')
  .map((part) => {
    const m = part.match(/^(\d+)(.*)$/);
    const lead = m ? m[1] : '';
    const body = m ? m[2] : part;
    return lead + body.replace(/([A-Za-z)])(\d+)/g, (_, a, d) => a + d.split('').map((c) => SUB[c]).join(''));
  })
  .join('·');

// ---------------------------------------------------------------------------
// Number formatting (3 significant figures, × 10ⁿ for very large / small values)
// ---------------------------------------------------------------------------
const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
export const sf = (x, n = 3) => {
  if (!Number.isFinite(x)) return '–';
  if (x === 0) return '0';
  const abs = Math.abs(x);
  if (abs >= 1e5 || abs < 1e-3) {
    const [mant, exp] = x.toExponential(n - 1).split('e');
    const e = String(parseInt(exp, 10)).split('').map((c) => SUP[c]).join('');
    return `${mant} × 10${e}`;
  }
  return abs >= 10 ** (n - 1) ? String(Number(x.toPrecision(n))) : x.toPrecision(n);
};
const round3 = (x) => Number(x.toPrecision(3));
const mrStr = (x) => (x < 10 ? x.toFixed(2) : x.toFixed(1));
export const arStr = (el) => (el === 'H' || el === 'Li' ? AR[el].toFixed(2) : AR[el].toFixed(1));

// ---------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------
export const MASS_UNITS = {
  mg: { label: 'mg', toGrams: 1e-3 },
  g: { label: 'g', toGrams: 1 },
  kg: { label: 'kg', toGrams: 1e3 },
  t: { label: 'tonnes', toGrams: 1e6 },
};
export const VOLUME_UNITS = {
  cm3: { label: 'cm³', toDm3: 1e-3 },
  dm3: { label: 'dm³', toDm3: 1 },
  m3: { label: 'm³', toDm3: 1e3 },
};

// ---------------------------------------------------------------------------
// Reaction bank
// s: state, ringH: H atoms on a benzene ring (examiners report these get dropped from Mr),
// scale: 'lab' | 'industrial' (industrial questions use kg / tonnes)
// desired: index into products of the useful product
// ---------------------------------------------------------------------------
const sp = (n, f, s, name, extra = {}) => ({ n, f, s, name, ...extra });

export const REACTIONS = [
  // ---- Inorganic, lab scale ----
  { id: 'mg-o2', context: 'Magnesium ribbon is burned in air to form magnesium oxide.', scale: 'lab',
    reactants: [sp(2, 'Mg', 's', 'magnesium'), sp(1, 'O2', 'g', 'oxygen')], products: [sp(2, 'MgO', 's', 'magnesium oxide')], desired: 0 },
  { id: 'mg-hcl', context: 'Magnesium reacts with excess dilute hydrochloric acid.', scale: 'lab',
    reactants: [sp(1, 'Mg', 's', 'magnesium'), sp(2, 'HCl', 'aq', 'hydrochloric acid')], products: [sp(1, 'MgCl2', 'aq', 'magnesium chloride'), sp(1, 'H2', 'g', 'hydrogen')], desired: 0 },
  { id: 'zn-h2so4', context: 'Zinc granules react with dilute sulfuric acid to make zinc sulfate.', scale: 'lab',
    reactants: [sp(1, 'Zn', 's', 'zinc'), sp(1, 'H2SO4', 'aq', 'sulfuric acid')], products: [sp(1, 'ZnSO4', 'aq', 'zinc sulfate'), sp(1, 'H2', 'g', 'hydrogen')], desired: 0 },
  { id: 'al-hcl', context: 'Aluminium powder reacts with hydrochloric acid.', scale: 'lab',
    reactants: [sp(2, 'Al', 's', 'aluminium'), sp(6, 'HCl', 'aq', 'hydrochloric acid')], products: [sp(2, 'AlCl3', 'aq', 'aluminium chloride'), sp(3, 'H2', 'g', 'hydrogen')], desired: 0 },
  { id: 'nahco3-heat', context: 'Sodium hydrogencarbonate is heated strongly and decomposes.', scale: 'lab',
    reactants: [sp(2, 'NaHCO3', 's', 'sodium hydrogencarbonate')], products: [sp(1, 'Na2CO3', 's', 'sodium carbonate'), sp(1, 'H2O', 'g', 'water'), sp(1, 'CO2', 'g', 'carbon dioxide')], desired: 0 },
  { id: 'mgco3-hcl', context: 'Magnesium carbonate reacts with hydrochloric acid.', scale: 'lab',
    reactants: [sp(1, 'MgCO3', 's', 'magnesium carbonate'), sp(2, 'HCl', 'aq', 'hydrochloric acid')], products: [sp(1, 'MgCl2', 'aq', 'magnesium chloride'), sp(1, 'H2O', 'l', 'water'), sp(1, 'CO2', 'g', 'carbon dioxide')], desired: 0 },
  { id: 'na2co3-hcl', context: 'Anhydrous sodium carbonate is neutralised with hydrochloric acid.', scale: 'lab',
    reactants: [sp(1, 'Na2CO3', 's', 'sodium carbonate'), sp(2, 'HCl', 'aq', 'hydrochloric acid')], products: [sp(2, 'NaCl', 'aq', 'sodium chloride'), sp(1, 'H2O', 'l', 'water'), sp(1, 'CO2', 'g', 'carbon dioxide')], desired: 0 },
  { id: 'kclo3-heat', context: 'Potassium chlorate(V) is heated with a catalyst to release oxygen.', scale: 'lab',
    reactants: [sp(2, 'KClO3', 's', 'potassium chlorate(V)')], products: [sp(2, 'KCl', 's', 'potassium chloride'), sp(3, 'O2', 'g', 'oxygen')], desired: 1 },
  { id: 'h2o2-decomp', context: 'Hydrogen peroxide decomposes in the presence of manganese(IV) oxide.', scale: 'lab',
    reactants: [sp(2, 'H2O2', 'aq', 'hydrogen peroxide')], products: [sp(2, 'H2O', 'l', 'water'), sp(1, 'O2', 'g', 'oxygen')], desired: 1 },
  { id: 'znco3-heat', context: 'Zinc carbonate is heated until no more gas is given off.', scale: 'lab',
    reactants: [sp(1, 'ZnCO3', 's', 'zinc carbonate')], products: [sp(1, 'ZnO', 's', 'zinc oxide'), sp(1, 'CO2', 'g', 'carbon dioxide')], desired: 0 },
  { id: 'pbno3-heat', context: 'Lead(II) nitrate is heated strongly in a fume cupboard.', scale: 'lab',
    reactants: [sp(2, 'Pb(NO3)2', 's', 'lead(II) nitrate')], products: [sp(2, 'PbO', 's', 'lead(II) oxide'), sp(4, 'NO2', 'g', 'nitrogen dioxide'), sp(1, 'O2', 'g', 'oxygen')], desired: 0 },
  { id: 'ca-h2o', context: 'Calcium reacts with cold water.', scale: 'lab',
    reactants: [sp(1, 'Ca', 's', 'calcium'), sp(2, 'H2O', 'l', 'water')], products: [sp(1, 'Ca(OH)2', 'aq', 'calcium hydroxide'), sp(1, 'H2', 'g', 'hydrogen')], desired: 0 },
  { id: 'na-h2o', context: 'A small piece of sodium is added to water.', scale: 'lab',
    reactants: [sp(2, 'Na', 's', 'sodium'), sp(2, 'H2O', 'l', 'water')], products: [sp(2, 'NaOH', 'aq', 'sodium hydroxide'), sp(1, 'H2', 'g', 'hydrogen')], desired: 0 },
  { id: 'li-h2o', context: 'Lithium reacts with water.', scale: 'lab',
    reactants: [sp(2, 'Li', 's', 'lithium'), sp(2, 'H2O', 'l', 'water')], products: [sp(2, 'LiOH', 'aq', 'lithium hydroxide'), sp(1, 'H2', 'g', 'hydrogen')], desired: 0 },
  { id: 'fe-cl2', context: 'Chlorine gas is passed over hot iron wool.', scale: 'lab',
    reactants: [sp(2, 'Fe', 's', 'iron'), sp(3, 'Cl2', 'g', 'chlorine')], products: [sp(2, 'FeCl3', 's', 'iron(III) chloride')], desired: 0 },
  { id: 'agno3-nacl', context: 'Silver nitrate solution is added to sodium chloride solution and the precipitate is weighed.', scale: 'lab',
    reactants: [sp(1, 'AgNO3', 'aq', 'silver nitrate'), sp(1, 'NaCl', 'aq', 'sodium chloride')], products: [sp(1, 'AgCl', 's', 'silver chloride'), sp(1, 'NaNO3', 'aq', 'sodium nitrate')], desired: 0 },
  { id: 'cuo-h2so4-hyd', context: 'Copper(II) oxide is dissolved in sulfuric acid and the solution crystallised to give blue copper(II) sulfate crystals.', scale: 'lab',
    reactants: [sp(1, 'CuO', 's', 'copper(II) oxide'), sp(1, 'H2SO4', 'aq', 'sulfuric acid'), sp(4, 'H2O', 'l', 'water')], products: [sp(1, 'CuSO4.5H2O', 's', 'hydrated copper(II) sulfate')], desired: 0 },
  { id: 'cuso4-dehyd', context: 'Hydrated copper(II) sulfate is heated to constant mass to remove the water of crystallisation.', scale: 'lab',
    reactants: [sp(1, 'CuSO4.5H2O', 's', 'hydrated copper(II) sulfate')], products: [sp(1, 'CuSO4', 's', 'anhydrous copper(II) sulfate'), sp(5, 'H2O', 'g', 'water')], desired: 0 },
  { id: 'mgso4-dehyd', context: 'Epsom salts (hydrated magnesium sulfate) are heated to remove the water of crystallisation.', scale: 'lab',
    reactants: [sp(1, 'MgSO4.7H2O', 's', 'hydrated magnesium sulfate')], products: [sp(1, 'MgSO4', 's', 'anhydrous magnesium sulfate'), sp(7, 'H2O', 'g', 'water')], desired: 0 },
  { id: 'washing-soda-hcl', context: 'Washing soda crystals (hydrated sodium carbonate) react with hydrochloric acid.', scale: 'lab',
    reactants: [sp(1, 'Na2CO3.10H2O', 's', 'hydrated sodium carbonate'), sp(2, 'HCl', 'aq', 'hydrochloric acid')], products: [sp(2, 'NaCl', 'aq', 'sodium chloride'), sp(1, 'CO2', 'g', 'carbon dioxide'), sp(11, 'H2O', 'l', 'water')], desired: 0 },
  { id: 'bacl2-hyd-sulfate', context: 'Hydrated barium chloride solution is added to sodium sulfate solution; the barium sulfate precipitate is filtered and dried.', scale: 'lab',
    reactants: [sp(1, 'BaCl2.2H2O', 'aq', 'hydrated barium chloride'), sp(1, 'Na2SO4', 'aq', 'sodium sulfate')], products: [sp(1, 'BaSO4', 's', 'barium sulfate'), sp(2, 'NaCl', 'aq', 'sodium chloride'), sp(2, 'H2O', 'l', 'water')], desired: 0 },
  { id: 'feso4-hyd', context: 'Iron is dissolved in sulfuric acid and green iron(II) sulfate crystals are grown from the solution.', scale: 'lab',
    reactants: [sp(1, 'Fe', 's', 'iron'), sp(1, 'H2SO4', 'aq', 'sulfuric acid'), sp(7, 'H2O', 'l', 'water')], products: [sp(1, 'FeSO4.7H2O', 's', 'hydrated iron(II) sulfate'), sp(1, 'H2', 'g', 'hydrogen')], desired: 0 },
  { id: 'propane-comb', context: 'Propane burns completely in oxygen.', scale: 'lab',
    reactants: [sp(1, 'C3H8', 'g', 'propane'), sp(5, 'O2', 'g', 'oxygen')], products: [sp(3, 'CO2', 'g', 'carbon dioxide'), sp(4, 'H2O', 'l', 'water')], desired: 0 },
  { id: 'butane-comb', context: 'Butane burns completely in oxygen.', scale: 'lab',
    reactants: [sp(2, 'C4H10', 'g', 'butane'), sp(13, 'O2', 'g', 'oxygen')], products: [sp(8, 'CO2', 'g', 'carbon dioxide'), sp(10, 'H2O', 'l', 'water')], desired: 0 },

  // ---- Industrial scale (kg / tonnes) ----
  { id: 'limestone', context: 'Limestone is decomposed in a lime kiln to make quicklime.', scale: 'industrial',
    reactants: [sp(1, 'CaCO3', 's', 'calcium carbonate')], products: [sp(1, 'CaO', 's', 'calcium oxide'), sp(1, 'CO2', 'g', 'carbon dioxide')], desired: 0 },
  { id: 'blast-furnace', context: 'Iron(III) oxide is reduced by carbon monoxide in a blast furnace.', scale: 'industrial',
    reactants: [sp(1, 'Fe2O3', 's', 'iron(III) oxide'), sp(3, 'CO', 'g', 'carbon monoxide')], products: [sp(2, 'Fe', 'l', 'iron'), sp(3, 'CO2', 'g', 'carbon dioxide')], desired: 0 },
  { id: 'thermite', context: 'The thermite reaction is used to weld railway lines.', scale: 'industrial',
    reactants: [sp(1, 'Fe2O3', 's', 'iron(III) oxide'), sp(2, 'Al', 's', 'aluminium')], products: [sp(1, 'Al2O3', 's', 'aluminium oxide'), sp(2, 'Fe', 'l', 'iron')], desired: 1 },
  { id: 'haber', context: 'Ammonia is manufactured by the Haber process.', scale: 'industrial',
    reactants: [sp(1, 'N2', 'g', 'nitrogen'), sp(3, 'H2', 'g', 'hydrogen')], products: [sp(2, 'NH3', 'g', 'ammonia')], desired: 0 },
  { id: 'contact', context: 'Sulfur dioxide is oxidised in the Contact process.', scale: 'industrial',
    reactants: [sp(2, 'SO2', 'g', 'sulfur dioxide'), sp(1, 'O2', 'g', 'oxygen')], products: [sp(2, 'SO3', 'g', 'sulfur trioxide')], desired: 0 },
  { id: 'ostwald', context: 'Ammonia is oxidised over a platinum catalyst in the first stage of nitric acid manufacture.', scale: 'industrial',
    reactants: [sp(4, 'NH3', 'g', 'ammonia'), sp(5, 'O2', 'g', 'oxygen')], products: [sp(4, 'NO', 'g', 'nitrogen monoxide'), sp(6, 'H2O', 'g', 'water')], desired: 0 },
  { id: 'solvay', context: 'The overall equation for the Solvay process, used to make sodium carbonate.', scale: 'industrial',
    reactants: [sp(2, 'NaCl', 'aq', 'sodium chloride'), sp(1, 'CaCO3', 's', 'calcium carbonate')], products: [sp(1, 'Na2CO3', 's', 'sodium carbonate'), sp(1, 'CaCl2', 'aq', 'calcium chloride')], desired: 0 },
  { id: 'steam-reform', context: 'Hydrogen is manufactured by steam reforming of methane.', scale: 'industrial',
    reactants: [sp(1, 'CH4', 'g', 'methane'), sp(1, 'H2O', 'g', 'steam')], products: [sp(1, 'CO', 'g', 'carbon monoxide'), sp(3, 'H2', 'g', 'hydrogen')], desired: 1 },
  { id: 'kroll', context: 'Titanium is extracted by reducing titanium(IV) chloride with sodium.', scale: 'industrial',
    reactants: [sp(1, 'TiCl4', 'g', 'titanium(IV) chloride'), sp(4, 'Na', 'l', 'sodium')], products: [sp(1, 'Ti', 's', 'titanium'), sp(4, 'NaCl', 's', 'sodium chloride')], desired: 0 },
  { id: 'amm-sulfate', context: 'Ammonium sulfate fertiliser is made from ammonia and sulfuric acid.', scale: 'industrial',
    reactants: [sp(2, 'NH3', 'g', 'ammonia'), sp(1, 'H2SO4', 'aq', 'sulfuric acid')], products: [sp(1, '(NH4)2SO4', 'aq', 'ammonium sulfate')], desired: 0 },
  { id: 'amm-nitrate', context: 'Ammonium nitrate fertiliser is made by neutralising nitric acid with ammonia.', scale: 'industrial',
    reactants: [sp(1, 'NH3', 'g', 'ammonia'), sp(1, 'HNO3', 'aq', 'nitric acid')], products: [sp(1, 'NH4NO3', 'aq', 'ammonium nitrate')], desired: 0 },
  { id: 'amm-phosphate', context: 'Ammonium phosphate fertiliser is made from ammonia and phosphoric acid.', scale: 'industrial',
    reactants: [sp(3, 'NH3', 'g', 'ammonia'), sp(1, 'H3PO4', 'aq', 'phosphoric acid')], products: [sp(1, '(NH4)3PO4', 'aq', 'ammonium phosphate')], desired: 0 },
  { id: 'chalcopyrite', context: 'Copper is extracted from chalcopyrite ore by roasting.', scale: 'industrial',
    reactants: [sp(2, 'CuFeS2', 's', 'chalcopyrite'), sp(5, 'O2', 'g', 'oxygen')], products: [sp(2, 'Cu', 's', 'copper'), sp(2, 'FeO', 's', 'iron(II) oxide'), sp(4, 'SO2', 'g', 'sulfur dioxide')], desired: 0 },
  { id: 'ethanol-hydration', context: 'Ethanol is manufactured by the catalytic hydration of ethene.', scale: 'industrial',
    reactants: [sp(1, 'C2H4', 'g', 'ethene'), sp(1, 'H2O', 'g', 'steam')], products: [sp(1, 'C2H5OH', 'g', 'ethanol')], desired: 0 },
  { id: 'fermentation', context: 'Glucose is fermented by yeast to produce ethanol.', scale: 'industrial',
    reactants: [sp(1, 'C6H12O6', 'aq', 'glucose')], products: [sp(2, 'C2H5OH', 'aq', 'ethanol'), sp(2, 'CO2', 'g', 'carbon dioxide')], desired: 0 },

  // ---- Organic, lab scale ----
  { id: 'ethyl-ethanoate', context: 'Ethanol is heated under reflux with ethanoic acid and a few drops of concentrated sulfuric acid.', scale: 'lab',
    reactants: [sp(1, 'C2H5OH', 'l', 'ethanol'), sp(1, 'CH3COOH', 'l', 'ethanoic acid')], products: [sp(1, 'CH3COOC2H5', 'l', 'ethyl ethanoate'), sp(1, 'H2O', 'l', 'water')], desired: 0 },
  { id: 'methyl-benzoate', context: 'Benzenecarboxylic acid is esterified with methanol using an acid catalyst.', scale: 'lab',
    reactants: [sp(1, 'C6H5COOH', 's', 'benzenecarboxylic acid', { ringH: 5 }), sp(1, 'CH3OH', 'l', 'methanol')], products: [sp(1, 'C6H5COOCH3', 'l', 'methyl benzenecarboxylate', { ringH: 5 }), sp(1, 'H2O', 'l', 'water')], desired: 0 },
  { id: 'nitrobenzene', context: 'Benzene is nitrated using a mixture of concentrated nitric and sulfuric acids.', scale: 'lab',
    reactants: [sp(1, 'C6H6', 'l', 'benzene', { ringH: 6 }), sp(1, 'HNO3', 'l', 'nitric acid')], products: [sp(1, 'C6H5NO2', 'l', 'nitrobenzene', { ringH: 5 }), sp(1, 'H2O', 'l', 'water')], desired: 0 },
  { id: 'bromobenzene', context: 'Benzene reacts with bromine in the presence of an iron(III) bromide catalyst.', scale: 'lab',
    reactants: [sp(1, 'C6H6', 'l', 'benzene', { ringH: 6 }), sp(1, 'Br2', 'l', 'bromine')], products: [sp(1, 'C6H5Br', 'l', 'bromobenzene', { ringH: 5 }), sp(1, 'HBr', 'g', 'hydrogen bromide')], desired: 0 },
  { id: 'aspirin', context: 'Aspirin is made by reacting 2-hydroxybenzenecarboxylic acid (salicylic acid) with ethanoic anhydride.', scale: 'lab',
    reactants: [sp(1, 'C6H4(OH)COOH', 's', '2-hydroxybenzenecarboxylic acid', { ringH: 4 }), sp(1, '(CH3CO)2O', 'l', 'ethanoic anhydride')], products: [sp(1, 'C6H4(OCOCH3)COOH', 's', 'aspirin', { ringH: 4 }), sp(1, 'CH3COOH', 'l', 'ethanoic acid')], desired: 0 },
  { id: 'tribromophenol', context: 'Bromine water is added to phenol and a white precipitate forms.', scale: 'lab',
    reactants: [sp(1, 'C6H5OH', 'aq', 'phenol', { ringH: 5 }), sp(3, 'Br2', 'aq', 'bromine')], products: [sp(1, 'C6H2Br3OH', 's', '2,4,6-tribromophenol', { ringH: 2 }), sp(3, 'HBr', 'aq', 'hydrogen bromide')], desired: 0 },
  { id: 'phenylethanoate', context: 'Phenol reacts with ethanoyl chloride to form an ester.', scale: 'lab',
    reactants: [sp(1, 'C6H5OH', 'l', 'phenol', { ringH: 5 }), sp(1, 'CH3COCl', 'l', 'ethanoyl chloride')], products: [sp(1, 'CH3COOC6H5', 'l', 'phenyl ethanoate', { ringH: 5 }), sp(1, 'HCl', 'g', 'hydrogen chloride')], desired: 0 },
  { id: 'bromobutane', context: '1-Bromobutane is prepared from butan-1-ol and hydrogen bromide.', scale: 'lab',
    reactants: [sp(1, 'C4H9OH', 'l', 'butan-1-ol'), sp(1, 'HBr', 'g', 'hydrogen bromide')], products: [sp(1, 'C4H9Br', 'l', '1-bromobutane'), sp(1, 'H2O', 'l', 'water')], desired: 0 },
  { id: 'bromoethane-hydrolysis', context: 'Bromoethane is hydrolysed by warming with aqueous sodium hydroxide.', scale: 'lab',
    reactants: [sp(1, 'C2H5Br', 'l', 'bromoethane'), sp(1, 'NaOH', 'aq', 'sodium hydroxide')], products: [sp(1, 'C2H5OH', 'aq', 'ethanol'), sp(1, 'NaBr', 'aq', 'sodium bromide')], desired: 0 },
  { id: 'dibromoethane', context: 'Ethene is bubbled through bromine.', scale: 'lab',
    reactants: [sp(1, 'C2H4', 'g', 'ethene'), sp(1, 'Br2', 'l', 'bromine')], products: [sp(1, 'CH2BrCH2Br', 'l', '1,2-dibromoethane')], desired: 0 },
  { id: 'chloromethane', context: 'Methane reacts with chlorine in ultraviolet light.', scale: 'lab',
    reactants: [sp(1, 'CH4', 'g', 'methane'), sp(1, 'Cl2', 'g', 'chlorine')], products: [sp(1, 'CH3Cl', 'g', 'chloromethane'), sp(1, 'HCl', 'g', 'hydrogen chloride')], desired: 0 },
  { id: 'cyclohexanol-dehyd', context: 'Cyclohexanol is dehydrated by heating with concentrated phosphoric acid.', scale: 'lab',
    reactants: [sp(1, 'C6H11OH', 'l', 'cyclohexanol')], products: [sp(1, 'C6H10', 'l', 'cyclohexene'), sp(1, 'H2O', 'l', 'water')], desired: 0 },
  { id: 'propyl-ethanoate', context: 'Propan-1-ol is warmed with ethanoic acid and an acid catalyst.', scale: 'lab',
    reactants: [sp(1, 'C3H7OH', 'l', 'propan-1-ol'), sp(1, 'CH3COOH', 'l', 'ethanoic acid')], products: [sp(1, 'CH3COOC3H7', 'l', 'propyl ethanoate'), sp(1, 'H2O', 'l', 'water')], desired: 0 },
];

// ---------------------------------------------------------------------------
// Species helpers
// ---------------------------------------------------------------------------
const withMr = (s) => ({ ...s, mr: molarMass(s.f), pretty: prettyFormula(s.f) });
const decorate = (rx) => ({ ...rx, reactants: rx.reactants.map(withMr), products: rx.products.map(withMr) });
export const DECORATED_REACTIONS = REACTIONS.map(decorate);

export const equationString = (rx) => {
  const side = (arr) => arr.map((s) => `${s.n > 1 ? `${s.n}` : ''}${s.pretty}(${s.s})`).join(' + ');
  return `${side(rx.reactants)} → ${side(rx.products)}`;
};

const isHydrate = (s) => s.f.includes('.');
const anhydrousMr = (s) => molarMass(s.f.split('.')[0]);
const ringlessMr = (s) => s.mr - (s.ringH || 0) * AR.H;
const isGas = (s) => s.s === 'g';
// For solids/liquids/aqueous solids we quote masses; skip water as a "weighed" species and pure solvents
const isWeighable = (s) => !(s.f === 'H2O' && s.s !== 's') && !(s.s === 'aq' && ['HCl', 'H2SO4', 'HNO3', 'H3PO4'].includes(s.f));

export const ELIGIBILITY = {
  mass: (rx) => rx.reactants.some(isWeighable) && rx.products.some(isWeighable),
  yield: (rx) => rx.reactants.some(isWeighable) && isWeighable(rx.products[rx.desired]),
  atom: (rx) => rx.products.length >= 2,
  limiting: (rx) => rx.reactants.filter(isWeighable).length >= 2,
  gas: (rx) => [...rx.reactants, ...rx.products].some(isGas) && [...rx.reactants, ...rx.products].some((s) => !isGas(s) && isWeighable(s)),
};

export const MODES = [
  { value: 'mass', letter: 'M', label: 'Reacting Masses', shortLabel: 'Masses' },
  { value: 'yield', letter: 'Y', label: 'Percentage Yield', shortLabel: '% Yield' },
  { value: 'atom', letter: 'A', label: 'Atom Economy', shortLabel: 'Atom Economy' },
  { value: 'limiting', letter: 'L', label: 'Limiting Reagent', shortLabel: 'Limiting' },
  { value: 'gas', letter: 'G', label: 'Gas Volumes', shortLabel: 'Gas Volumes' },
];

export const poolSize = (mode) => DECORATED_REACTIONS.filter(ELIGIBILITY[mode]).length;

// ---------------------------------------------------------------------------
// Trap helpers
// ---------------------------------------------------------------------------
const addTrap = (traps, value, message) => {
  if (!Number.isFinite(value) || value <= 0) return;
  traps.push({ value, message });
};

// Remove traps that coincide with the correct answer (or with each other)
const cleanTraps = (traps, correct) => {
  const out = [];
  traps.forEach((t) => {
    if (Math.abs(t.value - correct) / correct < 0.03) return;
    const twin = out.find((o) => Math.abs(o.value - t.value) / t.value < 0.035);
    if (twin) {
      twin.message = `${twin.message} Or: ${t.message}`;
      return;
    }
    out.push({ ...t });
  });
  return out;
};

const mrLine = (s) => {
  const counts = parseFormula(s.f);
  const entries = Object.entries(counts);
  if (entries.length === 1 && entries[0][1] === 1) return `Aᵣ(${s.pretty}) = ${arStr(entries[0][0])}`;
  const parts = entries.map(([el, n]) => (n > 1 ? `${n}(${arStr(el)})` : arStr(el)));
  return `Mᵣ(${s.pretty}) = ${parts.join(' + ')} = ${mrStr(s.mr)}`;
};

const ratioText = (a, b) => `${a.n} ${a.pretty} : ${b.n} ${b.pretty}`;

const pickMassAmount = (rng, s, scale) => {
  // Choose a sensible number of moles then convert to a 3 s.f. mass in the chosen unit
  if (scale === 'industrial') {
    const unit = rng.pick(['t', 't', 'kg']);
    const grams = unit === 't' ? rng.float(2, 900) * 1e6 : rng.float(50, 950) * 1e3;
    const shown = round3(grams / MASS_UNITS[unit].toGrams);
    return { unit, shown, grams: shown * MASS_UNITS[unit].toGrams };
  }
  const moles = rng.float(0.012, 0.35);
  let grams = moles * s.mr;
  let unit = 'g';
  if (grams < 0.5 && rng.chance(0.5)) unit = 'mg';
  grams = Math.min(Math.max(grams, 0.15), 60);
  const shown = round3(grams / MASS_UNITS[unit].toGrams);
  return { unit, shown, grams: shown * MASS_UNITS[unit].toGrams };
};

const pickAnswerUnit = (rng, givenUnit, scale) => {
  if (scale === 'industrial') return rng.pick(['t', 'kg', 't']);
  if (givenUnit === 'mg') return rng.pick(['mg', 'g']);
  return 'g';
};

const fmtMass = (shown, unit) => `${sf(shown)} ${MASS_UNITS[unit].label}`;

const unitStep = (amt) => (amt.unit === 'g'
  ? null
  : `Convert to grams first: ${fmtMass(amt.shown, amt.unit)} = ${sf(amt.shown)} × ${amt.unit === 'mg' ? '10⁻³' : amt.unit === 'kg' ? '10³' : '10⁶'} g = ${sf(amt.grams)} g`);

// ---------------------------------------------------------------------------
// Generators
// ---------------------------------------------------------------------------
const genMass = (rng, rx) => {
  const weighable = [...rx.reactants.filter(isWeighable).map((s) => ({ s, side: 'r' })), ...rx.products.filter(isWeighable).map((s) => ({ s, side: 'p' }))];
  const fromChoices = weighable;
  let from = rng.pick(fromChoices);
  let toChoices = weighable.filter((w) => w.s !== from.s && w.side !== from.side);
  if (toChoices.length === 0) toChoices = weighable.filter((w) => w.s !== from.s);
  // Prefer reactant -> product most of the time
  if (from.side === 'p' && rng.chance(0.6)) {
    const r = weighable.filter((w) => w.side === 'r');
    if (r.length) { from = rng.pick(r); toChoices = weighable.filter((w) => w.side === 'p'); }
  }
  const desiredP = rx.products[rx.desired];
  const desiredChoice = toChoices.find((w) => w.s === desiredP);
  const to = desiredChoice && rng.chance(0.7) ? desiredChoice : rng.pick(toChoices);
  const A = from.s; const B = to.s;
  const amt = pickMassAmount(rng, A, rx.scale);
  const ansUnit = pickAnswerUnit(rng, amt.unit, rx.scale);
  const molA = amt.grams / A.mr;
  const molB = molA * (B.n / A.n);
  const gramsB = molB * B.mr;
  const answer = gramsB / MASS_UNITS[ansUnit].toGrams;

  const verb = from.side === 'r' && to.side === 'p' ? 'Calculate the maximum mass of' : from.side === 'p' && to.side === 'r' ? 'Calculate the minimum mass of' : 'Calculate the mass of';
  const text = from.side === 'r'
    ? `${rx.context} ${verb} ${B.name} (${B.pretty}) that can be obtained from ${fmtMass(amt.shown, amt.unit)} of ${A.name} (${A.pretty}). Give your answer in ${MASS_UNITS[ansUnit].label}.`
    : `${rx.context} ${verb} ${B.name} (${B.pretty}) needed to produce ${fmtMass(amt.shown, amt.unit)} of ${A.name} (${A.pretty}). Give your answer in ${MASS_UNITS[ansUnit].label}.`;

  const traps = [];
  const toU = (g) => g / MASS_UNITS[ansUnit].toGrams;
  addTrap(traps, toU(molA * B.mr), `You have ignored the mole ratio. The equation shows ${ratioText(A, B)}, so moles of ${B.pretty} = moles of ${A.pretty} × ${B.n}/${A.n}.`);
  addTrap(traps, toU(molA * (A.n / B.n) * B.mr), `Your mole ratio is upside down. Moles of ${B.pretty} = moles of ${A.pretty} × ${B.n}/${A.n}, not × ${A.n}/${B.n}.`);
  if (A.n > 1) addTrap(traps, toU((amt.grams / (A.n * A.mr)) * (B.n / A.n) * B.mr), `You have multiplied the Mᵣ of ${A.pretty} by its balancing number ${A.n}. Use Mᵣ for one formula unit (${mrStr(A.mr)}); the ${A.n} is only used in the mole ratio.`);
  if (B.n > 1) addTrap(traps, toU(molB * B.n * B.mr), `You have multiplied the Mᵣ of ${B.pretty} by its balancing number. Mass = moles × Mᵣ of one formula unit (${mrStr(B.mr)}).`);
  if (isHydrate(A)) addTrap(traps, toU((amt.grams / anhydrousMr(A)) * (B.n / A.n) * B.mr), `Check the Mᵣ of ${A.pretty}. The water of crystallisation must be included: Mᵣ = ${mrStr(A.mr)}, not ${mrStr(anhydrousMr(A))}.`);
  if (isHydrate(B)) addTrap(traps, toU(molB * anhydrousMr(B)), `Check the Mᵣ of ${B.pretty}. The water of crystallisation must be included: Mᵣ = ${mrStr(B.mr)}, not ${mrStr(anhydrousMr(B))}.`);
  if (A.ringH) addTrap(traps, toU((amt.grams / ringlessMr(A)) * (B.n / A.n) * B.mr), `Check the Mᵣ of ${A.pretty}. Don't forget the hydrogen atoms on the benzene ring: Mᵣ = ${mrStr(A.mr)}.`);
  if (B.ringH) addTrap(traps, toU(molB * ringlessMr(B)), `Check the Mᵣ of ${B.pretty}. Don't forget the hydrogen atoms on the benzene ring: Mᵣ = ${mrStr(B.mr)}.`);
  addTrap(traps, answer * 1000, `Your answer is 1000 times too big. Check your unit conversions (1 kg = 10³ g, 1 tonne = 10⁶ g) and give the answer in ${MASS_UNITS[ansUnit].label}.`);
  addTrap(traps, answer / 1000, `Your answer is 1000 times too small. Check your unit conversions (1 kg = 10³ g, 1 tonne = 10⁶ g) and give the answer in ${MASS_UNITS[ansUnit].label}.`);
  if (amt.unit !== ansUnit) addTrap(traps, gramsB / MASS_UNITS[amt.unit].toGrams, `You have given the answer in ${MASS_UNITS[amt.unit].label}, but the question asks for ${MASS_UNITS[ansUnit].label}.`);
  if (amt.unit === 't') addTrap(traps, answer * 1e6, 'You appear to have treated tonnes as grams. 1 tonne = 10⁶ g.');

  const steps = [
    unitStep(amt),
    `${mrLine(A)}`,
    `n(${A.pretty}) = mass ÷ Mᵣ = ${sf(amt.grams)} ÷ ${mrStr(A.mr)} = ${sf(molA, 4)} mol`,
    `Mole ratio from the equation ${ratioText(A, B)}, so n(${B.pretty}) = ${sf(molA, 4)} × ${B.n}/${A.n} = ${sf(molB, 4)} mol`,
    `${mrLine(B)}`,
    `mass(${B.pretty}) = n × Mᵣ = ${sf(molB, 4)} × ${mrStr(B.mr)} = ${sf(gramsB, 4)} g`,
    ansUnit !== 'g' ? `Convert to ${MASS_UNITS[ansUnit].label}: ${sf(gramsB, 4)} g = ${sf(answer)} ${MASS_UNITS[ansUnit].label}` : null,
  ].filter(Boolean);

  return {
    text, answer, unit: MASS_UNITS[ansUnit].label, label: `mass of ${B.pretty} =`,
    traps: cleanTraps(traps, answer), steps, species: [A, B],
    final: `${sf(answer)} ${MASS_UNITS[ansUnit].label}`,
  };
};

const genYield = (rng, rx) => {
  const P = rx.products[rx.desired];
  const A = rng.pick(rx.reactants.filter(isWeighable));
  const variant = rng.pick(['percent', 'percent', 'actual', 'needed']);
  const amt = pickMassAmount(rng, A, rx.scale);
  const molA = amt.grams / A.mr;
  const molP = molA * (P.n / A.n);
  const theoG = molP * P.mr;
  const traps = [];
  let text; let answer; let unit; let label; let steps; let final;
  const base = [
    unitStep(amt),
    `${mrLine(A)}`,
    `n(${A.pretty}) = ${sf(amt.grams)} ÷ ${mrStr(A.mr)} = ${sf(molA, 4)} mol`,
    `Mole ratio ${ratioText(A, P)}, so n(${P.pretty}) = ${sf(molA, 4)} × ${P.n}/${A.n} = ${sf(molP, 4)} mol`,
    `${mrLine(P)}`,
    `Theoretical (maximum) mass of ${P.pretty} = ${sf(molP, 4)} × ${mrStr(P.mr)} = ${sf(theoG, 4)} g`,
  ].filter(Boolean);
  const mrTraps = (fn) => {
    if (isHydrate(P)) addTrap(traps, fn(molP * anhydrousMr(P)), `Check the Mᵣ of ${P.pretty}: the water of crystallisation is part of the product, so Mᵣ = ${mrStr(P.mr)}, not ${mrStr(anhydrousMr(P))}.`);
    if (isHydrate(A)) addTrap(traps, fn((amt.grams / anhydrousMr(A)) * (P.n / A.n) * P.mr), `Check the Mᵣ of ${A.pretty}: include the water of crystallisation (Mᵣ = ${mrStr(A.mr)}).`);
    if (P.ringH) addTrap(traps, fn(molP * ringlessMr(P)), `Check the Mᵣ of ${P.pretty}. Examiners regularly see the hydrogen atoms on the benzene ring left out: Mᵣ = ${mrStr(P.mr)}.`);
    if (A.ringH) addTrap(traps, fn((amt.grams / ringlessMr(A)) * (P.n / A.n) * P.mr), `Check the Mᵣ of ${A.pretty}. Don't forget the hydrogen atoms on the benzene ring: Mᵣ = ${mrStr(A.mr)}.`);
    addTrap(traps, fn(molA * P.mr), `You have ignored the mole ratio ${ratioText(A, P)} when finding the moles of ${P.pretty}.`);
  };

  if (variant === 'percent') {
    const y = rng.float(38, 94);
    const actualUnit = amt.unit === 't' ? rng.pick(['t', 'kg']) : amt.unit;
    const actualShown = round3((theoG * y) / 100 / MASS_UNITS[actualUnit].toGrams);
    const actualG = actualShown * MASS_UNITS[actualUnit].toGrams;
    answer = (actualG / theoG) * 100;
    unit = '%'; label = '% yield =';
    text = `${rx.context} ${rx.scale === 'industrial' ? 'A plant processes' : 'A student starts with'} ${fmtMass(amt.shown, amt.unit)} of ${A.name} (${A.pretty}), with all other reactants in excess, and obtains ${fmtMass(actualShown, actualUnit)} of ${P.name} (${P.pretty}). Calculate the percentage yield.`;
    addTrap(traps, (actualG / amt.grams) * 100, `You have divided the mass of product by the mass of reactant. Examiners see this every year and it scores very little. % yield compares actual and theoretical amounts of the same product: work out the maximum mass of ${P.pretty} from moles first.`);
    addTrap(traps, (theoG / actualG) * 100, '% yield = actual ÷ theoretical × 100, not theoretical ÷ actual.');
    mrTraps((g) => (actualG / g) * 100);
    if (actualUnit !== amt.unit || amt.unit !== 'g') {
      addTrap(traps, answer * 1000, 'Your yield is 1000 times too big: convert both masses to the same unit (g) before comparing.');
      addTrap(traps, answer / 1000, 'Your yield is 1000 times too small: convert both masses to the same unit (g) before comparing.');
    }
    steps = [...base,
      actualUnit !== 'g' ? `Actual mass = ${fmtMass(actualShown, actualUnit)} = ${sf(actualG, 4)} g` : null,
      `% yield = actual ÷ theoretical × 100 = ${sf(actualG, 4)} ÷ ${sf(theoG, 4)} × 100 = ${sf(answer)}%`,
    ].filter(Boolean);
    final = `${sf(answer)}%`;
  } else if (variant === 'actual') {
    const y = rng.int(40, 95);
    const ansUnit = pickAnswerUnit(rng, amt.unit, rx.scale);
    answer = (theoG * y) / 100 / MASS_UNITS[ansUnit].toGrams;
    unit = MASS_UNITS[ansUnit].label; label = `mass of ${P.pretty} =`;
    text = `${rx.context} ${fmtMass(amt.shown, amt.unit)} of ${A.name} (${A.pretty}) reacts completely and the percentage yield of ${P.name} (${P.pretty}) is ${y}%. Calculate the mass of ${P.pretty} obtained, in ${MASS_UNITS[ansUnit].label}.`;
    const toU = (g) => g / MASS_UNITS[ansUnit].toGrams;
    addTrap(traps, toU(theoG), `You have not used the ${y}% yield. This is the most common error examiners report on this type of question: multiply the theoretical mass by ${y}/100.`);
    addTrap(traps, toU((theoG * 100) / y), `You divided by the yield. The actual mass must be smaller than the theoretical mass, so multiply by ${y}/100.`);
    mrTraps((g) => toU((g * y) / 100));
    addTrap(traps, answer * 1000, 'Your answer is 1000 times too big. Check your unit conversions.');
    addTrap(traps, answer / 1000, 'Your answer is 1000 times too small. Check your unit conversions.');
    if (amt.unit === 't') addTrap(traps, answer * 1e6, 'You appear to have treated tonnes as grams. 1 tonne = 10⁶ g.');
    steps = [...base,
      `Actual mass = theoretical × ${y}/100 = ${sf(theoG, 4)} × ${y / 100} = ${sf((theoG * y) / 100, 4)} g`,
      ansUnit !== 'g' ? `Convert: = ${sf(answer)} ${MASS_UNITS[ansUnit].label}` : null,
    ].filter(Boolean);
    final = `${sf(answer)} ${unit}`;
  } else {
    // needed: target mass of product at y% → mass of reactant required
    const y = rng.int(45, 92);
    const targetUnit = amt.unit;
    const targetShown = round3(theoG / MASS_UNITS[targetUnit].toGrams);
    const targetG = targetShown * MASS_UNITS[targetUnit].toGrams;
    const ansUnit = pickAnswerUnit(rng, targetUnit, rx.scale);
    const nP = targetG / P.mr;
    const nPneeded = nP * 100 / y;
    const nA = nPneeded * (A.n / P.n);
    const gA = nA * A.mr;
    answer = gA / MASS_UNITS[ansUnit].toGrams;
    unit = MASS_UNITS[ansUnit].label; label = `mass of ${A.pretty} =`;
    text = `${rx.context} The process has a percentage yield of ${y}%. Calculate the minimum mass of ${A.name} (${A.pretty}) needed to obtain ${fmtMass(targetShown, targetUnit)} of ${P.name} (${P.pretty}). Give your answer in ${MASS_UNITS[ansUnit].label}.`;
    const toU = (g) => g / MASS_UNITS[ansUnit].toGrams;
    addTrap(traps, toU(nP * (A.n / P.n) * A.mr), `You have not allowed for the ${y}% yield. Because some product is lost, you need MORE starting material: divide by ${y}/100.`);
    addTrap(traps, toU(nP * (y / 100) * (A.n / P.n) * A.mr), `You multiplied by the yield. A yield below 100% means you need more reactant, so divide by ${y}/100.`);
    addTrap(traps, toU(nPneeded * A.mr), `You have ignored the mole ratio ${ratioText(A, P)}.`);
    addTrap(traps, toU(nPneeded * (P.n / A.n) * A.mr), `Your mole ratio is upside down: n(${A.pretty}) = n(${P.pretty}) × ${A.n}/${P.n}.`);
    if (isHydrate(P)) addTrap(traps, toU((targetG / anhydrousMr(P)) * (100 / y) * (A.n / P.n) * A.mr), `Check the Mᵣ of ${P.pretty}: include the water of crystallisation (Mᵣ = ${mrStr(P.mr)}).`);
    if (P.ringH) addTrap(traps, toU((targetG / ringlessMr(P)) * (100 / y) * (A.n / P.n) * A.mr), `Check the Mᵣ of ${P.pretty}: include the hydrogen atoms on the benzene ring (Mᵣ = ${mrStr(P.mr)}).`);
    addTrap(traps, answer * 1000, 'Your answer is 1000 times too big. Check your unit conversions.');
    addTrap(traps, answer / 1000, 'Your answer is 1000 times too small. Check your unit conversions.');
    steps = [
      targetUnit !== 'g' ? `Convert the target mass to grams: ${fmtMass(targetShown, targetUnit)} = ${sf(targetG)} g` : null,
      `${mrLine(P)}`,
      `n(${P.pretty}) wanted = ${sf(targetG)} ÷ ${mrStr(P.mr)} = ${sf(nP, 4)} mol`,
      `Allow for the yield: n(${P.pretty}) that must be made theoretically = ${sf(nP, 4)} ÷ ${y / 100} = ${sf(nPneeded, 4)} mol`,
      `Mole ratio ${ratioText(A, P)}, so n(${A.pretty}) = ${sf(nPneeded, 4)} × ${A.n}/${P.n} = ${sf(nA, 4)} mol`,
      `${mrLine(A)}`,
      `mass(${A.pretty}) = ${sf(nA, 4)} × ${mrStr(A.mr)} = ${sf(gA, 4)} g${ansUnit !== 'g' ? ` = ${sf(answer)} ${MASS_UNITS[ansUnit].label}` : ''}`,
    ].filter(Boolean);
    final = `${sf(answer)} ${unit}`;
  }
  return { text, answer, unit, label, traps: cleanTraps(traps, answer), steps, species: [A, P], final };
};

const genAtom = (rng, rx) => {
  const desiredIdx = rng.chance(0.75) ? rx.desired : rng.int(0, rx.products.length - 1);
  const P = rx.products[desiredIdx];
  const totalR = rx.reactants.reduce((sum, s) => sum + s.n * s.mr, 0);
  const answer = ((P.n * P.mr) / totalR) * 100;
  const traps = [];
  const totalNoCoeff = rx.reactants.reduce((sum, s) => sum + s.mr, 0);
  addTrap(traps, (P.mr / totalNoCoeff) * 100, 'You have ignored the balancing numbers. Multiply each Mᵣ by its coefficient in the equation.');
  if (P.n > 1) addTrap(traps, (P.mr / totalR) * 100, `You have used only one ${P.pretty}. The equation makes ${P.n} ${P.pretty}, so the top line is ${P.n} × ${mrStr(P.mr)}.`);
  const totalPNoCoeff = rx.products.reduce((sum, s) => sum + s.mr, 0);
  addTrap(traps, ((P.n * P.mr) / totalPNoCoeff) * 100, 'Your total mass of products ignores the balancing numbers. Multiply each Mᵣ by its coefficient (e.g. 5H₂O means 5 × 18.0).');
  addTrap(traps, (P.mr / totalPNoCoeff) * 100, 'You have ignored the balancing numbers. Multiply each Mᵣ by its coefficient in the equation.');
  rx.reactants.forEach((s) => {
    if (isHydrate(s)) addTrap(traps, ((P.n * P.mr) / (totalR - s.n * (s.mr - anhydrousMr(s)))) * 100, `Check the Mᵣ of ${s.pretty}: the water of crystallisation must be included (${mrStr(s.mr)}).`);
    if (s.ringH) addTrap(traps, ((P.n * P.mr) / (totalR - s.n * s.ringH * AR.H)) * 100, `Check the Mᵣ of ${s.pretty}: you have left out the hydrogen atoms on the benzene ring.`);
  });
  if (P.ringH) {
    const ring = rx.reactants.reduce((sum, s) => sum + s.n * (s.ringH || 0) * AR.H, 0);
    addTrap(traps, ((P.n * ringlessMr(P)) / (totalR - ring)) * 100, 'You have left out the hydrogen atoms on the benzene ring(s). Examiners report this error every time an aromatic atom economy appears.');
    addTrap(traps, ((P.n * ringlessMr(P)) / totalR) * 100, `Check the Mᵣ of ${P.pretty}: include the hydrogen atoms on the benzene ring (${mrStr(P.mr)}).`);
  }
  if (isHydrate(P)) addTrap(traps, ((P.n * anhydrousMr(P)) / totalR) * 100, `Check the Mᵣ of ${P.pretty}: include the water of crystallisation (${mrStr(P.mr)}).`);
  const others = rx.products.filter((s) => s !== P).reduce((sum, s) => sum + s.n * s.mr, 0);
  addTrap(traps, (others / totalR) * 100, `That is the percentage of waste. Atom economy uses the mass of the DESIRED product (${P.pretty}) on the top line.`);
  addTrap(traps, ((P.n * P.mr) / others) * 100, 'Divide by the total mass of ALL reactants (or all products), not just the other products.');

  const text = `${rx.context} Calculate the atom economy for making ${P.name} (${P.pretty}) by this reaction.`;
  const steps = [
    'Atom economy = (mass of desired product ÷ total mass of reactants) × 100, using Mᵣ × coefficient from the balanced equation.',
    ...rx.reactants.map((s) => `${mrLine(s)}${s.n > 1 ? `; × ${s.n} = ${mrStr(s.n * s.mr)}` : ''}`),
    `Total mass of reactants = ${rx.reactants.map((s) => mrStr(s.n * s.mr)).join(' + ')} = ${mrStr(totalR)}`,
    `${mrLine(P)}${P.n > 1 ? `; × ${P.n} = ${mrStr(P.n * P.mr)}` : ''}`,
    `Atom economy = ${mrStr(P.n * P.mr)} ÷ ${mrStr(totalR)} × 100 = ${sf(answer)}%`,
  ];
  return {
    text, answer, unit: '%', label: 'atom economy =', traps: cleanTraps(traps, answer), steps,
    species: [...rx.reactants, P], final: `${sf(answer)}%`,
  };
};

const genLimiting = (rng, rx) => {
  const candidates = rx.reactants.filter(isWeighable);
  const idx = rng.int(0, candidates.length - 1);
  const X = candidates[idx];
  const Y = candidates[(idx + 1 + rng.int(0, candidates.length - 2)) % candidates.length];
  const limitingIsX = rng.chance(0.5);
  const excessFactor = rng.float(1.25, 2.6);
  const ampX = pickMassAmount(rng, X, rx.scale);
  const molX = ampX.grams / X.mr;
  // moles of Y needed to react exactly with X
  const molYexact = molX * (Y.n / X.n);
  const molYtarget = limitingIsX ? molYexact * excessFactor : molYexact / excessFactor;
  const yUnit = ampX.unit;
  const yShown = round3((molYtarget * Y.mr) / MASS_UNITS[yUnit].toGrams);
  const yGrams = yShown * MASS_UNITS[yUnit].toGrams;
  const molY = yGrams / Y.mr;
  const limiting = molX / X.n <= molY / Y.n ? X : Y;
  const excess = limiting === X ? Y : X;
  const molLim = limiting === X ? molX : molY;
  const molExc = limiting === X ? molY : molX;

  const products = rx.products.filter(isWeighable);
  const P = products.includes(rx.products[rx.desired]) ? rx.products[rx.desired] : rng.pick(products.length ? products : rx.products);
  const askLeftover = rng.chance(0.3);

  const traps = [];
  let answer; let label; let steps; let text; let final;
  const ansUnit = pickAnswerUnit(rng, yUnit, rx.scale);
  const toU = (g) => g / MASS_UNITS[ansUnit].toGrams;
  const intro = `${rx.context} A mixture containing ${fmtMass(ampX.shown, ampX.unit)} of ${X.name} (${X.pretty}) and ${fmtMass(yShown, yUnit)} of ${Y.name} (${Y.pretty}) is allowed to react completely.`;
  const common = [
    unitStep(ampX),
    `${mrLine(X)};  n(${X.pretty}) = ${sf(ampX.grams)} ÷ ${mrStr(X.mr)} = ${sf(molX, 4)} mol`,
    `${mrLine(Y)};  n(${Y.pretty}) = ${sf(yGrams)} ÷ ${mrStr(Y.mr)} = ${sf(molY, 4)} mol`,
    `Divide each by its coefficient: ${X.pretty} ${sf(molX, 4)} ÷ ${X.n} = ${sf(molX / X.n, 4)};  ${Y.pretty} ${sf(molY, 4)} ÷ ${Y.n} = ${sf(molY / Y.n, 4)}`,
    `The smaller value is ${limiting.pretty}, so ${limiting.name} is the limiting reagent and ${excess.name} is in excess.`,
  ].filter(Boolean);

  if (!askLeftover) {
    const molP = molLim * (P.n / limiting.n);
    const gP = molP * P.mr;
    answer = toU(gP);
    label = `mass of ${P.pretty} =`;
    text = `${intro} Identify the limiting reagent and calculate the maximum mass of ${P.name} (${P.pretty}) formed, in ${MASS_UNITS[ansUnit].label}.`;
    addTrap(traps, toU(molExc * (P.n / excess.n) * P.mr), `You used ${excess.pretty}, which is in excess. The amount of product is fixed by the limiting reagent, ${limiting.pretty}.`);
    addTrap(traps, toU(molLim * P.mr), `You have ignored the mole ratio ${ratioText(limiting, P)}.`);
    addTrap(traps, toU(molExc * P.mr), `You used the reagent in excess and ignored the mole ratio. Find the limiting reagent first, then use ${ratioText(limiting, P)}.`);
    addTrap(traps, answer * 1000, 'Your answer is 1000 times too big. Check your unit conversions.');
    addTrap(traps, answer / 1000, 'Your answer is 1000 times too small. Check your unit conversions.');
    steps = [...common,
      `${mrLine(P)}`,
      `n(${P.pretty}) = ${sf(molLim, 4)} × ${P.n}/${limiting.n} = ${sf(molP, 4)} mol;  mass = ${sf(molP, 4)} × ${mrStr(P.mr)} = ${sf(gP, 4)} g${ansUnit !== 'g' ? ` = ${sf(answer)} ${MASS_UNITS[ansUnit].label}` : ''}`,
    ];
  } else {
    const molExcUsed = molLim * (excess.n / limiting.n);
    const molLeft = molExc - molExcUsed;
    const gLeft = molLeft * excess.mr;
    answer = toU(gLeft);
    label = `mass of excess left =`;
    text = `${intro} Identify the limiting reagent and calculate the mass of the reagent in excess that remains unreacted, in ${MASS_UNITS[ansUnit].label}.`;
    addTrap(traps, toU(molExcUsed * excess.mr), `That is the mass of ${excess.pretty} that reacts. Subtract it from the starting mass to find what is left over.`);
    addTrap(traps, toU((molExc - molLim) * excess.mr), `You have ignored the mole ratio ${ratioText(limiting, excess)} when working out how much ${excess.pretty} reacts.`);
    addTrap(traps, answer * 1000, 'Your answer is 1000 times too big. Check your unit conversions.');
    addTrap(traps, answer / 1000, 'Your answer is 1000 times too small. Check your unit conversions.');
    steps = [...common,
      `n(${excess.pretty}) that reacts = ${sf(molLim, 4)} × ${excess.n}/${limiting.n} = ${sf(molExcUsed, 4)} mol`,
      `n(${excess.pretty}) left = ${sf(molExc, 4)} − ${sf(molExcUsed, 4)} = ${sf(molLeft, 4)} mol`,
      `mass left = ${sf(molLeft, 4)} × ${mrStr(excess.mr)} = ${sf(gLeft, 4)} g${ansUnit !== 'g' ? ` = ${sf(answer)} ${MASS_UNITS[ansUnit].label}` : ''}`,
    ];
  }
  final = `${limiting.pretty} is limiting; ${sf(answer)} ${MASS_UNITS[ansUnit].label}`;
  return {
    text, answer, unit: MASS_UNITS[ansUnit].label, label, traps: cleanTraps(traps, answer), steps,
    species: [X, Y, P], final,
    limiting: { options: [X, Y].map((s) => ({ f: s.f, pretty: s.pretty, name: s.name })), correct: limiting.f },
  };
};

const genGas = (rng, rx) => {
  const all = [...rx.reactants.map((s) => ({ s, side: 'r' })), ...rx.products.map((s) => ({ s, side: 'p' }))];
  const gases = all.filter((w) => isGas(w.s));
  const solids = all.filter((w) => !isGas(w.s) && isWeighable(w.s));
  const G = rng.pick(gases).s;
  const S = rng.pick(solids).s;
  const cond = rng.chance(0.65) ? 'rtp' : 'stp';
  const Vm = MOLAR_VOLUME[cond].value;
  const otherVm = cond === 'rtp' ? MOLAR_VOLUME.stp.value : MOLAR_VOLUME.rtp.value;
  const direction = rng.chance(0.6) ? 'massToVolume' : 'volumeToMass';
  const traps = [];
  let text; let answer; let unit; let label; let steps; let final;

  if (direction === 'massToVolume') {
    const amt = pickMassAmount(rng, S, rx.scale);
    const vUnit = rx.scale === 'industrial' ? 'm3' : rng.pick(['cm3', 'dm3', 'cm3']);
    const molS = amt.grams / S.mr;
    const molG = molS * (G.n / S.n);
    const vDm3 = molG * Vm;
    answer = vDm3 / VOLUME_UNITS[vUnit].toDm3;
    unit = VOLUME_UNITS[vUnit].label; label = `volume of ${G.pretty} =`;
    text = `${rx.context} Calculate the volume of ${G.name} (${G.pretty}), measured at ${MOLAR_VOLUME[cond].label}, that ${rx.products.includes(G) ? 'is produced from' : 'reacts with'} ${fmtMass(amt.shown, amt.unit)} of ${S.name} (${S.pretty}). Give your answer in ${unit}.`;
    const toV = (dm3) => dm3 / VOLUME_UNITS[vUnit].toDm3;
    addTrap(traps, toV(molG * otherVm), `Wrong molar volume. At ${MOLAR_VOLUME[cond].label} one mole of gas occupies ${Vm.toFixed(1)} dm³, not ${otherVm.toFixed(1)} dm³.`);
    addTrap(traps, toV(molS * Vm), `You have ignored the mole ratio ${ratioText(S, G)}.`);
    addTrap(traps, toV(molS * (S.n / G.n) * Vm), `Your mole ratio is upside down: n(${G.pretty}) = n(${S.pretty}) × ${G.n}/${S.n}.`);
    addTrap(traps, answer * 1000, `Your volume is 1000 times too big. 1 dm³ = 1000 cm³ and 1 m³ = 1000 dm³; molar volume ${Vm.toFixed(1)} dm³ mol⁻¹ = ${Vm * 1000} cm³ mol⁻¹.`);
    addTrap(traps, answer / 1000, `Your volume is 1000 times too small. 1 dm³ = 1000 cm³ and 1 m³ = 1000 dm³; molar volume ${Vm.toFixed(1)} dm³ mol⁻¹ = ${Vm * 1000} cm³ mol⁻¹.`);
    if (isHydrate(S)) addTrap(traps, toV((amt.grams / anhydrousMr(S)) * (G.n / S.n) * Vm), `Check the Mᵣ of ${S.pretty}: include the water of crystallisation (${mrStr(S.mr)}).`);
    if (S.ringH) addTrap(traps, toV((amt.grams / ringlessMr(S)) * (G.n / S.n) * Vm), `Check the Mᵣ of ${S.pretty}: include the hydrogen atoms on the benzene ring (${mrStr(S.mr)}).`);
    if (amt.unit === 't') addTrap(traps, answer * 1e6, 'You appear to have treated tonnes as grams. 1 tonne = 10⁶ g.');
    steps = [
      unitStep(amt),
      `${mrLine(S)}`,
      `n(${S.pretty}) = ${sf(amt.grams)} ÷ ${mrStr(S.mr)} = ${sf(molS, 4)} mol`,
      `Mole ratio ${ratioText(S, G)}, so n(${G.pretty}) = ${sf(molS, 4)} × ${G.n}/${S.n} = ${sf(molG, 4)} mol`,
      `Volume = n × molar volume = ${sf(molG, 4)} × ${Vm.toFixed(1)} = ${sf(vDm3, 4)} dm³`,
      vUnit !== 'dm3' ? `Convert: ${sf(vDm3, 4)} dm³ = ${sf(answer)} ${unit}` : null,
    ].filter(Boolean);
    final = `${sf(answer)} ${unit}`;
  } else {
    const vUnit = rx.scale === 'industrial' ? 'm3' : rng.pick(['cm3', 'dm3', 'cm3']);
    const molGtarget = rx.scale === 'industrial' ? rng.float(2e3, 9e5) : rng.float(0.004, 0.2);
    const vShown = round3((molGtarget * Vm) / VOLUME_UNITS[vUnit].toDm3);
    const vDm3 = vShown * VOLUME_UNITS[vUnit].toDm3;
    const molG = vDm3 / Vm;
    const molS = molG * (S.n / G.n);
    const gS = molS * S.mr;
    const ansUnit = rx.scale === 'industrial' ? rng.pick(['t', 'kg']) : (gS < 0.1 ? 'mg' : 'g');
    answer = gS / MASS_UNITS[ansUnit].toGrams;
    unit = MASS_UNITS[ansUnit].label; label = `mass of ${S.pretty} =`;
    const sIsProduct = rx.products.includes(S);
    const gIsProduct = rx.products.includes(G);
    let rel;
    if (sIsProduct && gIsProduct) rel = `formed at the same time as ${sf(vShown)} ${VOLUME_UNITS[vUnit].label} of ${G.name} (${G.pretty})`;
    else if (sIsProduct) rel = `formed when ${sf(vShown)} ${VOLUME_UNITS[vUnit].label} of ${G.name} (${G.pretty}) reacts completely`;
    else if (gIsProduct) rel = `needed to produce ${sf(vShown)} ${VOLUME_UNITS[vUnit].label} of ${G.name} (${G.pretty})`;
    else rel = `that reacts with ${sf(vShown)} ${VOLUME_UNITS[vUnit].label} of ${G.name} (${G.pretty})`;
    text = `${rx.context} Calculate the mass of ${S.name} (${S.pretty}) ${rel}, with the gas volume measured at ${MOLAR_VOLUME[cond].label}. Give your answer in ${unit}.`;
    const toU = (g) => g / MASS_UNITS[ansUnit].toGrams;
    addTrap(traps, toU((vDm3 / otherVm) * (S.n / G.n) * S.mr), `Wrong molar volume. At ${MOLAR_VOLUME[cond].label} use ${Vm.toFixed(1)} dm³ mol⁻¹, not ${otherVm.toFixed(1)}.`);
    addTrap(traps, toU(molG * S.mr), `You have ignored the mole ratio ${ratioText(G, S)}.`);
    addTrap(traps, toU(molG * (G.n / S.n) * S.mr), `Your mole ratio is upside down: n(${S.pretty}) = n(${G.pretty}) × ${S.n}/${G.n}.`);
    addTrap(traps, answer * 1000, `Your answer is 1000 times too big. Did you divide a volume in cm³ by ${Vm.toFixed(1)} dm³ mol⁻¹? Convert cm³ to dm³ first (÷ 1000).`);
    addTrap(traps, answer / 1000, 'Your answer is 1000 times too small. Check your volume and mass unit conversions.');
    if (isHydrate(S)) addTrap(traps, toU(molS * anhydrousMr(S)), `Check the Mᵣ of ${S.pretty}: include the water of crystallisation (${mrStr(S.mr)}).`);
    if (S.ringH) addTrap(traps, toU(molS * ringlessMr(S)), `Check the Mᵣ of ${S.pretty}: include the hydrogen atoms on the benzene ring (${mrStr(S.mr)}).`);
    steps = [
      vUnit !== 'dm3' ? `Convert the volume to dm³: ${sf(vShown)} ${VOLUME_UNITS[vUnit].label} = ${sf(vDm3, 4)} dm³` : null,
      `n(${G.pretty}) = volume ÷ molar volume = ${sf(vDm3, 4)} ÷ ${Vm.toFixed(1)} = ${sf(molG, 4)} mol`,
      `Mole ratio ${ratioText(G, S)}, so n(${S.pretty}) = ${sf(molG, 4)} × ${S.n}/${G.n} = ${sf(molS, 4)} mol`,
      `${mrLine(S)}`,
      `mass = ${sf(molS, 4)} × ${mrStr(S.mr)} = ${sf(gS, 4)} g${ansUnit !== 'g' ? ` = ${sf(answer)} ${unit}` : ''}`,
    ].filter(Boolean);
    final = `${sf(answer)} ${unit}`;
  }
  return { text, answer, unit, label, traps: cleanTraps(traps, answer), steps, species: [S, G], final, molarVolume: { cond, Vm } };
};

const GENERATORS = { mass: genMass, yield: genYield, atom: genAtom, limiting: genLimiting, gas: genGas };

// ---------------------------------------------------------------------------
// Question codes
// ---------------------------------------------------------------------------
export const encodeCode = (mode, seed) => {
  const m = MODES.find((x) => x.value === mode);
  return `${m ? m.letter : 'M'}-${seed.toString(36)}`;
};

export const decodeCode = (code) => {
  const match = String(code || '').trim().match(/^([MYALG])-?([0-9a-z]{1,7})$/i);
  if (!match) return null;
  const mode = MODES.find((x) => x.letter === match[1] || x.letter.toLowerCase() === match[1]);
  const seed = parseInt(match[2].toLowerCase(), 36);
  if (!mode || !Number.isFinite(seed) || seed <= 0) return null;
  return { mode: mode.value, seed };
};

export const generateQuestion = (mode, seed) => {
  const rng = createRng(seed);
  const pool = DECORATED_REACTIONS.filter(ELIGIBILITY[mode]);
  const rx = rng.pick(pool);
  const q = GENERATORS[mode](rng, rx);
  const elements = new Set();
  [...rx.reactants, ...rx.products].forEach((s) => Object.keys(parseFormula(s.f)).forEach((el) => elements.add(el)));
  return {
    ...q,
    mode,
    seed,
    code: encodeCode(mode, seed),
    reactionId: rx.id,
    equation: equationString(rx),
    scale: rx.scale,
    arValues: [...elements].map((el) => ({ el, ar: AR[el] })),
  };
};

// ---------------------------------------------------------------------------
// Answer checking
// ---------------------------------------------------------------------------
export const TOLERANCE = 0.015; // 1.5% relative – accepts sensible rounding of 3 s.f. intermediates

export const checkValue = (question, value) => {
  if (!Number.isFinite(value)) return { status: 'invalid' };
  const rel = Math.abs(value - question.answer) / Math.abs(question.answer);
  if (rel <= TOLERANCE) return { status: 'correct' };
  const trap = question.traps.find((t) => Math.abs(value - t.value) / Math.abs(t.value) <= TOLERANCE);
  if (trap) return { status: 'trap', message: trap.message };
  return { status: 'wrong' };
};

// ---------------------------------------------------------------------------
// No-repeat history (localStorage)
// ---------------------------------------------------------------------------
const HISTORY_KEY = 'chempanion_reacting_masses_history_v1';
const RECENT_REACTIONS = 12;
const MAX_CODES = 400;

export const loadHistory = () => {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(HISTORY_KEY) : null;
    const parsed = raw ? JSON.parse(raw) : {};
    return { recent: Array.isArray(parsed.recent) ? parsed.recent : [], codes: Array.isArray(parsed.codes) ? parsed.codes : [] };
  } catch {
    return { recent: [], codes: [] };
  }
};

export const saveHistory = (history) => {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    // ignore storage failures (private mode etc.)
  }
};

export const rememberQuestion = (history, q) => ({
  recent: [...history.recent.filter((id) => id !== q.reactionId), q.reactionId].slice(-RECENT_REACTIONS),
  codes: [...history.codes.filter((c) => c !== q.code), q.code].slice(-MAX_CODES),
});

// Fresh question that avoids recently used reactions (scaled to pool size) and codes already seen
export const generateFresh = (mode, history, seedFn = randomSeed) => {
  const avoid = Math.min(history.recent.length, Math.max(0, poolSize(mode) - 3));
  const recent = history.recent.slice(-avoid);
  let fallback = null;
  for (let attempt = 0; attempt < 40; attempt += 1) {
    const q = generateQuestion(mode, seedFn());
    if (!fallback) fallback = q;
    if (history.codes.includes(q.code)) continue;
    if (recent.includes(q.reactionId)) continue;
    return q;
  }
  return fallback;
};
