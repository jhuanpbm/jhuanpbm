const SCALE = 10000n;

export function moneyToUnits(value: string | number | bigint): bigint {
  if (typeof value === 'bigint') return value;
  const text = String(value).trim();
  const raw = text.includes(',') ? text.replace(/\./g, '').replace(',', '.') : text;
  const sign = raw.startsWith('-') ? -1n : 1n;
  const normalized = raw.replace('-', '');
  const parts = normalized.split('.');
  const integerPart = parts[0] || '0';
  const decimalPart = parts[1] || '';
  const decimals = (decimalPart + '0000').slice(0, 4);
  return sign * (BigInt(integerPart || '0') * SCALE + BigInt(decimals || '0'));
}

export function unitsToDecimal(units: bigint): string {
  const sign = units < 0n ? '-' : '';
  const absolute = units < 0n ? -units : units;
  const integer = absolute / SCALE;
  const decimals = String(absolute % SCALE).padStart(4, '0');
  return sign + integer.toString() + '.' + decimals;
}

export function normalizeMoney(value: string | number | bigint): string {
  return unitsToDecimal(moneyToUnits(value));
}

export function addMoney(values: Array<string | number | bigint>): string {
  const total = values.reduce<bigint>((sum, value) => sum + moneyToUnits(value), 0n);
  return unitsToDecimal(total);
}

export function subtractMoney(a: string | number | bigint, b: string | number | bigint): string {
  return unitsToDecimal(moneyToUnits(a) - moneyToUnits(b));
}

export function multiplyMoneyByQuantity(value: string | number | bigint, quantity: number): string {
  return unitsToDecimal(moneyToUnits(value) * BigInt(quantity));
}

export function divideMoneyEqually(value: string | number | bigint, parts = 4): string[] {
  const total = moneyToUnits(value);
  const divisor = BigInt(parts);
  const base = total / divisor;
  let remainder = total - base * divisor;

  return Array.from({ length: parts }, () => {
    let adjustment = 0n;
    if (remainder > 0n) {
      adjustment = 1n;
      remainder -= 1n;
    } else if (remainder < 0n) {
      adjustment = -1n;
      remainder += 1n;
    }
    return unitsToDecimal(base + adjustment);
  });
}

export function formatCurrency(value: string | number | bigint): string {
  const units = moneyToUnits(value);
  const sign = units < 0n ? -1 : 1;
  const absolute = units < 0n ? -units : units;
  const roundedCents = Number((absolute + 50n) / 100n) / 100;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(roundedCents * sign);
}

export function compareMoney(a: string | number | bigint, b: string | number | bigint): number {
  const diff = moneyToUnits(a) - moneyToUnits(b);
  if (diff === 0n) return 0;
  return diff > 0n ? 1 : -1;
}

export function absoluteMoney(value: string | number | bigint): string {
  const units = moneyToUnits(value);
  return unitsToDecimal(units < 0n ? -units : units);
}
