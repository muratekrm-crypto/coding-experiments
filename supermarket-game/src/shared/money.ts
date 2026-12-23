/** Money is a whole number of cents. The florin sign is a drawing of the interface, so these texts carry none. */

/** 123450 gives "1,234.50"; -50 gives "−0.50" with a true minus sign. */
export function formatMoney(cents: number): string {
  const whole = Math.round(Math.abs(cents));
  const florins = String(Math.floor(whole / 100)).replace(/\B(?=(\d{3})+$)/g, ',');
  const rest = String(whole % 100).padStart(2, '0');
  return `${cents < 0 && whole > 0 ? '−' : ''}${florins}.${rest}`;
}

/** Reads what a person types: "1,234.5", "12", ".95", "ƒ3.20". Returns null for anything else. */
export function parseMoney(text: string): number | null {
  const match = /^([-−]?)ƒ?(\d{1,3}(?:,\d{3})+|\d*)(?:\.(\d{1,2}))?$/.exec(text.replace(/\s/g, ''));
  if (!match) return null;
  const [, sign, florins = '', cents = ''] = match;
  if (florins === '' && cents === '') return null;
  const value = Number(florins.replaceAll(',', '')) * 100 + Number(cents.padEnd(2, '0'));
  return sign && value > 0 ? -value : value;
}

/** Prices are multiples of 5: the nearest one, halves away from zero. */
export function roundTo5(cents: number): number {
  const steps = Math.round(Math.abs(cents) / 5);
  return steps === 0 ? 0 : Math.sign(cents) * steps * 5;
}
