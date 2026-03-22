/**
 * NeuralDash Formula Engine
 * Evaluates Excel-style formulas inside dataset cells.
 * Supported: SUM, AVG, MIN, MAX, COUNT, IF, ROUND, ABS, CONCAT, LEN, NOW, TODAY
 * Column refs: [ColumnName]  — resolved from the current row
 * Cell refs:   A1, B3        — NOT supported (row-relative only)
 */

export type FormulaContext = Record<string, unknown>;

// ─── Tokenizer ────────────────────────────────────────────────────────────────
type TokenType = 'NUMBER' | 'STRING' | 'IDENT' | 'COL_REF' | 'OP' | 'LPAREN' | 'RPAREN' | 'COMMA' | 'EOF';

interface Token {
  type: TokenType;
  value: string | number;
}

function tokenize(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    // Whitespace
    if (/\s/.test(ch)) { i++; continue; }

    // Numbers
    if (/\d/.test(ch) || (ch === '-' && /\d/.test(expr[i + 1] ?? ''))) {
      let num = ch;
      i++;
      while (i < expr.length && /[\d.]/.test(expr[i])) { num += expr[i]; i++; }
      tokens.push({ type: 'NUMBER', value: parseFloat(num) });
      continue;
    }

    // Strings
    if (ch === '"') {
      let str = '';
      i++;
      while (i < expr.length && expr[i] !== '"') { str += expr[i]; i++; }
      i++;
      tokens.push({ type: 'STRING', value: str });
      continue;
    }

    // Column references: [ColumnName]
    if (ch === '[') {
      let col = '';
      i++;
      while (i < expr.length && expr[i] !== ']') { col += expr[i]; i++; }
      i++;
      tokens.push({ type: 'COL_REF', value: col });
      continue;
    }

    // Identifiers / function names
    if (/[A-Za-z_]/.test(ch)) {
      let ident = '';
      while (i < expr.length && /[\w]/.test(expr[i])) { ident += expr[i]; i++; }
      tokens.push({ type: 'IDENT', value: ident.toUpperCase() });
      continue;
    }

    // Operators and punctuation
    if ('+-*/^%<>=!&|'.includes(ch)) {
      let op = ch;
      i++;
      if (i < expr.length && ['=', '<', '>'].includes(expr[i]) && ['<', '>', '!', '='].includes(ch)) {
        op += expr[i]; i++;
      }
      tokens.push({ type: 'OP', value: op });
      continue;
    }

    if (ch === '(') { tokens.push({ type: 'LPAREN',  value: '(' }); i++; continue; }
    if (ch === ')') { tokens.push({ type: 'RPAREN',  value: ')' }); i++; continue; }
    if (ch === ',') { tokens.push({ type: 'COMMA',   value: ',' }); i++; continue; }

    i++; // skip unknown chars
  }

  tokens.push({ type: 'EOF', value: '' });
  return tokens;
}

// ─── Built-in functions ───────────────────────────────────────────────────────
type BuiltinFn = (...args: unknown[]) => unknown;

const BUILTINS: Record<string, BuiltinFn> = {
  SUM:    (...args) => args.flat().reduce((a, b) => Number(a) + Number(b), 0),
  AVG:    (...args) => { const flat = args.flat().map(Number); return flat.reduce((a,b)=>a+b,0)/flat.length; },
  MIN:    (...args) => Math.min(...args.flat().map(Number)),
  MAX:    (...args) => Math.max(...args.flat().map(Number)),
  COUNT:  (...args) => args.flat().filter((v) => v != null && v !== '').length,
  ROUND:  (n, d=0)  => parseFloat(Number(n).toFixed(Number(d))),
  ABS:    (n)       => Math.abs(Number(n)),
  FLOOR:  (n)       => Math.floor(Number(n)),
  CEIL:   (n)       => Math.ceil(Number(n)),
  SQRT:   (n)       => Math.sqrt(Number(n)),
  POWER:  (b, e)    => Math.pow(Number(b), Number(e)),
  MOD:    (a, b)    => Number(a) % Number(b),
  INT:    (n)       => Math.trunc(Number(n)),
  IF:     (cond, t, f) => (Boolean(cond) && cond !== 0 && cond !== '' ? t : f),
  AND:    (...args) => args.every(Boolean),
  OR:     (...args) => args.some(Boolean),
  NOT:    (a)       => !a,
  CONCAT: (...args) => args.map(String).join(''),
  LEN:    (s)       => String(s ?? '').length,
  UPPER:  (s)       => String(s ?? '').toUpperCase(),
  LOWER:  (s)       => String(s ?? '').toLowerCase(),
  TRIM:   (s)       => String(s ?? '').trim(),
  LEFT:   (s, n)    => String(s ?? '').slice(0, Number(n)),
  RIGHT:  (s, n)    => { const str = String(s ?? ''); return str.slice(str.length - Number(n)); },
  MID:    (s, start, len) => String(s ?? '').slice(Number(start)-1, Number(start)-1+Number(len)),
  TEXT:   (n, fmt)  => {
    const num = Number(n);
    if (String(fmt).includes('%')) return (num * 100).toFixed(2) + '%';
    return num.toLocaleString();
  },
  VALUE:  (s)       => parseFloat(String(s ?? '')),
  ISBLANK:(v)       => v == null || v === '',
  ISNUMBER:(v)      => typeof v === 'number' || (typeof v === 'string' && !isNaN(parseFloat(v))),
  NOW:    ()        => new Date().toISOString(),
  TODAY:  ()        => new Date().toISOString().split('T')[0],
  YEAR:   (d)       => new Date(String(d)).getFullYear(),
  MONTH:  (d)       => new Date(String(d)).getMonth() + 1,
  DAY:    (d)       => new Date(String(d)).getDate(),
  PI:     ()        => Math.PI,
  TRUE:   ()        => true,
  FALSE:  ()        => false,
};

// ─── Simple recursive descent parser/evaluator ───────────────────────────────
class FormulaParser {
  private tokens: Token[];
  private pos = 0;
  private ctx: FormulaContext;

  constructor(tokens: Token[], ctx: FormulaContext) {
    this.tokens = tokens;
    this.ctx    = ctx;
  }

  private peek(): Token { return this.tokens[this.pos]; }
  private consume(): Token { return this.tokens[this.pos++]; }

  private expect(type: TokenType): Token {
    const t = this.consume();
    if (t.type !== type) throw new Error(`Expected ${type}, got ${t.type}`);
    return t;
  }

  parse(): unknown { return this.parseExpr(); }

  private parseExpr(): unknown { return this.parseComparison(); }

  private parseComparison(): unknown {
    let left = this.parseAddSub();
    while (['>', '<', '>=', '<=', '==', '!=', '='].includes(String(this.peek().value)) && this.peek().type === 'OP') {
      const op = String(this.consume().value);
      const right = this.parseAddSub();
      switch (op) {
        case '>':  left = Number(left) >  Number(right); break;
        case '<':  left = Number(left) <  Number(right); break;
        case '>=': left = Number(left) >= Number(right); break;
        case '<=': left = Number(left) <= Number(right); break;
        case '==': case '=': left = left == right; break;
        case '!=': left = left != right; break;
      }
    }
    return left;
  }

  private parseAddSub(): unknown {
    let left = this.parseMulDiv();
    while (this.peek().type === 'OP' && ['+', '-'].includes(String(this.peek().value))) {
      const op = String(this.consume().value);
      const right = this.parseMulDiv();
      if (op === '+') {
        if (typeof left === 'string' || typeof right === 'string') {
          left = String(left) + String(right);
        } else {
          left = Number(left) + Number(right);
        }
      } else {
        left = Number(left) - Number(right);
      }
    }
    return left;
  }

  private parseMulDiv(): unknown {
    let left = this.parseUnary();
    while (this.peek().type === 'OP' && ['*', '/', '%', '^'].includes(String(this.peek().value))) {
      const op = String(this.consume().value);
      const right = this.parseUnary();
      switch (op) {
        case '*': left = Number(left) * Number(right);  break;
        case '/': left = Number(right) !== 0 ? Number(left) / Number(right) : '#DIV/0!'; break;
        case '%': left = Number(left) % Number(right);  break;
        case '^': left = Math.pow(Number(left), Number(right)); break;
      }
    }
    return left;
  }

  private parseUnary(): unknown {
    if (this.peek().type === 'OP' && this.peek().value === '-') {
      this.consume();
      return -Number(this.parseAtom());
    }
    if (this.peek().type === 'OP' && this.peek().value === '+') {
      this.consume();
      return this.parseAtom();
    }
    return this.parseAtom();
  }

  private parseAtom(): unknown {
    const t = this.peek();

    if (t.type === 'NUMBER') { this.consume(); return t.value; }
    if (t.type === 'STRING') { this.consume(); return t.value; }

    if (t.type === 'COL_REF') {
      this.consume();
      const colName = String(t.value);
      return colName in this.ctx ? this.ctx[colName] : null;
    }

    if (t.type === 'IDENT') {
      this.consume();
      const name = String(t.value);

      // Function call
      if (this.peek().type === 'LPAREN') {
        this.consume(); // eat (
        const args: unknown[] = [];
        while (this.peek().type !== 'RPAREN' && this.peek().type !== 'EOF') {
          args.push(this.parseExpr());
          if (this.peek().type === 'COMMA') this.consume();
        }
        this.expect('RPAREN');
        const fn = BUILTINS[name];
        if (!fn) throw new Error(`Unknown function: ${name}`);
        return fn(...args);
      }

      // Bare TRUE / FALSE / PI
      if (name === 'TRUE')  return true;
      if (name === 'FALSE') return false;
      if (name === 'PI')    return Math.PI;

      // Try as context column name
      if (name in this.ctx) return this.ctx[name];
      return null;
    }

    if (t.type === 'LPAREN') {
      this.consume();
      const val = this.parseExpr();
      this.expect('RPAREN');
      return val;
    }

    // Unknown — skip it
    this.consume();
    return null;
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────
export function evaluateFormula(formula: string, ctx: FormulaContext = {}): unknown {
  if (!formula.startsWith('=')) return formula;

  const expression = formula.slice(1).trim();
  if (!expression) return null;

  try {
    const tokens = tokenize(expression);
    const parser = new FormulaParser(tokens, ctx);
    return parser.parse();
  } catch (err) {
    return `#ERROR: ${(err as Error).message}`;
  }
}

export function isFormula(value: unknown): boolean {
  return typeof value === 'string' && value.startsWith('=');
}

export function resolveCell(value: unknown, ctx: FormulaContext): unknown {
  if (isFormula(value)) return evaluateFormula(String(value), ctx);
  return value;
}
