/**
 * Exact Fraction / Rational Number utilities for Linear & Integer Programming engines.
 * Enables exact tableau arithmetic and clean fraction formatting (emathhelp.net style).
 */

function gcdBigInt(a, b) {
  let x = a < 0n ? -a : a;
  let y = b < 0n ? -b : b;
  while (y !== 0n) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

function bigIntPairToFloat(num, den) {
  const absN = num < 0n ? -num : num;
  const absD = den < 0n ? -den : den;
  if (absN <= MAX_SAFE_BIGINT && absD <= MAX_SAFE_BIGINT) {
    return Number(num) / Number(den);
  }
  const nStr = absN.toString();
  const dStr = absD.toString();
  const shift = Math.max(0, Math.max(nStr.length, dStr.length) - 15);
  const scale = 10n ** BigInt(shift);
  const sign = (num < 0n) !== (den < 0n) ? -1 : 1;
  return (sign * Number(absN / scale)) / Number(absD / scale);
}

function decimalStringToBigIntRatio(str) {
  const trimmed = str.trim();
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(trimmed)) {
    throw new TypeError(`Invalid fraction input: "${str}"`);
  }
  if (/[eE]/.test(trimmed)) {
    const floatVal = Number(trimmed);
    if (!Number.isFinite(floatVal)) {
      throw new TypeError(`Invalid non-finite fraction input: "${str}"`);
    }
    const f = Fraction.fromFloat(floatVal);
    return { num: f._n, den: f._d };
  }
  const neg = trimmed.startsWith('-');
  const unsigned = trimmed.replace(/^[+-]/, '');
  const [intPart = '0', fracPart = ''] = unsigned.split('.');
  const digits = `${intPart}${fracPart}`.replace(/^0+/, '') || '0';
  let num = BigInt(digits);
  const den = 10n ** BigInt(fracPart.length);
  if (neg && num !== 0n) num = -num;
  return { num, den };
}

export class Fraction {
  constructor(n = 0, d = 1) {
    if (n instanceof Fraction) {
      this._n = n._n;
      this._d = n._d;
      return;
    }

    let num;
    let den;

    if (typeof n === 'string') {
      const trimmed = n.trim();
      if (!trimmed) {
        throw new TypeError('Invalid or blank fraction input.');
      }
      if (trimmed.includes('/')) {
        const parts = trimmed.split('/');
        if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim()) {
          throw new TypeError(`Invalid fraction format: "${n}"`);
        }
        const left = decimalStringToBigIntRatio(parts[0]);
        const right = decimalStringToBigIntRatio(parts[1]);
        if (right.num === 0n) {
          throw new RangeError('Division by zero in fraction.');
        }
        num = left.num * right.den;
        den = left.den * right.num;
      } else {
        const ratio = decimalStringToBigIntRatio(trimmed);
        num = ratio.num;
        den = ratio.den;
      }
    } else if (typeof n === 'bigint' || typeof d === 'bigint') {
      if (typeof n === 'number' && !Number.isFinite(n)) {
        throw new TypeError('Invalid non-finite fraction numerator.');
      }
      if (typeof d === 'number' && !Number.isFinite(d)) {
        throw new TypeError('Invalid non-finite fraction denominator.');
      }
      num = typeof n === 'bigint' ? n : BigInt(Math.round(n));
      den = typeof d === 'bigint' ? d : BigInt(Math.round(d));
      if (den === 0n) {
        throw new RangeError('Division by zero in fraction.');
      }
    } else {
      if (!Number.isFinite(n) || !Number.isFinite(d)) {
        throw new TypeError('Invalid non-finite fraction input.');
      }
      if (d === 0) {
        throw new RangeError('Division by zero in fraction.');
      }
      num = BigInt(Math.round(n));
      den = BigInt(Math.round(d));
    }

    if (den < 0n) {
      num = -num;
      den = -den;
    }

    const g = gcdBigInt(num, den) || 1n;
    this._n = num / g;
    this._d = den / g;
  }

  get n() {
    return Number(this._n);
  }

  get d() {
    return Number(this._d);
  }

  toJSON() {
    return {
      n: this.n,
      d: this.d,
      exact: this.toString(),
    };
  }

  static fromFloat(val, maxDenominator = 10000) {
    if (!Number.isFinite(val) || Math.abs(val) < 1e-12) return new Fraction(0n, 1n);
    const sign = val < 0 ? -1n : 1n;
    let x = Math.abs(val);

    // Continued fraction approximation
    let m00 = 1, m01 = 0, m10 = 0, m11 = 1;
    while (x > 0 && m10 * Math.floor(x) + m11 <= maxDenominator) {
      const a = Math.floor(x);
      const t0 = m00 * a + m01;
      m01 = m00;
      m00 = t0;
      const t1 = m10 * a + m11;
      m11 = m10;
      m10 = t1;
      if (x === a) break;
      x = 1 / (x - a);
      if (x > 1e12) break; // Avoid infinite loop on irrational values
    }

    const num = sign * BigInt(m00);
    const den = BigInt(m10 || 1);
    return new Fraction(num, den);
  }

  add(other) {
    const o = other instanceof Fraction ? other : toFraction(other);
    return new Fraction(this._n * o._d + o._n * this._d, this._d * o._d);
  }

  sub(other) {
    const o = other instanceof Fraction ? other : toFraction(other);
    return new Fraction(this._n * o._d - o._n * this._d, this._d * o._d);
  }

  mul(other) {
    const o = other instanceof Fraction ? other : toFraction(other);
    return new Fraction(this._n * o._n, this._d * o._d);
  }

  div(other) {
    const o = other instanceof Fraction ? other : toFraction(other);
    if (o._n === 0n) throw new RangeError('Division by zero fraction');
    return new Fraction(this._n * o._d, this._d * o._n);
  }

  neg() {
    return new Fraction(-this._n, this._d);
  }

  abs() {
    return new Fraction(this._n < 0n ? -this._n : this._n, this._d);
  }

  toNumber() {
    return bigIntPairToFloat(this._n, this._d);
  }

  isZero() {
    return this._n === 0n;
  }

  isPositive() {
    return this._n > 0n;
  }

  isNegative() {
    return this._n < 0n;
  }

  isInteger() {
    return this._d === 1n;
  }

  equals(other) {
    const o = other instanceof Fraction ? other : toFraction(other);
    return this._n === o._n && this._d === o._d;
  }

  toString() {
    if (this._d === 1n) return `${this._n}`;
    return `${this._n}/${this._d}`;
  }

  toDisplayString() {
    if (this._d === 1n) return `${this._n}`;
    return `${this._n}/${this._d}`;
  }
}

export function parseStrictFraction(val) {
  if (val instanceof Fraction) return val;
  if (val === null || val === undefined) {
    throw new TypeError('Invalid or blank fraction input.');
  }
  if (typeof val === 'string' && val.trim() === '') {
    throw new TypeError('Invalid or blank fraction input.');
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) {
      throw new TypeError('Invalid non-finite fraction input.');
    }
    return Fraction.fromFloat(val);
  }
  if (val && typeof val === 'object' && 'n' in val && 'd' in val) {
    return new Fraction(val.n, val.d);
  }
  return new Fraction(val);
}

export function toFraction(val) {
  if (val instanceof Fraction) return val;
  if (val && typeof val === 'object' && 'n' in val && 'd' in val) {
    return new Fraction(val.n, val.d);
  }
  if (typeof val === 'number') return Fraction.fromFloat(val);
  return new Fraction(val);
}

/**
 * Symbolic affine Big M value: c + k*M
 * Exact arithmetic for Big M Simplex tableau and row operations
 */
export class BigMValue {
  constructor(c = 0, k = 0) {
    this.c = toFraction(c);
    this.k = toFraction(k);
  }

  isZero() {
    return this.c.isZero() && this.k.isZero();
  }

  isNegative() {
    if (!this.k.isZero()) return this.k.isNegative();
    return this.c.isNegative();
  }

  isPositive() {
    if (!this.k.isZero()) return this.k.isPositive();
    return this.c.isPositive();
  }

  neg() {
    return new BigMValue(this.c.neg(), this.k.neg());
  }

  abs() {
    return this.isNegative() ? this.neg() : this;
  }

  add(other) {
    const o = toBigM(other);
    return new BigMValue(this.c.add(o.c), this.k.add(o.k));
  }

  sub(other) {
    const o = toBigM(other);
    return new BigMValue(this.c.sub(o.c), this.k.sub(o.k));
  }

  mul(scalar) {
    const f = scalar instanceof BigMValue ? scalar.c : toFraction(scalar);
    return new BigMValue(this.c.mul(f), this.k.mul(f));
  }

  div(scalar) {
    const f = scalar instanceof BigMValue ? scalar.c : toFraction(scalar);
    return new BigMValue(this.c.div(f), this.k.div(f));
  }

  toDisplayString() {
    const hasC = !this.c.isZero();
    const hasK = !this.k.isZero();

    if (!hasC && !hasK) return '0';
    if (!hasK) return this.c.toDisplayString();

    let kStr;
    if (this.k.toString() === '1') kStr = 'M';
    else if (this.k.toString() === '-1') kStr = '-M';
    else kStr = `${this.k.toDisplayString()}M`;

    if (!hasC) return kStr;

    const cStr = this.c.toDisplayString();
    if (this.k.isPositive()) {
      const kTerm = this.k.toString() === '1' ? 'M' : `${this.k.toDisplayString()}M`;
      return `${cStr} + ${kTerm}`;
    } else {
      const absK = this.k.abs();
      const kTerm = absK.toString() === '1' ? 'M' : `${absK.toDisplayString()}M`;
      return `${cStr} - ${kTerm}`;
    }
  }

  formatEroScalar() {
    const hasC = !this.c.isZero();
    const hasK = !this.k.isZero();
    if (!hasC && !hasK) return '0';
    if (!hasK) {
      if (this.c.toString() === '1') return '';
      if (this.c.toString() === '-1') return '-';
      return `${this.c.toDisplayString()} `;
    }
    if (!hasC) {
      if (this.k.toString() === '1') return 'M ';
      if (this.k.toString() === '-1') return '-M ';
      return `${this.k.toDisplayString()}M `;
    }
    return `(${this.toDisplayString()}) `;
  }

  toString() {
    return this.toDisplayString();
  }
}

export function toBigM(val) {
  if (val instanceof BigMValue) return val;
  if (val && typeof val === 'object' && ('c' in val || 'k' in val)) {
    return new BigMValue(toFraction(val.c || 0), toFraction(val.k || 0));
  }
  if (val instanceof Fraction) return new BigMValue(val, 0);
  return new BigMValue(toFraction(val), 0);
}

/**
 * Formats row operation cleanly in "aR=R" and "aR+R=R" format:
 * Normalization: a Rp = Rp
 * Elimination: a Rp + Ri = Ri
 */
export function formatRowOp(targetRowName, factor, pivotRowName, isNormalize = false, pivotVal = null) {
  if (isNormalize) {
    const frac = toFraction(factor);
    if (frac.toString() === '1') return `${targetRowName} = ${targetRowName}`;
    const inv = new Fraction(1, 1).div(frac);
    return `${inv.toDisplayString()} ${targetRowName} = ${targetRowName}`;
  }

  const factorFrac = toFraction(factor);
  if (factorFrac.isZero()) return null;
  const pVal = pivotVal ? toFraction(pivotVal) : new Fraction(1, 1);
  const a = factorFrac.neg().div(pVal);
  if (a.toString() === '1') {
    return `${pivotRowName} + ${targetRowName} = ${targetRowName}`;
  } else if (a.toString() === '-1') {
    return `-${pivotRowName} + ${targetRowName} = ${targetRowName}`;
  } else if (a.isPositive()) {
    return `${a.toDisplayString()} ${pivotRowName} + ${targetRowName} = ${targetRowName}`;
  } else {
    return `-${a.abs().toDisplayString()} ${pivotRowName} + ${targetRowName} = ${targetRowName}`;
  }
}

export function formatEroEquation({ type, factor, pivotVal = null, pivotRowLabel, targetRowLabel }) {
  if (type === 'NORMALIZE') {
    const frac = factor instanceof BigMValue ? factor.c : toFraction(factor);
    if (frac.toString() === '1') {
      return {
        type: 'NORMALIZE',
        a: new Fraction(1, 1),
        pivotRowLabel,
        targetRowLabel,
        text: `${targetRowLabel} = ${targetRowLabel}`,
      };
    }
    const inv = new Fraction(1, 1).div(frac);
    return {
      type: 'NORMALIZE',
      a: inv,
      pivotRowLabel,
      targetRowLabel,
      text: `${inv.toDisplayString()} ${targetRowLabel} = ${targetRowLabel}`,
    };
  }

  // Simultaneous ERO: a Rp + Rt = Rt where a = -factor / pivotVal
  if (factor instanceof BigMValue) {
    if (factor.isZero()) return null;
    const pVal = pivotVal instanceof BigMValue ? pivotVal.c : toFraction(pivotVal || 1);
    const a = factor.neg().div(pVal);
    if (a.isZero()) return null;

    let text;
    if (a.k.isZero()) {
      // Pure fraction scalar
      if (a.c.toString() === '1') {
        text = `${pivotRowLabel} + ${targetRowLabel} = ${targetRowLabel}`;
      } else if (a.c.toString() === '-1') {
        text = `-${pivotRowLabel} + ${targetRowLabel} = ${targetRowLabel}`;
      } else if (a.c.isPositive()) {
        text = `${a.c.toDisplayString()} ${pivotRowLabel} + ${targetRowLabel} = ${targetRowLabel}`;
      } else {
        text = `-${a.c.abs().toDisplayString()} ${pivotRowLabel} + ${targetRowLabel} = ${targetRowLabel}`;
      }
    } else if (a.c.isZero()) {
      // Pure M scalar
      if (a.k.toString() === '1') {
        text = `M ${pivotRowLabel} + ${targetRowLabel} = ${targetRowLabel}`;
      } else if (a.k.toString() === '-1') {
        text = `-M ${pivotRowLabel} + ${targetRowLabel} = ${targetRowLabel}`;
      } else if (a.k.isPositive()) {
        text = `${a.k.toDisplayString()}M ${pivotRowLabel} + ${targetRowLabel} = ${targetRowLabel}`;
      } else {
        text = `-${a.k.abs().toDisplayString()}M ${pivotRowLabel} + ${targetRowLabel} = ${targetRowLabel}`;
      }
    } else {
      // Combined scalar: e.g. (3 - 2M) or (4/3 - 7/3M)
      text = `(${a.toDisplayString()}) ${pivotRowLabel} + ${targetRowLabel} = ${targetRowLabel}`;
    }

    return {
      type: 'ELIMINATE',
      a,
      pivotRowLabel,
      targetRowLabel,
      text,
    };
  }

  const factorFrac = toFraction(factor);
  if (factorFrac.isZero()) return null;
  const pVal = pivotVal ? toFraction(pivotVal) : new Fraction(1, 1);
  const a = factorFrac.neg().div(pVal);

  let text;
  if (a.toString() === '1') {
    text = `${pivotRowLabel} + ${targetRowLabel} = ${targetRowLabel}`;
  } else if (a.toString() === '-1') {
    text = `-${pivotRowLabel} + ${targetRowLabel} = ${targetRowLabel}`;
  } else if (a.isPositive()) {
    text = `${a.toDisplayString()} ${pivotRowLabel} + ${targetRowLabel} = ${targetRowLabel}`;
  } else {
    text = `-${a.abs().toDisplayString()} ${pivotRowLabel} + ${targetRowLabel} = ${targetRowLabel}`;
  }

  return {
    type: 'ELIMINATE',
    a,
    pivotRowLabel,
    targetRowLabel,
    text,
  };
}
