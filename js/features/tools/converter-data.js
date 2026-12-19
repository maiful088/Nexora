// NEXORA — Unit Converter data
// প্রতিটি linear ইউনিটের factor = ভিত্তি ইউনিটের কতটি (সঠিক দশমিক বা "a/b" ভগ্নাংশ)।
// Temperature আলাদা (factor নেই), সূত্র converter-engine.js-এ।
//
// ভিত্তি ইউনিট:
//   Length → metre | Weight → kilogram | Area → m² | Volume → litre
//   Time → second | Speed → m/s | Data → bit

export const CATEGORIES = [
  {
    id: 'length',
    name: 'Length',
    allowNegative: false,
    units: [
      { id: 'mm', name: 'Millimetre', symbol: 'mm', factor: '0.001' },
      { id: 'cm', name: 'Centimetre', symbol: 'cm', factor: '0.01' },
      { id: 'm', name: 'Metre', symbol: 'm', factor: '1' },
      { id: 'km', name: 'Kilometre', symbol: 'km', factor: '1000' },
      { id: 'inch', name: 'Inch', symbol: 'in', factor: '0.0254' },
      { id: 'feet', name: 'Foot', symbol: 'ft', factor: '0.3048' },
      { id: 'mile', name: 'Mile', symbol: 'mi', factor: '1609.344' },
    ],
  },
  {
    id: 'weight',
    name: 'Weight',
    allowNegative: false,
    units: [
      { id: 'mg', name: 'Milligram', symbol: 'mg', factor: '0.000001' },
      { id: 'g', name: 'Gram', symbol: 'g', factor: '0.001' },
      { id: 'kg', name: 'Kilogram', symbol: 'kg', factor: '1' },
      // Metric tonne = 1000 kg
      { id: 'tonne', name: 'Metric tonne', symbol: 't', factor: '1000' },
      // Avoirdupois ounce = 28.349523125 g (exact)
      { id: 'ounce', name: 'Ounce (avoirdupois)', symbol: 'oz', factor: '0.028349523125' },
      // Avoirdupois pound = 453.59237 g (exact)
      { id: 'pound', name: 'Pound (avoirdupois)', symbol: 'lb', factor: '0.45359237' },
    ],
  },
  {
    id: 'temperature',
    name: 'Temperature',
    kind: 'temperature',
    allowNegative: true,
    units: [
      { id: 'celsius', name: 'Celsius', symbol: '°C' },
      { id: 'fahrenheit', name: 'Fahrenheit', symbol: '°F' },
      { id: 'kelvin', name: 'Kelvin', symbol: 'K' },
    ],
  },
  {
    id: 'area',
    name: 'Area',
    allowNegative: false,
    units: [
      { id: 'mm2', name: 'Square millimetre', symbol: 'mm²', factor: '0.000001' },
      { id: 'cm2', name: 'Square centimetre', symbol: 'cm²', factor: '0.0001' },
      { id: 'm2', name: 'Square metre', symbol: 'm²', factor: '1' },
      { id: 'km2', name: 'Square kilometre', symbol: 'km²', factor: '1000000' },
      // International acre = 4046.8564224 m² (exact)
      { id: 'acre', name: 'Acre', symbol: 'ac', factor: '4046.8564224' },
      { id: 'hectare', name: 'Hectare', symbol: 'ha', factor: '10000' },
    ],
  },
  {
    id: 'volume',
    name: 'Volume',
    allowNegative: false,
    units: [
      { id: 'ml', name: 'Millilitre', symbol: 'mL', factor: '0.001' },
      { id: 'l', name: 'Litre', symbol: 'L', factor: '1' },
      { id: 'm3', name: 'Cubic metre', symbol: 'm³', factor: '1000' },
      // US customary cup = 236.5882365 mL
      { id: 'cup', name: 'US cup', symbol: 'cup', factor: '0.2365882365' },
      // US liquid gallon = 231 in³ = 3.785411784 L (exact)
      { id: 'gallon', name: 'US liquid gallon', symbol: 'gal', factor: '3.785411784' },
    ],
  },
  {
    id: 'time',
    name: 'Time',
    allowNegative: false,
    units: [
      { id: 'millisecond', name: 'Millisecond', symbol: 'ms', factor: '0.001' },
      { id: 'second', name: 'Second', symbol: 's', factor: '1' },
      { id: 'minute', name: 'Minute', symbol: 'min', factor: '60' },
      { id: 'hour', name: 'Hour', symbol: 'h', factor: '3600' },
      { id: 'day', name: 'Day', symbol: 'd', factor: '86400' },
      { id: 'week', name: 'Week', symbol: 'wk', factor: '604800' },
    ],
  },
  {
    id: 'speed',
    name: 'Speed',
    allowNegative: false,
    units: [
      { id: 'mps', name: 'Metre per second', symbol: 'm/s', factor: '1' },
      // km/h = 1000 m / 3600 s = 5/18 m/s (exact ভগ্নাংশ)
      { id: 'kmh', name: 'Kilometre per hour', symbol: 'km/h', factor: '5/18' },
      // mph = 1609.344 m / 3600 s = 0.44704 m/s (exact)
      { id: 'mph', name: 'Mile per hour', symbol: 'mph', factor: '0.44704' },
    ],
  },
  {
    id: 'data',
    name: 'Data Storage',
    allowNegative: false,
    units: [
      { id: 'bit', name: 'Bit', symbol: 'bit', factor: '1' },
      { id: 'byte', name: 'Byte', symbol: 'B', factor: '8' },
      // Decimal SI: 1 KB = 1000 byte
      { id: 'kb', name: 'Kilobyte', symbol: 'KB', factor: '8000' },
      { id: 'mb', name: 'Megabyte', symbol: 'MB', factor: '8000000' },
      { id: 'gb', name: 'Gigabyte', symbol: 'GB', factor: '8000000000' },
      { id: 'tb', name: 'Terabyte', symbol: 'TB', factor: '8000000000000' },
    ],
  },
];