// Randomised question engine for the Ionisation Energy Explanations applet.
//
// Every question is built from a template + a numeric seed, so a question
// code (e.g. "trend.k3f9a2") always rebuilds the identical problem.
//
// Templates:
//   trend   compare the first IE of two elements (across a period, down a
//           group, Group 2→3 and Group 5→6 dips, noble gas→Group 1 drop)
//   succ    successive IE data (table or log graph, real or made-up element):
//           find the large increase, deduce the group / number of shells
//   pattern first IE graph of consecutive elements labelled with letters:
//           spot the noble gas, Group 1/2/3, metals, explain the dips
//   def     ionisation equations with state symbols, definitions, which
//           sub-shell the electron is removed from
//
// Wrong options and written-answer warnings carry WJEC examiner-report
// feedback: "effective nuclear charge" used as a catch-all, "extra stability
// of a full (sub-)shell", "more electrons" instead of "more protons", not
// referring to the OUTER electron, "increase" instead of "LARGE increase",
// "new shell" without "nearer the nucleus", sub-shell arguments for
// successive IEs, missing state symbols, and molar vs single-atom wording.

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
  const real = (min, max) => min + rng() * (max - min);
  const shuffle = (arr) => {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  return { rng, pick, int, real, shuffle, chance: (p) => rng() < p };
};

const SUP = { '+': '⁺', '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
const sup = (s) => String(s).split('').map((c) => SUP[c] || c).join('');
const charge = (n) => (n === 0 ? '' : sup(n === 1 ? '+' : `${n}+`));
const ORD = ['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth', 'nineteenth', 'twentieth'];
const WORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const ordNum = (n) => {
  const s = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th');
  return `${n}${s}`;
};
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const fmt = (n) => (n >= 10000 ? n.toLocaleString('en-GB') : String(n));

/* ------------------------------------------------------------------ */
/* Element data (first IE in kJ mol⁻¹)                                 */
/* ------------------------------------------------------------------ */
// [Z, symbol, name, group (1–8, 8 = noble gas; 'd' = d-block), first IE]
const RAW = [
  [1, 'H', 'hydrogen', 1, 1312], [2, 'He', 'helium', 8, 2372],
  [3, 'Li', 'lithium', 1, 520], [4, 'Be', 'beryllium', 2, 900], [5, 'B', 'boron', 3, 801], [6, 'C', 'carbon', 4, 1086],
  [7, 'N', 'nitrogen', 5, 1402], [8, 'O', 'oxygen', 6, 1314], [9, 'F', 'fluorine', 7, 1681], [10, 'Ne', 'neon', 8, 2081],
  [11, 'Na', 'sodium', 1, 496], [12, 'Mg', 'magnesium', 2, 738], [13, 'Al', 'aluminium', 3, 578], [14, 'Si', 'silicon', 4, 787],
  [15, 'P', 'phosphorus', 5, 1012], [16, 'S', 'sulfur', 6, 1000], [17, 'Cl', 'chlorine', 7, 1251], [18, 'Ar', 'argon', 8, 1521],
  [19, 'K', 'potassium', 1, 419], [20, 'Ca', 'calcium', 2, 590],
  [21, 'Sc', 'scandium', 'd', 633], [22, 'Ti', 'titanium', 'd', 659], [23, 'V', 'vanadium', 'd', 651], [24, 'Cr', 'chromium', 'd', 653],
  [25, 'Mn', 'manganese', 'd', 717], [26, 'Fe', 'iron', 'd', 762], [27, 'Co', 'cobalt', 'd', 760], [28, 'Ni', 'nickel', 'd', 737],
  [29, 'Cu', 'copper', 'd', 746], [30, 'Zn', 'zinc', 'd', 906],
  [31, 'Ga', 'gallium', 3, 579], [32, 'Ge', 'germanium', 4, 762], [33, 'As', 'arsenic', 5, 947], [34, 'Se', 'selenium', 6, 941],
  [35, 'Br', 'bromine', 7, 1140], [36, 'Kr', 'krypton', 8, 1351],
  [37, 'Rb', 'rubidium', 1, 403], [38, 'Sr', 'strontium', 2, 550], [53, 'I', 'iodine', 7, 1008], [54, 'Xe', 'xenon', 8, 1170],
  [55, 'Cs', 'caesium', 1, 376], [56, 'Ba', 'barium', 2, 503],
];
const periodOf = (Z) => (Z <= 2 ? 1 : Z <= 10 ? 2 : Z <= 18 ? 3 : Z <= 36 ? 4 : Z <= 54 ? 5 : 6);
const EL = RAW.map(([Z, sym, name, group, ie]) => {
  const period = periodOf(Z);
  let sub;
  if (group === 'd') sub = '4s';
  else if (Z <= 2) sub = '1s';
  else sub = `${period}${group <= 2 ? 's' : 'p'}`;
  return { Z, sym, name, group, ie, period, sub, metal: [1, 2].includes(group) ? Z > 2 : group === 'd' || [13, 31].includes(Z) };
});
const bySym = Object.fromEntries(EL.map((e) => [e.sym, e]));
const label = (e) => `${e.name} (${e.sym})`;
export const ELEMENT_COUNT = EL.length;

// Successive ionisation energies (kJ mol⁻¹), all electrons, Li–Ca
const SUCC = {
  Li: [520, 7298, 11815],
  Be: [900, 1757, 14849, 21007],
  B: [801, 2427, 3660, 25026, 32827],
  C: [1086, 2353, 4621, 6223, 37831, 47277],
  N: [1402, 2856, 4578, 7475, 9445, 53267, 64360],
  O: [1314, 3388, 5301, 7469, 10990, 13327, 71330, 84078],
  F: [1681, 3374, 6050, 8408, 11023, 15164, 17868, 92038, 106434],
  Ne: [2081, 3952, 6122, 9371, 12177, 15238, 19999, 23069, 115380, 131432],
  Na: [496, 4562, 6910, 9543, 13354, 16613, 20117, 25496, 28932, 141362, 159076],
  Mg: [738, 1451, 7733, 10543, 13630, 18020, 21711, 25661, 31653, 35458, 169988, 189368],
  Al: [578, 1817, 2745, 11577, 14842, 18379, 23326, 27465, 31853, 38473, 42647, 201266, 222316],
  Si: [787, 1577, 3232, 4356, 16091, 19805, 23780, 29287, 33878, 38726, 45962, 50502, 235196, 257923],
  P: [1012, 1907, 2914, 4964, 6274, 21267, 25431, 29872, 35905, 40950, 46261, 54110, 59024, 271791, 296195],
  S: [1000, 2252, 3357, 4556, 7004, 8496, 27107, 31719, 36621, 43177, 48710, 54460, 62930, 68216, 311048, 337138],
  Cl: [1251, 2298, 3822, 5159, 6542, 9362, 11018, 33604, 38600, 43961, 51068, 57118, 63363, 72341, 78095, 352994, 380760],
  Ar: [1521, 2666, 3931, 5771, 7238, 8781, 11995, 13842, 40760, 46186, 52002, 59653, 66199, 72918, 82473, 88576, 397605, 427066],
  K: [419, 3052, 4420, 5877, 7976, 9590, 11343, 14944, 16964, 48610, 54490, 60730, 68950, 75900, 83080, 93400, 99710, 444880, 476063],
  Ca: [590, 1145, 4912, 6491, 8153, 10496, 12270, 14206, 18191, 20385, 57110, 63410, 70110, 78890, 86310, 94000, 104900, 111711, 494850, 527762],
};

/* ------------------------------------------------------------------ */
/* Written-answer marking                                              */
/* ------------------------------------------------------------------ */

export const normalise = (raw) => ` ${String(raw || '')
  .toLowerCase()
  .replace(/[‘’`]/g, "'")
  .replace(/[–—]/g, '-')
  .replace(/\s+/g, ' ')
  .trim()} `;

const noEnc = (t) => t.replace(/effective nuclear charge|effective charge|enc\b/g, ' encx ');
const OUTER = /(outer|outermost|valence|highest[- ]energy) (\w+ )?electron/;
const PROTONS = /(more|greater|larger|higher|bigger|increas\w*|extra|stronger) (\w+ ){0,3}(protons?|nuclear charge|charge on (the|its) nucleus|positive charge|atomic number)|(protons?|nuclear charge|atomic number) (\w+ ){0,3}(more|greater|larger|higher|bigger|increas)/;
const SAME_SHELL = /(same|similar) (\w+ ){0,2}(shell|energy level|principal|shielding|distance)|(no|little|not much|hardly any|negligible|minimal|not (any|significantly)) (\w+ ){0,1}(extra |additional |more |increase in |change in )?shield|shield\w* (\w+ ){0,2}(the same|similar|unchanged|constant|does not (change|increase)|doesn't (change|increase))|(in|from|into) the same (\w+ )?shell/;
const STRONGER = /(attract|held|hold|pull|harder|more energy|stronger|more strongly|more difficult|more tightly)/;
const FURTHER = /(further|farther|more shells|extra shell|another shell|additional shell|new shell|more (electron |energy )?(shells|levels)|larger (atomic )?radius|bigger (atomic )?radius|larger atom|bigger atom|higher (principal )?(energy )?(shell|level)|more energy levels|greater distance|outer shell is further)/;
const MORE_SHIELD = /(more|greater|increas\w*|extra|additional|larger|higher|bigger) (\w+ ){0,2}shield|shield\w* (\w+ ){0,3}(more|greater|increas|larger)|more inner (shells|electrons)|more electrons? (shells? )?between/;
const WEAKER = /(less|weaker|lower|reduced|smaller) (\w+ ){0,3}(attract|pull|held|hold|force)|less strongly|less tightly|easier|less energy|more easily|outweigh|overcome|outweighed|cancels? out/;
const PSUB = /\b\dp\b|\bp[- ]?(sub[- ]?shell|orbital|sub[- ]?level|block)/;
const PHIGHER = /(higher (in )?energy|higher[- ]energy|further|farther|shield\w* by (the )?(\d?s|s[- ]?(sub[- ]?shell|orbital|electrons?))|\d?s (sub[- ]?shell |orbital )?(electrons? )?(partly |partially )?shield|more shield|greater distance|less tightly)/;
const EASIER = /(less energy|easier|more easily|lower energy (is )?(needed|required)|less strongly|less tightly|requires less|smaller amount of energy)/;
const PAIRED = /(pair|paired|two electrons in (the same|one|an?|a single) (\dp )?orbital|spin[- ]pair|doubly|share (an?|the same) orbital|same orbital)/;
const REPEL = /(repel|repuls)/;
const LARGE = /(large|big|sharp|significant|huge|massive|dramatic|steep|biggest|largest|major|substantial|great|greatest|much (higher|greater|larger)|marked) (\w+ ){0,2}(increase|jump|rise|gap|difference|change|leap)/;

const W_ENC = { test: (t) => /effective nuclear charge/.test(t) && !/proton/.test(t), message: '"Effective nuclear charge" on its own is not credited. Examiners report it being used as a catch-all: say what actually changes (number of protons, distance of the outer electron, shielding).' };
const W_STAB = { test: (t) => /stab/.test(t), message: '"Extra stability of a full (or half-full) shell or sub-shell" gains no credit on WJEC mark schemes unless it is explained. Argue from protons, distance, shielding or electron repulsion.' };
const W_ELEC = { test: (t) => /more electrons/.test(t) && !/proton|nuclear charge|charge on the nucleus/.test(t), message: 'Attraction depends on the number of PROTONS (nuclear charge). Examiners report candidates writing "more electrons" when they mean "more protons".' };
const W_OUTER = { test: (t) => /electron/.test(t) && !OUTER.test(t), message: 'Refer to the OUTER electron. WJEC mark schemes require "the outer electron" in ionisation energy explanations.' };

const pt = (labelText, test, miss) => ({ label: labelText, test, miss });

/** Mark a written explanation. Returns { score, max, points:[{label, ok, miss}], warnings:[] } */
export function markExplanation(writeStep, raw) {
  const t = normalise(raw);
  const words = t.trim().split(' ').filter(Boolean).length;
  if (words < 6) return { invalid: true, message: 'Write a full explanation (at least one complete sentence).' };
  const points = writeStep.points.map((p) => ({ label: p.label, ok: !!p.test(t), miss: p.miss }));
  const warnings = writeStep.warnings.filter((w) => w.test(t)).map((w) => w.message);
  return { score: points.filter((p) => p.ok).length, max: points.length, points, warnings };
}

const mcq = (prompt, options, explain) => ({ kind: 'mcq', prompt, options, explain });
const opt = (text, correct = false, feedback = '') => ({ text, correct, feedback });

/* ------------------------------------------------------------------ */
/* Comparison explanations (shared by trend + pattern templates)      */
/* ------------------------------------------------------------------ */

const FB_ENC = 'Examiners repeatedly report "effective nuclear charge" used as a catch-all without explaining it. Say what changes: the number of protons, the distance of the outer electron and the shielding.';
const FB_STAB = '"Extra stability due to a full (sub-)shell" gains no credit on WJEC mark schemes. Explain using nuclear charge, distance, shielding or electron repulsion.';
const FB_ELEC = 'It is the number of PROTONS (nuclear charge) that increases the attraction. Examiners report candidates writing "more electrons" instead of "more protons".';

/**
 * Build the explanation pieces for "hi has a higher first IE than lo".
 * cat: period | group | g23 | g56 | g81. names: how to refer to each (name or letter).
 */
function comparison(cat, hi, lo, nm) {
  const H = nm(hi);
  const L = nm(lo);
  if (cat === 'period') {
    return {
      correct: `${H} has more protons (a greater nuclear charge). Its outer electron is in the same shell as in ${L}, with little extra shielding, so it is attracted more strongly and more energy is needed to remove it.`,
      traps: [
        opt(`${H} has a greater effective nuclear charge, so it has a higher first ionisation energy.`, false, FB_ENC),
        opt(`${H} has a more stable electron arrangement, closer to a full outer shell, so it is harder to remove an electron.`, false, FB_STAB),
        opt(`${H} has more electrons, so there is a stronger attraction between the nucleus and the outer electron.`, false, FB_ELEC),
        opt(`The outer electron of ${H} is closer to the nucleus.`, false, 'True, but not an explanation on its own: say WHY (more protons, same shell, little extra shielding). Examiners report "the outer electron is closer to the nucleus" without a reason as not scoring.'),
        opt(`${H} has less shielding than ${L} because its electrons are in a lower shell.`, false, `Both outer electrons are in the same shell (n = ${hi.sub.charAt(0)}), so the shielding is similar. The difference is the number of protons.`),
      ],
      points: [
        pt(`Says ${H} has more protons / a greater nuclear charge`, (t) => PROTONS.test(noEnc(t)), `Give the key reason: ${H} has more protons (greater nuclear charge). "Effective nuclear charge" alone is not enough.`),
        pt('Says the outer electrons are in the same shell / similar shielding', (t) => SAME_SHELL.test(t), 'Say the outer electron is in the same shell, so there is little or no extra shielding. Examiners report this point is often missed.'),
        pt(`Says the outer electron of ${H} is attracted more strongly (more energy needed)`, (t) => OUTER.test(t) && STRONGER.test(t), 'Finish the argument with the OUTER electron: it is attracted more strongly, so more energy is needed to remove it.'),
      ],
      warnings: [W_ENC, W_STAB, W_ELEC, W_OUTER],
      model: `${H} has a greater nuclear charge (more protons) than ${L}. The outer electrons of both are in the same shell (n = ${hi.sub.charAt(0)}), so there is little extra shielding. The outer electron of ${H} is therefore attracted more strongly by the nucleus and more energy is needed to remove it.`,
    };
  }
  if (cat === 'group' || cat === 'g81') {
    const lead = cat === 'g81'
      ? `The outer electron of ${L} is in a new shell (${lo.sub}), further from the nucleus than ${H}'s outer electron (${hi.sub}),`
      : `The outer electron of ${L} is in a shell further from the nucleus (${lo.sub} rather than ${hi.sub}),`;
    return {
      correct: `${lead} and is shielded by more inner electrons. This outweighs ${L}'s greater nuclear charge, so its outer electron is attracted less strongly and less energy is needed to remove it.`,
      traps: [
        opt(`${L} has more protons, so its outer electron is attracted more strongly and it has the lower ionisation energy because the electron is pulled in.`, false, `Nuclear charge does increase, but the extra shell (further away) and extra shielding outweigh it, so ${L}'s outer electron is held LESS strongly.`),
        opt(`${L} has a smaller effective nuclear charge.`, false, FB_ENC),
        opt(`${H} has a stable full outer shell / sub-shell, so its electron is hard to remove.`, false, FB_STAB),
        opt(`${L} has less shielding, so its outer electron is easier to remove.`, false, `${L} has MORE inner shells, so MORE shielding. More shielding makes the outer electron easier to remove.`),
        opt(`The outer electron of ${L} is further from the nucleus.`, false, 'Correct as far as it goes, but examiners want the full argument: further away AND more shielding, outweighing the greater number of protons, so the outer electron is attracted less strongly.'),
      ],
      points: [
        pt(`Says ${L}'s outer electron is in a shell further from the nucleus`, (t) => FURTHER.test(t), `Say the outer electron of ${L} is further from the nucleus (in a higher shell).`),
        pt(`Says ${L}'s outer electron experiences more shielding`, (t) => MORE_SHIELD.test(t), 'Mention shielding: there are more inner electrons (shells) shielding the outer electron.'),
        pt('Says the outer electron is attracted less strongly (this outweighs the extra protons)', (t) => OUTER.test(t) && WEAKER.test(t), 'Finish with the OUTER electron: it is attracted less strongly, so less energy is needed (the distance and shielding outweigh the extra protons).'),
      ],
      warnings: [W_ENC, W_STAB, W_OUTER],
      model: `${lead} and there are more inner electrons shielding it. Although ${L} has more protons, these effects outweigh the greater nuclear charge, so the outer electron is attracted less strongly by the nucleus and less energy is needed to remove it. So ${H} has the higher first ionisation energy.`,
    };
  }
  if (cat === 'g23') {
    const s = lo.sub; // e.g. 2p
    const sHi = hi.sub; // e.g. 2s
    return {
      correct: `The outer electron of ${L} is in a ${s} sub-shell, which is higher in energy than the ${sHi} sub-shell (and partly shielded by the ${sHi} electrons), so less energy is needed to remove it, despite ${L} having more protons.`,
      traps: [
        opt(`${H} has a stable full ${sHi} sub-shell, so it is harder to remove an electron.`, false, FB_STAB),
        opt(`The outer electron of ${L} is in a new shell, further from the nucleus.`, false, `${L} and ${H} are in the same period, so the outer electrons are in the same SHELL. The difference is the sub-shell: ${s} is higher in energy than ${sHi}.`),
        opt(`Repulsion between the paired electrons in ${L}'s ${s} orbital makes one easier to remove.`, false, `That is the Group 5/6 explanation. ${L} has only one ${s} electron, so there is no pairing in the ${s} sub-shell.`),
        opt(`${L} has more protons, so it should have a higher ionisation energy than ${H}.`, false, 'That is the general trend across a period, but this pair breaks it. Look at which sub-shell the outer electron is removed from.'),
        opt(`${H} has a greater effective nuclear charge.`, false, FB_ENC),
      ],
      points: [
        pt(`Says ${L}'s outer electron is in a p sub-shell (${s})`, (t) => PSUB.test(t), `Identify the sub-shell: ${L}'s outer electron is in ${s}; ${H}'s is in ${sHi}.`),
        pt(`Says the p sub-shell is higher in energy (or shielded by the s electrons)`, (t) => PHIGHER.test(t), `Give the reason: ${s} is higher in energy than ${sHi} (it is also partly shielded by the ${sHi} electrons).`),
        pt('Says less energy is needed to remove it', (t) => EASIER.test(t), 'Finish the argument: so less energy is needed to remove the outer electron.'),
      ],
      warnings: [W_STAB, W_ENC, { test: (t) => /new shell|further shell|next shell/.test(t), message: `${L} and ${H} are in the same period: the outer electrons are in the same shell, but different SUB-shells.` }],
      model: `${H}'s outer electron is in the ${sHi} sub-shell, but ${L}'s outer electron is in the ${s} sub-shell. The ${s} sub-shell is higher in energy (further from the nucleus) and is partly shielded by the ${sHi} electrons. This outweighs ${L}'s extra proton, so less energy is needed to remove the outer electron from ${L}.`,
    };
  }
  // g56
  const s = hi.sub;
  return {
    correct: `${L} has a pair of electrons in one of its ${s} orbitals, while ${H}'s ${s} electrons are all unpaired. Repulsion between the paired electrons makes one of them easier to remove, so less energy is needed for ${L}.`,
    traps: [
      opt(`${H} has a stable half-filled ${s} sub-shell.`, false, `"Stability of a half-filled sub-shell" is not on the WJEC mark scheme. Explain using the repulsion between the paired electrons in ${L}'s ${s} orbital.`),
      opt(`The outer electron of ${L} is in a higher-energy sub-shell than in ${H}.`, false, `Both outer electrons are in ${s}. The difference is that one ${s} orbital in ${L} holds a PAIR of electrons that repel.`),
      opt(`${L} has more shielding than ${H} because it has more electrons.`, false, `Same sub-shell, similar shielding. The key idea is repulsion between the paired electrons in ${L}.`),
      opt(`${H} has a greater effective nuclear charge.`, false, FB_ENC),
      opt(`${L} has more protons, so its outer electron is held more strongly.`, false, `${L} does have more protons, which is why the general trend is upwards, but here repulsion between paired ${s} electrons makes one easier to remove.`),
    ],
    points: [
      pt(`Says ${L} has a pair of electrons in a ${s} orbital (or ${H}'s are unpaired)`, (t) => PAIRED.test(t), `Identify the pairing: ${L} has two electrons in one ${s} orbital; ${H}'s ${s} electrons are all unpaired.`),
      pt('Says the paired electrons repel', (t) => REPEL.test(t), 'Give the reason: the two electrons in the same orbital REPEL each other.'),
      pt('Says one is therefore easier to remove / less energy needed', (t) => EASIER.test(t), 'Finish the argument: so less energy is needed to remove one of them.'),
    ],
    warnings: [W_STAB, W_ENC],
    model: `${H} (${s}${sup(3)}) has three unpaired electrons in its ${s} orbitals, but ${L} (${s}${sup(4)}) has two electrons paired in one ${s} orbital. Repulsion between the paired electrons makes one of them easier to remove, so less energy is needed and ${L} has the lower first ionisation energy.`,
  };
}

const SUB_POOL = ['1s', '2s', '2p', '3s', '3p', '4s', '3d', '4p', '5s', '5p', '6s'];
const subStep = (e, tools, nm) => {
  const others = tools.shuffle(SUB_POOL.filter((x) => x !== e.sub));
  const near = others.filter((x) => x.charAt(0) === e.sub.charAt(0) || x.charAt(1) === e.sub.charAt(1) || (e.sub === '4s' && x === '3d'));
  const pickOthers = [...new Set([...(e.sub === '4s' && e.group === 'd' ? ['3d'] : []), ...near, ...others])].slice(0, 3);
  const opts = tools.shuffle([e.sub, ...pickOthers]).map((x) => opt(x, x === e.sub,
    x === '3d' && e.group === 'd'
      ? `${cap(e.name)} is a d-block element, but the 4s electrons are lost first when it ionises (4s fills before 3d but empties first).`
      : `Write the configuration of ${e.sym} (Z = ${e.Z}) and find the highest-energy occupied sub-shell.`));
  return mcq(`From which sub-shell is the electron removed in the first ionisation of ${nm(e)}?`, opts,
    `${cap(e.name)}'s outer electron is in ${e.sub}.`);
};

/* ------------------------------------------------------------------ */
/* Template: trend comparison                                          */
/* ------------------------------------------------------------------ */

const MAIN = EL.filter((e) => e.group !== 'd');
const PAIRS = { period: [], group: [], g23: [], g56: [], g81: [] };
for (const a of MAIN) {
  for (const b of MAIN) {
    if (a.Z >= b.Z) continue;
    if (a.period === b.period && a.period <= 3 && b.ie > a.ie) PAIRS.period.push([b, a]);
    if (a.group === b.group && b.ie < a.ie && b.sym !== 'Ga') PAIRS.group.push([a, b]);
  }
}
for (const [h, l] of [['Be', 'B'], ['Mg', 'Al']]) PAIRS.g23.push([bySym[h], bySym[l]]);
for (const [h, l] of [['N', 'O'], ['P', 'S'], ['As', 'Se']]) PAIRS.g56.push([bySym[h], bySym[l]]);
for (const [h, l] of [['He', 'Li'], ['Ne', 'Na'], ['Ar', 'K'], ['Kr', 'Rb'], ['Xe', 'Cs']]) PAIRS.g81.push([bySym[h], bySym[l]]);
export const PAIR_COUNT = Object.values(PAIRS).reduce((t, l) => t + l.length, 0);

const CAT_WEIGHTS = [['period', 3], ['group', 3], ['g23', 2], ['g56', 2], ['g81', 1]];

function buildTrend(tools) {
  const bag = CAT_WEIGHTS.flatMap(([c, w]) => Array(w).fill(c));
  const cat = tools.pick(bag);
  const [hi, lo] = tools.pick(PAIRS[cat]);
  const first = tools.chance(0.5) ? hi : lo;
  const second = first === hi ? lo : hi;
  const nm = (e) => e.name;
  const c = comparison(cat, hi, lo, nm);
  const showValues = tools.chance(0.4);

  const whichFb = {
    period: `Across a period the first ionisation energy generally increases: ${hi.name} has more protons and its outer electron is in the same shell.`,
    group: `Down a group the first ionisation energy decreases: ${lo.name}'s outer electron is further from the nucleus and more shielded.`,
    g23: `This pair breaks the general trend. ${lo.name}'s outer electron is in a ${lo.sub} sub-shell, higher in energy than ${hi.sub}, so it is easier to remove.`,
    g56: `This pair breaks the general trend. ${lo.name} has a pair of electrons in one ${hi.sub} orbital; repulsion makes one easier to remove.`,
    g81: `${lo.name} starts a new shell: its outer electron (${lo.sub}) is much further from the nucleus and more shielded, so it is far easier to remove.`,
  }[cat];

  const steps = [
    mcq(`Which element has the higher first ionisation energy?`, [first, second].map((e) => opt(label(e), e === hi, e === hi ? '' : whichFb)), whichFb),
    subStep(lo, tools, label),
    mcq(`Which explanation of why ${hi.name} has the higher first ionisation energy would score full marks?`, tools.shuffle([opt(c.correct, true), ...tools.shuffle(c.traps).slice(0, 3)]), c.correct),
    {
      kind: 'write',
      prompt: `Explain why the first ionisation energy of ${hi.name} is greater than that of ${lo.name}.`,
      placeholder: `${cap(hi.name)} has …`,
      points: c.points,
      warnings: c.warnings,
      model: c.model,
    },
  ];
  const scenario = [`Compare the first ionisation energies of ${label(first)} and ${label(second)}.`];
  if (showValues) scenario.push(`Data: first ionisation energy of ${first.sym} = ${first.ie} kJ mol⁻¹; of ${second.sym} = ${second.ie} kJ mol⁻¹. Use the data to decide, then explain.`);
  return {
    sig: `${cat}|${hi.sym}|${lo.sym}`,
    title: 'Compare first ionisation energies',
    scenario,
    question: 'Decide which has the higher first ionisation energy, then explain why.',
    steps,
  };
}

/* ------------------------------------------------------------------ */
/* Template: successive ionisation energies                            */
/* ------------------------------------------------------------------ */

function synthSuccessive(tools, g, count) {
  const base = { 1: [400, 560], 2: [560, 900], 3: [560, 820], 4: [740, 1100], 5: [940, 1420], 6: [940, 1330], 7: [1120, 1700], 8: [1350, 2100] }[g];
  const vals = [Math.round(tools.real(...base))];
  for (let i = 2; i <= count; i++) {
    const prev = vals[vals.length - 1];
    let ratio;
    if (i === g + 1) ratio = tools.real(g <= 2 ? 4.5 : 3.2, g <= 2 ? 9 : 5.2);
    else if (i <= g) ratio = tools.real(1.25, i === 2 ? 2.4 : 1.8);
    else ratio = tools.real(1.12, 1.4);
    vals.push(Math.round(prev * ratio / 10) * 10);
  }
  return vals;
}

const eqnStr = (sym, n) => `${sym}${charge(n - 1)}(g) → ${sym}${charge(n)}(g) + e⁻`;

function buildSuccessive(tools) {
  const realPool = Object.keys(SUCC);
  const useReal = tools.chance(0.55);
  const full = useReal && tools.chance(0.35);
  let g;
  let vals;
  let el = null;
  if (useReal) {
    el = bySym[tools.pick(realPool)];
    g = el.group;
    vals = full ? SUCC[el.sym] : SUCC[el.sym].slice(0, Math.min(SUCC[el.sym].length, g + tools.int(2, 4)));
  } else {
    g = tools.int(1, 7);
    vals = synthSuccessive(tools, g, g + tools.int(2, 4));
  }
  const letter = tools.pick(['X', 'Q', 'R', 'Z', 'M', 'T']);
  const asGraph = full || tools.chance(0.4);
  const n = vals.length;

  // Large-jump step
  const jumpOpts = [];
  for (let k = 1; k < n; k++) jumpOpts.push(k);
  const jumpChoices = tools.shuffle([g, ...tools.shuffle(jumpOpts.filter((k) => k !== g)).slice(0, 3)]).sort((a, b) => a - b);
  const steps = [
    mcq('Between which two successive ionisation energies is the first LARGE increase?',
      jumpChoices.map((k) => opt(`Between the ${ordNum(k)} and ${ordNum(k + 1)}`, k === g,
        k < g ? 'Every successive ionisation energy is larger than the one before (the ion is more positive), but this increase is steady. Look for the much bigger jump.' : 'There is an earlier large increase. Find the FIRST place where the value jumps far more than the steady increases before it.')),
      `The first large increase is between the ${ordNum(g)} and ${ordNum(g + 1)} ionisation energies.`),
    mcq(`Which group of the Periodic Table is ${letter} in?`,
      [...new Set([g, g + 1, g - 1, g + 2, g + 3])].filter((x) => x >= 1 && x <= 8).slice(0, 4).sort((a, b) => a - b)
        .map((x) => opt(`Group ${x}`, x === g,
          x === g + 1 ? `The ${ordNum(g + 1)} electron (after the jump) comes from an inner shell. Count only the electrons removed BEFORE the large increase: ${g}.` : 'Count how many electrons are removed before the first large increase: that is the number of outer electrons, which gives the group.')),
      `${cap(WORD[g])} electron${g === 1 ? '' : 's'} removed before the large increase, so ${g} outer electron${g === 1 ? '' : 's'}: Group ${g}.`),
  ];

  const reasonKind = tools.pick(['steady', 'jump']);
  if (reasonKind === 'steady') {
    steps.push(mcq('Why does each successive ionisation energy increase, even within the same shell?', tools.shuffle([
      opt('Each electron is removed from an increasingly positive ion: the same number of protons holds fewer and fewer electrons.', true),
      opt('Each electron is removed from a shell closer to the nucleus.', false, 'Within one shell the electrons are the same distance away. Examiners report candidates confusing this with the large jumps, which DO come from a new shell nearer the nucleus.'),
      opt('The inner electrons are removed first, so there is less shielding each time.', false, 'Electrons are removed from the OUTER shell first. Examiners specifically report the error of thinking inner electrons are removed first.'),
      opt('Each successive element across the period has one more proton.', false, 'That explains the trend in FIRST ionisation energy across a period. Successive ionisation energies are all for the same element.'),
    ]), 'Same number of protons, fewer electrons: each electron is removed from a more positive ion.'));
  } else {
    steps.push(mcq(`Why is there a large increase between the ${ordNum(g)} and ${ordNum(g + 1)} ionisation energies?`, tools.shuffle([
      opt(`The ${ordNum(g + 1)} electron is removed from a new shell, nearer to the nucleus and less shielded.`, true),
      opt(`After ${g} electron${g === 1 ? ' has' : 's have'} been removed the ion has a stable full outer shell.`, false, '"Extra stability due to a full outer shell" gains no credit. Explain using distance from the nucleus and shielding.'),
      opt(`The ${ordNum(g + 1)} electron is removed from a new sub-shell.`, false, 'For successive ionisation energies the mark scheme says "do not accept reference to sub-shells": the large jump comes from a new SHELL nearer the nucleus.'),
      opt(`The ${ordNum(g + 1)} electron is removed from a new shell.`, false, 'Not enough: examiners withheld the mark when candidates did not add that the new shell is NEARER TO THE NUCLEUS (less shielded).'),
    ]), `The ${ordNum(g + 1)} electron comes from a shell nearer the nucleus with less shielding.`));
  }

  // Equation step for a random ionisation
  const k = tools.int(2, Math.min(n, 4));
  const correctEq = eqnStr(letter, k);
  const eqTraps = tools.shuffle([
    opt(`${letter}(g) → ${letter}${charge(k)}(g) + ${k}e⁻`, false, `That is the SUM of the first ${k} ionisation energies. The ${ordNum(k)} ionisation removes one electron from the ${charge(k - 1) || '+'} ion.`),
    opt(`${letter}${charge(k - 1)}(aq) → ${letter}${charge(k)}(aq) + e⁻`, false, 'Ionisation energies are for GASEOUS species: use (g). Examiners report marks lost for wrong or missing state symbols.'),
    opt(`${letter}${charge(k - 1)} → ${letter}${charge(k)} + e⁻`, false, 'State symbols are required: examiners report many candidates losing this mark for omitting (g).'),
    opt(`${letter}${charge(k - 1)}(g) + e⁻ → ${letter}${charge(k)}(g)`, false, 'An electron is REMOVED, so it appears on the right-hand side as a product.'),
    opt(`${letter}${charge(k)}(g) → ${letter}${charge(k + 1)}(g) + e⁻`, false, `That is the ${ordNum(k + 1)} ionisation. The ${ordNum(k)} ionisation starts from the ion with charge ${k - 1}+.`),
  ]).slice(0, 3);
  steps.push(mcq(`Which equation represents the ${ORD[k]} ionisation energy of ${letter}?`, tools.shuffle([opt(correctEq, true), ...eqTraps]), correctEq));

  if (full) {
    const shells = el.period;
    steps.push(mcq(`All the electrons of ${letter} have been removed. How many electron shells does ${letter} have?`,
      [shells - 1, shells, shells + 1, shells + 2].filter((x) => x >= 1).slice(0, 4).map((x) => opt(String(x), x === shells,
        'Count the groups of points separated by large increases: each group is one shell.')),
      `There are ${shells - 1} large increase${shells - 1 === 1 ? '' : 's'}, splitting the electrons into ${shells} shells.`));
    const cands = tools.shuffle(EL.filter((e) => e.Z <= 20 && e.sym !== el.sym && (e.group === g || e.period === el.period))).slice(0, 3);
    steps.push(mcq(`Identify element ${letter}.`, tools.shuffle([el, ...cands]).map((e) => opt(label(e), e === el,
      e.group === g ? `Right group, but count the shells: ${letter} has ${shells} shells, so it is in Period ${shells}.` : `Right period, but check the group: ${g} electrons are removed before the first large increase.`)),
    `Group ${g}, Period ${shells}: ${label(el)}. It has ${n} electrons in total.`));
  }

  const gRe = `\\b(${g}|${WORD[g]})\\b`;
  const posRe = new RegExp(`\\b(${g}(st|nd|rd|th)?|${ORD[g]}|${g + 1}(st|nd|rd|th)?|${ORD[g + 1]}|${WORD[g]}|${WORD[g + 1]})\\b`);
  const countRe = new RegExp(`${gRe} (\\w+ ){0,3}(outer|valence|electrons? in the outer)|(outer|valence) (\\w+ ){0,5}${gRe}|${gRe} electrons? (are |is )?(removed|lost|easily)`);
  steps.push({
    kind: 'write',
    prompt: `Explain how the data show that ${letter} is in Group ${g}.`,
    placeholder: 'There is a large increase between …',
    points: [
      pt(`States there is a LARGE increase between the ${ordNum(g)} and ${ordNum(g + 1)} ionisation energies`, (t) => LARGE.test(t) && posRe.test(t), `Quote the data: a LARGE increase between the ${ordNum(g)} and ${ordNum(g + 1)} ionisation energies. "Increase" or "jump" alone lost the mark.`),
      pt(`Says the ${ordNum(g + 1)} electron is removed from a shell nearer the nucleus (less shielding)`, (t) => /(closer|nearer|less shield|inner shell|lower shell|lower energy (shell|level))/.test(t), `Explain the jump: the ${ordNum(g + 1)} electron is removed from a new shell NEARER TO THE NUCLEUS (less shielded).`),
      pt(`Links this to ${g} electron${g === 1 ? '' : 's'} in the outer shell`, (t) => countRe.test(t), `Conclude: so there ${g === 1 ? 'is 1 electron' : `are ${g} electrons`} in the outer shell, so Group ${g}.`),
    ],
    warnings: [
      { test: (t) => /(increase|jump|rise)/.test(t) && !LARGE.test(t), message: 'Say LARGE increase. Examiners report a significant minority losing the mark for writing "increase" or "jump" instead of "large increase".' },
      { test: (t) => /sub[- ]?shell|orbital|\b\d[spd]\b/.test(t), message: 'For successive ionisation energies mark schemes say "do not accept reference to sub-shells". Explain the large increase using SHELLS.' },
      { test: (t) => /shell/.test(t) && !/(closer|nearer|less shield|inner)/.test(t), message: 'Say the new shell is NEARER THE NUCLEUS (or less shielded). "Removed from a new shell" on its own did not score.' },
      W_STAB,
    ],
    model: `There is a large increase between the ${ordNum(g)} and ${ordNum(g + 1)} ionisation energies. The ${ordNum(g + 1)} electron is removed from a new shell that is nearer to the nucleus and less shielded, so it is attracted much more strongly. So ${letter} has ${g} electron${g === 1 ? '' : 's'} in its outer shell and is in Group ${g}.`,
  });

  const rows = vals.map((v, i) => [ordNum(i + 1), fmt(v)]);
  return {
    sig: useReal ? `${el.sym}|${full ? 'full' : n}|${asGraph ? 'g' : 't'}` : `syn|${g}|${vals.join(',')}`,
    title: full ? 'Successive IEs: every electron' : 'Successive ionisation energies',
    scenario: [asGraph
      ? `The graph shows log₁₀ of the successive ionisation energies of element ${letter}${full ? ' for every electron' : ''}.`
      : `The table shows the first ${n} successive ionisation energies of element ${letter}.`],
    table: asGraph ? null : { headers: ['Ionisation', 'Energy / kJ mol⁻¹'], rows },
    chart: asGraph ? { kind: 'succ', values: vals, xLabel: 'Ionisation number', yLabel: 'log₁₀(IE / kJ mol⁻¹)', xTicks: vals.map((_, i) => String(i + 1)), log: true } : null,
    question: `Use the data to deduce which group ${letter} is in${full ? ', how many shells it has and what it is' : ''}.`,
    steps,
  };
}

/* ------------------------------------------------------------------ */
/* Template: first IE pattern across consecutive elements              */
/* ------------------------------------------------------------------ */

const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'.split('');

function buildPattern(tools) {
  const windows = [];
  for (let s = 2; s <= 14; s++) {
    for (const L of [8, 9, 10]) {
      const e = s + L - 1;
      if (e > 20) continue;
      const els = EL.filter((x) => x.Z >= s && x.Z <= e);
      const nobles = els.filter((x) => x.group === 8).length;
      const anomalies = els.filter((x, i) => i > 0 && ((x.group === 3 && els[i - 1].group === 2) || (x.group === 6 && els[i - 1].group === 5) || (x.group === 1 && els[i - 1].group === 8)));
      if (nobles === 1 && anomalies.length) windows.push(els);
    }
  }
  const els = tools.pick(windows);
  const start = tools.int(0, LETTERS.length - els.length);
  const letters = els.map((_, i) => LETTERS[start + i]);
  const lt = new Map(els.map((e, i) => [e.sym, letters[i]]));
  const nm = (e) => `${lt.get(e.sym)}`;

  const groupCount = {};
  els.forEach((e) => { groupCount[e.group] = (groupCount[e.group] || 0) + 1; });
  const pool = [];
  const letterOpts = (correct, distract, fb) => tools.shuffle([correct, ...tools.shuffle(distract).slice(0, 3)]).map((e) => opt(nm(e), e === correct, e === correct ? '' : fb(e)));
  const patternFb = (e) => `${nm(e)} is not right. Use the pattern: the noble gas is the highest peak; the Group 1 element is the low point straight after it; IE then rises, with small dips at Group 3 and Group 6. (${nm(e)} is in ${e.group === 8 ? 'Group 0' : `Group ${e.group}`}.)`;
  const noble = els.find((e) => e.group === 8);
  pool.push(mcq('Which letter represents a noble gas?', letterOpts(noble, els.filter((e) => e !== noble), patternFb), `${nm(noble)} is the highest peak: a noble gas.`));
  for (const g of [1, 2, 3, 6]) {
    if (groupCount[g] !== 1) continue;
    const e = els.find((x) => x.group === g);
    pool.push(mcq(`Which letter represents an element in Group ${g}?`, letterOpts(e, els.filter((x) => x !== e), patternFb), `${nm(e)} is in Group ${g}.`));
  }
  const metals = els.filter((e) => e.metal);
  const nonMetals = els.filter((e) => !e.metal);
  if (metals.length && nonMetals.length >= 3) {
    const m = tools.pick(metals);
    pool.push(mcq('Which of these letters represents a metal?', tools.shuffle([m, ...tools.shuffle(nonMetals).slice(0, 3)]).map((e) => opt(nm(e), e === m,
      e === m ? '' : `${nm(e)} is a non-metal. Metals have LOW first ionisation energies: look at the low points just after the noble gas (Groups 1, 2 and 3).`)), `${nm(m)} is ${e2g(m)}, a metal with a low first ionisation energy.`));
  }
  const p3 = els.filter((e) => e.period === 3);
  if (p3.length >= 2) {
    const e = tools.pick(p3);
    const cands = tools.shuffle(EL.filter((x) => x.Z <= 20 && x !== e && (x.group === e.group || Math.abs(x.Z - e.Z) <= 2))).slice(0, 3);
    pool.push(mcq(`The elements are consecutive in atomic number and ${nm(e)} is in Period 3. Which element is ${nm(e)}?`, tools.shuffle([e, ...cands]).map((x) => opt(label(x), x === e,
      x === e ? '' : `Find ${nm(e)}'s group from the pattern (count from the Group 1 low point), then use Period 3.`)), `${nm(e)} is ${label(e)}.`));
  }
  const steps = tools.shuffle(pool).slice(0, 3);

  const pairs = [];
  els.forEach((x, i) => {
    if (i === 0) return;
    const p = els[i - 1];
    if (x.group === 3 && p.group === 2) pairs.push(['g23', p, x]);
    if (x.group === 6 && p.group === 5) pairs.push(['g56', p, x]);
    if (x.group === 1 && p.group === 8) pairs.push(['g81', p, x]);
  });
  const [cat, hi, lo] = tools.pick(pairs);
  const c = comparison(cat, hi, lo, nm);
  steps.push(mcq(`Which explanation of why ${nm(lo)} has a lower first ionisation energy than ${nm(hi)} would score full marks?`, tools.shuffle([opt(c.correct, true), ...tools.shuffle(c.traps).slice(0, 3)]), c.correct));
  steps.push({
    kind: 'write',
    prompt: `Explain why the first ionisation energy of ${nm(lo)} is lower than that of ${nm(hi)}.`,
    placeholder: `${nm(lo)} …`,
    points: c.points,
    warnings: c.warnings,
    model: `(${nm(hi)} is ${hi.name}, ${nm(lo)} is ${lo.name}.) ${c.model}`,
  });

  return {
    sig: `${els[0].Z}-${els[els.length - 1].Z}|${letters[0]}|${steps.slice(0, 3).map((s) => s.prompt.slice(0, 18)).join('/')}|${cat}`,
    title: 'First IE pattern graph',
    scenario: [`The graph shows the first ionisation energies of ${els.length} elements with consecutive atomic numbers, labelled ${letters[0]} to ${letters[letters.length - 1]}. The letters are not chemical symbols.`],
    chart: { kind: 'pattern', values: els.map((e) => e.ie), xTicks: letters, xLabel: 'Element (increasing atomic number)', yLabel: 'First IE / kJ mol⁻¹', log: false },
    question: 'Use the shape of the graph to identify the elements, then explain the dip.',
    steps,
  };
}
const e2g = (e) => (e.group === 8 ? 'in Group 0' : `in Group ${e.group}`);

/* ------------------------------------------------------------------ */
/* Template: definitions and equations                                 */
/* ------------------------------------------------------------------ */

function buildDefinition(tools) {
  const el = tools.pick(EL.filter((e) => e.Z >= 3 && e.Z <= 38));
  const k = tools.int(1, Math.min(3, el.Z - 1));
  const sym = el.sym;
  const correctEq = eqnStr(sym, k);
  const traps = [
    opt(`${sym}${charge(k - 1)}(aq) → ${sym}${charge(k)}(aq) + e⁻`, false, 'Ionisation energies are defined for GASEOUS atoms and ions: use (g).'),
    opt(`${sym}${charge(k - 1)} → ${sym}${charge(k)} + e⁻`, false, 'State symbols are needed. Examiners report this mark being lost for omitting state symbols or giving them incorrectly.'),
    opt(`${sym}${charge(k - 1)}(g) + e⁻ → ${sym}${charge(k)}(g)`, false, 'The electron is REMOVED, so it is a product on the right-hand side.'),
  ];
  if (k === 1) traps.push(opt(`${sym}(s) → ${sym}⁺(g) + e⁻`, false, `${cap(el.name)} must start as a GASEOUS atom: ${sym}(g). Starting from the solid adds the enthalpy of atomisation.`));
  else traps.push(opt(`${sym}(g) → ${sym}${charge(k)}(g) + ${k}e⁻`, false, `That is the sum of the first ${k} ionisation energies. The ${ORD[k]} ionisation starts from ${sym}${charge(k - 1)}(g).`));
  traps.push(opt(`${sym}${charge(k)}(g) → ${sym}${charge(k + 1)}(g) + e⁻`, false, `That is the ${ORD[k + 1]} ionisation energy.`));

  const defK = tools.pick([1, 1, 2]);
  const from = defK === 1 ? 'gaseous atoms' : 'gaseous 1+ ions';
  const to = defK === 1 ? 'gaseous 1+ ions' : 'gaseous 2+ ions';
  const defCorrect = `The energy required to remove one mole of electrons from one mole of ${from} to form one mole of ${to}.`;
  const defTraps = [
    opt(`The energy required to remove an electron from an atom.`, false, 'Incomplete: a STANDARD MOLAR ionisation energy refers to one mole, and the atoms (or ions) must be gaseous. Examiners report the gaseous state being left out.'),
    opt(`The energy released when one mole of electrons is removed from one mole of ${from}.`, false, 'Removing an electron always REQUIRES energy (ionisation is endothermic).'),
    opt(`The energy required to remove one mole of electrons from one mole of ${defK === 1 ? 'atoms' : '1+ ions'}.`, false, 'The species must be GASEOUS. This is the most common reason for losing the mark.'),
    opt(`The energy required to remove the outer electrons from one mole of ${from}.`, false, 'ONE mole of electrons is removed (one electron per atom or ion), not all the outer electrons.'),
  ];

  const steps = [
    mcq(`Which equation represents the ${ORD[k]} ionisation energy of ${el.name}?`, tools.shuffle([opt(correctEq, true), ...tools.shuffle(traps).slice(0, 3)]), correctEq),
    mcq(`Which is the best definition of the ${ORD[defK]} ionisation energy?`, tools.shuffle([opt(defCorrect, true), ...tools.shuffle(defTraps).slice(0, 3)]), defCorrect),
    subStep(el, tools, label),
    {
      kind: 'write',
      prompt: `Define the ${ORD[defK]} ionisation energy of ${el.name}.`,
      placeholder: 'The energy required to …',
      points: [
        pt('Energy REQUIRED to remove electrons', (t) => /(energy|enthalpy)/.test(t) && /(remov|lose|loss|take away|taken away|taken from)/.test(t) && !/released|given out|gives out/.test(t), 'Start with: the energy required (needed) to remove …'),
        pt('One mole (of electrons / of atoms or ions)', (t) => /\bmol(e|es)?\b/.test(t), 'Refer to ONE MOLE: one mole of electrons from one mole of atoms (or ions).'),
        pt(defK === 1 ? 'Gaseous atoms' : 'Gaseous 1+ ions', (t) => /gas/.test(t) && (defK === 1 || /(1\+|\+1|\+ ion|positive|cation|unipositive|singly charged|ions?)/.test(t)), defK === 1 ? 'Say the atoms are GASEOUS. Examiners report this is the mark most often missed.' : 'Say the electron is removed from GASEOUS 1+ ions (the second ionisation starts from the ion, not the atom).'),
      ],
      warnings: [
        { test: (t) => /released|given out|gives out|exothermic/.test(t), message: 'Ionisation always REQUIRES energy: it is endothermic.' },
        { test: (t) => /\bsolid\b|\(s\)|aqueous|\(aq\)/.test(t), message: 'Ionisation energies are defined for gaseous species, not solids or solutions.' },
      ],
      model: `The ${ORD[defK]} ionisation energy of ${el.name} is the energy required to remove one mole of electrons from one mole of ${from} of ${el.name} to form one mole of ${to}: ${eqnStr(sym, defK)}.`,
    },
  ];
  return {
    sig: `${sym}|${k}|${defK}`,
    title: 'Definitions & equations',
    scenario: [`${cap(el.name)} (${sym}) has atomic number ${el.Z}.`],
    question: `Answer the questions on the ionisation energies of ${el.name}.`,
    steps,
  };
}

/* ------------------------------------------------------------------ */
/* Templates, codes, history                                           */
/* ------------------------------------------------------------------ */

const T = [
  { id: 'trend', mode: 'trend', title: 'Compare first ionisation energies', build: buildTrend },
  { id: 'succ', mode: 'successive', title: 'Successive ionisation energies', build: buildSuccessive },
  { id: 'pat', mode: 'pattern', title: 'First IE pattern graph', build: buildPattern },
  { id: 'def', mode: 'definition', title: 'Definitions & equations', build: buildDefinition },
];

export const TEMPLATES = T;
export const MODES = ['trend', 'successive', 'pattern', 'definition'];

export function templatesFor(mode) {
  return mode === 'mixed' ? T : T.filter((x) => x.mode === mode);
}

export function buildProblem(templateId, seed) {
  const tpl = T.find((x) => x.id === templateId);
  if (!tpl) return null;
  const tools = makeTools(mulberry32(seed));
  const p = tpl.build(tools);
  return {
    table: null,
    chart: null,
    ...p,
    templateId: tpl.id,
    mode: tpl.mode,
    title: p.title || tpl.title,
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

const HISTORY_KEY = 'chempanion_ionisation_history_v1';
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
  const avoid = Math.min(pool.length - 1, mode === 'mixed' ? 2 : 0);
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
