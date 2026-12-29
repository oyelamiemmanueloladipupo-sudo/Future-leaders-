import { BankSeedItem } from './englishBank';

function randInt(min: number, max: number, rng: () => number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function makeNumericOptions(correct: number, unit: string, rng: () => number, step = 1): { options: [string, string, string, string]; answerIndex: number } {
  const candidates = new Set<number>([correct]);
  const offsets = [-3, -2, -1, 1, 2, 3, 4, -4, 5, 10];
  while (candidates.size < 4) {
    const off = offsets[randInt(0, offsets.length - 1, rng)] * step;
    const val = Number((correct + off).toFixed(2));
    if (val !== correct && (correct >= 0 ? val >= 0 : true)) {
      candidates.add(val);
    }
  }
  const arr = Array.from(candidates);
  // Shuffle
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const fmt = (n: number) => (unit ? `${Number.isInteger(n) ? n : n.toFixed(1)} ${unit}` : `${Number.isInteger(n) ? n : n.toFixed(2)}`);
  return {
    options: [fmt(arr[0]), fmt(arr[1]), fmt(arr[2]), fmt(arr[3])],
    answerIndex: arr.indexOf(correct),
  };
}

export function buildMathItems(count: number, rng: () => number): BankSeedItem[] {
  const items: BankSeedItem[] = [];

  // Core conceptual bank
  const concepts: BankSeedItem[] = [
    {
      topic: 'Sets',
      question: 'If P = {1, 2, 3, 4, 5} and Q = {3, 4, 5, 6, 7}, what is P ∩ Q?',
      options: ['{1, 2}', '{3, 4, 5}', '{1, 2, 3, 4, 5, 6, 7}', '{6, 7}'],
      answerIndex: 1,
      explanation: 'The intersection P ∩ Q contains elements common to both sets: 3, 4, and 5.',
    },
    {
      topic: 'Logarithms',
      question: 'Evaluate log₁₀(1000) + log₁₀(100).',
      options: ['4', '5', '6', '10'],
      answerIndex: 1,
      explanation: 'log₁₀(1000) = 3 and log₁₀(100) = 2, so 3 + 2 = 5.',
    },
    {
      topic: 'Trigonometry',
      question: 'What is the exact value of sin 30° + cos 60°?',
      options: ['0.5', '1', '1.5', '√3'],
      answerIndex: 1,
      explanation: 'sin 30° = 0.5 and cos 60° = 0.5; their sum is 1.',
    },
    {
      topic: 'Trigonometry',
      question: 'Which identity holds for any angle θ?',
      options: ['sin²θ - cos²θ = 1', 'sin²θ + cos²θ = 1', 'tan²θ + sec²θ = 1', 'sinθ = cosθ'],
      answerIndex: 1,
      explanation: 'The Pythagorean trigonometric identity is sin²θ + cos²θ = 1.',
    },
    {
      topic: 'Calculus',
      question: 'Differentiate y = 3x² + 5x − 7 with respect to x.',
      options: ['6x + 5', '3x + 5', '6x − 7', 'x³ + 5x'],
      answerIndex: 0,
      explanation: 'Using the power rule: d/dx(3x²) = 6x, d/dx(5x) = 5, d/dx(−7) = 0.',
    },
    {
      topic: 'Calculus',
      question: 'Evaluate ∫ 2x dx.',
      options: ['2x² + C', 'x² + C', 'x + C', '4x + C'],
      answerIndex: 1,
      explanation: 'Integrating 2x adds 1 to the exponent and divides by 2: (2x²/2) + C = x² + C.',
    },
    {
      topic: 'Geometry',
      question: 'What is the sum of interior angles of a regular hexagon?',
      options: ['540°', '720°', '900°', '1080°'],
      answerIndex: 1,
      explanation: 'Sum of interior angles = (n − 2) × 180°. For a hexagon (n = 6): 4 × 180° = 720°.',
    },
    {
      topic: 'Statistics',
      question: 'Find the median of the dataset: 12, 4, 9, 15, 7.',
      options: ['7', '9', '12', '9.4'],
      answerIndex: 1,
      explanation: 'Sorting ascending gives 4, 7, 9, 12, 15. The middle value is 9.',
    },
    {
      topic: 'Probability',
      question: 'A fair six-sided die is rolled once. What is the probability of obtaining a prime number?',
      options: ['1/6', '1/3', '1/2', '2/3'],
      answerIndex: 2,
      explanation: 'Prime numbers on a die are 2, 3, and 5 (3 outcomes out of 6), giving 3/6 = 1/2.',
    },
    {
      topic: 'Matrices',
      question: 'If matrix A = [[3, 2], [1, 4]], what is det(A)?',
      options: ['10', '12', '14', '6'],
      answerIndex: 0,
      explanation: 'Determinant of [[a,b],[c,d]] = ad − bc = (3×4) − (2×1) = 12 − 2 = 10.',
    },
    {
      topic: 'Number Bases',
      question: 'Convert 1011₂ to base 10.',
      options: ['9', '10', '11', '13'],
      answerIndex: 2,
      explanation: '1×8 + 0×4 + 1×2 + 1×1 = 8 + 2 + 1 = 11.',
    },
    {
      topic: 'Surds',
      question: 'Simplify √50.',
      options: ['2√5', '5√2', '10√5', '25√2'],
      answerIndex: 1,
      explanation: '√50 = √(25 × 2) = √25 × √2 = 5√2.',
    },
  ];
  items.push(...concepts);

  // Dynamic generators to reach 40+ genuinely unique numeric problems every exam!
  while (items.length < count) {
    const mode = randInt(0, 5, rng);
    if (mode === 0) {
      // Linear equation: ax + b = c
      const a = randInt(2, 9, rng);
      const x = randInt(2, 14, rng);
      const b = randInt(3, 19, rng);
      const c = a * x + b;
      const { options, answerIndex } = makeNumericOptions(x, '', rng, 1);
      items.push({
        topic: 'Algebra',
        question: `Solve for x: ${a}x + ${b} = ${c}.`,
        options,
        answerIndex,
        explanation: `Subtract ${b} from both sides: ${a}x = ${c - b}. Divide by ${a}: x = ${x}.`,
      });
    } else if (mode === 1) {
      // Arithmetic progression nth term
      const a1 = randInt(2, 15, rng);
      const d = randInt(2, 8, rng);
      const n = randInt(6, 15, rng);
      const tn = a1 + (n - 1) * d;
      const { options, answerIndex } = makeNumericOptions(tn, '', rng, d);
      items.push({
        topic: 'Sequences & Series',
        question: `Find the ${n}th term of the arithmetic progression ${a1}, ${a1 + d}, ${a1 + 2 * d}, ...`,
        options,
        answerIndex,
        explanation: `Tₙ = a + (n − 1)d = ${a1} + (${n} − 1)×${d} = ${a1} + ${(n - 1) * d} = ${tn}.`,
      });
    } else if (mode === 2) {
      // Simple Interest
      const p = randInt(2, 10, rng) * 10000;
      const r = randInt(4, 12, rng);
      const t = randInt(2, 5, rng);
      const si = (p * r * t) / 100;
      const { options, answerIndex } = makeNumericOptions(si, '₦', rng, 2000);
      items.push({
        topic: 'Commercial Math',
        question: `Calculate the simple interest on ₦${p.toLocaleString()} for ${t} years at ${r}% per annum.`,
        options: options.map((o) => `₦${o.replace(' ₦', '')}`) as [string, string, string, string],
        answerIndex,
        explanation: `I = (P × R × T) / 100 = (${p} × ${r} × ${t}) / 100 = ₦${si.toLocaleString()}.`,
      });
    } else if (mode === 3) {
      // Percentage increase
      const base = randInt(4, 20, rng) * 25;
      const pct = [10, 20, 25, 40][randInt(0, 3, rng)];
      const result = base + (base * pct) / 100;
      const { options, answerIndex } = makeNumericOptions(result, '', rng, 10);
      items.push({
        topic: 'Percentages',
        question: `Increase ${base} by ${pct}%.`,
        options,
        answerIndex,
        explanation: `${pct}% of ${base} = ${(base * pct) / 100}. Adding to ${base} gives ${result}.`,
      });
    } else if (mode === 4) {
      // Derivative at a point
      const a = randInt(1, 5, rng);
      const b = randInt(2, 9, rng);
      const x = randInt(1, 6, rng);
      const dy = 2 * a * x + b;
      const { options, answerIndex } = makeNumericOptions(dy, '', rng, 2);
      items.push({
        topic: 'Calculus',
        question: `If y = ${a}x² + ${b}x, find dy/dx when x = ${x}.`,
        options,
        answerIndex,
        explanation: `dy/dx = ${2 * a}x + ${b}. Substituting x = ${x} gives ${2 * a}(${x}) + ${b} = ${dy}.`,
      });
    } else {
      // Area of triangle
      const b = randInt(4, 18, rng) * 2;
      const h = randInt(3, 15, rng);
      const area = (b * h) / 2;
      const { options, answerIndex } = makeNumericOptions(area, 'cm²', rng, 6);
      items.push({
        topic: 'Mensuration',
        question: `Calculate the area of a triangle with base ${b} cm and perpendicular height ${h} cm.`,
        options,
        answerIndex,
        explanation: `Area = ½ × base × height = ½ × ${b} × ${h} = ${area} cm².`,
      });
    }
  }
  return items.slice(0, count);
}

export function buildPhysicsItems(count: number, rng: () => number): BankSeedItem[] {
  const concepts: BankSeedItem[] = [
    {
      topic: 'Units & Dimensions',
      question: 'Which of the following is a derived SI unit?',
      options: ['Kilogram', 'Second', 'Newton', 'Kelvin'],
      answerIndex: 2,
      explanation: 'Newton (kg·m/s²) is derived from mass, length, and time. The others are base SI units.',
    },
    {
      topic: 'Vectors & Scalars',
      question: 'Which of the following quantities is a scalar?',
      options: ['Velocity', 'Displacement', 'Acceleration', 'Speed'],
      answerIndex: 3,
      explanation: 'Speed has magnitude only, whereas velocity, displacement, and acceleration require direction.',
    },
    {
      topic: 'Waves',
      question: 'Sound waves in air are classified as ___ waves.',
      options: ['transverse', 'electromagnetic', 'longitudinal', 'stationary'],
      answerIndex: 2,
      explanation: 'Particles of air vibrate parallel to the direction of propagation of sound waves, making them longitudinal.',
    },
    {
      topic: 'Optics',
      question: 'Which defect of vision is corrected using a diverging (concave) lens?',
      options: ['Hypermetropia', 'Myopia', 'Presbyopia', 'Astigmatism'],
      answerIndex: 1,
      explanation: 'Short-sightedness (myopia) focuses distant objects in front of the retina; a concave lens diverges rays back onto the retina.',
    },
    {
      topic: 'Electricity',
      question: 'The instrument used to measure very small electric currents is a ___.',
      options: ['voltmeter', 'galvanometer', 'barometer', 'hydrometer'],
      answerIndex: 1,
      explanation: 'A galvanometer detects and measures tiny electric currents.',
    },
    {
      topic: 'Heat & Energy',
      question: 'Heat transfer through a vacuum occurs solely by ___.',
      options: ['conduction', 'convection', 'radiation', 'diffusion'],
      answerIndex: 2,
      explanation: 'Radiation requires no material medium and travels as electromagnetic waves.',
    },
    {
      topic: 'Modern Physics',
      question: 'Which radioactive emission carries the highest penetrating power?',
      options: ['Alpha particles', 'Beta particles', 'Gamma rays', 'Neutrons'],
      answerIndex: 2,
      explanation: 'Gamma rays are uncharged high-frequency electromagnetic waves with the highest penetrating power.',
    },
    {
      topic: 'Magnetism',
      question: 'Which material is best suited for the core of an electromagnet?',
      options: ['Hard steel', 'Soft iron', 'Copper', 'Brass'],
      answerIndex: 1,
      explanation: 'Soft iron magnetizes rapidly when current flows and loses magnetism quickly once switched off.',
    },
    {
      topic: 'Kinematics',
      question: 'The slope of a velocity–time graph represents ___.',
      options: ['distance', 'speed', 'acceleration', 'momentum'],
      answerIndex: 2,
      explanation: 'Rate of change of velocity with respect to time (Δv/Δt) is acceleration.',
    },
    {
      topic: 'Pressure',
      question: 'Which instrument measures atmospheric pressure?',
      options: ['Manometer', 'Barometer', 'Thermometer', 'Hygrometer'],
      answerIndex: 1,
      explanation: 'A barometer measures atmospheric pressure.',
    },
    {
      topic: 'Light',
      question: 'The splitting of white light into its constituent spectrum colours is called ___.',
      options: ['refraction', 'diffraction', 'dispersion', 'polarization'],
      answerIndex: 2,
      explanation: 'Dispersion separates white light into ROYGBIV because each wavelength refracts by a slightly different amount.',
    },
    {
      topic: 'Electricity',
      question: 'When resistors are connected in parallel, the effective resistance is always ___.',
      options: ['equal to the sum', 'greater than the largest', 'smaller than the smallest', 'infinite'],
      answerIndex: 2,
      explanation: 'Because 1/R_eff = 1/R₁ + 1/R₂ + ..., the combined parallel resistance is less than the smallest branch resistor.',
    },
  ];
  const items: BankSeedItem[] = [...concepts];

  while (items.length < count) {
    const mode = randInt(0, 4, rng);
    if (mode === 0) {
      // Ohm's law: V = IR
      const i = randInt(2, 12, rng);
      const r = randInt(3, 15, rng);
      const v = i * r;
      const { options, answerIndex } = makeNumericOptions(v, 'V', rng, 4);
      items.push({
        topic: "Ohm's Law",
        question: `A current of ${i} A flows through a resistor of ${r} Ω. Calculate the potential difference across it.`,
        options,
        answerIndex,
        explanation: `By Ohm’s law, V = I × R = ${i} × ${r} = ${v} V.`,
      });
    } else if (mode === 1) {
      // Wave equation: v = f * lambda
      const f = randInt(2, 10, rng) * 10;
      const lam = randInt(2, 12, rng);
      const v = f * lam;
      const { options, answerIndex } = makeNumericOptions(v, 'm/s', rng, 20);
      items.push({
        topic: 'Waves',
        question: `A wave of frequency ${f} Hz has a wavelength of ${lam} m. Calculate its velocity.`,
        options,
        answerIndex,
        explanation: `Using v = fλ = ${f} × ${lam} = ${v} m/s.`,
      });
    } else if (mode === 2) {
      // Kinetic energy: KE = 1/2 m v^2
      const m = randInt(2, 10, rng) * 2;
      const v = randInt(2, 10, rng);
      const ke = 0.5 * m * v * v;
      const { options, answerIndex } = makeNumericOptions(ke, 'J', rng, 10);
      items.push({
        topic: 'Work & Energy',
        question: `Calculate the kinetic energy of a ${m} kg object moving at ${v} m/s.`,
        options,
        answerIndex,
        explanation: `KE = ½mv² = ½ × ${m} × ${v}² = ${ke} J.`,
      });
    } else if (mode === 3) {
      // Newton's 2nd law: F = ma
      const m = randInt(3, 25, rng);
      const a = randInt(2, 12, rng);
      const f = m * a;
      const { options, answerIndex } = makeNumericOptions(f, 'N', rng, 5);
      items.push({
        topic: 'Forces & Motion',
        question: `What net force is required to give a ${m} kg mass an acceleration of ${a} m/s²?`,
        options,
        answerIndex,
        explanation: `By Newton’s second law, F = ma = ${m} × ${a} = ${f} N.`,
      });
    } else {
      // Electric power: P = IV
      const i = randInt(2, 10, rng);
      const v = randInt(10, 24, rng) * 10;
      const p = i * v;
      const { options, answerIndex } = makeNumericOptions(p, 'W', rng, 50);
      items.push({
        topic: 'Electric Power',
        question: `An electric appliance draws ${i} A from a ${v} V supply. Calculate its power rating.`,
        options,
        answerIndex,
        explanation: `Power P = I × V = ${i} × ${v} = ${p} W.`,
      });
    }
  }
  return items.slice(0, count);
}

export const CHEMISTRY_BANK: BankSeedItem[] = [
  { topic: 'Atomic Structure', question: 'The mass number of an atom equals the sum of its ___.', options: ['protons and electrons', 'protons and neutrons', 'neutrons and electrons', 'electrons only'], answerIndex: 1, explanation: 'Mass number (A) = protons + neutrons in the nucleus.' },
  { topic: 'Atomic Structure', question: 'Isotopes of the same element have the same number of ___ but different numbers of ___.', options: ['neutrons; protons', 'protons; neutrons', 'electrons; protons', 'nucleons; electrons'], answerIndex: 1, explanation: 'Isotopes share the same atomic number (protons) but differ in mass number due to different neutrons.' },
  { topic: 'Periodic Table', question: 'Across a period from left to right in the periodic table, electronegativity generally ___.', options: ['decreases', 'increases', 'remains constant', 'drops to zero'], answerIndex: 1, explanation: 'Increasing nuclear charge across a period attracts bonding electrons more strongly.' },
  { topic: 'Chemical Bonding', question: 'Which type of bond is formed by the complete transfer of electrons from a metal to a non-metal?', options: ['Covalent', 'Electrovalent (Ionic)', 'Metallic', 'Hydrogen'], answerIndex: 1, explanation: 'Ionic (electrovalent) bonding involves electron transfer producing oppositely charged ions.' },
  { topic: 'Acids & Bases', question: 'A solution with a pH of 2 is classified as ___.', options: ['weakly alkaline', 'neutral', 'strongly acidic', 'strongly alkaline'], answerIndex: 2, explanation: 'Values well below 7 on the pH scale indicate strong acidity.' },
  { topic: 'Acids & Bases', question: 'Which salt is produced when hydrochloric acid reacts with sodium hydroxide?', options: ['Sodium carbonate', 'Sodium chloride', 'Sodium sulphate', 'Sodium nitrate'], answerIndex: 1, explanation: 'HCl + NaOH → NaCl + H₂O.' },
  { topic: 'Gas Laws', question: 'Boyle’s law states that at constant temperature, the volume of a fixed mass of gas is ___ proportional to its pressure.', options: ['directly', 'inversely', 'linearly', 'exponentially'], answerIndex: 1, explanation: 'P₁V₁ = P₂V₂ expresses the inverse relationship between pressure and volume at constant temperature.' },
  { topic: 'Gas Laws', question: 'What is the molar volume of any ideal gas at standard temperature and pressure (s.t.p.)?', options: ['11.2 dm³', '22.4 dm³', '44.8 dm³', '24.0 dm³'], answerIndex: 1, explanation: 'One mole of any ideal gas occupies 22.4 dm³ at s.t.p. (0°C, 1 atm).' },
  { topic: 'Organic Chemistry', question: 'The general formula of the alkane homologous series is ___.', options: ['CₙH₂ₙ', 'CₙH₂ₙ₊₂', 'CₙH₂ₙ₋₂', 'CₙH₂ₙ₊₁OH'], answerIndex: 1, explanation: 'Saturated hydrocarbons (alkanes) follow CₙH₂ₙ₊₂.' },
  { topic: 'Organic Chemistry', question: 'Which reagent distinguishes alkenes from alkanes by decolourizing instantly?', options: ['Bromine water', 'Lime water', 'Fehling’s solution', 'Dilute HCl'], answerIndex: 0, explanation: 'Unsaturated alkenes undergo addition reaction with reddish-brown bromine water, turning it colourless.' },
  { topic: 'Organic Chemistry', question: 'The functional group of alkanols (alcohols) is ___.', options: ['−COOH', '−CHO', '−OH', '−CO−'], answerIndex: 2, explanation: 'Alcohols contain the hydroxyl (−OH) functional group.' },
  { topic: 'Electrochemistry', question: 'During electrolysis, oxidation always takes place at the ___.', options: ['cathode', 'anode', 'salt bridge', 'electrolyte'], answerIndex: 1, explanation: 'Oxidation (loss of electrons) occurs at the anode; reduction occurs at the cathode.' },
  { topic: 'Redox Reactions', question: 'In a redox reaction, an oxidizing agent is the substance that ___.', options: ['donates electrons', 'accepts electrons', 'loses oxygen', 'increases pH'], answerIndex: 1, explanation: 'An oxidizing agent causes oxidation in another species by accepting electrons itself (being reduced).' },
  { topic: 'Separation Techniques', question: 'A mixture of miscible liquids with close boiling points is best separated by ___.', options: ['filtration', 'fractional distillation', 'decantation', 'magnetization'], answerIndex: 1, explanation: 'Fractional distillation uses a fractionating column to separate liquids with differing boiling points.' },
  { topic: 'Separation Techniques', question: 'Which technique is commonly used to separate pure dye pigments in ink?', options: ['Evaporation', 'Chromatography', 'Sieving', 'Sublimation'], answerIndex: 1, explanation: 'Paper chromatography separates components based on differing solubilities and adsorption rates.' },
  { topic: 'Metals & Non-metals', question: 'Which metal is liquid at room temperature?', options: ['Sodium', 'Mercury', 'Aluminium', 'Zinc'], answerIndex: 1, explanation: 'Mercury (Hg) is the only metal that remains liquid under standard room conditions.' },
  { topic: 'Water & Air', question: 'The most abundant gas in dry atmospheric air is ___.', options: ['Oxygen', 'Nitrogen', 'Carbon dioxide', 'Argon'], answerIndex: 1, explanation: 'Nitrogen accounts for approximately 78% of dry air.' },
  { topic: 'Equilibrium', question: 'A catalyst increases the rate of a chemical reaction by ___.', options: ['raising the temperature', 'lowering the activation energy', 'increasing the enthalpy change', 'consuming the reactants'], answerIndex: 1, explanation: 'Catalysts provide an alternative reaction pathway with lower activation energy.' },
  { topic: 'Water Hardness', question: 'Temporary hardness of water is caused by dissolved ___.', options: ['calcium sulphate', 'calcium hydrogen carbonate', 'sodium chloride', 'magnesium nitrate'], answerIndex: 1, explanation: 'Ca(HCO₃)₂ and Mg(HCO₃)₂ cause temporary hardness, which can be removed by boiling.' },
  { topic: 'Stoichiometry', question: 'How many atoms are in one mole of carbon-12?', options: ['6.02 × 10²²', '6.02 × 10²³', '3.01 × 10²³', '1.20 × 10²⁴'], answerIndex: 1, explanation: 'Avogadro’s constant is 6.02 × 10²³ particles per mole.' },
];

export function buildChemistryItems(count: number, rng: () => number): BankSeedItem[] {
  const items: BankSeedItem[] = [...CHEMISTRY_BANK];
  while (items.length < count) {
    const mode = randInt(0, 3, rng);
    if (mode === 0) {
      // pH from [H+] = 10^-p
      const p = randInt(1, 13, rng);
      const { options, answerIndex } = makeNumericOptions(p, '', rng, 1);
      items.push({
        topic: 'Acids & Bases',
        question: `Calculate the pH of an aqueous solution with hydrogen ion concentration [H⁺] = 10⁻${p} mol/dm³.`,
        options,
        answerIndex,
        explanation: `pH = −log₁₀[H⁺] = −log₁₀(10⁻${p}) = ${p}.`,
      });
    } else if (mode === 1) {
      // Alkane hydrogen count
      const n = randInt(2, 12, rng);
      const h = 2 * n + 2;
      const { options, answerIndex } = makeNumericOptions(h, '', rng, 2);
      items.push({
        topic: 'Organic Chemistry',
        question: `How many hydrogen atoms are present in a single molecule of an alkane containing ${n} carbon atoms?`,
        options,
        answerIndex,
        explanation: `Using the alkane formula CₙH₂ₙ₊₂, for n = ${n}, H = 2(${n}) + 2 = ${h}.`,
      });
    } else if (mode === 2) {
      // Moles = mass / molar mass (NaOH=40, CaCO3=100, H2SO4=98)
      const compounds = [
        { name: 'NaOH', mm: 40 },
        { name: 'CaCO₃', mm: 100 },
        { name: 'CH₄', mm: 16 },
        { name: 'CO₂', mm: 44 },
      ];
      const c = compounds[randInt(0, compounds.length - 1, rng)];
      const moles = randInt(1, 6, rng);
      const mass = moles * c.mm;
      const { options, answerIndex } = makeNumericOptions(moles, 'mol', rng, 1);
      items.push({
        topic: 'Stoichiometry',
        question: `How many moles are in ${mass} g of ${c.name}? (Molar mass = ${c.mm} g/mol)`,
        options,
        answerIndex,
        explanation: `Number of moles = mass / molar mass = ${mass} / ${c.mm} = ${moles} mol.`,
      });
    } else {
      // Number of neutrons
      const protons = randInt(6, 26, rng);
      const neutrons = randInt(protons, protons + 6, rng);
      const massNum = protons + neutrons;
      const { options, answerIndex } = makeNumericOptions(neutrons, '', rng, 1);
      items.push({
        topic: 'Atomic Structure',
        question: `An element has atomic number ${protons} and mass number ${massNum}. How many neutrons are in its nucleus?`,
        options,
        answerIndex,
        explanation: `Neutrons = Mass number − Atomic number = ${massNum} − ${protons} = ${neutrons}.`,
      });
    }
  }
  return items.slice(0, count);
}

export const BIOLOGY_BANK: BankSeedItem[] = [
  { topic: 'Cell Biology', question: 'Which organelle is known as the powerhouse of the cell because it produces ATP?', options: ['Ribosome', 'Mitochondrion', 'Golgi body', 'Lysosome'], answerIndex: 1, explanation: 'Mitochondria carry out aerobic cellular respiration to generate ATP.' },
  { topic: 'Cell Biology', question: 'Which structure is found in plant cells but absent in typical animal cells?', options: ['Plasma membrane', 'Nucleus', 'Cellulose cell wall', 'Cytoplasm'], answerIndex: 2, explanation: 'Plant cells have a rigid cellulose cell wall providing structural support.' },
  { topic: 'Cell Biology', question: 'Protein synthesis occurs on which cellular structure?', options: ['Ribosomes', 'Vacuole', 'Centriole', 'Chloroplast'], answerIndex: 0, explanation: 'Ribosomes translate mRNA into polypeptide chains (proteins).' },
  { topic: 'Photosynthesis', question: 'Which green pigment traps solar energy during photosynthesis?', options: ['Carotene', 'Haemoglobin', 'Chlorophyll', 'Melanin'], answerIndex: 2, explanation: 'Chlorophyll inside chloroplasts absorbs light energy to drive photosynthesis.' },
  { topic: 'Photosynthesis', question: 'The gas released as a by-product during the light stage of photosynthesis is ___.', options: ['carbon dioxide', 'oxygen', 'nitrogen', 'methane'], answerIndex: 1, explanation: 'Photolysis of water releases oxygen gas (O₂).' },
  { topic: 'Genetics', question: 'Which nitrogenous base is present in RNA but replaced by thymine in DNA?', options: ['Adenine', 'Cytosine', 'Uracil', 'Guanine'], answerIndex: 2, explanation: 'RNA contains Uracil (U) instead of Thymine (T).' },
  { topic: 'Genetics', question: 'In a Mendelian monohybrid cross between two heterozygotes (Tt × Tt), what is the expected phenotypic ratio?', options: ['1:1', '3:1', '1:2:1', '9:3:3:1'], answerIndex: 1, explanation: 'Genotypes are 1 TT : 2 Tt : 1 tt, giving 3 tall : 1 short (3:1).' },
  { topic: 'Transport', question: 'The vascular tissue responsible for transporting water and dissolved minerals from roots to leaves is ___.', options: ['phloem', 'xylem', 'cambium', 'cortex'], answerIndex: 1, explanation: 'Xylem conducts water and mineral salts upward from the roots.' },
  { topic: 'Transport', question: 'Translocation of manufactured sugars in plants occurs through the ___.', options: ['xylem', 'phloem', 'stomata', 'cuticle'], answerIndex: 1, explanation: 'Phloem sieve tubes distribute sucrose and organic nutrients throughout the plant.' },
  { topic: 'Circulatory System', question: 'Which blood vessel carries oxygenated blood away from the heart to the rest of the body?', options: ['Vena cava', 'Pulmonary artery', 'Aorta', 'Pulmonary vein'], answerIndex: 2, explanation: 'The aorta is the main artery distributing oxygenated blood from the left ventricle.' },
  { topic: 'Circulatory System', question: 'Which blood cells are primarily responsible for fighting infections?', options: ['Erythrocytes', 'Leucocytes', 'Thrombocytes', 'Platelets'], answerIndex: 1, explanation: 'Leucocytes (white blood cells) defend the body against pathogens.' },
  { topic: 'Circulatory System', question: 'Individuals with blood group ___ are known as universal donors.', options: ['AB', 'A', 'B', 'O'], answerIndex: 3, explanation: 'Group O red cells lack A and B surface antigens.' },
  { topic: 'Ecology', question: 'In a terrestrial food chain, green plants occupy which trophic level?', options: ['Primary consumers', 'Producers', 'Decomposers', 'Secondary consumers'], answerIndex: 1, explanation: 'Green plants synthesize food via photosynthesis and act as autotrophic producers.' },
  { topic: 'Ecology', question: 'Which bacteria convert atmospheric nitrogen into nitrates useful to leguminous plants?', options: ['Rhizobium', 'E. coli', 'Vibrio cholerae', 'Plasmodium'], answerIndex: 0, explanation: 'Symbiotic Rhizobium bacteria live in root nodules of legumes and fix nitrogen.' },
  { topic: 'Ecology', question: 'The association between a tapeworm and its human host is an example of ___.', options: ['mutualism', 'commensalism', 'parasitism', 'saprophytism'], answerIndex: 2, explanation: 'The parasite benefits while harming the host.' },
  { topic: 'Nutrition', question: 'Deficiency of Vitamin C in the human diet causes ___.', options: ['rickets', 'scurvy', 'beriberi', 'night blindness'], answerIndex: 1, explanation: 'Scurvy results from lack of ascorbic acid (Vitamin C), causing bleeding gums.' },
  { topic: 'Nutrition', question: 'Which enzyme begins the digestion of starch in the human mouth?', options: ['Pepsin', 'Trypsin', 'Ptyalin (Salivary amylase)', 'Lipase'], answerIndex: 2, explanation: 'Salivary amylase (ptyalin) breaks down starch into maltose.' },
  { topic: 'Excretion', question: 'The functional filtering unit of the mammalian kidney is the ___.', options: ['neuron', 'nephron', 'alveolus', 'villus'], answerIndex: 1, explanation: 'Each kidney contains roughly a million nephrons that filter blood to form urine.' },
  { topic: 'Coordination', question: 'Which hormone lowers blood glucose levels when they rise after a meal?', options: ['Glucagon', 'Adrenaline', 'Insulin', 'Thyroxine'], answerIndex: 2, explanation: 'Insulin secreted by the pancreas promotes glucose uptake and glycogen storage.' },
  { topic: 'Reproduction', question: 'Meiosis differs from mitosis because meiosis produces ___ daughter cells.', options: ['two identical diploid', 'four genetically varied haploid', 'two haploid', 'four identical diploid'], answerIndex: 1, explanation: 'Meiosis halves chromosome number and introduces variation via crossing over.' },
  { topic: 'Disease & Health', question: 'Malaria is transmitted to humans by the bite of the infected female ___ mosquito.', options: ['Aedes', 'Culex', 'Anopheles', 'Tsetse'], answerIndex: 2, explanation: 'Female Anopheles mosquitoes transmit Plasmodium parasites.' },
  { topic: 'Respiration', question: 'Gaseous exchange in mammalian lungs takes place inside thin-walled sacs called ___.', options: ['bronchi', 'alveoli', 'trachea', 'pleura'], answerIndex: 1, explanation: 'Alveoli provide a huge moist vascularized surface area for O₂ and CO₂ diffusion.' },
  { topic: 'Evolution', question: 'Charles Darwin’s theory of evolution is primarily centered on ___.', options: ['use and disuse', 'natural selection', 'spontaneous generation', 'special creation'], answerIndex: 1, explanation: 'Natural selection favours individuals with advantageous heritable variations.' },
  { topic: 'Classification', question: 'Spiders and scorpions belong to which class of Arthropoda?', options: ['Insecta', 'Arachnida', 'Crustacea', 'Myriapoda'], answerIndex: 1, explanation: 'Arachnids have four pairs of walking legs and no antennae.' },
  { topic: 'Homeostasis', question: 'The part of the brain that regulates body temperature and water balance is the ___.', options: ['cerebellum', 'hypothalamus', 'medulla oblongata', 'olfactory lobe'], answerIndex: 1, explanation: 'The hypothalamus maintains internal homeostasis including thermoregulation.' },
  { topic: 'Plants', question: 'The bending of a plant shoot toward light is known as positive ___.', options: ['geotropism', 'phototropism', 'hydrotropism', 'thigmotropism'], answerIndex: 1, explanation: 'Auxin redistribution causes shoots to grow toward unilateral light (positive phototropism).' },
  { topic: 'Digestion', question: 'Bile, which emulsifies fats, is produced in the ___ and stored in the ___.', options: ['pancreas; stomach', 'liver; gall bladder', 'gall bladder; liver', 'stomach; duodenum'], answerIndex: 1, explanation: 'The liver synthesizes bile, and the gall bladder stores and concentrates it.' },
  { topic: 'Nervous System', question: 'A rapid, automatic, involuntary response to a stimulus is called a ___.', options: ['conditioned habit', 'reflex action', 'voluntary thought', 'tropism'], answerIndex: 1, explanation: 'Reflex actions route through the spinal cord for fast protective responses.' },
  { topic: 'Ecology', question: 'The primary source of energy entering almost every ecosystem is ___.', options: ['geothermal heat', 'the Sun', 'fossil fuels', 'wind'], answerIndex: 1, explanation: 'Solar radiation powers photosynthesis by producers.' },
  { topic: 'Cell Division', question: 'Crossing over between homologous chromosomes occurs during which stage of meiosis?', options: ['Prophase I', 'Metaphase II', 'Anaphase I', 'Telophase II'], answerIndex: 0, explanation: 'Exchange of chromatid segments (chiasmata) takes place in Prophase I.' },
  { topic: 'Nutrition', question: 'Lack of iodine in the human diet causes enlargement of the thyroid gland called ___.', options: ['anaemia', 'goitre', 'kwashiorkor', 'marasmus'], answerIndex: 1, explanation: 'Iodine is required for thyroxine synthesis; deficiency causes goitre.' },
  { topic: 'Support Systems', question: 'The longest and strongest bone in the human body is the ___.', options: ['humerus', 'tibia', 'femur', 'radius'], answerIndex: 2, explanation: 'The femur (thigh bone) is the longest and strongest bone.' },
  { topic: 'Osmosis', question: 'When a red blood cell is placed in a hypotonic solution (distilled water), it ___.', options: ['shrinks (crenates)', 'swells and bursts (haemolysis)', 'remains unchanged', 'divides'], answerIndex: 1, explanation: 'Water moves into the cell by osmosis until the membrane ruptures.' },
  { topic: 'Plant Hormones', question: 'Which plant hormone promotes ripening of fruits?', options: ['Abscisic acid', 'Ethylene (Ethene)', 'Cytokinin', 'Gibberellin'], answerIndex: 1, explanation: 'Ethylene is a gaseous hormone triggering fruit ripening.' },
  { topic: 'Immunity', question: 'Vaccination stimulates the body to develop ___ immunity.', options: ['passive natural', 'active artificial', 'passive artificial', 'innate'], answerIndex: 1, explanation: 'Vaccines introduce weakened or dead antigens so the immune system builds its own memory cells.' },
  { topic: 'Microorganisms', question: 'Which organism is classified as a fungus?', options: ['Spirogyra', 'Amoeba', 'Yeast', 'Euglena'], answerIndex: 2, explanation: 'Yeast is a unicellular fungus used in fermentation.' },
  { topic: 'Genetics', question: 'The physical outward expression of an organism’s genetic makeup is its ___.', options: ['genotype', 'allele', 'phenotype', 'locus'], answerIndex: 2, explanation: 'Phenotype describes observable traits resulting from genotype and environment.' },
  { topic: 'Ecology', question: 'Which gas is the major contributor to the enhanced greenhouse effect?', options: ['Oxygen', 'Argon', 'Carbon dioxide', 'Hydrogen'], answerIndex: 2, explanation: 'Excess CO₂ traps outgoing infrared radiation in the atmosphere.' },
  { topic: 'Respiration', question: 'Anaerobic respiration in human muscles during intense exercise produces ___.', options: ['ethanol', 'lactic acid', 'citric acid', 'acetic acid'], answerIndex: 1, explanation: 'Without sufficient oxygen, glucose breaks down to lactic acid causing muscle fatigue.' },
  { topic: 'Sensory Organs', question: 'Which part of the human ear helps maintain body balance?', options: ['Cochlea', 'Eardrum', 'Semicircular canals', 'Pinna'], answerIndex: 2, explanation: 'Fluid movement in the semicircular canals detects head orientation and balance.' },
];
