import { toEnDigits } from './bengali';

const OP_CHARS = new Set(['+', '-', '*', '/']);

export function normalizeExpression(raw: string): string {
  return toEnDigits(raw)
    .replace(/[×xX]/g, '*')
    .replace(/[÷]/g, '/')
    .replace(/,/g, '')
    .replace(/[^0-9.+\-*/%]/g, '');
}

export function formatDisplayExpression(raw: string): string {
  return raw
    .replace(/\*/g, '×')
    .replace(/\//g, '÷');
}

/**
 * Safely evaluate simple arithmetic expressions (+, -, *, /, %) without eval().
 * Examples:
 *  "500" -> 500
 *  "500+250" -> 750
 *  "1000-10%" -> 900
 *  "200*10%" -> 20
 *  "12*50" -> 600
 */
export function evaluateExpression(raw: string): number {
  const expr = normalizeExpression(raw).trim();
  if (!expr) return 0;

  // Tokenize numbers (with optional trailing %) and binary operators
  const tokens: string[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (OP_CHARS.has(ch)) {
      // Handle leading unary minus
      if (ch === '-' && (tokens.length === 0 || OP_CHARS.has(tokens[tokens.length - 1]))) {
        let num = '-';
        i++;
        while (i < expr.length && /[0-9.]/.test(expr[i])) {
          num += expr[i++];
        }
        if (i < expr.length && expr[i] === '%') {
          num += '%';
          i++;
        }
        if (num !== '-') tokens.push(num);
        continue;
      }
      tokens.push(ch);
      i++;
    } else if (/[0-9.]/.test(ch)) {
      let num = '';
      let seenDot = false;
      while (i < expr.length && /[0-9.]/.test(expr[i])) {
        if (expr[i] === '.') {
          if (seenDot) {
            i++;
            continue;
          }
          seenDot = true;
        }
        num += expr[i++];
      }
      if (i < expr.length && expr[i] === '%') {
        num += '%';
        i++;
      }
      if (num && num !== '.') tokens.push(num);
    } else {
      i++;
    }
  }

  // Strip trailing operators
  while (tokens.length > 0 && OP_CHARS.has(tokens[tokens.length - 1])) {
    tokens.pop();
  }
  if (tokens.length === 0) return 0;

  // Handle standalone percentage token
  const parseNum = (tok: string): number => {
    const val = parseFloat(tok.replace('%', ''));
    return Number.isFinite(val) ? val : 0;
  };

  if (tokens.length === 1) {
    const t = tokens[0];
    const v = t.endsWith('%') ? parseNum(t) / 100 : parseNum(t);
    return v > 0 && Number.isFinite(v) ? Math.round(v * 100) / 100 : 0;
  }

  // Pass 1: handle * and /
  const values: number[] = [];
  const ops: string[] = [];

  const first = tokens[0];
  values.push(first.endsWith('%') ? parseNum(first) / 100 : parseNum(first));

  for (let idx = 1; idx < tokens.length; idx += 2) {
    const op = tokens[idx];
    const rhsTok = tokens[idx + 1];
    if (!rhsTok) break;

    if (op === '*' || op === '/') {
      const lhs = values.pop() ?? 0;
      const rhs = rhsTok.endsWith('%') ? parseNum(rhsTok) / 100 : parseNum(rhsTok);
      const res = op === '*' ? lhs * rhs : rhs === 0 ? 0 : lhs / rhs;
      values.push(res);
    } else {
      ops.push(op);
      if (rhsTok.endsWith('%')) {
        // Contextual percentage for + and -: e.g., 1000 - 10% => 1000 - 100
        const base = values.length > 0 ? values[values.length - 1] : 0;
        values.push((base * parseNum(rhsTok)) / 100);
      } else {
        values.push(parseNum(rhsTok));
      }
    }
  }

  // Pass 2: handle + and -
  let total = values[0] ?? 0;
  for (let idx = 0; idx < ops.length; idx++) {
    const op = ops[idx];
    const rhs = values[idx + 1] ?? 0;
    if (op === '+') total += rhs;
    else if (op === '-') total -= rhs;
  }

  if (!Number.isFinite(total) || total <= 0) return 0;
  return Math.round(total * 100) / 100;
}

export function hasPendingOperator(raw: string): boolean {
  const norm = normalizeExpression(raw);
  return /[\+\-\*/%]/.test(norm.replace(/^-/, ''));
}

export function appendCalcKey(current: string, key: string): string {
  const expr = normalizeExpression(current);

  if (key === 'AC') return '';
  if (key === 'BACK') return expr.slice(0, -1);

  if (key === '=') {
    const val = evaluateExpression(expr);
    return val > 0 ? String(val) : '';
  }

  const normalizedKey = key === 'X' ? '*' : key === '÷' ? '/' : key;

  if (OP_CHARS.has(normalizedKey)) {
    if (!expr) return '';
    const last = expr[expr.length - 1];
    if (OP_CHARS.has(last)) {
      return expr.slice(0, -1) + normalizedKey;
    }
    return expr + normalizedKey;
  }

  if (normalizedKey === '%') {
    if (!expr) return '';
    const last = expr[expr.length - 1];
    if (OP_CHARS.has(last) || last === '%') return expr;
    return expr + '%';
  }

  if (normalizedKey === '.') {
    const segments = expr.split(/[\+\-\*/]/);
    const activeSegment = segments[segments.length - 1] ?? '';
    if (activeSegment.includes('.')) return expr;
    if (!activeSegment) return expr + '0.';
    return expr + '.';
  }

  // Digit 0-9
  const segments = expr.split(/[\+\-\*/]/);
  const activeSegment = segments[segments.length - 1] ?? '';
  if (activeSegment.endsWith('%')) return expr;
  if (activeSegment === '0' && normalizedKey === '0') return expr;
  if (activeSegment === '0' && normalizedKey !== '0') {
    return expr.slice(0, -1) + normalizedKey;
  }
  return expr + normalizedKey;
}
