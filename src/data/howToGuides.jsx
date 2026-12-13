export const howToGuides = {
  'formulas-ions': {
    title: 'Formulas from Ions',
    unit: 'Unit 1.1',
    summary: 'Construct neutral ionic lattice formulas by balancing positive cation and negative anion charges to zero.',
    appletSteps: [
      <><strong>Generate Ion Pair:</strong> Click <em>Shuffle Ions</em> to load a fresh cation and anion card (including monoatomic and polyatomic ions).</>,
      <><strong>Count Neutralising Ratio:</strong> Balance the charges so total positive charge cancels total negative charge.</>,
      <><strong>Type Formula:</strong> Enter your answer in the formula input — typed digits automatically convert to chemical subscripts (use parentheses like <code>Ca(NO3)2</code> when a polyatomic ion repeats).</>,
      <><strong>Verify:</strong> Press <em>Check Balance</em> to validate stoichiometry and bracket placement.</>,
    ],
    examMethod: {
      formulas: [
        '(number of cations × cation charge) + (number of anions × anion charge) = 0',
      ],
      steps: [
        'Write down the formula and charge of each ion separately (e.g. Fe³⁺ and SO₄²⁻).',
        'Find the lowest common multiple (LCM) of the charge magnitudes so total positive charge equals total negative charge.',
        'Multiply each ion until its charge reaches the LCM; reduce subscripts to their simplest whole-number ratio if both are divisible.',
        'Enclose any polyatomic ion (NO₃⁻, SO₄²⁻, OH⁻, CO₃²⁻, NH₄⁺) in brackets ONLY when more than one unit is required.',
      ],
    },
    workedExample: {
      question: 'Deduce the chemical formula of iron(III) sulfate from its constituent ions, Fe³⁺ and SO₄²⁻.',
      steps: [
        'Identify charges: Fe³⁺ (+3) and SO₄²⁻ (−2).',
        'Find LCM of 3 and 2, which is 6 (+6 and −6 needed).',
        'Use 2 × Fe³⁺ (+6) and 3 × SO₄²⁻ (−6).',
        'Put SO₄ inside brackets before placing the subscript 3 outside.',
      ],
      answer: 'Fe₂(SO₄)₃',
    },
    examinerTips: {
      pitfalls: [
        'Omitting brackets on repeated polyatomic ions (e.g. writing CaOH₂ instead of Ca(OH)₂, or Fe₂SO₄₃ instead of Fe₂(SO₄)₃).',
        'Forgetting to simplify ratios after crossing charges (e.g. Mg²⁺ + O²⁻ → Mg₂O₂ instead of MgO).',
        'Leaving ionic charges (+ or −) inside the final solid formula.',
      ],
      checklist: [
        'Total (+) charge exactly equals total (−) charge',
        'Brackets used around polyatomic ions with subscript ≥ 2 (and omitted when subscript = 1)',
        'Subscript ratio simplified to lowest whole numbers with no leftover charges',
      ],
    },
  },

  'formulas-name': {
    title: 'Formulas from Names',
    unit: 'Unit 1.1',
    summary: 'Translate systematic IUPAC inorganic names — including Stock oxidation-state Roman numerals and oxyanion suffixes — into balanced formulas.',
    appletSteps: [
      <><strong>Pick Challenge Mode:</strong> Switch between <em>Simple</em>, <em>Roman Numerals</em>, and <em>Complex Polyatomic</em> tiers, or press <em>Random 🎲</em> for mixed practice.</>,
      <><strong>Decode Name Parts:</strong> Identify the metal/ammonium cation charge (checking Roman numerals where given) and match the anion ending (<code>-ide</code> vs <code>-ate</code>).</>,
      <><strong>Enter &amp; Check:</strong> Type the formula into the auto-subscripting input box and submit to verify charge neutrality and bracket syntax.</>,
    ],
    examMethod: {
      formulas: [
        'Stock Roman numeral (I)–(VII) = positive oxidation state / charge of the named metal ion',
        '-ide = single-element anion (except hydroxide OH⁻, cyanide CN⁻)  |  -ate = oxygen-containing anion',
      ],
      steps: [
        'Translate fixed-charge cations from Periodic Group number (Group 1 = +1, Group 2 = +2, Al³⁺ = +3, Zn²⁺ = +2, Ag⁺ = +1, NH₄⁺ = +1).',
        'Read Roman numerals directly as the metal charge (e.g. copper(II) = Cu²⁺, iron(III) = Fe³⁺).',
        'Identify common polyatomic anions: NO₃⁻ (nitrate), SO₄²⁻ (sulfate), CO₃²⁻ (carbonate), OH⁻ (hydroxide), Cr₂O₇²⁻ (dichromate(VI)), MnO₄⁻ (manganate(VII)).',
        'Balance total charge to zero using brackets whenever a polyatomic ion appears more than once.',
      ],
    },
    workedExample: {
      question: 'Write the chemical formula for ammonium sulfate and copper(II) hydroxide.',
      steps: [
        'Ammonium sulfate combines NH₄⁺ (+1) with SO₄²⁻ (−2): two NH₄⁺ ions are needed to balance one SO₄²⁻.',
        'Copper(II) hydroxide combines Cu²⁺ (+2) with OH⁻ (−1): two OH⁻ ions are needed to balance one Cu²⁺.',
      ],
      answer: '(NH₄)₂SO₄ and Cu(OH)₂',
    },
    examinerTips: {
      pitfalls: [
        'Confusing -ide and -ate endings (e.g. nitride N³⁻ vs nitrate NO₃⁻, or sulfide S²⁻ vs sulfate SO₄²⁻).',
        'Assuming Roman numerals count atoms in the formula rather than ion charge (iron(III) oxide is Fe₂O₃, not Fe₃O).',
        'Writing NH₄₂SO₄ without parentheses around the NH₄ unit.',
      ],
      checklist: [
        '-ide vs -ate anion formula verified correctly',
        'Roman numeral applied as cation charge, not subscript count',
        'Brackets included whenever a polyatomic ion is multiplied',
      ],
    },
  },

  'formula-master': {
    title: 'Formula Master: Reverse Ion Extraction',
    unit: 'Unit 1.1',
    summary: 'Deconstruct ionic salts and common ionisable compounds (such as HCl, H₂SO₄, and H₂O) back into discrete cation and anion identities with exact charges.',
    appletSteps: [
      <><strong>Choose Difficulty Tier:</strong> Select between <em>Ions from Formula</em> and <em>Ions from Name</em> across GCSE and Advanced modes.</>,
      <><strong>Enter Ion Formulas:</strong> Type the base formula of the cation and anion (without writing the charge sign inside the text field).</>,
      <><strong>Set Charge Magnitudes:</strong> Use the <em>▲ / ▼</em> steppers to dial in each ion’s exact charge magnitude (1 to 4) and verify your ion breakdown.</>,
    ],
    examMethod: {
      formulas: [
        'm × (charge of cation) + n × (charge of anion) = 0  for formula M_mX_n',
      ],
      steps: [
        'Separate the compound cleanly into its cation unit and anion unit (keep polyatomic groups such as SO₄, NO₃, CO₃, or Cr₂O₇ intact).',
        'Determine the known fixed charge first (e.g. Group 1 = +1, Group 2 = +2, halides = −1, O²⁻/SO₄²⁻/CO₃²⁻ = −2).',
        'Divide the opposing total charge evenly across the stoichiometry subscript of the transition metal or unknown ion.',
      ],
    },
    workedExample: {
      question: 'Identify the exact constituent ions (formula and charge) present in Fe₂(SO₄)₃ and Cr(NO₃)₃.',
      steps: [
        'In Fe₂(SO₄)₃, each sulfate unit carries a −2 charge. Three sulfate ions contribute 3 × (−2) = −6 total charge.',
        'Two Fe ions share +6 equally (+6 ÷ 2 = +3 each), giving Fe³⁺ and SO₄²⁻.',
        'In Cr(NO₃)₃, three NO₃⁻ ions give −3 total, so one Cr ion must be Cr³⁺.',
      ],
      answer: 'Fe³⁺ & SO₄²⁻ ;  Cr³⁺ & NO₃⁻',
    },
    examinerTips: {
      pitfalls: [
        'Confusing subscript stoichiometry with ionic charge (thinking the 2 in MgCl₂ means Cl²⁻ instead of two Cl⁻ ions).',
        'Splitting polyatomic anions down to bare atoms (writing S and O instead of SO₄²⁻).',
        'Forgetting that Group 1/2/3 charges stay fixed regardless of counter-ion count.',
      ],
      checklist: [
        'Polyatomic ion kept intact with its standard charge',
        'Transition-metal charge deduced from total anion charge ÷ metal count',
        'Cation positive (+) and anion negative (−) charges balance the original formula',
      ],
    },
  },

  'nuclear-decay': {
    title: 'Nuclear Chemistry & Half-Life',
    unit: 'Unit 1.2',
    summary: 'Balance α, β⁻, β⁺, γ, and electron-capture nuclear equations, model exponential half-life decay, and predict radiation deflection in fields.',
    appletSteps: [
      <><strong>Select Practice Tab:</strong> Navigate across <em>Nuclear Decay Equations</em>, <em>Half-Life Calculations</em>, and <em>Radiation &amp; Field Properties</em>.</>,
      <><strong>Balance Nucleons &amp; Protons:</strong> In decay problems, type the missing Mass Number (A), Atomic Number (Z), and Periodic Table element symbol.</>,
      <><strong>Half-Life &amp; Fields:</strong> Count whole half-lives elapsed for decay-fraction problems, and compare mass/charge ratios for electric-field deflection questions.</>,
    ],
    examMethod: {
      formulas: [
        '∑A (reactants) = ∑A (products)     |     ∑Z (reactants) = ∑Z (products)',
        'α = ⁴₂He     β⁻ = ⁰₋₁e     β⁺ = ⁰₊₁e     γ = ⁰₀γ     n = ¹₀n',
        'Remaining fraction = (1/2)ⁿ   where   n = total time ÷ half-life (t₁/₂)',
      ],
      steps: [
        'Write down the reactant nuclide with superscript A and subscript Z, plus the emitted particle.',
        'Find the daughter nucleus Z first using proton-charge conservation (watch the double minus in β⁻: Z − (−1) = Z + 1).',
        'Look up the new chemical symbol strictly from Z on the Data Booklet Periodic Table (never from A).',
        'For half-life questions, divide total elapsed time by t₁/₂ to get n, then halve N₀ repeatedly n times (or apply N₀ × 0.5ⁿ).',
      ],
    },
    workedExample: {
      question: 'A 40.0 g sample of ¹⁴₆C (t₁/₂ = 5730 years) undergoes β⁻ decay for 17,190 years. Write the balanced decay equation and calculate the mass of ¹⁴₆C remaining.',
      steps: [
        'β⁻ decay emits ⁰₋₁e: A stays 14 (14 − 0 = 14); Z increases from 6 to 7 (6 − (−1) = 7), which is Nitrogen (N).',
        'Number of half-lives n = 17,190 ÷ 5,730 = 3.',
        'Remaining mass = 40.0 × (1/2)³ = 40.0 ÷ 8 = 5.00 g.',
      ],
      answer: '¹⁴₆C → ¹⁴₇N + ⁰₋₁e  ;  5.00 g remaining',
    },
    examinerTips: {
      pitfalls: [
        'Decreasing Z during β⁻ decay instead of increasing Z by +1 (forgetting Z_parent = Z_daughter + (−1)).',
        'Looking up the daughter element by Mass Number A instead of Atomic Number Z.',
        'Confusing deflection strengths: β⁻ deflects strongly toward the positive plate (tiny mass), α deflects gently toward the negative plate (heavy +2), and γ passes straight through.',
      ],
      checklist: [
        'Top numbers (A) sum identically on both sides of the arrow',
        'Bottom numbers (Z) sum identically on both sides (including −1 for β⁻)',
        'Element symbol matched to the new Z value in the Periodic Table',
      ],
    },
  },

  'empirical-formula': {
    title: 'Empirical, Molecular & Hydrated Formulas',
    unit: 'Unit 1.3',
    summary: 'Deduce simplest whole-number empirical ratios from mass/% data, scale to molecular formulas via Mᵣ, and find water of crystallisation.',
    appletSteps: [
      <><strong>Choose Question Type:</strong> Use the adaptive mode selector (or <em>Random 🎲</em>) to switch between <em>Percentages</em>, <em>Reacting Masses</em>, <em>Molecular Formula via Mᵣ</em>, and <em>Water of Crystallisation (x)</em>.</>,
      <><strong>Solve Ratio Table:</strong> Divide each mass or percentage by atomic mass Aᵣ (from the Data Booklet) and normalise against the smallest value.</>,
      <><strong>Enter Answer:</strong> Type formulas into the auto-subscripting input box (or enter the integer <code>x</code> directly for hydrated salt problems) and press <em>Check Answer</em>.</>,
    ],
    examMethod: {
      formulas: [
        'n = mass (or % mass) ÷ Aᵣ',
        'Molecular scaling factor  k = Mᵣ(molecular) ÷ Mᵣ(empirical)',
        'Hydrated salt ratio  x = n(H₂O lost) ÷ n(anhydrous salt)   [Mᵣ(H₂O) = 18.0]',
      ],
      steps: [
        'Set out columns for each element (or anhydrous salt and H₂O for hydrated crystals).',
        'Divide mass or % by relative atomic mass Aᵣ (never molecular Mᵣ such as O₂ = 32).',
        'Divide every mole row by the smallest mole value in the table.',
        'If any ratio ends near .5, .33/.67, or .25/.75, multiply ALL values by 2, 3, or 4 rather than rounding prematurely.',
        'For molecular formulas, divide the given Mᵣ by the empirical unit mass and multiply every empirical subscript by that integer.',
      ],
    },
    workedExample: {
      question: 'Heating 4.92 g of hydrated MgSO₄·xH₂O to constant mass leaves 2.40 g of anhydrous MgSO₄ (Mᵣ = 120.4). Determine x and write the hydrated formula.',
      steps: [
        'Mass of H₂O driven off = 4.92 − 2.40 = 2.52 g.',
        'n(MgSO₄) = 2.40 ÷ 120.4 = 0.01993 mol  |  n(H₂O) = 2.52 ÷ 18.0 = 0.1400 mol.',
        'Divide by smallest (0.01993): MgSO₄ = 1.00  ;  H₂O = 0.1400 ÷ 0.01993 = 7.02 ≈ 7.',
      ],
      answer: 'MgSO₄·7H₂O  (x = 7)',
    },
    examinerTips: {
      pitfalls: [
        'Dividing by diatomic Mᵣ (O₂ = 32, Cl₂ = 71) instead of atomic Aᵣ (O = 16.0, Cl = 35.5).',
        'Rounding 1 : 1.5 down to 1 : 1 or up to 1 : 2 instead of doubling to 2 : 3.',
        'Dividing total hydrated crystal mass instead of mass lost (Δm) by 18.0 when finding water of crystallisation.',
      ],
      checklist: [
        'Atomic masses Aᵣ taken cleanly from the WJEC Data Booklet',
        'Decimal ratios scaled consistently (×2 for .5, ×3 for .33) across all species',
        'Hydrated salt uses mass of water LOST (hydrated − anhydrous)',
      ],
    },
  },

  'ram-isotopes': {
    title: 'Relative Atomic Mass & Isotopes',
    unit: 'Unit 1.3',
    summary: 'Practise the relative atomic mass and isotope questions that appear on almost every Unit 1 paper: Aᵣ from mass spectra and percentage abundances, finding an unknown abundance with the 100 − x method, and interpreting the molecular ion peaks of chlorine and bromine compounds. Isotope abundances are randomised around real values, and common exam errors get specific feedback.',
    appletSteps: [
      <><strong>Pick Practice Mode:</strong> <em>Calculate RAM</em> (% abundance tables, mass spectra with relative peak heights, identifying an element from its ion and neutron numbers, mass spectrometer theory), <em>Find Abundance</em> (the 100 − x method, an unknown isotope mass, two unknowns with three or more isotopes) or <em>Cl &amp; Br Peaks</em> (Cl₂ and Br₂, M and M+2 peaks, molecules with two halogen atoms, deducing abundances from peak heights). <em>Mixed</em> rotates through every scenario type.</>,
      <><strong>Guided or Exam style:</strong> Guided checks each step in turn. Exam style opens every part at once, then shows the full worked solution.</>,
      <><strong>Learn from traps:</strong> if your answer matches a known mistake (a simple mean, dividing peak heights by 100, an Aᵣ outside the isotope masses, giving the other isotope&apos;s abundance, using 35.5 for a peak, forgetting the doubled middle peak) you get a targeted explanation.</>,
      <><strong>Question codes:</strong> each question has a code. Load a code to reproduce exactly the same question, e.g. for a whole class.</>,
    ],
    examMethod: {
      formulas: [
        'Aᵣ = Σ(isotope mass × abundance) ÷ Σ(abundance)   (÷ 100 only when the abundances are percentages)',
        'Two isotopes: Aᵣ × 100 = m₁x + m₂(100 − x)',
        'Mass number = protons + neutrons;  for Xⁿ⁺, protons = electrons + n',
        'One Cl atom: M : M+2 = 3 : 1;  one Br atom: M : M+2 = 1 : 1',
        'Two atoms with isotope ratio a : b: three peaks in the ratio a² : 2ab : b² (Cl₂ 9 : 6 : 1, Br₂ 1 : 2 : 1)',
      ],
      steps: [
        'Multiply each isotope mass by its abundance and add the results.',
        'Divide by the total abundance and round as instructed.',
        'Check that Aᵣ lies between the lightest and heaviest isotope masses, closest to the most abundant.',
        'For an unknown abundance, call it x, write the other as (100 − x), expand and solve.',
        'For halogen peaks, list every isotope combination, add their masses, and multiply the probabilities.',
      ],
    },
    workedExample: {
      question: 'A sample of barium contains two isotopes with relative isotopic masses 134.9 and 137.9. Its relative atomic mass is 137.3. Calculate the percentage abundance of the first isotope.',
      steps: [
        'Let the abundance of the 134.9 isotope be x %, so the other is (100 − x) %.',
        '137.3 × 100 = 134.9x + 137.9(100 − x)',
        '13730 = 134.9x + 13790 − 137.9x',
        '−60 = −3x, so x = 20.',
      ],
      answer: '20 % (and 80 % of the 137.9 isotope: Aᵣ is close to 137.9, as expected).',
    },
    examinerTips: {
      pitfalls: [
        'Not realising that if one isotope is x % the other must be (100 − x) %: on one paper fewer than one in five candidates scored any marks.',
        'Giving an Aᵣ outside the range of the isotope masses (for example 60.93 for antimony, whose isotopes are 121 and 123).',
        'Dividing by 100 when the abundances are relative peak heights that do not add up to 100.',
        'Not stating which isotope of chlorine is in a peak (for example ³⁵Cl₂ in PCl₂⁺), or leaving out the + charge.',
        'Leaving "magnet" or "deflected" out of how ions are separated in the mass spectrometer.',
      ],
      checklist: [
        'Weighted mean, not a simple mean',
        'Divide by the total abundance',
        'Aᵣ between the isotope masses',
        'Isotope masses (35, 37), not 35.5, for peaks',
        'Answer to the decimal places asked',
      ],
    },
  },

  'reacting-masses': {
    title: 'Reacting Masses, Yield & Atom Economy',
    unit: 'Unit 1.3',
    summary: 'Randomised stoichiometry practice: reacting masses, percentage yield, atom economy, limiting reagents and gas volumes, with feedback on the errors WJEC examiners report most often.',
    appletSteps: [
      <><strong>Pick a Mode:</strong> Choose <em>Reacting Masses</em>, <em>% Yield</em>, <em>Atom Economy</em>, <em>Limiting Reagent</em> or <em>Gas Volumes</em>, or click <em>Mixed 🎲</em> to rotate through all five.</>,
      <><strong>Work it Out:</strong> Every question uses a randomly chosen reaction from a bank of over 50 (lab, industrial and organic) with fresh masses, units and conditions. Recently seen reactions are held back so you keep meeting new ones.</>,
      <><strong>Enter Your Answer:</strong> Give the value to 3 significant figures in the unit asked (use <em>×10ˣ</em> for standard form). For limiting reagent questions, also choose which reactant is limiting.</>,
      <><strong>Learn from Traps:</strong> If your answer matches a classic examiner-report error (mass ÷ mass yield, mole ratio ignored, hydrate or benzene-ring Mᵣ slips, tonnes not converted, wrong molar volume), you get targeted feedback. Open the <em>Worked Solution</em> to compare your method.</>,
      <><strong>Share a Question:</strong> Each question has a code (e.g. <code>Y-1a2b3c</code>). Load the code to get exactly the same question again, or share it with a classmate or teacher.</>,
    ],
    examMethod: {
      formulas: [
        'n = m ÷ Mᵣ      |      m = n × Mᵣ      |      n(gas) = V ÷ 24.0 dm³ mol⁻¹ (RTP)',
        '% yield = actual mass ÷ theoretical mass × 100',
        'atom economy = (coefficient × Mᵣ of desired product) ÷ (total of coefficient × Mᵣ for all reactants) × 100',
        '1 kg = 10³ g     |     1 tonne = 10⁶ g     |     1 dm³ = 1000 cm³     |     1 m³ = 1000 dm³',
      ],
      steps: [
        'Convert every given mass to grams (and gas volumes to dm³) before finding moles.',
        'Find the moles of the substance you know, then use the mole ratio from the balanced equation to find moles of the substance you want.',
        'Convert back to mass (or volume), applying any % yield at the end, and give the answer in the unit requested to 3 significant figures.',
      ],
    },
    workedExample: {
      question: '5.00 g of benzenecarboxylic acid (C₆H₅COOH) is esterified with excess methanol and 4.56 g of methyl benzenecarboxylate (C₆H₅COOCH₃) is obtained. Calculate the percentage yield.',
      steps: [
        'Mᵣ(C₆H₅COOH) = 7(12.0) + 6(1.01) + 2(16.0) = 122.1;  n = 5.00 ÷ 122.1 = 0.04095 mol.',
        'Ratio 1 : 1, so the theoretical moles of ester = 0.04095 mol. Mᵣ(C₆H₅COOCH₃) = 8(12.0) + 8(1.01) + 2(16.0) = 136.1.',
        'Theoretical mass = 0.04095 × 136.1 = 5.573 g;  % yield = 4.56 ÷ 5.573 × 100 = 81.8%.',
      ],
      answer: '81.8%',
    },
    examinerTips: {
      pitfalls: [
        'Calculating % yield as mass of product ÷ mass of reactant × 100 without using moles (reported in almost every year).',
        'Ignoring the mole ratio, or multiplying the Mᵣ by the balancing number (e.g. using the Mᵣ of 8NH₃).',
        'Leaving the water of crystallisation out of a hydrate Mᵣ, or the hydrogen atoms off a benzene ring.',
        'Not converting tonnes to grams (1 tonne = 10⁶ g) and forgetting to apply the stated % yield.',
      ],
      checklist: [
        'All masses in g and gas volumes in dm³ before calculating moles',
        'Mole ratio taken from the balanced equation, and every Mᵣ checked (hydrates, aromatic H)',
        'Final answer in the requested unit, to 3 significant figures',
      ],
    },
  },

  idealgas: {
    title: 'Ideal Gas Equation (pV = nRT)',
    unit: 'Unit 1.3',
    summary: 'Master strict SI unit conversions before solving for pressure, volume, moles, temperature, or gas Mᵣ with standard-form input.',
    appletSteps: [
      <><strong>Pick Target Variable:</strong> Choose between calculating <em>Pressure (p)</em>, <em>Volume (V)</em>, <em>Moles (n)</em>, or <em>Temperature (T)</em>, or click <em>Random 🎲</em>.</>,
      <><strong>Clear WJEC Unit Trap Gate:</strong> Convert raw laboratory quantities into base SI units (Pa, m³, K, mol) and pass Step 1 first.</>,
      <><strong>Enter Standard Form:</strong> Use the <em>ScientificInput</em> box (click <em>×10ˣ</em> when needed) to submit your final answer to 3 significant figures.</>,
    ],
    examMethod: {
      formulas: [
        'pV = nRT      (R = 8.31 J mol⁻¹ K⁻¹)',
        'Mᵣ = (mRT) ÷ (pV)',
        '1 kPa = 10³ Pa     |     1 dm³ = 10⁻³ m³     |     1 cm³ = 10⁻⁶ m³     |     T(K) = T(°C) + 273',
      ],
      steps: [
        'List every given quantity and convert to mandatory SI base units BEFORE touching the equation: p in Pa, V in m³, T in K.',
        'Rearrange pV = nRT symbolically for the single unknown variable before substituting values.',
        'If the question asks for final units like kPa, cm³, °C, or g, convert back from your SI answer at the very end.',
      ],
    },
    workedExample: {
      question: '1.10 g of CO₂ (Mᵣ = 44.0) occupies 600 cm³ at 27 °C. Calculate the pressure in kPa.',
      steps: [
        'Convert to SI: n = 1.10 ÷ 44.0 = 0.0250 mol ; V = 600 × 10⁻⁶ = 6.00 × 10⁻⁴ m³ ; T = 27 + 273 = 300 K.',
        'Rearrange and compute p in Pa: p = nRT ÷ V = (0.0250 × 8.31 × 300) ÷ (6.00 × 10⁻⁴) = 1.04 × 10⁵ Pa.',
        'Convert Pa to kPa: 103,875 ÷ 1,000 = 104 kPa (3 sig figs).',
      ],
      answer: '104 kPa  (1.04 × 10⁵ Pa)',
    },
    examinerTips: {
      pitfalls: [
        'Converting cm³ to m³ by ×10⁻³ instead of ×10⁻⁶ (off by a factor of 1000!).',
        'Leaving temperature in °C or subtracting 273 instead of adding 273.',
        'Giving final pressure in Pa when the question explicitly asks for kPa (or vice versa).',
      ],
      checklist: [
        'Pressure entered in Pa (kPa × 10³)',
        'Volume entered in m³ (cm³ × 10⁻⁶, dm³ × 10⁻³)',
        'Temperature entered in K (°C + 273) and final answer checked for requested unit & 3 sig figs',
      ],
    },
  },

  'vsepr-shapes': {
    title: 'VSEPR Shapes, Bond Angles & Polarity',
    unit: 'Unit 1.4',
    summary: 'Determine bonding regions and lone pairs on a central atom to deduce 3D molecular geometry, lone-pair compression angles, coordinate ions, and whole-molecule polarity.',
    appletSteps: [
      <><strong>Filter &amp; Select Species:</strong> Use the tier pills (<em>Core Shapes</em>, <em>Coordinate Ions</em>, <em>Polarity &amp; Stretch</em>) or pick any numbered molecule/ion chip.</>,
      <><strong>Count Electron Regions:</strong> Dial in <em>Bonding Regions (BP)</em> (counting double/triple bonds as one region) and <em>Lone Pairs (LP)</em> using the central atom’s Group number and any ionic charge.</>,
      <><strong>Predict Geometry &amp; Polarity:</strong> Choose the 3D molecular shape and bond angle, then decide whether dipoles cancel (or identify the coordinate-bonding behaviour for ions).</>,
      <><strong>Unlock 3D Diagram &amp; Explorer:</strong> Check your answer to reveal the wedge-dash 3D visualiser and WJEC mark scheme, or browse any species freely in the <em>3D Geometry Explorer</em> tab.</>,
    ],
    examMethod: {
      formulas: [
        'Total valence e⁻ on central atom = Group number − (+ve charge) OR + (|−ve charge|)',
        'Repulsion hierarchy:  Lone Pair–Lone Pair  >  Lone Pair–Bonding Pair  >  Bonding Pair–Bonding Pair',
      ],
      steps: [
        'Find valence electrons around the central atom (adjust −1 per +1 charge, +1 per −1 charge).',
        'Subtract 1 electron per single bond (or 2 per double bond) to find leftover unshared electrons, then divide by 2 for Lone Pairs (LP).',
        'Use total regions (BP + LP) for the base geometry (2 linear 180°, 3 trigonal planar 120°, 4 tetrahedral 109.5°, 5 trigonal bipyramidal 90° & 120°, 6 octahedral 90°), reducing tetrahedral angles by ~2.5° per lone pair (107°, 104.5°).',
        'Check whole-molecule polarity: if all outer groups are identical and arranged symmetrically with 0 lone pairs (e.g. CO₂, BF₃, CCl₄, SF₆, plus trans-square-planar XeF₄), bond dipoles cancel → non-polar.',
      ],
    },
    workedExample: {
      question: 'Deduce the shape, bond angle, and polarity of H₃O⁺ and CHCl₃, explaining the angle in H₃O⁺.',
      steps: [
        'For H₃O⁺: O is in Group 6 (6 e⁻); +1 charge leaves 5 e⁻. Forming 3 O–H bonds (including 1 coordinate bond) leaves 2 e⁻ = 1 lone pair → 3 BP + 1 LP.',
        'Four electron regions arrange tetrahedrally, but greater LP–BP repulsion compresses the H–O–H angle to ~107°; shape is trigonal pyramidal.',
        'For CHCl₃: C (Group 4) forms 4 single bonds (4 BP, 0 LP) → tetrahedral (~109.5°). Because H differs from the three electronegative Cl atoms, dipoles do not cancel → polar.',
      ],
      answer: 'H₃O⁺: Trigonal pyramidal (~107°)  |  CHCl₃: Tetrahedral (109.5°), Polar',
    },
    examinerTips: {
      pitfalls: [
        'Naming the electron-pair arrangement (“tetrahedral”) instead of the molecular shape formed by ATOMS (“trigonal pyramidal” for NH₃/H₃O⁺, “bent” for H₂O).',
        'Treating a C=O double bond in CO₂ as 2 separate bonding regions or giving CO₂ a bent shape.',
        'Writing “lone pairs are present” without stating the mark-scheme reason: lone pairs repel MORE strongly than bonding pairs.',
      ],
      checklist: [
        'Exact BP and LP counts stated on the central atom',
        'Relative repulsion (LP–LP > LP–BP > BP–BP) stated whenever lone pairs compress an angle',
        'Individual bond polarity distinguished from whole-molecule symmetry cancellation',
      ],
    },
  },

  'bonding-imf-lab': {
    title: 'Bonding Continuum, Potential Wells & IMFs',
    unit: 'Unit 1.4 / 1.5',
    summary: 'Explore the transition across covalent, polar, intermediate, ionic, and metallic bonding, trace potential energy curves, compare boiling-point trends, and solve WJEC mark-scheme challenges.',
    appletSteps: [
      <><strong>Bonding Continuum &amp; Energy Well:</strong> Select a WJEC preset (such as <em>AlCl₃</em>, <em>HCl</em>, <em>NaCl</em>, or <em>Mg</em>) or pick any custom element pair and adjust Pauling electronegativity (<code>χ</code>) to observe electron cloud shift and bonding classification.</>,
      <><strong>Potential Curve Interaction:</strong> Drag the separation slider or click directly on the <em>V vs r</em> graph to compare nuclear repulsion (<code>r &lt; r₀</code>), the equilibrium well (<code>F_net ≈ 0</code>), and separated atoms.</>,
      <><strong>IMF &amp; Boiling Point Explorer:</strong> Switch between Group 7 halogens, Group 6 hydrides, hydrogen halides, and giant lattices; slide the temperature control to watch physical states switch across melting and boiling points.</>,
      <><strong>WJEC Exam Challenges:</strong> Classify the bonding or intermolecular force and select the matching WJEC mark-scheme statements (use <em>Need a Hint?</em> whenever you want a conceptual clue) to earn dashboard mastery.</>,
    ],
    examMethod: {
      formulas: [
        'Δχ = |χ_B − χ_A|     (covalent Δχ < 0.5  |  polar Δχ ≈ 0.5–1.6  |  ionic metal+non-metal Δχ ≥ 1.7)',
        'Ionic lattice attraction increases with higher ionic charges (q₁ × q₂) and smaller ionic radii',
      ],
      steps: [
        'Decide first whether the substance is a GIANT lattice (ionic, metallic, or giant covalent) or SIMPLE MOLECULAR: giant lattices overcome strong electrostatic/covalent bonds on melting, whereas simple molecules only overcome weak intermolecular forces.',
        'For simple molecules, list ALL intermolecular forces present: all molecules have London dispersion forces; polar unsymmetrical molecules also have permanent dipole–dipole forces; molecules with H covalently bonded to N, O, or F also form hydrogen bonds.',
        'Compare electron counts when London forces dominate (e.g. F₂ → I₂, HCl → HI, H₂S → H₂Te): more electrons = larger, more polarisable electron cloud = stronger London forces.',
        'For intermediate character (e.g. AlCl₃, BeCl₂), invoke high cation charge density strongly polarising a large anion electron cloud.',
      ],
    },
    workedExample: {
      question: 'Explain why water (H₂O, Mᵣ = 18, bp 100 °C) has a much higher boiling point than hydrogen sulfide (H₂S, Mᵣ = 34, bp −60 °C), whereas H₂Te (bp −2 °C) boils higher than H₂S.',
      steps: [
        'H₂O forms intermolecular hydrogen bonds (H bonded to highly electronegative O attracted to a lone pair on an adjacent O), which are much stronger than the permanent dipole–dipole and London forces in H₂S.',
        'Neither H₂S nor H₂Te can form hydrogen bonds (S and Te are insufficiently electronegative). Both have permanent dipole–dipole and London dispersion forces.',
        'From H₂S (18 e⁻) to H₂Te (54 e⁻), the total number of electrons increases substantially, strengthening London dispersion forces more than dipole–dipole strength decreases.',
      ],
      answer: 'H₂O: intermolecular hydrogen bonds  |  H₂S → H₂Te: more electrons → stronger London forces',
    },
    examinerTips: {
      pitfalls: [
        'Claiming covalent bonds (such as O–H or I–I) break when molecular liquids boil — ONLY intermolecular forces are overcome.',
        'Saying H₂S / HBr / HI have "permanent dipole forces only" — ALL molecules possess London forces, and London forces cause the downward group rise.',
        'Referring to "molecules" or "intermolecular forces" in giant ionic lattices (NaCl, MgO) or metals (Na, Mg).',
      ],
      checklist: [
        'Simple molecular vs giant lattice explicitly identified',
        'Correct intermolecular force named cleanly (London dispersion vs permanent dipole–dipole vs hydrogen bonding)',
        'Total electron count / polarisability linked to London strength; charge density & ion size linked to lattice strength',
      ],
    },
  },

  'inorganic-tests': {
    title: 'Qualitative Inorganic Analysis',
    unit: 'Unit 1.6',
    summary: 'Use the virtual test-tube rack to run sequential cation, anion, and flame tests and write balanced ionic precipitation equations.',
    appletSteps: [
      <><strong>Load Unknown Sample:</strong> Practise with freshly generated samples from the <strong>33-salt procedural generator</strong> (via <em>Random Unknown Salt</em>) or choose any classic preset <em>A–H</em> from the dropdown.</>,
      <><strong>Run Virtual Reagents:</strong> Click reagent buttons (<em>Flame Test</em>, <em>NaOH(aq) &amp; Warm</em>, <em>Dilute HCl + Limewater</em>, <em>Acidified BaCl₂</em>, <em>Acidified AgNO₃ + NH₃</em>) to inspect test-tube observations.</>,
      <><strong>Deduce Salt &amp; Equation:</strong> Select the matching cation and anion from the identification menus, then verify the balanced ionic precipitation equations.</>,
    ],
    examMethod: {
      formulas: [
        'Carbonate check first: CO₃²⁻(aq) + 2H⁺(aq) → H₂O(l) + CO₂(g)  (effervescence)',
        'Sulfate: Ba²⁺(aq) + SO₄²⁻(aq) → BaSO₄(s)  (white ppt, insoluble in H⁺)',
        'Halides: Ag⁺(aq) + X⁻(aq) → AgX(s)   [Cl⁻ white/dil NH₃ sol ; Br⁻ cream/conc NH₃ sol ; I⁻ yellow/insol]',
      ],
      steps: [
        'Identify cation: check flame colours (Li⁺ crimson, Na⁺ yellow, K⁺ lilac, Ca²⁺ brick-red, Sr²⁺ red, Ba²⁺ apple-green) and Group 2 trends (OH⁻ ppt decreases down Group 2; SO₄²⁻ ppt increases down Group 2).',
        'Warm with NaOH(aq) and test gas with damp red litmus (turns blue = NH₃ gas → NH₄⁺ ion present).',
        'Acidify with dilute HNO₃ before Ag⁺ or Ba²⁺ so false-positive carbonate precipitates dissolve first.',
        'Include state symbols (aq) and (s) in all ionic equations.',
      ],
    },
    workedExample: {
      question: 'An unknown white solid gives an apple-green flame. Acidified AgNO₃ forms a cream precipitate that stays insoluble in dilute NH₃(aq) but dissolves in concentrated NH₃(aq). Identify the salt and write the ionic equation for the halide test.',
      steps: [
        'Apple-green flame uniquely identifies Ba²⁺.',
        'Cream AgX precipitate soluble only in concentrated NH₃(aq) identifies Br⁻ (AgBr).',
        'Ionic equation (excluding spectator NO₃⁻ and Ba²⁺): Ag⁺(aq) + Br⁻(aq) → AgBr(s).',
      ],
      answer: 'Barium bromide (BaBr₂)  ;  Ag⁺(aq) + Br⁻(aq) → AgBr(s)',
    },
    examinerTips: {
      pitfalls: [
        'Acidifying with HCl before AgNO₃ (adds Cl⁻ ions and creates a fake white AgCl precipitate!) or H₂SO₄ before BaCl₂ (adds SO₄²⁻!).',
        'Omitting state symbols (aq) and (s) in ionic precipitation equations.',
        'Writing "clear" when you mean "colourless" solution (a precipitate mixture can be clear only if transparent, never say clear when colourless is required).',
      ],
      checklist: [
        'Acidified strictly with dilute HNO₃ before halide/sulfate testing',
        'Dilute NH₃ vs concentrated NH₃ solubility explicitly used to distinguish AgCl / AgBr / AgI',
        'Ionic equation includes exact ion charges and (aq)/(s) state symbols',
      ],
    },
  },

  titration: {
    title: 'Acid-Base & Volumetric Titration',
    unit: 'Unit 1.7',
    summary: 'Read meniscus levels, filter concordant titres, track volumetric dilution factors, and tackle direct, back, and double titrations.',
    appletSteps: [
      <><strong>Pick Practice Mode:</strong> Switch between <em>Standard</em>, <em>Back Titration</em>, <em>Double Titration</em>, <em>Concordant Table Practice</em>, and <em>Burette Reading</em>.</>,
      <><strong>Meniscus &amp; Table Gates:</strong> In <em>Burette Reading</em>, read the bottom of the curved meniscus from top-to-bottom to 0.05 cm³. In <em>Table Practice</em>, calculate titres and average only concordant trials (≤ 0.10 cm³ apart) to unlock the concentration step.</>,
      <><strong>Compute &amp; Verify:</strong> Work through stoichiometry and dilution scaling, then enter your answer via <em>ScientificInput</em>.</>,
    ],
    examMethod: {
      formulas: [
        'n = c × V(dm³) = c × V(cm³) ÷ 1000',
        'Aliquot dilution scale = V_flask ÷ V_pipette  (typically 250 cm³ ÷ 25.0 cm³ = ×10)',
        'Back titration: n(reactant reacted with sample) = n(initial excess) − n(leftover titrated)',
      ],
      steps: [
        'Calculate each titre (Final − Initial to 2 d.p. ending in .00 or .05) and average ONLY concordant titres within 0.10 cm³ (exclude rough trial!).',
        'Find moles of the known standard reagent using n = c × V(cm³) ÷ 1000.',
        'Apply the balanced equation mole ratio to find moles in the 25.0 cm³ pipette aliquot.',
        'Scale up to the volumetric flask (e.g. ×10 for 250 cm³) BEFORE subtracting excess moles in back titrations or converting to mass / % purity.',
      ],
    },
    workedExample: {
      question: '1.25 g of impure CaCO₃ (Mᵣ = 100.1) is dissolved in 50.0 cm³ of 1.00 mol dm⁻³ HCl and made up to 250 cm³. A 25.0 cm³ sample needs 28.00 cm³ of 0.100 mol dm⁻³ NaOH. Calculate % CaCO₃ purity.',
      steps: [
        'n(HCl added initially) = 1.00 × (50.0 ÷ 1000) = 0.0500 mol.',
        'n(NaOH in 25.0 cm³) = 0.100 × (28.00 ÷ 1000) = 0.00280 mol → leftover HCl in 25.0 cm³ = 0.00280 mol.',
        'Scale to 250 cm³ flask (×10): leftover HCl = 0.0280 mol.',
        'n(HCl reacted with CaCO₃) = 0.0500 − 0.0280 = 0.0220 mol.',
        'Since CaCO₃ + 2HCl → CaCl₂ + H₂O + CO₂, n(CaCO₃) = 0.0220 ÷ 2 = 0.0110 mol → mass = 1.101 g → % = (1.101 ÷ 1.25) × 100 = 88.1%.',
      ],
      answer: '88.1% CaCO₃',
    },
    examinerTips: {
      pitfalls: [
        'Including the rough titration or non-concordant values (> 0.10 cm³ apart) inside the mean titre.',
        'Forgetting the ×10 dilution factor from a 25.0 cm³ pipette back up to a 250 cm³ volumetric flask.',
        'Forgetting to divide HCl reacted by 2 for 1:2 Group 2 carbonate stoichiometry.',
      ],
      checklist: [
        'Burette read downwards from the bottom of the meniscus to 2 d.p. (.00 or .05)',
        'Only concordant titres (difference ≤ 0.10 cm³) averaged',
        'Flask dilution ratio (250/25 = ×10) applied before mass or back-subtraction',
      ],
    },
  },

  'ionic-equations': {
    title: 'Ionic Equations',
    unit: 'Units 1.1, 1.6, 3.2 & Unit 5',
    summary: 'Two reagents are mixed. Predict what you would see, then build the net ionic equation with balancing numbers and state symbols. Reagent pairs are randomised from over a thousand combinations covering precipitation, acids, bases and carbonates, the ammonium test, and metal and halogen displacement.',
    appletSteps: [
      <><strong>Pick a Reaction Type:</strong> <em>Precipitation</em>, <em>Acids &amp; Bases</em> (alkalis, carbonates, hydrogencarbonates, insoluble oxides, ammonium salts) or <em>Redox</em> (metal and halogen displacement, metals with acids). <em>Mixed</em> rotates through all of them. Some pairs do not react at all.</>,
      <><strong>(a) Observation:</strong> Choose what you would see: precipitate colour, effervescence, colour changes or no visible change.</>,
      <><strong>(b) Build the equation:</strong> Choose Reactants or Products, then tap species from the palette. Set each balancing number with − / + and pick a state symbol. The palette includes spectator ions, whole compounds and wrong formulae, so choose carefully. Use <em>No reaction</em> if nothing happens.</>,
      <><strong>Learn from traps:</strong> Leaving in spectator ions, writing AgCl₂, splitting an insoluble solid into ions, unbalanced charge and missing state symbols all get specific feedback.</>,
      <><strong>Question codes:</strong> Each question has a code. Load a code to give a whole class exactly the same question.</>,
    ],
    examMethod: {
      formulas: [
        'Precipitation:  cation(aq) + anion(aq) → precipitate(s)   e.g. Ag⁺(aq) + Cl⁻(aq) → AgCl(s)',
        'Neutralisation:  H⁺(aq) + OH⁻(aq) → H₂O(l)',
        'Carbonates:  2H⁺(aq) + CO₃²⁻(aq) → CO₂(g) + H₂O(l)',
        'Displacement:  Zn(s) + Cu²⁺(aq) → Zn²⁺(aq) + Cu(s);   Cl₂(aq) + 2Br⁻(aq) → 2Cl⁻(aq) + Br₂(aq)',
      ],
      steps: [
        'Write out every ion present in each solution (strong acids as H⁺; weak acids and insoluble solids stay whole).',
        'Decide what actually happens: an insoluble pair, H⁺ meeting OH⁻ or CO₃²⁻, or a more reactive metal / halogen.',
        'Cross out the spectator ions: they are unchanged in solution before and after.',
        'Balance atoms AND total charge on each side.',
        'Add state symbols: (aq) for dissolved ions, (s) for precipitates, metals and insoluble solids, (l) for water, (g) for gases.',
      ],
    },
    workedExample: {
      question: 'Aqueous potassium iodide is added to aqueous lead(II) nitrate. State what you would observe and write the ionic equation, including state symbols.',
      steps: [
        'Ions present: K⁺, I⁻, Pb²⁺, NO₃⁻.',
        'PbI₂ is insoluble: a yellow precipitate forms. KNO₃ is soluble.',
        'K⁺ and NO₃⁻ are spectator ions: leave them out.',
        'Pb²⁺ needs two I⁻ to balance its 2+ charge.',
        'Pb²⁺(aq) + 2I⁻(aq) → PbI₂(s)',
      ],
      answer: 'Yellow precipitate; Pb²⁺(aq) + 2I⁻(aq) → PbI₂(s)',
    },
    examinerTips: {
      pitfalls: [
        'Including spectator ions such as K⁺, Na⁺ or NO₃⁻ in the equation (frequently reported).',
        'Omitting state symbols: the mark is withheld when the question asks for them.',
        'Wrong precipitate formula, especially AgCl₂ for silver chloride and PbI for lead(II) iodide.',
        'Balancing atoms but not charge, e.g. Cu + Ag⁺ → Cu²⁺ + Ag.',
        'Writing H₂CO₃ instead of CO₂ + H₂O, or confusing chlorine (Cl₂) with chloride (Cl⁻).',
      ],
      checklist: [
        'Only the species that change are shown',
        'Every formula correct, including charges',
        'Atoms and total charge balance',
        'State symbol on every species',
      ],
    },
  },

  'dilution-aliquot': {
    title: 'Dilution, Aliquot & Gravimetric Calculations',
    unit: 'Unit 1.3 / 1.7',
    summary: 'Follow a sample through dilution, pipetted portions, titration or precipitation, then scale back up to the original. Every question is randomised from a large pool, and common exam errors get specific feedback.',
    appletSteps: [
      <><strong>Pick Practice Mode:</strong> <em>Dilution</em> (c₁V₁ = c₂V₂, serial dilutions, standard solutions), <em>Aliquot Titrations</em> (purity, water of crystallisation, identifying a metal, household products) or <em>Gravimetric</em> (BaSO₄ and silver halide precipitates, heating to constant mass). <em>Mixed</em> rotates through every scenario type.</>,
      <><strong>Guided or Exam style:</strong> Guided checks each step of the chain in turn. Exam style asks only for the final answer, then shows the full worked solution.</>,
      <><strong>Learn from traps:</strong> If your answer matches a known mistake (not scaling the aliquot, missing the dilution factor, using Ar instead of the precipitate&apos;s Mr) you get a targeted explanation instead of just &quot;wrong&quot;.</>,
      <><strong>Question codes:</strong> Each question has a code. Load a code to reproduce exactly the same question, e.g. for a whole class.</>,
    ],
    examMethod: {
      formulas: [
        'n = c × V(cm³) ÷ 1000',
        'c₁V₁ = c₂V₂   (dilution: moles of solute do not change)',
        'Scale factor = V(flask) ÷ V(portion pipetted), e.g. 250 ÷ 25.0 = ×10',
        'n(precipitate) = mass ÷ Mr(precipitate)   e.g. Mr(BaSO₄) = 233.4, Mr(AgCl) = 143.4',
      ],
      steps: [
        'Moles of the standard solution used (titre) or of the precipitate weighed.',
        'Use the balanced equation mole ratio to get moles of the substance in the portion.',
        'Scale up from the portion to the whole flask (× flask volume ÷ portion volume).',
        'If the original sample was itself diluted, divide by the ORIGINAL sample volume (not the flask volume) to get its concentration.',
        'Convert to the quantity asked: mass (n × Mr), % purity, Mr, x in a hydrate, or Ar to identify a metal.',
      ],
    },
    workedExample: {
      question: '2.50 g of fertiliser containing (NH₄)₂SO₄ (Mr = 132.1) is dissolved and made up to 250 cm³. Excess BaCl₂(aq) is added to 25.0 cm³ of this solution, giving 0.395 g of BaSO₄ (Mr = 233.4). Calculate the % by mass of (NH₄)₂SO₄.',
      steps: [
        'n(BaSO₄) = 0.395 ÷ 233.4 = 1.69 × 10⁻³ mol (use Mr of BaSO₄, not Ar of S).',
        'n(SO₄²⁻) in 25.0 cm³ = 1.69 × 10⁻³ mol, so n((NH₄)₂SO₄) in 25.0 cm³ = 1.69 × 10⁻³ mol.',
        'Scale to 250 cm³ (×10): 1.69 × 10⁻² mol.',
        'Mass = 1.69 × 10⁻² × 132.1 = 2.24 g.',
        '% = 2.24 ÷ 2.50 × 100 = 89.4%.',
      ],
      answer: '89.4% (NH₄)₂SO₄',
    },
    examinerTips: {
      pitfalls: [
        'Not scaling up from the pipetted portion to the whole volumetric flask (the most frequently reported error).',
        'Leaving out the dilution factor when asked for the concentration of the ORIGINAL undiluted sample.',
        'Dividing a precipitate mass by Ar of one element (e.g. 35.5 for Cl) instead of Mr of the precipitate (AgCl = 143.4).',
        'Giving the total final volume when asked for the volume of water to ADD.',
      ],
      checklist: [
        'Every volume converted to dm³ before using n = c × V',
        'Mole ratio from the balanced equation applied',
        'Portion → flask scale factor applied before converting to mass, % or concentration',
        'Precipitate moles calculated with the Mr of the whole precipitate',
      ],
    },
  },

  'le-chatelier': {
    title: 'Le Chatelier Explanations',
    unit: 'Unit 1.7 / 3.8',
    summary: 'Predict which way the position of equilibrium shifts when temperature, pressure or concentration change (or a catalyst is added), decide the effect on Kc, then write the explanation and have it checked against mark-scheme points. Questions are randomised from a large pool of real and made-up equilibria.',
    appletSteps: [
      <><strong>Pick Practice Mode:</strong> <em>Temperature</em>, <em>Pressure</em>, <em>Concentration &amp; Catalysts</em> or <em>Use the Data</em> (deduce the sign of ΔH or which side has fewer gas moles from yields, Kc values or colour changes). <em>Mixed</em> rotates through all of them.</>,
      <><strong>Work through the steps:</strong> choose the direction of shift, the explanation that would score full marks, the effect on Kc and the effect on an amount or colour. Wrong choices that match a known exam error get targeted feedback.</>,
      <><strong>Write it yourself:</strong> the final step asks for the written explanation. It is checked for the key marking points (direction, reference to the position of equilibrium, the reason) and flags phrases examiners penalise, such as &quot;the endothermic side&quot; or &quot;the system shifts&quot;. Re-mark as often as you like, and compare with the model answer.</>,
      <><strong>Question codes:</strong> each question has a code. Load a code to reproduce exactly the same question, e.g. for a whole class.</>,
    ],
    examMethod: {
      formulas: [
        'Le Chatelier: if a change is made to a system at equilibrium, the position of equilibrium shifts to oppose (minimise) the change',
        'Temperature ↑ → endothermic direction favoured; temperature ↓ → exothermic direction favoured',
        'Pressure ↑ → side with fewer moles of GAS favoured (equal gas moles: no effect)',
        'Only temperature changes Kc. Catalysts change neither the position nor Kc',
      ],
      steps: [
        'Read the data given (ΔH sign, state symbols, yields, colours) before writing anything.',
        'Say which way the POSITION OF EQUILIBRIUM shifts: to the left or to the right.',
        'Give the reason: "in the endothermic direction", "to the side with fewer moles of gas", or "to use up / replace" the substance.',
        'Link it to opposing the change (taking in heat, reducing the pressure, removing the added substance).',
        'If asked about Kc: only a temperature change alters it. Position shifts right → Kc increases.',
      ],
    },
    workedExample: {
      question: 'N₂(g) + 3H₂(g) ⇌ 2NH₃(g)   ΔH = −92 kJ mol⁻¹. State and explain the effect of increasing the temperature on the yield of ammonia and on Kc.',
      steps: [
        'The forward reaction is exothermic, so the backward reaction (to the left) is endothermic.',
        'Increasing the temperature favours the endothermic direction, which takes in heat and so opposes the increase in temperature.',
        'The position of equilibrium shifts to the left, so the yield of ammonia decreases.',
        'More reactants and less product at equilibrium, so Kc decreases.',
      ],
      answer: 'Yield of NH₃ decreases; position of equilibrium shifts left (endothermic direction); Kc decreases.',
    },
    examinerTips: {
      pitfalls: [
        'Writing "the endothermic side" instead of "the endothermic direction" (penalised in several reports).',
        'Writing "the system shifts" or "it moves right" without referring to the position of equilibrium.',
        'Not explaining WHY the endothermic direction is favoured: link it to opposing the change.',
        'Not using the data or diagram given, e.g. not quoting the trend in yield before drawing a conclusion.',
        'Counting solids or liquids when deciding the effect of pressure; saying Kc changes with pressure or concentration.',
        'Saying a catalyst shifts the equilibrium, or only defining a catalyst when asked about its effect.',
      ],
      checklist: [
        'Direction stated as left or right',
        'The words "position of equilibrium" used',
        'Reason given: endothermic/exothermic direction, moles of gas, or using up/replacing a substance',
        'Kc only changed by temperature',
      ],
    },
  },

  'ionisation-energy': {
    title: 'Ionisation Energy Explanations',
    unit: 'Unit 1.2 / 1.6',
    summary: 'Compare first ionisation energies and explain them, use successive ionisation energy data to deduce the group (and the number of shells), read first IE pattern graphs, and write ionisation equations and definitions. Written answers are checked against WJEC mark-scheme points. Questions are randomised from real and made-up data.',
    appletSteps: [
      <><strong>Pick Practice Mode:</strong> <em>Compare First IEs</em> (across a period, down a group, the Group 3 and Group 6 dips, noble gas to Group 1), <em>Successive IEs</em> (tables or log graphs), <em>Pattern Graphs</em> (consecutive elements labelled with letters) or <em>Definitions &amp; Equations</em>. <em>Mixed</em> rotates through all of them.</>,
      <><strong>Work through the steps:</strong> decide which is higher, which sub-shell the electron comes from, where the large increase is, or which equation is correct. Wrong choices that match a known exam error get targeted feedback.</>,
      <><strong>Write it yourself:</strong> the final step asks for the written explanation or definition. It is checked for the key marking points and flags phrases examiners do not credit, such as &quot;effective nuclear charge&quot; on its own or &quot;extra stability of a full sub-shell&quot;. Re-mark as often as you like, and compare with the model answer.</>,
      <><strong>Question codes:</strong> each question has a code. Load a code to reproduce exactly the same question, e.g. for a whole class.</>,
    ],
    examMethod: {
      formulas: [
        'First IE: X(g) → X⁺(g) + e⁻ (one mole of electrons from one mole of gaseous atoms)',
        'nth IE: X⁽ⁿ⁻¹⁾⁺(g) → Xⁿ⁺(g) + e⁻',
        'Factors: nuclear charge (protons), distance of the outer electron (shell), shielding by inner electrons',
        'Group = number of electrons removed before the first LARGE increase in successive IEs',
      ],
      steps: [
        'Identify the comparison: same period, same group, Group 2→3, Group 5→6, or noble gas→Group 1.',
        'Always talk about the OUTER electron.',
        'Across a period: more protons, same shell, little extra shielding, so the outer electron is attracted more strongly.',
        'Down a group: outer electron further from the nucleus and more shielded; this outweighs the extra protons.',
        'Group 3 dip: outer electron in a p sub-shell, higher in energy than s. Group 6 dip: repulsion between paired p electrons.',
        'Successive IEs: quote the LARGE increase, say the next electron is removed from a shell NEARER THE NUCLEUS, then give the group.',
      ],
    },
    workedExample: {
      question: 'The first five ionisation energies of element X are 738, 1451, 7733, 10543 and 13630 kJ mol⁻¹. Explain how the data show that X is in Group 2.',
      steps: [
        'The values increase steadily from the 1st to 2nd because each electron is removed from a more positive ion.',
        'There is a large increase between the 2nd and 3rd ionisation energies.',
        'The 3rd electron is removed from a new shell nearer to the nucleus, with less shielding, so it is attracted much more strongly.',
        'So X has two electrons in its outer shell.',
      ],
      answer: 'Large increase between the 2nd and 3rd IEs → 3rd electron from a shell nearer the nucleus → 2 outer electrons → Group 2.',
    },
    examinerTips: {
      pitfalls: [
        'Using "effective nuclear charge" as a catch-all without saying what changes (protons, distance, shielding).',
        '"Extra stability due to a full (sub-)shell" without explanation gains no credit.',
        'Writing "more electrons" when you mean "more protons".',
        'Not referring to "the outer electron".',
        'Writing "increase" or "jump" instead of "LARGE increase" for successive IE data, or "new shell" without "nearer to the nucleus".',
        'Using sub-shells to explain successive IE jumps (not accepted); thinking inner electrons are removed first.',
        'Leaving out the gaseous state in definitions, or missing state symbols in ionisation equations.',
      ],
      checklist: [
        'Outer electron mentioned',
        'Protons / distance / shielding compared for both species',
        'Anomaly explained by sub-shell or paired-electron repulsion',
        'Definitions: energy required, one mole, gaseous',
      ],
    },
  },

  thermometric: {
    title: 'Thermometric Titration & Cooling Curves',
    unit: 'Unit 2.1',
    summary: 'Use the magnified lens on heating/cooling graphs to extrapolate ΔT_max and equivalence volume, then calculate ΔH_neut.',
    appletSteps: [
      <><strong>Choose Mode:</strong> Toggle between <em>Identify Endpoint from Extrapolated Graph</em> and <em>Calculate Enthalpy of Neutralisation (ΔH)</em>.</>,
      <><strong>Use Magnified Lens &amp; Steppers:</strong> Drag on the chart or tap the fine <code>−0.1</code> / <code>+0.1 cm³</code> steppers beneath the magnified tracking lens to align the crosshair on the extrapolated intersection vertex, then tap <em>Use Reading</em>.</>,
      <><strong>Calculate ΔH:</strong> Combine total solution volume (<code>V_acid + V_NaOH</code>) in <code>q = mcΔT</code>, convert J to kJ, and divide by limiting moles with an explicit negative sign.</>,
    ],
    examMethod: {
      formulas: [
        'q (J) = m_total × c × ΔT_extrapolated     (c = 4.18 J g⁻¹ K⁻¹, ρ_solution = 1.00 g cm⁻³)',
        'm_total = V_acid(cm³) + V_base(cm³)',
        'ΔH = −q(kJ) ÷ n(limiting reactant)',
      ],
      steps: [
        'Draw two straight lines of best fit through the ascending reaction region and the descending excess/cooling region.',
        'Read the intersection coordinates to obtain V_eq (x-axis) and the heat-loss corrected ΔT_max (y-axis).',
        'Sum BOTH reactant volumes (V_acid + V_base at equivalence) to get total heated mass m_total in grams.',
        'Compute q in kJ (÷ 1000) and divide by moles of H₂O formed (limiting reagent) with a negative sign for exothermic neutralisation.',
      ],
    },
    workedExample: {
      question: 'When 2.00 mol dm⁻³ NaOH is added steadily to 25.0 cm³ HCl, the two best-fit lines intersect at V(NaOH) = 25.0 cm³ and ΔT_max = +13.6 °C. Calculate ΔH_neut.',
      steps: [
        'Total solution volume = 25.0 + 25.0 = 50.0 cm³ → m_total = 50.0 g.',
        'q = 50.0 × 4.18 × 13.6 = 2,842.4 J = 2.8424 kJ.',
        'n(H₂O formed) = n(NaOH at equivalence) = 2.00 × (25.0 ÷ 1000) = 0.0500 mol.',
        'ΔH_neut = −2.8424 ÷ 0.0500 = −56.8 kJ mol⁻¹.',
      ],
      answer: '−56.8 kJ mol⁻¹',
    },
    examinerTips: {
      pitfalls: [
        'Using only the original pipette volume (25.0 g) instead of the combined solution mass (V₁ + V₂ = 50.0 g) in q = mcΔT.',
        'Reading the highest single plotted thermometer point instead of the extrapolated intersection height ΔT_max.',
        'Dividing by the excess reactant moles or omitting the negative sign on exothermic ΔH.',
      ],
      checklist: [
        'ΔT read at the intersection of two extrapolated straight best-fit lines',
        'Total mass m = V_acid + V_base used in q = mcΔT',
        'Exothermic sign (−) and units kJ mol⁻¹ verified',
      ],
    },
  },

  enthalpy: {
    title: 'Calorimetry & Hess’s Law',
    unit: 'Unit 2.1',
    summary: 'Simulate spirit-burner calorimetry experiments, pass the kJ/mol Unit Trap Gate, and apply Hess cycles and bond enthalpies accurately.',
    appletSteps: [
      <><strong>Choose Practice Mode:</strong> Switch between <em>Experimental Calorimetry (q = mcΔT)</em>, <em>Mean Bond Enthalpies (Calculate ΔH)</em>, and <em>Unknown Bond Enthalpy from ΔH</em> (or click <em>Random 🎲</em>).</>,
      <><strong>Run Burner or Count Bonds:</strong> Ignite the calorimeter simulation or inspect the displayed reaction equation and Mean Bond Enthalpies table on the left workbench.</>,
      <><strong>Pass Step 1 Gate &amp; Solve:</strong> Confirm Q (kJ) and fuel moles (or known ΣE(broken) and ΣE(formed)), then calculate ΔH or the missing mean bond enthalpy via <em>ScientificInput</em>.</>,
    ],
    examMethod: {
      formulas: [
        <>q (J) = m<sub>water</sub> × 4.18 × ΔT &nbsp;&nbsp;|&nbsp;&nbsp; ΔH<sub>c</sub> = −q(kJ) ÷ n(fuel burned)</>,
        'Bond enthalpies: ΔH = ∑E(bonds broken) − ∑E(bonds formed)',
        <>Hess (ΔH<sub>f</sub>°): ΔH<sub>rxn</sub> = ∑ΔH<sub>f</sub>°(products) − ∑ΔH<sub>f</sub>°(reactants)</>,
        <>Hess (ΔH<sub>c</sub>°): ΔH<sub>rxn</sub> = ∑ΔH<sub>c</sub>°(reactants) − ∑ΔH<sub>c</sub>°(products)</>,
      ],
      steps: [
        'In calorimetry, ALWAYS insert mass of WATER heated into q = mcΔT, and use mass of FUEL burned strictly for n = m ÷ Mᵣ.',
        'Divide q in Joules by 1000 to convert to kJ, then compute ΔH = −q(kJ) ÷ n.',
        'In Hess’s Law cycles, double-check arrow direction: formation arrows point UP to compounds (products − reactants); combustion arrows point DOWN to CO₂/H₂O (reactants − products).',
        'Draw displayed formulas when counting bonds broken/formed so no C—H or C=O bond is miscounted.',
      ],
    },
    workedExample: {
      question: <>Burning 0.600 g of propan-1-ol (Mᵣ = 60.0) heats 150.0 g of water from 19.5 °C to 51.0 °C. Calculate the experimental enthalpy of combustion, ΔH<sub>c</sub>.</>,
      steps: [
        'ΔT = 51.0 − 19.5 = 31.5 °C.',
        'Heat absorbed by water: q = 150.0 × 4.18 × 31.5 = 19,750.5 J = 19.7505 kJ.',
        'Moles of propan-1-ol burned: n = 0.600 ÷ 60.0 = 0.0100 mol.',
        <>ΔH<sub>c</sub> = −19.7505 ÷ 0.0100 = −1,975 kJ mol⁻¹ (−1.98 × 10³ kJ mol⁻¹).</>,
      ],
      answer: '−1975 kJ mol⁻¹',
    },
    examinerTips: {
      pitfalls: [
        'Putting the small mass of fuel burned (0.600 g) into q = mcΔT instead of the mass of water (150.0 g).',
        'Reversing the Hess Combustion cycle formula to (products − reactants) instead of (reactants − products).',
        'Forgetting the negative sign on exothermic combustion reactions or forgetting to divide J by 1000.',
      ],
      checklist: [
        <>m<sub>water</sub> used in q = mcΔT ; m<sub>fuel</sub> used in n = m ÷ Mᵣ</>,
        'J converted cleanly to kJ (÷ 1000) before dividing by n',
        'Exothermic combustion ΔH carries an explicit minus (−) sign',
      ],
    },
  },

  'mechanisms-unit2': {
    title: 'AS Organic Mechanisms',
    unit: 'Unit 2.5 / 2.6',
    summary: 'Master complete multi-step AS reactions by assigning dipoles (δ⁺/δ⁻), drawing multi-arrow curly mechanisms, and clearing Markovnikov and hydrolysis-rate exam checkpoints.',
    appletSteps: [
      <><strong>Pick AS Reaction:</strong> Select from the 6 AS mechanisms (<em>Ethene + HBr</em>, <em>Propene + HBr</em>, <em>Bromoethane + OH⁻</em>, <em>Ethene + Br₂</em>, <em>Bromoethane + NH₃</em>, <em>Bromoethane + CN⁻</em>).</>,
      <><strong>Assign Dipoles with Visible Hotspots:</strong> Tap dashed atom rings on the canvas to cycle <code>δ⁺</code> / <code>δ⁻</code>, or pick a brush from the <em>Dipole Paint Bar</em> and press <em>Verify Dipoles</em>.</>,
      <><strong>Draw Multi-Step Curly Arrows:</strong> Either <strong>drag</strong> from electron source to sink OR <strong>tap source then tap target</strong>. Use the arrow chips to <em>↺ Flip</em> curve direction or remove an arrow, then clear intermediate &amp; exam checkpoints.</>,
    ],
    examMethod: {
      formulas: [
        'Curly arrow tail = pair of electrons (lone pair : or covalent bond)  →  Head = atom/bond sink',
        'Carbocation stability: Tertiary (3°) > Secondary (2°) > Primary (1°)',
      ],
      steps: [
        'Identify electronegativity dipoles on polar reagents (C^δ+—Br^δ−, H^δ+—Br^δ−) or temporary induced dipoles when Br₂ approaches a C=C π-bond.',
        'Start EVERY curly arrow strictly from a lone pair or bond line (never from a bare δ⁺/atom letter) and point to the δ⁺ atom or electrophile.',
        'Include heterolytic bond-cleavage arrows (e.g. H—Br bond → Br, or C—Br bond → Br) forming :Br⁻.',
        'For unsymmetrical alkenes (propene + HBr), route the hydrogen onto the less-substituted carbon to form the more stable secondary carbocation (positive inductive +I effect).',
      ],
    },
    workedExample: {
      question: 'Outline the two-step electrophilic addition mechanism of propene (CH₃CH=CH₂) with HBr to give the major product.',
      steps: [
        'Step 1: Arrow from C=C double bond to H^δ+ of H—Br, plus second arrow from H—Br bond onto Br^δ−. Forms secondary carbocation CH₃C⁺HCH₃ (not primary CH₃CH₂CH₂⁺) and :Br⁻.',
        'Step 2: Arrow from lone pair on :Br⁻ strictly to the positively charged C⁺ carbon, forming 2-bromopropane.',
      ],
      answer: '2-bromopropane (via secondary carbocation intermediate)',
    },
    examinerTips: {
      pitfalls: [
        'Drawing a curly arrow starting on δ⁺ or pointing backwards from the electrophile towards electrons.',
        'Forgetting the second arrow showing H—Br or C—Br bond fission onto the leaving bromine atom.',
        'Drawing a primary carbocation instead of the more stable secondary/tertiary carbocation for unsymmetrical alkenes.',
      ],
      checklist: [
        'Dipoles δ⁺ and δ⁻ labelled accurately on polarised/induced bonds',
        'Curly arrows originate strictly on lone pairs or π/σ bond lines',
        'Major carbocation intermediate reflects +I alkyl stabilisation (3° > 2° > 1°)',
      ],
    },
  },

  'hess-cycles': {
    title: 'Hess’s Law Enthalpy Cycles',
    unit: 'Unit 2.1',
    summary: <>Construct ΔH<sub>f</sub>° and ΔH<sub>c</sub>° Hess cycles from scratch in Hess Cycle Builder, apply the zero-enthalpy rule for standard elements, and solve ΔH<sub>r</sub>° or unknown species enthalpies.</>,
    appletSteps: [
      <><strong>Pick Cycle Mode:</strong> Start in <em>Hess Cycle Builder</em> to assemble full cycles, or switch to <em>ΔH<sub>f</sub>° Cycles</em>, <em>ΔH<sub>c</sub>° Cycles</em>, or <em>Unknown ΔH° from ΔH<sub>r</sub>°</em> (or <em>Random 🎲</em>).</>,
      <><strong>Construct &amp; Orient the Cycle:</strong> In Builder mode, select the balanced intermediate box (elements or combustion oxides) from the dropdown directly on the cycle diagram, tap both diagonal legs on the diagram to orient the enthalpy arrows, and assign stoichiometric multipliers (setting standard elements to <em>0</em> for ΔH<sub>f</sub>°).</>,
      <><strong>Deduce Route Signs &amp; Solve:</strong> Follow the indirect path from Reactants → Intermediate → Products (+ with an arrow, − against an arrow) to verify the route equation and compute ΔH<sub>r</sub>° or the unknown compound’s enthalpy.</>,
    ],
    examMethod: {
      formulas: [
        <>Formation Cycle (arrows UP from elements): ΔH<sub>r</sub>° = ∑ΔH<sub>f</sub>°(products) − ∑ΔH<sub>f</sub>°(reactants)</>,
        <>Combustion Cycle (arrows DOWN to CO₂ + H₂O): ΔH<sub>r</sub>° = ∑ΔH<sub>c</sub>°(reactants) − ∑ΔH<sub>c</sub>°(products)</>,
      ],
      steps: [
        <>Identify whether provided data are ΔH<sub>f</sub>° (formation) or ΔH<sub>c</sub>° (combustion) — never mix the arrow or subtraction direction!</>,
        'Multiply every tabulated enthalpy by its exact stoichiometric coefficient in the balanced chemical equation.',
        <>Treat any pure element in its standard state (e.g. O₂(g), H₂(g), Fe(s), C(s)) as ΔH<sub>f</sub>° = 0 kJ mol⁻¹ (note: in combustion cycles elements still burn with ΔH<sub>c</sub>° ≠ 0 unless the element is O₂(g)).</>,
        'When solving for an unknown compound X whose coefficient is n > 1, divide the algebraic difference by n at the final step.',
      ],
    },
    workedExample: {
      question: <>Use ΔH<sub>c</sub>° data to calculate ΔH<sub>f</sub>°(C₂H₆): C(s) = −394, H₂(g) = −286, C₂H₆(g) = −1560 kJ mol⁻¹.</>,
      steps: [
        'Balanced target equation: 2C(s) + 3H₂(g) → C₂H₆(g).',
        <>Combustion arrows point DOWN to 2CO₂ + 3H₂O: ∑ΔH<sub>c</sub>°(reactants) = 2(−394) + 3(−286) = −1646 kJ mol⁻¹.</>,
        <>ΔH<sub>f</sub>° = ∑ΔH<sub>c</sub>°(reactants) − ∑ΔH<sub>c</sub>°(products) = −1646 − (−1560) = −86 kJ mol⁻¹.</>,
      ],
      answer: '−86 kJ mol⁻¹',
    },
    examinerTips: {
      pitfalls: [
        'Using (products − reactants) with combustion data instead of (reactants − products).',
        'Forgetting to multiply C(s) or H₂(g) combustion enthalpies by 2 or 3 when balancing hydrocarbon formation equations.',
        <>Assuming an element in a combustion cycle is zero (elements burn exothermically: ΔH<sub>c</sub>° ≠ 0, even though ΔH<sub>f</sub>° = 0).</>,
      ],
      checklist: [
        <>Correct arrow orientation checked (UP for ΔH<sub>f</sub>°, DOWN for ΔH<sub>c</sub>°)</>,
        'Every enthalpy multiplied by equation balancing coefficients',
        'Final answer divided by stoichiometric coefficient n if solving for 1 mole of an unknown compound',
      ],
    },
  },

  'maxwell-boltzmann': {
    title: 'Maxwell–Boltzmann & Collision Theory',
    unit: 'Unit 2.2',
    summary: 'Analyse temperature shifts, catalysts, and concentration changes on kinetic energy distribution curves and master WJEC collision-theory mark schemes.',
    appletSteps: [
      <><strong>Examine the Distribution Curve:</strong> In <em>Exam Question Trainer</em>, inspect how peak E_mp, total curve area, and the shaded E ≥ Eₐ tail respond to T, catalysts, or concentration.</>,
      <><strong>Answer Two-Part Exam Prompts:</strong> Select the matching curve behaviour and WJEC collision-theory explanation, using <em>Need a Hint?</em> whenever needed.</>,
      <><strong>Simulate Variables Live:</strong> Switch to the <em>Interactive Curve Explorer</em> tab to adjust temperature, Eₐ, catalyst threshold, and 2× concentration sliders in real time.</>,
    ],
    examMethod: {
      formulas: [
        'Peak height corresponds to Most Probable Energy (E_mp)  |  Mean Energy Ē > E_mp',
        'Total area under curve = Total number of molecules in the sample',
      ],
      steps: [
        'Always verify boundary conditions when sketching: starts at (0,0), peaks smoothly at E_mp, and approaches the x-axis asymptotically without ever touching zero.',
        'On raising temperature: E_mp shifts right and peak drops lower (constant area), leaving a far larger shaded area with E ≥ Eₐ.',
        'On adding a catalyst: the Maxwell–Boltzmann curve itself stays completely unchanged; only Eₐ moves left to E_cat via an alternative reaction pathway.',
        'Always conclude rate explanations using WJEC phrasing: "greater proportion/fraction of molecules have E ≥ Eₐ, so more collisions are successful per unit time".',
      ],
    },
    workedExample: {
      question: 'Explain why increasing temperature by 10 °C causes a large increase in reaction rate, even though collision frequency rises only slightly.',
      steps: [
        'At higher temperature, the peak shifts right and lowers while total area stays unchanged.',
        'Far more molecules possess kinetic energy greater than or equal to the activation energy (E ≥ Eₐ).',
        'Consequently, the frequency of successful collisions increases dramatically.',
      ],
      answer: 'Many more molecules have E ≥ Eₐ → much higher proportion of successful collisions',
    },
    examinerTips: {
      pitfalls: [
        'Writing that a catalyst "gives molecules more kinetic energy" or shifts the curve to the right (it only lowers Eₐ).',
        'Claiming higher temperature "lowers the activation energy Eₐ" (Eₐ is unchanged unless a catalyst is added).',
        'Letting a sketched distribution curve touch the x-axis at high energy or failing to pass through (0,0).',
      ],
      checklist: [
        'Curve starts strictly at (0,0) and never touches the x-axis on the right',
        'Total area stays identical when only temperature or a catalyst changes',
        'Explanation contrasts E ≥ Eₐ frequency rather than total collision speed alone',
      ],
    },
  },

  'iupac-isomerism': {
    title: 'IUPAC Naming & E/Z Isomerism',
    unit: 'Unit 2.4',
    summary: 'Practise systematic IUPAC nomenclature, chain/position/functional-group isomer classification, and Cahn–Ingold–Prelog E/Z stereochemistry.',
    appletSteps: [
      <><strong>Choose Practice Mode:</strong> Switch between <em>E/Z Stereoisomerism &amp; CIP Priority</em>, <em>Systematic IUPAC Naming</em>, and <em>Structural Isomer Classification</em> (or click <em>Random 🎲</em>).</>,
      <><strong>Inspect Displayed Structures:</strong> Note that E/Z ligands shuffle vertically on each load so you must inspect priority relative to C=C directly rather than memorising names.</>,
      <><strong>Apply Naming &amp; Priority Rules:</strong> Select the longest carbon chain or higher-atomic-number CIP groups, then check your classification or systematic name.</>,
    ],
    examMethod: {
      formulas: [
        'Z (zusammen) = higher-priority groups on SAME side of C=C  |  E (entgegen) = OPPOSITE sides',
        'Structural isomer types: Chain (branching) | Position (locant) | Functional group (family)',
      ],
      steps: [
        'For E/Z isomerism: check that BOTH carbons of the C=C bond have two different attached groups (if either carbon has two identical groups, no E/Z stereoisomerism exists).',
        'Assign Cahn–Ingold–Prelog (CIP) priority on each carbon separately using atomic number Z (Br 35 > Cl 17 > O 8 > N 7 > C 6 > H 1; break carbon ties by moving outward).',
        'For IUPAC naming: pick the longest carbon chain containing the principal functional group, number for the lowest locant of the principal group, and list substituent prefixes alphabetically with commas between numbers and hyphens before letters.',
      ],
    },
    workedExample: {
      question: 'Why does 1-bromo-1-chloroprop-1-ene show E/Z stereoisomerism while propene does not, and how is priority assigned?',
      steps: [
        'Propene (CH₃CH=CH₂) has two identical —H atoms on C1, so swapping them produces the same structure (no E/Z isomers).',
        'In CBrCl=CHCH₃, C1 carries Br and Cl (different) and C2 carries H and CH₃ (different), and restricted rotation about the C=C π-bond locks them in place.',
        'By CIP atomic number: on C1, Br (Z=35) > Cl (Z=17); on C2, C (Z=6) > H (Z=1).',
      ],
      answer: 'Z when Br & CH₃ are on the same side; E when Br & CH₃ are on opposite sides',
    },
    examinerTips: {
      pitfalls: [
        'Calling cis/trans or E/Z on alkenes with two identical groups on one carbon (e.g. CH₃CH=CH₂ or (CH₃)₂C=CH₂).',
        'Claiming E/Z isomerism arises from a chiral carbon instead of restricted rotation about the C=C π-bond.',
        'Ordering prefixes numerically instead of alphabetically (e.g. writing 3-methyl-2-bromobutane instead of 2-bromo-3-methylbutane).',
      ],
      checklist: [
        'Both C=C carbons verified to carry two different groups',
        'CIP priority based on atomic number Z applied independently on C1 and C2',
        'IUPAC numbers separated by commas, hyphens placed strictly between numbers and letters',
      ],
    },
  },

  'half-equations': {
    title: 'Balancing Redox Half-Equations',
    unit: 'Unit 3.2',
    summary: 'Follow the 5-stage acidic-medium checklist (oxidation states, main atoms, H₂O, H⁺, e⁻) to build flawless half-equations.',
    appletSteps: [
      <><strong>Load Half-Reaction:</strong> Work step-by-step through the <strong>5 verification stages</strong> using the LHS/RHS selectors and coefficient inputs.</>,
      <><strong>Clear Each Checkpoint:</strong> Validate (1) Oxidation states, (2) Main-atom count, (3) Oxygen balance with <code>H₂O</code>, (4) Hydrogen balance with <code>H⁺</code>, and (5) Charge balance with <code>e⁻</code>.</>,
      <><strong>Inspect Final Equation:</strong> Check atom and net-charge equality across both sides before moving to a new half-equation.</>,
    ],
    examMethod: {
      formulas: [
        'OIL RIG: Oxidation Is Loss of electrons (e⁻ on RHS)  |  Reduction Is Gain (e⁻ on LHS)',
        'Acidic balancing sequence: 1. Main atoms  →  2. O via H₂O  →  3. H via H⁺  →  4. Charge via e⁻',
      ],
      steps: [
        'Assign oxidation states to confirm which species is oxidised/reduced (remember peroxides O = −1, hydrides H = −1).',
        'Balance all elements OTHER than O and H first (critical for Cr₂O₇²⁻ → 2Cr³⁺ and C₂O₄²⁻ → 2CO₂).',
        'Add H₂O molecules to whichever side lacks Oxygen atoms.',
        'Add H⁺ ions to whichever side now lacks Hydrogen atoms.',
        'Add electrons (e⁻, charge −1 each) to the MORE POSITIVE side until total LHS charge equals total RHS charge.',
      ],
    },
    workedExample: {
      question: 'Construct the balanced acidic half-equation for dichromate(VI) ions reducing to chromium(III) ions: Cr₂O₇²⁻ → Cr³⁺.',
      steps: [
        'Main atoms (Cr): Cr₂O₇²⁻ → 2Cr³⁺.',
        'Balance O (7 on LHS): Cr₂O₇²⁻ → 2Cr³⁺ + 7H₂O.',
        'Balance H (14 on RHS): Cr₂O₇²⁻ + 14H⁺ → 2Cr³⁺ + 7H₂O.',
        'Check net charge: LHS = (−2) + (+14) = +12  |  RHS = 2(+3) = +6. Add 6e⁻ to LHS.',
      ],
      answer: 'Cr₂O₇²⁻ + 14H⁺ + 6e⁻ → 2Cr³⁺ + 7H₂O',
    },
    examinerTips: {
      pitfalls: [
        'Forgetting to double Cr³⁺ → 2Cr³⁺ before adding electrons (producing 3e⁻ instead of 6e⁻!).',
        'Adding O²⁻ or O₂ instead of H₂O when balancing Oxygen in aqueous acid.',
        'Adding electrons to make charge zero instead of making LHS total charge equal RHS total charge.',
      ],
      checklist: [
        'Non-H/non-O atoms (Cr, C, I, S) balanced first',
        'H₂O balances O ; H⁺ balances H',
        'Total ionic charge on LHS exactly equals total ionic charge on RHS',
      ],
    },
  },

  redox: {
    title: 'Volumetric Redox Titrations',
    unit: 'Unit 3.2',
    summary: 'Combine redox half-equations to find exact stoichiometric ratios and calculate purity, water of crystallisation, or molar mass.',
    appletSteps: [
      <><strong>Choose Redox System:</strong> Practise across 5 WJEC contexts (<em>Iron Purity</em>, <em>Ethanedioate</em>, <em>Hydrogen Peroxide</em>, <em>Copper/Thiosulfate</em>, <em>Molar Mass</em>) or press <em>Random 🎲</em>.</>,
      <><strong>Derive Stoichiometry:</strong> Balance electron transfer between oxidant and reductant, compute moles in the titre, and scale for volumetric flask aliquots.</>,
      <><strong>Audit Working:</strong> Submit via <em>ScientificInput</em> and open the expandable <em>Show Worked Solution</em> panel to inspect every step.</>,
    ],
    examMethod: {
      formulas: [
        'MnO₄⁻ : Fe²⁺ = 1 : 5     |     MnO₄⁻ : C₂O₄²⁻ = 2 : 5     |     MnO₄⁻ : H₂O₂ = 2 : 5',
        'Cr₂O₇²⁻ : Fe²⁺ = 1 : 6    |     Cu²⁺ : I₂ : S₂O₃²⁻ = 2 : 1 : 2   ⇒   Cu²⁺ : S₂O₃²⁻ = 1 : 1',
      ],
      steps: [
        'Calculate moles of the standard titrant (e.g. KMnO₄ or Na₂S₂O₃) using n = c × V(cm³) ÷ 1000.',
        'Multiply by the exact mole ratio obtained by equalising e⁻ in the two half-equations.',
        'If a 25.0 cm³ aliquot was taken from a 250 cm³ flask, multiply aliquot moles by 10 before computing mass, Mᵣ, or % purity.',
        'For iodine-thiosulfate back/indirect titrations: 2S₂O₃²⁻ reacts with 1I₂, and 2Cu²⁺ liberates 1I₂, giving a 1:1 overall Cu²⁺ : S₂O₃²⁻ ratio.',
      ],
    },
    workedExample: {
      question: '25.0 cm³ of Fe²⁺ solution (from 2.80 g iron ore dissolved to 250 cm³) reacts with 20.00 cm³ of 0.0200 mol dm⁻³ KMnO₄ in acid. Calculate % purity of Fe (Aᵣ = 55.8).',
      steps: [
        'n(MnO₄⁻) = 0.0200 × (20.00 ÷ 1000) = 4.00 × 10⁻⁴ mol.',
        'Since MnO₄⁻ + 8H⁺ + 5Fe²⁺ → Mn²⁺ + 4H₂O + 5Fe³⁺ (1:5 ratio), n(Fe²⁺ in 25 cm³) = 5 × 4.00 × 10⁻⁴ = 2.00 × 10⁻³ mol.',
        'Scale to 250 cm³ flask (×10): n(Fe²⁺ total) = 0.0200 mol.',
        'Mass of Fe = 0.0200 × 55.8 = 1.116 g → % Fe = (1.116 ÷ 2.80) × 100 = 39.9%.',
      ],
      answer: '39.9% Fe',
    },
    examinerTips: {
      pitfalls: [
        'Using a 1:1 ratio instead of 1:5 (MnO₄⁻:Fe²⁺) or 2:5 (MnO₄⁻:C₂O₄²⁻).',
        'Halving or doubling Cu²⁺:S₂O₃²⁻ wrongly instead of remembering 2Cu²⁺ → I₂ → 2S₂O₃²⁻ means 1:1.',
        'Omitting the 250 cm³ / 25.0 cm³ (×10) flask scaling factor before calculating sample mass.',
      ],
      checklist: [
        'Balanced overall redox equation used to confirm exact mole ratio',
        'Flask vs pipette scaling factor (e.g. ×10) applied once cleanly',
        'Final mass, % purity, or Mᵣ rounded to 3 significant figures',
      ],
    },
  },

  'cell-potentials': {
    title: 'Electrode Potentials & Cell Feasibility',
    unit: 'Unit 3.1',
    summary: 'Calculate E°_cell with sign and precision, build IUPAC cell notation (ROOR), and evaluate thermodynamic feasibility and concentration shifts.',
    appletSteps: [
      <><strong>Choose Mode:</strong> Toggle between <em>Calculate E°_cell</em>, <em>IUPAC Cell Notation</em>, and <em>Feasibility &amp; Le Chatelier Shifts</em>.</>,
      <><strong>Inspect Half-Cells:</strong> Read the two reduction E° cards and trace electron flow along the interactive electrochemical cell diagram.</>,
      <><strong>Format Strictly:</strong> In <em>Calculate E°_cell</em>, always include an explicit <code>+</code> or <code>−</code> sign and exactly <strong>2 decimal places</strong> (e.g. <code>+1.10</code>).</>,
    ],
    examMethod: {
      formulas: [
        'E°_cell = E°(more positive / reduction RHE) − E°(more negative / oxidation LHE)',
        'Standard notation (ROOR):  Reduced | Oxidised || Oxidised | Reduced   (with Pt(s) if no solid metal electrode)',
      ],
      steps: [
        'Compare standard reduction potentials (using the standard electrode potentials table provided in the question): the more positive half-cell goes forward (reduction); the less positive/more negative reverses (oxidation).',
        'Calculate E°_cell = E°(reduction) − E°(oxidation); NEVER multiply E° values by stoichiometric coefficients.',
        'Write IUPAC cell notation left-to-right: oxidation half-cell on LHS (negative electrode), salt bridge ||, reduction half-cell on RHS (positive electrode); use commas `,` between same-phase aqueous ions and `|` for phase boundaries.',
        'Predict concentration shifts: increasing reactant ion concentration drives that half-cell forward, shifting its E value more positive.',
      ],
    },
    workedExample: {
      question: 'Given Fe³⁺(aq)/Fe²⁺(aq) E° = +0.77 V and Cr³⁺(aq)/Cr(s) E° = −0.74 V, determine E°_cell, write the cell notation, and give the overall spontaneous equation.',
      steps: [
        'Reduction (more positive): Fe³⁺ + e⁻ → Fe²⁺ (+0.77 V). Oxidation (more negative): Cr → Cr³⁺ + 3e⁻ (−0.74 V).',
        'E°_cell = +0.77 − (−0.74) = +1.51 V.',
        'LHS has Cr(s) | Cr³⁺(aq) ; RHS has only aqueous ions, so add an inert Pt(s) electrode and comma separator.',
      ],
      answer: 'E°_cell = +1.51 V  ;  Cr(s) | Cr³⁺(aq) || Fe³⁺(aq), Fe²⁺(aq) | Pt(s)  ;  Cr + 3Fe³⁺ → Cr³⁺ + 3Fe²⁺',
    },
    examinerTips: {
      pitfalls: [
        'Multiplying E° by 3 when multiplying a half-equation by 3 (E° is intensive and NEVER multiplied!).',
        'Writing `1.1` instead of `+1.10` (missing the `+` sign or 2 decimal places).',
        'Forgetting inert `Pt(s)` electrodes on ion/ion or gas/ion half-cells (such as Fe³⁺/Fe²⁺ or Cl₂/Cl⁻), or confusing E°_cell > 0 (thermodynamically feasible) with fast reaction rate (high E_a can still block a reaction!).',
      ],
      checklist: [
        'E° values never multiplied by balancing coefficients',
        'Cell EMF written with explicit +/− sign and 2 decimal places',
        'Pt(s) and phase bars `|` / `,` placed accurately in cell diagrams',
      ],
    },
  },

  rates: {
    title: 'Reaction Rates, Orders & Arrhenius',
    unit: 'Unit 3.5',
    summary: 'Deduce rate equations from initial-rate tables, derive k units dynamically, and pass the Arrhenius Kelvin Unit Gate to find E_a.',
    appletSteps: [
      <><strong>Choose Kinetics Mode:</strong> Switch between <em>Rate Constant k &amp; Units</em>, <em>Determine Reaction Order</em>, and <em>Arrhenius Equation</em>.</>,
      <><strong>Select k Units:</strong> In <em>Calculate k</em>, input the numerical rate constant in <em>ScientificInput</em> AND click the matching unit pill (e.g. <code>mol⁻¹ dm³ s⁻¹</code>).</>,
      <><strong>Arrhenius Unit Gate:</strong> In <em>Arrhenius</em> mode, convert Celsius to <strong>K</strong> and verify <code>ln(k/A)</code> at Step 1 before solving for activation energy E_a in kJ mol⁻¹.</>,
    ],
    examMethod: {
      formulas: [
        'rate = k [A]^m [B]^n       |       units of k = (mol dm⁻³ s⁻¹) ÷ (mol dm⁻³)^(m+n)',
        'k = A e^(−E_a / RT)       ⇔       ln k = ln A − (E_a / R)(1 / T)',
        'Two-temperature form:  E_a = −R × T × ln(k / A)   (R = 8.31 J mol⁻¹ K⁻¹, ÷ 1000 for kJ mol⁻¹)',
      ],
      steps: [
        'Compare two experimental rows where only one concentration varies: if [X] × f multiplies initial rate by f^n, the order in X is n (n = 0 if rate unchanged; n = 1 if linear; n = 2 if squared).',
        'If no pair isolates B cleanly, scale the known effect of A first, then attribute the remaining rate factor to B.',
        'Plug any experimental row into rate = k[A]^m[B]^n to solve k, and cancel powers of (mol dm⁻³) algebraically for units.',
        'In Arrhenius problems, multiply gradient of (ln k vs 1/T) by −R (8.31), then ALWAYS divide by 1000 to report E_a in kJ mol⁻¹.',
      ],
    },
    workedExample: {
      question: 'For A + 2B → C, rate = k[A]²[B]⁰. Exp 1 has [A] = 0.20 mol dm⁻³, [B] = 0.40 mol dm⁻³, initial rate = 3.2 × 10⁻³ mol dm⁻³ s⁻¹. Calculate k with units.',
      steps: [
        'Omit zero-order [B]⁰ from rate expression: rate = k[A]².',
        'k = rate ÷ [A]² = (3.2 × 10⁻³) ÷ (0.20)² = (3.2 × 10⁻³) ÷ 0.040 = 0.080 (8.0 × 10⁻²).',
        'Units = (mol dm⁻³ s⁻¹) ÷ (mol dm⁻³)² = mol⁻¹ dm³ s⁻¹.',
      ],
      answer: 'k = 8.0 × 10⁻² mol⁻¹ dm³ s⁻¹',
    },
    examinerTips: {
      pitfalls: [
        'Leaving E_a in J mol⁻¹ instead of dividing by 1000 to report kJ mol⁻¹ (since R = 8.31 J mol⁻¹ K⁻¹).',
        'Forgetting to convert Arrhenius temperature from °C into Kelvin (+273).',
        'Comparing two experiment rows where BOTH [A] and [B] change without adjusting for A’s factor first.',
      ],
      checklist: [
        'Overall reaction order used to cancel (mol dm⁻³) powers for k units',
        'Arrhenius temperature converted to Kelvin and E_a divided by 1000 for kJ mol⁻¹',
        'Scientific notation formatted cleanly using ×10ˣ when k is very small or large',
      ],
    },
  },

  'born-haber': {
    title: 'Born-Haber Cycles & Solution Enthalpy',
    unit: 'Unit 3.6',
    summary: 'Master Born-Haber stoichiometry multipliers (×2 for Group 2 halides), lattice sign conventions, and hydration-solution cycles.',
    appletSteps: [
      <><strong>Pick Cycle Mode:</strong> Toggle between <em>Born-Haber Cycle</em> (solving for ΔH_latt or ΔH_f) and <em>Enthalpy of Solution</em> (ΔH_sol / ΔH_hyd).</>,
      <><strong>Pass Step 1 Stoichiometry &amp; Sign Gate:</strong> Choose the correct <code>×1</code> / <code>×2</code> multipliers for atomisation and electron affinity, and confirm lattice sign convention (<em>Negative</em> for formation, <em>Positive</em> for dissociation).</>,
      <><strong>Solve Step 2:</strong> Apply Hess’s Law around the cycle and enter your final enthalpy in kJ mol⁻¹.</>,
    ],
    examMethod: {
      formulas: [
        'Born-Haber (lattice formation): ΔH°_f = ΔH_at(M) + ∑IE(M) + n·ΔH_at(X) + n·∑EA(X) + ΔH_latt(form)',
        'Dissolution Hess cycle: ΔH°_sol = ΔH_latt(dissociation) + ∑ΔH_hyd = −ΔH_latt(formation) + ∑ΔH_hyd',
      ],
      steps: [
        'Check the metal and non-metal formula subscripts FIRST: CaCl₂ requires 2 × ΔH_at(Cl) and 2 × EA₁(Cl); Na₂O requires 2 × ΔH_at(Na) and 2 × IE₁(Na).',
        'Double-check definition wording: standard **atomisation** (½Cl₂(g) → Cl(g)) is NOT doubled unless forming 2 Cl(g), whereas **bond dissociation** Cl₂(g) → 2Cl(g) already makes 2 moles of atoms!',
        'Verify signs: IE₁, IE₂, ΔH_at, and EA₂(O⁻ → O²⁻) are ENDOTHERMIC (+); EA₁ and lattice formation are EXOTHERMIC (−); lattice dissociation is ENDOTHERMIC (+).',
        'Sum all cycle steps along the alternative route equal to ΔH°_f, then rearrange carefully for the missing term.',
      ],
    },
    workedExample: {
      question: 'Calculate ΔH_latt(formation) of MgCl₂(s) given: ΔH°_f = −641, ΔH_at(Mg) = +148, IE₁+IE₂(Mg) = +2189, ΔH_at(Cl) = +122, EA₁(Cl) = −349 kJ mol⁻¹.',
      steps: [
        'Multiply chlorine terms by 2 (two Cl⁻ per MgCl₂): 2 × ΔH_at(Cl) = +244 ; 2 × EA₁(Cl) = −698.',
        'Write Hess sum: −641 = (+148) + (+2189) + (+244) + (−698) + ΔH_latt.',
        'ΔH_latt = −641 − (1,883) = −2,524 kJ mol⁻¹.',
      ],
      answer: 'ΔH_latt(formation) = −2,524 kJ mol⁻¹',
    },
    examinerTips: {
      pitfalls: [
        'Forgetting to multiply ΔH_at and EA₁ by 2 for divalent halides (MgCl₂, CaBr₂) or metal terms by 2 for M₂O.',
        'Reversing the sign of lattice enthalpy (confusing lattice formation − with lattice dissociation +) or treating EA₂(O⁻ → O²⁻) as exothermic instead of endothermic (+).',
        'Mixing up ΔH_at(Cl) (per mole of atoms) with bond enthalpy E(Cl—Cl) (per mole of Cl₂ molecules).',
      ],
      checklist: [
        'Formula stoichiometry multipliers (×2) applied to BOTH atomisation and EA/IE',
        'Lattice formation (−) vs lattice dissociation (+) convention checked before ΔH_sol = ΔH_latt(diss) + ∑ΔH_hyd',
        'All signs verified (+ endothermic vs − exothermic)',
      ],
    },
  },

  'entropy-gibbs': {
    title: 'Entropy & Gibbs Free Energy',
    unit: 'Unit 3.7',
    summary: 'Compute ΔS°_sys and ΔG° = ΔH° − TΔS° using the Unit Gate (J → kJ, °C → K), calculate feasibility temperatures, and explore ΔH/ΔS quadrants.',
    appletSteps: [
      <><strong>Choose Trainer or Explorer:</strong> Practise exam calculations in <em>Exam Question Trainer</em> (filter <em>Authentic Only</em> or <em>Expanded</em>), or visualise ΔH/ΔS/T relationships in the <em>Quadrant Explorer</em>.</>,
      <><strong>Clear Step 1 Unit Gate:</strong> Convert <code>ΔS°</code> from <strong>J K⁻¹ mol⁻¹</strong> into <strong>kJ K⁻¹ mol⁻¹</strong> (÷ 1000) and temperature into <strong>Kelvin</strong> (+ 273) first.</>,
      <><strong>Solve ΔG &amp; Feasibility:</strong> Calculate ΔG° in kJ mol⁻¹ and classify whether the reaction is thermodynamically feasible (<code>ΔG ≤ 0</code>) or calculate the crossover temperature.</>,
    ],
    examMethod: {
      formulas: [
        'ΔS°_system = ∑S°(products) − ∑S°(reactants)     (units: J K⁻¹ mol⁻¹)',
        'ΔG° = ΔH° − T × (ΔS° ÷ 1000)     (gives ΔG° in kJ mol⁻¹)',
        'Feasible when ΔG° ≤ 0     |     Minimum / crossover temperature: T_K = ΔH°(J) ÷ ΔS°(J K⁻¹) = ΔH°(kJ) ÷ ΔS°(kJ K⁻¹)',
      ],
      steps: [
        'Compute ΔS°_system as Products minus Reactants (remember to multiply each S° by its stoichiometric coefficient!).',
        'Divide ΔS° by 1000 immediately to align units with ΔH° (kJ mol⁻¹), and convert T into Kelvin (+ 273).',
        'Substitute into ΔG° = ΔH° − TΔS°. State explicitly: "Reaction is feasible because ΔG° ≤ 0" (or not feasible because ΔG° > 0).',
        'To find crossover temperature, set ΔG° = 0 so T = ΔH° ÷ ΔS° (convert back with − 273 if °C is requested).',
      ],
    },
    workedExample: {
      question: 'For CaCO₃(s) → CaO(s) + CO₂(g), ΔH° = +178 kJ mol⁻¹ and ΔS° = +160.4 J K⁻¹ mol⁻¹. Calculate ΔG° at 298 K and find the minimum decomposition temperature in °C.',
      steps: [
        'Convert ΔS° to kJ: +160.4 ÷ 1000 = +0.1604 kJ K⁻¹ mol⁻¹.',
        'At 298 K: ΔG° = +178 − (298 × 0.1604) = +178 − 47.8 = +130.2 kJ mol⁻¹ (not feasible at 298 K since ΔG° > 0).',
        'Minimum T (where ΔG° = 0): T = 178 ÷ 0.1604 = 1,110 K → 1,110 − 273 = 837 °C.',
      ],
      answer: 'ΔG°(298 K) = +130 kJ mol⁻¹ (not feasible)  ;  T_min = 837 °C (1,110 K)',
    },
    examinerTips: {
      pitfalls: [
        'Forgetting to divide ΔS° by 1000 before multiplying by T (creating a 1000× unit mismatch between J and kJ!).',
        'Computing ΔS° backwards as (reactants − products) instead of (products − reactants).',
        'Leaving crossover temperature T in Kelvin when the mark scheme asks for °C (or forgetting +273 in ΔG° = ΔH° − TΔS°).',
      ],
      checklist: [
        'ΔS° multiplied by stoichiometry and computed as ∑Products − ∑Reactants',
        'ΔS° divided by 1000 (kJ K⁻¹ mol⁻¹) and T in Kelvin (+ 273)',
        'Feasibility linked explicitly to ΔG ≤ 0 (or crossover T = ΔH ÷ ΔS)',
      ],
    },
  },

  'kc-calc': {
    title: 'Kc Equilibrium Calculations',
    unit: 'Unit 3.8',
    summary: 'Build ICE tables, divide equilibrium moles by container volume V, solve Kc/missing concentrations, and determine composite units.',
    appletSteps: [
      <><strong>Pick Kc Task:</strong> Use the adaptive mode selector (or <em>Random 🎲</em>) to switch across <em>Initial Moles + Volume → Kc</em>, <em>Equilibrium Concentrations → Kc</em>, <em>Kc + Rearrangement → Concentration</em>, and <em>Deduce Equilibrium Units</em>.</>,
      <><strong>Predict Units Stepper:</strong> In <em>Deduce Equilibrium Units</em> mode, use the <code>mol</code>, <code>dm</code>, and <code>s</code> power steppers to match the sorted equilibrium unit preview.</>,
      <><strong>Enter Answer:</strong> Always convert moles to concentrations (÷ volume V in dm³) before inputting Kc into <em>ScientificInput</em>.</>,
    ],
    examMethod: {
      formulas: [
        'For aA + bB ⇌ cC + dD:   Kc = ([C]^c [D]^d) ÷ ([A]^a [B]^b)',
        '[X]_eq = n_eq(X) ÷ V_container(dm³)',
      ],
      steps: [
        'Construct an ICE table (Initial moles, Change using balanced mole ratios, Equilibrium moles).',
        'Check whether the problem gives equilibrium MOLES or CONCENTRATIONS; if moles are given, divide EVERY equilibrium species by total vessel volume V (in dm³).',
        'Omit pure solids (s) or pure liquid solvents from heterogeneous Kc expressions.',
        'Substitute [ ]_eq into Kc and simplify (mol dm⁻³)^(Δn) carefully (mol dm⁻³ denominator gives negative mol exponent and positive dm exponent, e.g. mol⁻¹ dm³).',
      ],
    },
    workedExample: {
      question: '0.80 mol SO₂ and 0.60 mol O₂ are heated in a 2.00 dm³ vessel: 2SO₂(g) + O₂(g) ⇌ 2SO₃(g). At equilibrium, 0.50 mol SO₃ has formed. Calculate Kc with units.',
      steps: [
        'ICE moles: Δ(SO₃) = +0.50 → Δ(SO₂) = −0.50 (leaves 0.30 mol) ; Δ(O₂) = −0.25 (leaves 0.35 mol).',
        'Divide all by V = 2.00 dm³: [SO₃] = 0.250 ; [SO₂] = 0.150 ; [O₂] = 0.175 mol dm⁻³.',
        'Kc = (0.250)² ÷ [(0.150)² × (0.175)] = 0.0625 ÷ 0.0039375 = 15.9.',
        'Units: (mol dm⁻³)² ÷ (mol dm⁻³)³ = (mol dm⁻³)⁻¹ = mol⁻¹ dm³.',
      ],
      answer: 'Kc = 15.9 mol⁻¹ dm³',
    },
    examinerTips: {
      pitfalls: [
        'Plugging equilibrium MOLES straight into Kc without dividing by vessel volume V (fails whenever reactant and product mole counts differ!).',
        'Forgetting stoichiometric exponents inside Kc (e.g. missing ² on [SO₃]² or [SO₂]²).',
        'Inverting unit signs when cancelling denominator powers (writing mol dm⁻³ instead of mol⁻¹ dm³).',
      ],
      checklist: [
        'ICE change row follows the balanced stoichiometry ratios',
        'Every equilibrium mole quantity divided by total volume V (dm³)',
        'Power indices and derived Kc units (mol^x dm^y) double-checked',
      ],
    },
  },

  'kp-calc': {
    title: 'Gas Equilibria & Kp Calculations',
    unit: 'Unit 3.8',
    summary: 'Track total gas moles, compute mole fractions (x_i) and partial pressures (p_i), and evaluate Kp including degree-of-dissociation α problems.',
    appletSteps: [
      <><strong>Choose Kp Mode:</strong> Use the adaptive mode selector (or <em>Random 🎲</em>) to switch between <em>Partial Pressures → Kp</em>, <em>Equilibrium Moles + P(total) → Kp</em>, and <em>Percentage Dissociation (%) → Kp</em>.</>,
      <><strong>Compute Partial Pressures:</strong> Sum ONLY gaseous equilibrium moles for n_total, compute x_i = n_i ÷ n_total, then multiply by total pressure P.</>,
      <><strong>Verify Kp:</strong> Enter Kp via <em>ScientificInput</em> (using <em>×10ˣ</em> for extreme constants).</>,
    ],
    examMethod: {
      formulas: [
        'Mole fraction: x_i = n_i(gas) ÷ n_total(gas)      (check ∑x_i = 1)',
        'Partial pressure: p_i = x_i × P_total',
        'Kp = (p_C)^c (p_D)^d ÷ (p_A)^a (p_B)^b     (curved parentheses p(...), NEVER [ ]!)',
      ],
      steps: [
        'Set up an ICE mole table; if given degree of dissociation α, fraction reacted = α × n_initial.',
        'Calculate n_total by summing equilibrium moles of GASES ONLY (exclude any solids or liquids).',
        'Find each gas’s partial pressure p_i = (n_i ÷ n_total) × P_total (verify ∑p_i = P_total).',
        'Substitute partial pressures into the Kp expression using rounded parentheses and derive pressure units (e.g. kPa⁻¹, atm, Pa²).',
      ],
    },
    workedExample: {
      question: '1.00 mol N₂O₄(g) is 25.0% dissociated at equilibrium at 200 kPa: N₂O₄(g) ⇌ 2NO₂(g). Calculate Kp with units.',
      steps: [
        'Dissociated N₂O₄ = 0.250 mol → eq moles: N₂O₄ = 0.750 mol ; NO₂ = 2 × 0.250 = 0.500 mol.',
        'Total gas moles n_total = 0.750 + 0.500 = 1.250 mol.',
        'Partial pressures: p(N₂O₄) = (0.750 ÷ 1.250) × 200 = 120 kPa ; p(NO₂) = (0.500 ÷ 1.250) × 200 = 80.0 kPa.',
        'Kp = p(NO₂)² ÷ p(N₂O₄) = 80.0² ÷ 120 = 53.3 kPa.',
      ],
      answer: 'Kp = 53.3 kPa',
    },
    examinerTips: {
      pitfalls: [
        'Writing square concentration brackets `[NO₂]` inside a Kp expression (automatic mark loss — must use `p(NO₂)` or `pNO₂`).',
        'Dividing by initial moles instead of total equilibrium gas moles n_total when finding mole fractions.',
        'Including solid moles inside n_total or p_i in heterogeneous gas equilibria (e.g. CaCO₃ decomposition).',
      ],
      checklist: [
        'Only gaseous species included in n_total and Kp',
        'Sum of calculated partial pressures equals P_total',
        'Curved brackets p(X) used in written expressions and pressure units included',
      ],
    },
  },

  acids: {
    title: 'Acids, Bases, Kw & Weak-Acid pH',
    unit: 'Unit 3.9',
    summary: 'Calculate pH for strong acids/bases, weak acids via Ka, pure water at varied temperatures via Kw, and convert smoothly between Ka and pKa.',
    appletSteps: [
      <><strong>Choose Acid/Base Mode:</strong> Use the adaptive mode selector (or <em>Random 🎲</em>) to practise <em>Strong Acids</em>, <em>Weak Acids (Kₐ)</em>, <em>Acidic Buffers</em>, <em>K_w &amp; Temperature</em>, or <em>Kₐ ↔ pKₐ Conversions</em>.</>,
      <><strong>Match Formula &amp; Hints:</strong> Identify whether the solute dissociates fully (strong) or partially (weak Kₐ) before finding [H⁺], using the collapsible <em>Need a Hint?</em> drawer if needed.</>,
      <><strong>Input Precision:</strong> Report pH to 2 decimal places, and enter small Kₐ / [H⁺] values cleanly with <em>ScientificInput</em> (<em>×10ˣ</em>).</>,
    ],
    examMethod: {
      formulas: [
        'pH = −log₁₀[H⁺]     ⇔     [H⁺] = 10^(−pH)',
        'Strong acid: [H⁺] = [HA]  (×2 for H₂SO₄)     |     Strong base: [H⁺] = Kw ÷ [OH⁻]',
        'Weak acid (HA): Ka = [H⁺]² ÷ [HA]   ⇒   [H⁺] = √(Ka × [HA])     |     pKa = −log₁₀Ka',
        'Pure water at any T: Kw = [H⁺]²   ⇒   [H⁺] = √Kw   (always neutral!)',
      ],
      steps: [
        'Classify the species first: strong acid (HCl, HNO₃, H₂SO₄), strong base (NaOH, KOH, Ba(OH)₂), weak acid (Ka or pKa given), or pure water (Kw given).',
        'If pKa is given, convert immediately via Ka = 10^(−pKa).',
        'For strong bases, compute [OH⁻] first (×2 for Ba(OH)₂), then divide Kw (1.00 × 10⁻¹⁴ at 298 K) by [OH⁻] to find [H⁺].',
        'Take −log₁₀[H⁺] and report pH strictly to 2 decimal places.',
      ],
    },
    workedExample: {
      question: 'Calculate the pH of (a) 0.0500 mol dm⁻³ Ba(OH)₂ at 298 K (Kw = 1.00 × 10⁻¹⁴), and (b) 0.120 mol dm⁻³ propanoic acid (pKa = 4.87).',
      steps: [
        '(a) Ba(OH)₂ releases 2 OH⁻: [OH⁻] = 2 × 0.0500 = 0.100 mol dm⁻³ → [H⁺] = (1.00 × 10⁻¹⁴) ÷ 0.100 = 1.00 × 10⁻¹³ → pH = 13.00.',
        '(b) Ka = 10^(−4.87) = 1.349 × 10⁻⁵ mol dm⁻³.',
        '[H⁺] = √(1.349 × 10⁻⁵ × 0.120) = 1.272 × 10⁻³ mol dm⁻³ → pH = −log₁₀(1.272 × 10⁻³) = 2.90.',
      ],
      answer: '(a) pH = 13.00   |   (b) pH = 2.90',
    },
    examinerTips: {
      pitfalls: [
        'Forgetting to double [OH⁻] for Ba(OH)₂ or double [H⁺] for H₂SO₄.',
        'Using [H⁺] = √(Ka[HA]) on a strong acid or buffer solution, or claiming heated pure water with pH 6.3 is "acidic" (it stays neutral because [H⁺] = [OH⁻]!).',
        'Rounding pH values to 1 decimal place instead of the WJEC-expected 2 decimal places.',
      ],
      checklist: [
        'Diprotic/dibasic stoichiometry (×2) checked on H₂SO₄ or Ba(OH)₂',
        'pKa converted accurately via 10^(−pKa)',
        'Final pH reported to 2 decimal places',
      ],
    },
  },

  buffers: {
    title: 'Acidic Buffer Calculations',
    unit: 'Unit 3.9',
    summary: 'Compute buffer pH from acid/conjugate-salt mixtures, solid salt additions, and small strong-acid or strong-alkali perturbations.',
    appletSteps: [
      <><strong>Choose Buffer Scenario:</strong> Use the adaptive mode selector (or <em>Random 🎲</em>) to switch between <em>Standard Acidic Buffer pH</em>, <em>Buffer Salt Mass Additions</em>, and <em>Buffer Action (+NaOH / +HCl)</em>.</>,
      <><strong>Track Exact Moles &amp; Hints:</strong> Work directly with moles of weak acid <em>n(HA)</em> and conjugate base <em>n(A⁻)</em> so mixing dilution cancels cleanly, opening the collapsible <em>Need a Hint?</em> drawer if stuck.</>,
      <><strong>Verify pH:</strong> Enter final pH to 2 decimal places and check the feedback ratio if needed.</>,
    ],
    examMethod: {
      formulas: [
        '[H⁺] = Ka × (n_acid ÷ n_salt)   =   Ka × ([HA] ÷ [A⁻])',
        'Add x mol OH⁻:  n(HA)_new = n(HA) − x   ;   n(A⁻)_new = n(A⁻) + x',
        'Add x mol H⁺:   n(HA)_new = n(HA) + x   ;   n(A⁻)_new = n(A⁻) − x',
      ],
      steps: [
        'Calculate initial moles of weak acid HA and conjugate salt A⁻ (if solid salt mass is given, n = mass ÷ Mᵣ; if formed by partial neutralisation of excess HA by NaOH, remember n(A⁻) = n(NaOH added) and n(HA)_left = n(HA)_init − n(NaOH)).',
        'NEVER take the square root √(Ka × [HA]) for a buffer — [H⁺] ≠ [A⁻]!',
        'When small NaOH or HCl is added, adjust n(HA) and n(A⁻) oppositely by x moles BEFORE substituting into [H⁺] = Ka × (n_HA ÷ n_A⁻).',
        'Note the half-equivalence shortcut: whenever n(HA) = n(A⁻), [H⁺] = Ka and pH = pKa.',
      ],
    },
    workedExample: {
      question: 'A buffer contains 0.0400 mol CH₃COOH (Ka = 1.75 × 10⁻⁵) and 0.0300 mol CH₃COONa in 500 cm³. Calculate its pH after adding 0.0050 mol NaOH.',
      steps: [
        'OH⁻ neutralises CH₃COOH to form CH₃COO⁻: n(HA)_new = 0.0400 − 0.0050 = 0.0350 mol ; n(A⁻)_new = 0.0300 + 0.0050 = 0.0350 mol.',
        'Substitute directly in moles (500 cm³ cancels): [H⁺] = 1.75 × 10⁻⁵ × (0.0350 ÷ 0.0350) = 1.75 × 10⁻⁵ mol dm⁻³.',
        'pH = −log₁₀(1.75 × 10⁻⁵) = 4.76 (half-equivalence: pH = pKa!).',
      ],
      answer: 'pH = 4.76',
    },
    examinerTips: {
      pitfalls: [
        'Using the weak-acid square-root formula [H⁺] = √(Ka[HA]) instead of [H⁺] = Ka × ([HA]/[A⁻]).',
        'Forgetting to recalculate diluted concentrations when mixing two aqueous solutions (solving directly in moles n_HA / n_A⁻ avoids this completely!).',
        'Increasing n(HA) when adding NaOH instead of subtracting x from HA and adding x to A⁻.',
      ],
      checklist: [
        'Both n(HA) and n(A⁻) adjusted oppositely after +OH⁻ or +H⁺ addition',
        'Same total volume verified (or worked cleanly via mole ratio n_HA ÷ n_A⁻)',
        'Final pH reported to 2 decimal places',
      ],
    },
  },

  'chiral-centers': {
    title: 'Optical Isomerism & Chiral Centres',
    unit: 'Unit 4.1',
    summary: 'Inspect displayed/skeletal structures to identify sp³ asymmetric carbons bonded to four distinct chemical groups.',
    appletSteps: [
      <><strong>Inspect Numbered Nodes:</strong> Examine every carbon node (<code>C1</code>, <code>C2</code>, ...) on the interactive structure diagram, paying attention to implicit hydrogens.</>,
      <><strong>Toggle Chiral Centres:</strong> Click each carbon suspected of chirality to highlight it (or leave all unselected if the molecule is achiral/symmetrical).</>,
      <><strong>Check Configuration:</strong> Press <em>Verify Configuration</em> to confirm, then <em>Next Molecule</em> for a fresh challenge.</>,
    ],
    examMethod: {
      formulas: [
        'Chiral carbon conditions: (1) sp³ hybridised (4 single bonds) AND (2) 4 non-identical substituent groups',
      ],
      steps: [
        'Immediately rule out every carbon in C=O, C=C, C≡N, aromatic rings (benzene), or CH₃ / CH₂ groups (two or three identical H atoms!).',
        'Check remaining CH or quaternary carbons by listing ALL four complete attached branches (trace all the way to the ends, not just the first bonded atom!).',
        'For cyclic rings, walk BOTH clockwise and anticlockwise around the ring from the candidate carbon; if the two ring paths differ in substituent sequence or length, those two branches count as different groups.',
      ],
    },
    workedExample: {
      question: 'Identify the chiral carbon(s) in 2-hydroxybutanoic acid, CH₃—CH₂—CH(OH)—COOH, and explain why C1 and C3 are achiral.',
      steps: [
        'C1 (—COOH) has a C=O double bond (only 3 bonded atoms → achiral).',
        'C2 (—CH(OH)—) has four single bonds to four distinct groups: —H, —OH, —COOH, and —CH₂CH₃ → CHIRAL (*).',
        'C3 (—CH₂—) has two identical —H atoms (achiral) ; C4 (—CH₃) has three identical —H atoms (achiral).',
      ],
      answer: 'Only C2 is a chiral centre',
    },
    examinerTips: {
      pitfalls: [
        'Labelling a carbonyl carbon (C=O) or alkene carbon (C=C) as chiral just because its 3 attached substituents are different.',
        'Stopping after the first bond along a chain and assuming —CH₂CH₃ and —CH₂CH₂OH are identical because both start with CH₂.',
        'Missing chirality in substituted rings where clockwise and anticlockwise paths encounter a substituent at different distances.',
      ],
      checklist: [
        'Confirmed sp³ geometry (4 single bonds — no C=O, C=C, or benzene carbons selected)',
        'All 4 full branches traced to confirm zero duplicates',
        'Cyclic clockwise vs anticlockwise ring paths compared cleanly',
      ],
    },
  },

  'mechanisms-masterclass': {
    title: 'A2 Organic Mechanisms',
    unit: 'Unit 4.2 – 4.4',
    summary: 'Master multi-step nucleophilic additions (HCN + carbonyls), electrophilic aromatic substitutions (nitration, bromination, Friedel–Crafts acylation), and Sₙ1 pathways.',
    appletSteps: [
      <><strong>Pick A2 Reaction:</strong> Choose from the 6 A2 mechanisms (<em>Ethanal + HCN</em>, <em>Benzene Nitration</em>, <em>Tertiary Sₙ1</em>, <em>Propanone + HCN</em>, <em>Benzene Bromination</em>, <em>Friedel–Crafts Acylation</em>).</>,
      <><strong>Clear Electrophile &amp; Dipole Gates:</strong> Verify <code>δ⁺</code>/<code>δ⁻</code> dipoles with the <em>Dipole Paint Bar</em> or select balanced catalyst equations generating <code>NO₂⁺</code>, <code>Br⁺</code>, or <code>CH₃C⁺=O</code>.</>,
      <><strong>Draw Multi-Step Curly Arrows:</strong> Drag between highlighted hotspots (or tap source then tap target) across attack, Wheland intermediate rearomatisation, and protonation steps, using <em>↺ Flip</em> to tune arrow curves.</>,
    ],
    examMethod: {
      formulas: [
        'Carbonyl + HCN: :CN⁻ attacks C^δ+ (nucleophilic addition) → planar C=O gives racemic mixture if aldehyde/unsymmetrical ketone',
        'Benzene + E⁺ (NO₂⁺ / Br⁺): π-ring → E⁺  ⇒  horseshoe Wheland intermediate  ⇒  C—H bond returns to ring',
      ],
      steps: [
        'For carbonyl + HCN, draw the first arrow strictly from the lone pair on the CARBON of :CN⁻ (not N!) to C^δ+, simultaneous with the π-bond C=O arrow moving onto O^δ−; then protonate :O⁻ with H—CN or H⁺.',
        'For benzene nitration/halogenation, know the inorganic catalyst equations: HNO₃ + 2H₂SO₄ → NO₂⁺ + 2HSO₄⁻ + H₃O⁺, and Br₂ + FeBr₃ → Br⁺ + FeBr₄⁻.',
        'Draw the aromatic intermediate horseshoe broken specifically opposite/around the tetrahedral C(H)(E) carbon (spanning the 5 remaining ring carbons) with `+` inside, then draw the arrow from the C—H σ-bond BACK into the ring.',
      ],
    },
    workedExample: {
      question: 'Outline the mechanism for nitration of benzene using NO₂⁺ generated from concentrated HNO₃ and H₂SO₄.',
      steps: [
        'Electrophile generation: HNO₃ + 2H₂SO₄ → NO₂⁺ + 2HSO₄⁻ + H₃O⁺.',
        'Step 1: Arrow from benzene delocalised π-ring outward to N⁺ of NO₂⁺.',
        'Step 2: Wheland intermediate drawn with C—H and C—NO₂ single bonds on one carbon and an open U-shaped π-arc enclosing `+` spanning the other 5 ring carbons.',
        'Step 3: Arrow from the C—H bond straight back into the ring to restore aromaticity + H⁺ (reforms H₂SO₄ catalyst with HSO₄⁻).',
      ],
      answer: 'Nitrobenzene + H⁺ (electrophilic substitution)',
    },
    examinerTips: {
      pitfalls: [
        'Starting the cyanide nucleophilic arrow on the Nitrogen atom instead of the CARBON lone pair on :CN⁻.',
        'Drawing the aromatic Wheland horseshoe gap facing the wrong side (the gap MUST point toward the tetrahedral carbon holding both H and the new group!).',
        'Letting the C—H arrow leave the ring outward instead of returning electrons INTO the ring to regenerate the delocalised system.',
      ],
      checklist: [
        ':CN⁻ arrow originates on C lone pair and ends on C^δ+ (with C=O π → O)',
        'Aromatic horseshoe covers the 5 sp² carbons and opens toward the tetrahedral carbon',
        'C—H σ-bond electrons return inside the ring to restore aromaticity',
      ],
    },
  },

  'rates-graphs': {
    title: 'Rates from Graphs',
    unit: 'Units 2.2, 3.5 & Unit 5',
    summary: 'Every question draws a fresh graph from a real rate law: draw tangents to find initial and instantaneous rates, calculate mean rates over an interval, use 1/t for clock reactions, deduce orders from tangents, half-lives and rate–concentration graphs, and find activation energy from an Arrhenius plot. Common exam errors get specific feedback.',
    appletSteps: [
      <><strong>Pick Practice Mode:</strong> <em>Tangents</em> (initial rate and rate at a chosen time, unit conversions, gas moles), <em>Mean Rate</em>, <em>Clock (1/t)</em>, <em>Orders</em> (two tangents, successive half-lives, rate–concentration graphs and k) or <em>Arrhenius</em> (ln k or ln(1/t) against 1/T). <em>Mixed</em> rotates through every scenario type.</>,
      <><strong>Read the graph:</strong> tap or hover to show a crosshair with the coordinates; tapping close to a plotted cross snaps to it.</>,
      <><strong>Draw tangents:</strong> drag the purple handle (or use the slider) to rotate your line until it just touches the curve at the marked point, then check it. The accurate tangent is then drawn for you to calculate from.</>,
      <><strong>Guided or Exam style:</strong> Guided checks each step in turn; Exam style opens every part at once. Question codes reproduce the identical graph for a whole class.</>,
    ],
    examMethod: {
      formulas: [
        'Rate at an instant = gradient of the tangent at that time (Δy ÷ Δx); initial rate = tangent at t = 0',
        'Mean rate = change in quantity ÷ time interval',
        'Clock reactions: rate ∝ 1/t (a fixed amount of product forms each time)',
        'ln k = ln A − Ea/RT, so a graph of ln k against 1/T has gradient −Ea/R',
        'Ea = −gradient × R (R = 8.31 J K⁻¹ mol⁻¹), then ÷ 1000 for kJ mol⁻¹',
      ],
      steps: [
        'Read the axis labels first, including units and any scale factor such as 10⁻³.',
        'For a rate at an instant, draw a tangent and use two points far apart on the tangent, never one point on the curve.',
        'Convert units where asked: per minute ÷ 60 for per second; cm³ to mol with 24 000 cm³ mol⁻¹ at RTP; use the equation for ratios of rates.',
        'For orders, compare rates when the concentration halves (or doubles): × 1 zero, × 2 first, × 4 second order. A constant half-life also shows first order.',
        'For an Arrhenius plot, take the gradient of the best-fit line, remembering the 10⁻³ on the 1/T axis, then Ea = −gradient × R.',
      ],
    },
    workedExample: {
      question: 'A graph of ln k against 1/T (axis in 10⁻³ K⁻¹) has a best-fit line through (3.00, −1.20) and (3.40, −5.80). Find Ea.',
      steps: [
        'Δ(ln k) = −5.80 − (−1.20) = −4.60.',
        'Δ(1/T) = (3.40 − 3.00) × 10⁻³ = 0.40 × 10⁻³ K⁻¹.',
        'Gradient = −4.60 ÷ 0.40 × 10⁻³ = −11 500 K.',
        'Ea = −gradient × R = 11 500 × 8.31 = 95 600 J mol⁻¹.',
      ],
      answer: 'Ea = 95.6 kJ mol⁻¹',
    },
    examinerTips: {
      pitfalls: [
        'Dividing a concentration (or volume) read off the curve by the time instead of drawing a tangent.',
        'Calculating the rate at the wrong point, e.g. not at t = 0 for an initial rate, or a mean over a longer period than asked.',
        'Giving s⁻¹ units without dividing a per-minute rate by 60.',
        'Using t instead of 1/t for clock reactions, or putting concentrations into the calculation.',
        'Ignoring the 10⁻³ on the 1/T axis, or leaving Ea in J mol⁻¹.',
        '"Fewer particles" is too vague: say the concentration falls, so there are fewer successful collisions per second.',
      ],
      checklist: [
        'Axis units and scale factors read',
        'Tangent drawn at the right time',
        'Two points far apart on the line',
        'Units converted (min → s, cm³ → mol)',
        'Arrhenius: gradient = −Ea/R, Ea in kJ mol⁻¹',
      ],
    },
  },

  'photon-spectra': {
    title: 'Photon & Spectra Calculations',
    unit: 'Unit 1.2',
    summary: 'Practise the frequency, wavelength and energy calculations that appear on every Unit 1 paper: E = hf, c = fλ, converting nm to m, multiplying by the Avogadro constant and converting J to kJ mol⁻¹. Questions are randomised from emission lines, ionisation energies, hydrogen energy levels, bond enthalpies and coloured complex ions, and common exam errors get specific feedback.',
    appletSteps: [
      <><strong>Pick Practice Mode:</strong> <em>One Photon</em> (frequency, energy and wavelength of a single photon, MHz conversions), <em>Per Mole</em> (kJ mol⁻¹ answers, wavelength from an ionisation energy, breaking bonds with light, counting photons) or <em>Spectra</em> (Lyman convergence limit and ionisation energy, hydrogen energy levels and series, comparing lines, origin of colour). <em>Mixed</em> rotates through every scenario type.</>,
      <><strong>Guided or Exam style:</strong> Guided checks each step in turn (λ in m → f → E → per mole → kJ). Exam style opens every part at once, then shows the full worked solution.</>,
      <><strong>Standard form:</strong> type answers such as 4.57e14 or 4.57 × 10^14, to 3 significant figures.</>,
      <><strong>Learn from traps:</strong> if your answer matches a known mistake (λ left in nm, forgetting × Nₐ, not converting kJ to J, using h to find a frequency, f = λ ÷ c, Hz not converted to MHz) you get a targeted explanation instead of just &quot;wrong&quot;.</>,
      <><strong>Question codes:</strong> each question has a code. Load a code to reproduce exactly the same question, e.g. for a whole class.</>,
    ],
    examMethod: {
      formulas: [
        'c = fλ   so   f = c ÷ λ   (c = 3.00 × 10⁸ m s⁻¹, λ in metres)',
        'E = hf = hc ÷ λ   (h = 6.63 × 10⁻³⁴ J s; energy of ONE photon)',
        'Energy per mole = E × Nₐ   (Nₐ = 6.02 × 10²³ mol⁻¹), then ÷ 1000 for kJ mol⁻¹',
        '1 nm = 1 × 10⁻⁹ m;   1 MHz = 1 × 10⁶ Hz;   1 kJ = 1000 J',
        'Convergence limit of the Lyman series (n = ∞ → n = 1) = first ionisation energy of hydrogen',
      ],
      steps: [
        'Convert the wavelength from nm to m (× 10⁻⁹).',
        'Frequency: f = c ÷ λ (no Planck constant needed for this step).',
        'Energy of one photon: E = hf.',
        'For kJ mol⁻¹: multiply by Nₐ, then divide by 1000.',
        'Working backwards from kJ mol⁻¹: × 1000, ÷ Nₐ, then f = E ÷ h and λ = c ÷ f; convert m back to nm (× 10⁹) if asked.',
      ],
    },
    workedExample: {
      question: 'The convergence limit of the Lyman series of hydrogen occurs at a wavelength of 91.2 nm. Calculate the ionisation energy of hydrogen in kJ mol⁻¹.',
      steps: [
        'λ = 91.2 × 10⁻⁹ m = 9.12 × 10⁻⁸ m.',
        'f = c ÷ λ = 3.00 × 10⁸ ÷ 9.12 × 10⁻⁸ = 3.29 × 10¹⁵ Hz.',
        'E = hf = 6.63 × 10⁻³⁴ × 3.29 × 10¹⁵ = 2.18 × 10⁻¹⁸ J (one atom).',
        'Per mole: 2.18 × 10⁻¹⁸ × 6.02 × 10²³ = 1.31 × 10⁶ J mol⁻¹.',
        '÷ 1000 = 1310 kJ mol⁻¹.',
      ],
      answer: '1310 kJ mol⁻¹ (the convergence limit corresponds to removing the electron completely from n = 1).',
    },
    examinerTips: {
      pitfalls: [
        'Leaving the wavelength in nm (out by 10⁹), or not converting the final wavelength from m back to nm.',
        'Forgetting to multiply by the Avogadro constant for a per-mole answer: examiners report only about a fifth of candidates did this on one recent paper.',
        'Not converting kJ to J (or J to kJ), or missing the ÷ Nₐ step when starting from a molar energy.',
        'Using the Planck constant to calculate a frequency from a wavelength, or rearranging c = fλ incorrectly.',
        'Not realising that frequency and energy are inversely proportional to wavelength.',
      ],
      checklist: [
        'λ in metres before using c = fλ',
        'E = hf is for ONE photon',
        '× Nₐ and ÷ 1000 for kJ mol⁻¹',
        'Final unit as asked (nm, MHz, kJ mol⁻¹)',
        'Answer to 3 significant figures',
      ],
    },
  },

  'uncertainty-error': {
    title: 'Measurement Uncertainty & % Error',
    unit: 'Units 1, 3 & 5 (practical skills)',
    summary: 'Work out percentage uncertainties from randomised burette, balance, thermometer, pipette and gas syringe readings, combine them into the total uncertainty of a result, and decide whether two results really differ. Common exam errors get specific feedback.',
    appletSteps: [
      <><strong>Pick Practice Mode:</strong> <em>Readings</em> (% uncertainty in a titre, ΔT, mass by difference, single-mark apparatus), <em>Total Uncertainty</em> (standard solution + titration, calorimetry, Mr of a gas), <em>Compare Results</em> (% difference vs % uncertainty, overlapping ranges) or <em>Precision &amp; s.f.</em> (burette readings, concordant titres, significant figures). <em>Mixed</em> rotates through every scenario type.</>,
      <><strong>Guided or Exam style:</strong> Guided checks each step in turn. Exam style opens every part at once, then shows the full worked solution.</>,
      <><strong>Learn from traps:</strong> if your answer matches a known mistake (not doubling ±0.05 cm³ for a titre, dividing by one reading, averaging instead of adding % uncertainties, 26.2 instead of 26.20) you get a targeted explanation.</>,
      <><strong>Question codes:</strong> each question has a code. Load a code to reproduce exactly the same question, e.g. for a whole class.</>,
    ],
    examMethod: {
      formulas: [
        '% uncertainty = absolute uncertainty ÷ measured value × 100',
        'Difference of two readings (titre, ΔT, mass by difference): absolute uncertainty = 2 × uncertainty per reading',
        'Total % uncertainty in a result = sum of the % uncertainties of each measurement',
        'Absolute uncertainty in a result = total % uncertainty ÷ 100 × result',
        '% difference = |experimental − accepted| ÷ accepted × 100',
      ],
      steps: [
        'Decide whether each measurement is a single reading (pipette, volumetric flask, measuring cylinder) or the difference between two readings (burette, thermometer, weighing by difference).',
        'Find each absolute uncertainty, doubling for two readings, and divide by the measured quantity (not one reading) × 100.',
        'Add the % uncertainties to get the total % uncertainty in the result.',
        'Calculate the % difference from the accepted (or the other) value.',
        'Compare: if % difference > total % uncertainty, the measurement uncertainty cannot explain the difference (systematic error, or a real difference).',
      ],
    },
    workedExample: {
      question: 'Burette readings 0.50 cm³ and 26.70 cm³ (each ±0.05 cm³); 25.0 cm³ pipette ±0.06 cm³. The concentration found is 0.0952 mol dm⁻³; the label says 0.100 mol dm⁻³. Is the difference due to measurement uncertainty?',
      steps: [
        'Titre = 26.70 − 0.50 = 26.20 cm³; uncertainty = 2 × 0.05 = ±0.10 cm³; % = 0.10 ÷ 26.20 × 100 = 0.38%.',
        'Pipette (one reading): 0.06 ÷ 25.0 × 100 = 0.24%.',
        'Total % uncertainty = 0.38 + 0.24 = 0.62%.',
        '% difference = (0.100 − 0.0952) ÷ 0.100 × 100 = 4.8%.',
        '4.8% > 0.62%, so the uncertainty in the apparatus cannot explain the difference.',
      ],
      answer: 'No: the difference (4.8%) is much larger than the total uncertainty (0.62%), so there is a systematic error or the label value is wrong.',
    },
    examinerTips: {
      pitfalls: [
        'Not doubling ±0.05 cm³ for a titre or ±0.1 °C for ΔT (e.g. giving 0.19% instead of 0.38%).',
        'Missing that weighing by difference uses two readings, or not converting ±0.5 mg to ±0.0005 g.',
        'Discussing only the % difference or only the % uncertainty before concluding whether two results differ.',
        'Recording burette readings or the mean titre to 1 d.p. (26.2 instead of 26.20), or ending in a digit other than 0 or 5.',
        'Rounding a calculated answer to 1 significant figure.',
      ],
      checklist: [
        'Two readings? Double the uncertainty',
        'Divide by the measured quantity, then × 100',
        'Add % uncertainties for the total',
        'Compare % difference with total % uncertainty',
        'Burette values to 2 d.p.; answers to sensible s.f.',
      ],
    },
  },

  'organic-fg-tests': {
    title: 'Organic Functional-Group Tests',
    unit: 'Units 2.5 – 4.5 & Unit 5',
    summary: 'Choose the right reagent, describe the observation precisely and make the correct inference for alkenes, alcohols, aldehydes, ketones, carboxylic acids, phenols, halogenoalkanes and acyl chlorides.',
    appletSteps: [
      <><strong>Pick a mode:</strong> <em>Predict the observation</em>, <em>Make the inference</em>, <em>Reagent, observation, inference</em> (exam-style three-mark test), <em>Tell isomers apart</em>, <em>Identify the unknown</em>, or <em>Mixed</em> for a random blend.</>,
      <><strong>Answer from the menus:</strong> each distractor is a real exam error (for example “iodoform” as a reagent, or a purple precipitate with FeCl₃), and choosing one explains why it would lose the mark.</>,
      <><strong>Check, then move on:</strong> questions are drawn at random from over 80 compounds and are not repeated until the bank runs low.</>,
      <><strong>Share a set:</strong> type a set code into the box to give a whole class the same sequence of questions.</>,
    ],
    examMethod: {
      formulas: [
        'Bromine water: orange → colourless (C=C); phenol also gives a white precipitate',
        'Acidified K₂Cr₂O₇, warm: orange → green (1°/2° alcohol or aldehyde)',
        '2,4-DNPH: yellow/orange precipitate (aldehyde or ketone)',
        'Tollens’: silver mirror | Fehling’s: blue → brick-red precipitate (aldehyde only)',
        'I₂ + NaOH(aq), warm: pale yellow precipitate of CHI₃ (CH₃CO– or CH₃CH(OH)–)',
        'NaHCO₃(aq): effervescence, CO₂ turns limewater milky (–COOH) | FeCl₃(aq): purple colour (phenol)',
        'Warm with NaOH(aq), add dilute HNO₃ then AgNO₃(aq): white / cream / yellow precipitate (C–Cl / C–Br / C–I)',
      ],
      steps: [
        'Identify every functional group in the structure.',
        'Choose the WJEC test that is specific to the group you need to show (or the group only one isomer has).',
        'Name the reagent in full, with conditions such as “acidified” or “warm”.',
        'State the observation completely: starting and final colour, and whether a precipitate or a solution forms.',
        'Finish with the inference: the functional group that the observation shows.',
      ],
    },
    workedExample: {
      question: 'Give a test to distinguish pentan-2-one from pentan-3-one.',
      steps: [
        'Both are ketones, so 2,4-DNPH, Tollens’ and Fehling’s give the same results for both.',
        'Only pentan-2-one has a CH₃CO– group.',
        'Warm each with iodine and sodium hydroxide solution.',
      ],
      answer: 'Pentan-2-one gives a pale yellow precipitate (CHI₃); pentan-3-one gives no precipitate.',
    },
    examinerTips: {
      pitfalls: [
        'Naming “iodoform” as the reagent: it is the product. Use iodine and sodium hydroxide.',
        'Writing “purple precipitate” with FeCl₃(aq): phenols give a purple colour in solution.',
        'Saying a phenol only decolourises bromine water: you must also state the white precipitate.',
        'Writing “turns green” for dichromate(VI): give the full change, orange to green.',
        'Giving the observation without the inference, or inferring “halide ions” instead of a halogenoalkane.',
        'Inferring “aldehyde or ketone” from a positive dichromate test: ketones are not oxidised.',
      ],
      checklist: [
        'Reagent named in full, not the product',
        'Observation includes start and end colours and states precipitate vs solution',
        'Inference names the functional group in the organic compound',
      ],
    },
  },

  'organic-synthesis': {
    title: 'Organic Synthesis Pathways & Reagents Map',
    unit: 'Unit 4.7',
    summary: 'Plan two-step aliphatic and aromatic syntheses linking halogenoalkanes, nitriles, carbonyls, acyl chlorides, benzene, phenylamine, and azo dyes with Unit 4.7(b) practical purification methods.',
    appletSteps: [
      <><strong>Choose Synthesis Tier:</strong> Filter between <em>Aliphatic &amp; Chain Extension</em> and <em>Aromatic &amp; Azo</em> challenges, or pick any numbered transformation chip.</>,
      <><strong>Build the Two-Step Route:</strong> Select Step 1 reagents and conditions, the resulting intermediate compound, and Step 2 reagents while watching the live synthesis schematic update.</>,
      <><strong>Verify &amp; Review Pitfalls:</strong> Click <em>Need a Hint?</em> for conceptual prompts before submitting; full accuracy unlocks official WJEC mark-scheme equations and common examiner traps.</>,
      <><strong>Search the Reagent Map:</strong> Switch to the <em>Interactive Reagent &amp; Pathway Map</em> tab to filter AS/A2 reactions by functional group or reagent and review Unit 4.7(b) reflux, distillation, drying, and recrystallisation checks.</>,
    ],
    examMethod: {
      formulas: [
        'Chain extension (+1 C):  R–X + KCN(aq/EtOH, reflux) → R–CN  ⇒  LiAlH₄ → R–CH₂NH₂  OR  H⁺(aq)/reflux → R–COOH',
        'Aromatic amine & azo route:  C₆H₆ → C₆H₅NO₂ (50–55 °C) → C₆H₅NH₂ (Sn/HCl, then NaOH) → C₆H₅N₂⁺ (< 5 °C)',
      ],
      steps: [
        'Compare carbon chain length first: if the target has ONE extra carbon, plan immediately through a nitrile (KCN/aq EtOH reflux for halogenoalkanes, or HCN/KCN for aldehydes/ketones).',
        'For C-1 → C-2 substituent shifts (e.g. propan-1-ol → 2-bromopropane), dehydrate to the alkene (conc. H₂SO₄, ~170 °C) and add HX electrophilically via the more stable carbocation.',
        'Keep strict reagent/solvent/temperature pairs together: aqueous NaOH (alcohol) vs ethanolic KOH (alkene); distillation (aldehyde) vs vertical reflux (carboxylic acid); < 5–10 °C for diazonium coupling; 50–55 °C for benzene nitration; NaOH(aq) work-up after Sn/conc. HCl.',
        'Practise Unit 4.7(b) purification steps: dissolving crude solid in minimum hot solvent → hot filtration → slow cooling → Buchner filtration → washing cold → drying & melting point range.',
      ],
    },
    workedExample: {
      question: 'Outline a two-step synthesis of propylamine (CH₃CH₂CH₂NH₂) starting from bromoethane (CH₃CH₂Br), naming all reagents and conditions.',
      steps: [
        'Chain length increases from 2 carbons to 3 carbons, so use nucleophilic substitution with cyanide ion: heat bromoethane under reflux with KCN dissolved in aqueous ethanol → propanenitrile (CH₃CH₂CN).',
        'Reduce propanenitrile completely using LiAlH₄ in dry ether (or H₂ with a nickel catalyst and heat) → propylamine (CH₃CH₂CH₂NH₂).',
      ],
      answer: '1) KCN in aqueous ethanol, heat under reflux (→ CH₃CH₂CN)   2) LiAlH₄ in dry ether',
    },
    examinerTips: {
      pitfalls: [
        'Forgetting NaOH(aq) after reducing nitrobenzene with Sn + conc. HCl (leaving phenylammonium chloride salt instead of free phenylamine).',
        'Using ethanolic KOH when an alcohol was wanted, or aqueous NaOH when an alkene was wanted.',
        'Omitting “below 5 °C / 10 °C” in diazotisation, omitting “anhydrous AlCl₃” in Friedel–Crafts acylation, or using NaBH₄ on nitriles instead of LiAlH₄.',
      ],
      checklist: [
        'Carbon chain count checked between start and target (nitrile needed if +1 C?)',
        'Exact solvent, catalyst, temperature (< 5 °C, 50–55 °C, 170 °C), and work-up (NaOH(aq)) included',
        'Reflux vs immediate distillation matched cleanly to complete vs partial oxidation',
      ],
    },
  },

  'spectra-interpreter': {
    title: 'Combined Spectroscopy Interpreter (IR, MS & NMR)',
    unit: 'Unit 4.8',
    summary: 'Cross-reference Infrared, Mass Spec, ¹³C NMR, and ¹H NMR splitting spectra with the WJEC Data Booklet to deduce unknown structures.',
    appletSteps: [
      <><strong>Pick Unknown Sample:</strong> Use the adaptive sample selector (or <em>Random Unknown</em>) to inspect all <strong>4 technique tabs</strong> (<em>1. IR</em>, <em>2. MS</em>, <em>3. ¹³C NMR</em>, <em>4. ¹H NMR</em>).</>,
      <><strong>Click Interactive Peaks:</strong> Select bars/signals on each spectrum plot to log exact wavenumbers (cm⁻¹), m/z fragments, chemical shifts (δ ppm), integration, and splitting patterns.</>,
      <><strong>Submit 3-Step Deduction:</strong> Pick the deduced <em>Functional Group</em>, <em>¹³C Environment Count</em>, and exact <em>Compound Identity</em> and verify.</>,
    ],
    examMethod: {
      formulas: [
        '¹H NMR splitting rule: n non-equivalent adjacent protons split a signal into (n + 1) peaks',
        'MS M⁺ = Mᵣ  |  M−15 = loss of CH₃•  |  M−17 = loss of OH•  |  M−29 = loss of C₂H₅• or CHO•',
      ],
      steps: [
        'Start with Mass Spec & IR (check the Data Booklet tables!): establish molecular mass Mᵣ from M⁺ (and Cl 3:1 / Br 1:1 M+2 patterns) and pinpoint O—H (broad 2500–3300 acid vs 3230–3550 alcohol) or sharp C=O (1680–1750 cm⁻¹).',
        'Count ¹³C NMR signals to determine the number of non-equivalent carbon environments (distinguishes symmetrical ketones/esters/isomers immediately).',
        'Analyse ¹H NMR left-to-right: count proton environments (number of peaks), H ratios (relative area/integration), chemical shift environment (e.g. CH attached to O resonates at 3.1–4.3 ppm, vs CH next to C=O at 2.0–2.5 ppm), and n + 1 multiplicity.',
        'Check ester orientation carefully: R—COO—CH₂CH₃ puts the quartet at ~4.1 ppm, whereas CH₃CH₂—COO—R puts the quartet at ~2.3 ppm.',
      ],
    },
    workedExample: {
      question: 'Compound X has M⁺ = 88, sharp IR band at 1740 cm⁻¹ (no broad O—H), 4 signals in ¹³C NMR, and ¹H NMR showing triplet (3H, 1.1 ppm), quartet (2H, 2.3 ppm), and singlet (3H, 3.7 ppm). Identify X.',
      steps: [
        'Mᵣ = 88 with C=O (1740 cm⁻¹) and no O—H points to a C₄H₈O₂ ester (methyl propanoate or ethyl ethanoate or propyl methanoate).',
        'Triplet (3H) + quartet (2H) = an ethyl group (CH₃CH₂—). Because the quartet sits at 2.3 ppm (next to C=O, NOT 4.1 ppm next to —O—), the ethyl group is on the acyl side!',
        'Singlet (3H) at 3.7 ppm sits directly on the ester oxygen (—O—CH₃).',
      ],
      answer: 'Methyl propanoate  (CH₃CH₂COOCH₃)',
    },
    examinerTips: {
      pitfalls: [
        'Swapping ester isomers (ethyl ethanoate vs methyl propanoate) by ignoring chemical shift δ differences between —O—CH₂— (~4.1 ppm) and —CO—CH₂— (~2.3 ppm).',
        'Using n peaks instead of (n + 1) peaks when interpreting splitting (an ethyl CH₃CH₂— gives a triplet + quartet, NEVER a doublet + triplet).',
        'Splitting across an —OH oxygen proton (alcohol/acid O—H normally appears as an unsplit broad singlet).',
      ],
      checklist: [
        'Data Booklet IR wavenumber and NMR chemical-shift ranges consulted directly',
        'n + 1 neighbouring-proton rule applied strictly to each ¹H NMR multiplet',
        'Proposed structure verified against M⁺ mass, ¹³C peak count, and ALL ¹H integrals/shifts',
      ],
    },
  },
};
