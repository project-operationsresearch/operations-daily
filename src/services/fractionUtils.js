/**
 * Exact Fraction / Rational Number utilities for Linear & Integer Programming engines.
 * Enables exact tableau arithmetic and clean fraction formatting (emathhelp.net style).
 */

function gcd(a, b) {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

export class Fraction {
  constructor(n = 0, d = 1) {
    if (typeof n === 'string') {
      const parts = n.trim().split('/');
      if (parts.length === 2) {
        n = Number(parts[0]);
        d = Number(parts[1]);
      } else {
        const floatVal = Number(n);
        if (!Number.isFinite(floatVal)) {
          n = 0;
          d = 1;
        } else {
          return Fraction.fromFloat(floatVal);
        }
      }
    } else if (n instanceof Fraction) {
      return new Fraction(n.n, n.d);
    }

    if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0) {
      this.n = 0;
      this.d = 1;
      return;
    }

    let num = Math.round(n);
    let den = Math.round(d);

    if (den < 0) {
      num = -num;
      den = -den;
    }

    const g = gcd(num, den) || 1;
    this.n = num / g;
    this.d = den / g;
  }

  static fromFloat(val, maxDenominator = 10000) {
    if (!Number.isFinite(val) || Math.abs(val) < 1e-12) return new Fraction(0, 1);
    const sign = val < 0 ? -1 : 1;
    let x = Math.abs(val);

    // Continuous fraction approximation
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

    const num = sign * m00;
    const den = m10;
    return new Fraction(num, den);
  }

  add(other) {
    const o = other instanceof Fraction ? other : new Fraction(other);
    return new Fraction(this.n * o.d + o.n * this.d, this.d * o.d);
  }

  sub(other) {
    const o = other instanceof Fraction ? other : new Fraction(other);
    return new Fraction(this.n * o.d - o.n * this.d, this.d * o.d);
  }

  mul(other) {
    const o = other instanceof Fraction ? other : new Fraction(other);
    return new Fraction(this.n * o.n, this.d * o.d);
  }

  div(other) {
    const o = other instanceof Fraction ? other : new Fraction(other);
    if (o.n === 0) throw new Error('Division by zero fraction');
    return new Fraction(this.n * o.d, this.d * o.n);
  }

  neg() {
    return new Fraction(-this.n, this.d);
  }

  abs() {
    return new Fraction(Math.abs(this.n), this.d);
  }

  toNumber() {
    return this.n / this.d;
  }

  isZero() {
    return this.n === 0;
  }

  isPositive() {
    return this.n > 0;
  }

  isNegative() {
    return this.n < 0;
  }

  isInteger() {
    return this.d === 1;
  }

  equals(other) {
    const o = other instanceof Fraction ? other : new Fraction(other);
    return this.n === o.n && this.d === o.d;
  }

  toString() {
    if (this.d === 1) return `${this.n}`;
    return `${this.n}/${this.d}`;
  }

  toDisplayString() {
    if (this.d === 1) return `${this.n}`;
    return `${this.n}/${this.d}`;
  }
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
