// Unit tables. Each unit: [name, factor to the category's base unit].
// Temperature is special (offsets), handled with functions.
export const UNITS = {
  length: { title: "Length", icon: "📏", base: "m", units: {
    mm: ["Millimetre (mm)", 0.001], cm: ["Centimetre (cm)", 0.01], m: ["Metre (m)", 1], km: ["Kilometre (km)", 1000],
    um: ["Micrometre (µm)", 1e-6], in: ["Inch (in)", 0.0254], ft: ["Foot (ft)", 0.3048], yd: ["Yard / Gaz (yd)", 0.9144],
    mi: ["Mile (mi)", 1609.344], nmi: ["Nautical mile", 1852],
  } },
  weight: { title: "Weight / Mass", icon: "⚖️", base: "kg", units: {
    mg: ["Milligram (mg)", 1e-6], g: ["Gram (g)", 0.001], kg: ["Kilogram (kg)", 1], t: ["Tonne (t)", 1000],
    oz: ["Ounce (oz)", 0.028349523125], lb: ["Pound (lb)", 0.45359237], st: ["Stone (st)", 6.35029318],
    ton_us: ["US ton (short)", 907.18474], ton_uk: ["UK ton (long)", 1016.0469088], ct: ["Carat (ct)", 0.0002],
    tola: ["Tola", 0.0116638038], ratti: ["Ratti", 0.0116638038 / 96], masha: ["Masha", 0.0116638038 / 12],
    seer: ["Seer (80 tola)", 0.0116638038 * 80], maund: ["Maund (Mann, 40 seer)", 0.0116638038 * 3200],
  } },
  temperature: { title: "Temperature", icon: "🌡️", special: true, units: {
    c: ["Celsius (°C)"], f: ["Fahrenheit (°F)"], k: ["Kelvin (K)"],
  } },
  area: { title: "Area / Land", icon: "🗺️", base: "m2", units: {
    mm2: ["Square millimetre", 1e-6], cm2: ["Square centimetre", 1e-4], m2: ["Square metre (m²)", 1], km2: ["Square kilometre", 1e6],
    in2: ["Square inch", 0.00064516], ft2: ["Square foot (sq ft)", 0.09290304], yd2: ["Square yard (sq gaz)", 0.83612736],
    ac: ["Acre", 4046.8564224], ha: ["Hectare", 10000], mi2: ["Square mile", 2589988.110336],
    marla: ["Marla (272.25 sq ft)", 272.25 * 0.09290304], marla225: ["Marla (225 sq ft)", 225 * 0.09290304],
    kanal: ["Kanal (20 × 272.25 Marla)", 20 * 272.25 * 0.09290304], kanal225: ["Kanal (20 × 225 Marla)", 20 * 225 * 0.09290304],
    murabba: ["Murabba (25 acres)", 25 * 4046.8564224],
  } },
  volume: { title: "Volume", icon: "🧪", base: "l", units: {
    ml: ["Millilitre (ml)", 0.001], l: ["Litre (L)", 1], m3: ["Cubic metre (m³)", 1000],
    tsp: ["Teaspoon (US)", 0.00492892159375], tbsp: ["Tablespoon (US)", 0.01478676478125], cup: ["Cup (US)", 0.2365882365],
    floz: ["Fluid ounce (US)", 0.0295735295625], pt: ["Pint (US)", 0.473176473], qt: ["Quart (US)", 0.946352946],
    gal: ["Gallon (US)", 3.785411784], galuk: ["Gallon (UK)", 4.54609],
    bbl: ["Barrel (oil, 42 US gal)", 158.987294928], bblus: ["Barrel (US fluid, 31.5 gal)", 119.240471196],
    bblbeer: ["Barrel (US beer, 31 gal)", 117.347765304], bbluk: ["Barrel (UK, 36 imp gal)", 163.65924], in3: ["Cubic inch", 0.016387064], ft3: ["Cubic foot", 28.316846592],
  } },
  speed: { title: "Speed", icon: "🚗", base: "ms", units: {
    ms: ["Metre per second (m/s)", 1], kmh: ["Kilometre per hour (km/h)", 1 / 3.6], mph: ["Mile per hour (mph)", 0.44704],
    kn: ["Knot", 1852 / 3600], fts: ["Foot per second", 0.3048],
  } },
  time: { title: "Time", icon: "⏱️", base: "s", units: {
    ms: ["Millisecond", 0.001], s: ["Second", 1], min: ["Minute", 60], h: ["Hour", 3600], d: ["Day", 86400],
    wk: ["Week", 604800], mo: ["Month (average)", 2629800], yr: ["Year (365.25 days)", 31557600],
  } },
  data: { title: "Data / Storage", icon: "💾", base: "B", units: {
    bit: ["Bit", 0.125], B: ["Byte (B)", 1], KB: ["Kilobyte (KB)", 1e3], MB: ["Megabyte (MB)", 1e6], GB: ["Gigabyte (GB)", 1e9], TB: ["Terabyte (TB)", 1e12],
    KiB: ["Kibibyte (KiB)", 1024], MiB: ["Mebibyte (MiB)", 1048576], GiB: ["Gibibyte (GiB)", 1073741824], TiB: ["Tebibyte (TiB)", 1099511627776],
  } },
  pressure: { title: "Pressure", icon: "🔵", base: "pa", units: {
    pa: ["Pascal (Pa)", 1], kpa: ["Kilopascal (kPa)", 1000], bar: ["Bar", 1e5], psi: ["PSI (lb/in²)", 6894.757293168],
    atm: ["Atmosphere (atm)", 101325], mmhg: ["mmHg", 133.322387415],
  } },
  energy: { title: "Energy", icon: "⚡", base: "j", units: {
    j: ["Joule (J)", 1], kj: ["Kilojoule (kJ)", 1000], cal: ["Calorie (cal)", 4.184], kcal: ["Kilocalorie (kcal)", 4184],
    wh: ["Watt-hour (Wh)", 3600], kwh: ["Kilowatt-hour (kWh / unit)", 3.6e6], btu: ["BTU", 1055.05585262],
  } },
  power: { title: "Power", icon: "🔌", base: "w", units: {
    w: ["Watt (W)", 1], kw: ["Kilowatt (kW)", 1000], hp: ["Horsepower (hp)", 745.69987158227], ps: ["Metric horsepower (PS)", 735.49875],
    btuh: ["BTU per hour", 0.29307107017], ton: ["Ton of refrigeration (AC ton)", 3516.8528420667],
  } },
  angle: { title: "Angle", icon: "📐", base: "deg", units: {
    deg: ["Degree (°)", 1], rad: ["Radian", 180 / Math.PI], grad: ["Gradian", 0.9], turn: ["Turn", 360],
  } },
};

const TEMP_TO_C = { c: (v) => v, f: (v) => ((v - 32) * 5) / 9, k: (v) => v - 273.15 };
const TEMP_FROM_C = { c: (v) => v, f: (v) => (v * 9) / 5 + 32, k: (v) => v + 273.15 };

export function convertUnit(cat, value, from, to) {
  const c = UNITS[cat];
  if (c.special) return TEMP_FROM_C[to](TEMP_TO_C[from](value));
  return (value * c.units[from][1]) / c.units[to][1];
}

/** Nice number: up to 10 significant digits, no float noise. */
export function fmt(n) {
  if (!Number.isFinite(n)) return "—";
  if (n === 0) return "0";
  const a = Math.abs(n);
  if (a >= 1e15 || a < 1e-9) return n.toExponential(6).replace(/\.?0+e/, "e");
  return Number(n.toPrecision(10)).toLocaleString("en-US", { maximumFractionDigits: 10 });
}
