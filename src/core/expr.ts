// ─── 表达式引擎 ────────────────────────────────────────────────────────────────
// JS-like 表达式语法，嵌入在工具参数的 ${} 模板中。
// 完全沙盒化：无 eval，无 Function()，纯解析器 + 解释器。
//
// 语法（类似 JS 表达式子集）：
//   ${results.path}            属性访问
//   ${results[0]}              数组索引
//   ${results[0].name}         链式访问
//   ${a + b}, ${a * b}         算术运算符: + - * / %
//   ${a > 0.5}, ${a && b}      比较/逻辑运算符
//   ${ok ? yes : no}           三元
//   ${arr.first()}             内置方法: first, last, take(n), skip(n),
//   ${arr.join(", ")}           slice(s,e), pluck(f), where(f,op,v),
//                               includes(v|f,v), join(sep), concat(arr),
//                               compact(), uniqueBy(f), sortBy(f,dir),
//                               flat(), groupBy(f), keys(), values(),
//                               sum(f), avg(f), min(f), max(f),
//                               replace(pat,repl), split(sep), trim(),
//                               toLowerCase(), toUpperCase(), format(...)
//                               round(n?), floor(), ceil(), toFixed(n)
//   ${"literal"}               字符串字面量
//
// 模板: "path/${name}/index"   → 混合字面量和表达式的字符串

// ── Token 类型 ────────────────────────────────────────────────────────────────

type TokKind =
  | "ident" | "number" | "string" | "true" | "false" | "null"
  | "dot" | "lparen" | "rparen" | "lbracket" | "rbracket" | "comma"
  | "plus" | "minus" | "star" | "slash" | "percent" | "bang"
  | "eqeq" | "noteq" | "gt" | "gte" | "lt" | "lte"
  | "andand" | "oror"
  | "question" | "colon"
  | "eof";

interface Tok {
  kind: TokKind;
  lexeme: string;
  value?: unknown;
  pos: number;
}

// ── AST 节点 ──────────────────────────────────────────────────────────────────

type ExprNode =
  | { kind: "literal"; value: unknown }
  | { kind: "ident"; name: string }
  | { kind: "member"; obj: ExprNode; prop: string; opt: boolean }
  | { kind: "index"; obj: ExprNode; idx: ExprNode }
  | { kind: "call"; obj: ExprNode; method: string; args: ExprNode[] }
  | { kind: "unary"; op: string; arg: ExprNode }
  | { kind: "binary"; op: string; left: ExprNode; right: ExprNode }
  | { kind: "ternary"; cond: ExprNode; then: ExprNode; else_: ExprNode };

// ── 词法分析 ──────────────────────────────────────────────────────────────────

const KEYWORDS: Record<string, TokKind> = { true: "true", false: "false", null: "null" };

function tokenize(src: string): Tok[] {
  const toks: Tok[] = [];
  let i = 0;

  while (i < src.length) {
    const ch = src[i];

    // 空白
    if (/\s/.test(ch)) { i++; continue; }

    // 数字
    if (/\d/.test(ch) || (ch === "." && i + 1 < src.length && /\d/.test(src[i + 1]))) {
      const start = i;
      while (i < src.length && /[\d.]/.test(src[i])) i++;
      toks.push({ kind: "number", lexeme: src.slice(start, i), value: parseFloat(src.slice(start, i)), pos: start });
      continue;
    }

    // 字符串
    if (ch === '"' || ch === "'") {
      const quote = ch;
      const start = i;
      i++; let s = "";
      while (i < src.length && src[i] !== quote) {
        if (src[i] === "\\" && i + 1 < src.length) { i++; s += src[i]; }
        else s += src[i];
        i++;
      }
      if (i < src.length) i++; // closing quote
      toks.push({ kind: "string", lexeme: src.slice(start, i), value: s, pos: start });
      continue;
    }

    // 标识符
    if (/[a-zA-Z_$]/.test(ch)) {
      const start = i;
      while (i < src.length && /[\w$]/.test(src[i])) i++;
      const name = src.slice(start, i);
      const kw = KEYWORDS[name];
      toks.push(kw ? { kind: kw, lexeme: name, value: name === "true" ? true : name === "false" ? false : null, pos: start }
                   : { kind: "ident", lexeme: name, pos: start });
      continue;
    }

    // 单字符 / 双字符运算符
    const two = src.slice(i, i + 2);
    if (two === "==") { toks.push({ kind: "eqeq", lexeme: "==", pos: i }); i += 2; continue; }
    if (two === "!=") { toks.push({ kind: "noteq", lexeme: "!=", pos: i }); i += 2; continue; }
    if (two === ">=") { toks.push({ kind: "gte", lexeme: ">=", pos: i }); i += 2; continue; }
    if (two === "<=") { toks.push({ kind: "lte", lexeme: "<=", pos: i }); i += 2; continue; }
    if (two === "&&") { toks.push({ kind: "andand", lexeme: "&&", pos: i }); i += 2; continue; }
    if (two === "||") { toks.push({ kind: "oror", lexeme: "||", pos: i }); i += 2; continue; }

    switch (ch) {
      case ".": toks.push({ kind: "dot", lexeme: ".", pos: i }); i++; break;
      case "(": toks.push({ kind: "lparen", lexeme: "(", pos: i }); i++; break;
      case ")": toks.push({ kind: "rparen", lexeme: ")", pos: i }); i++; break;
      case "[": toks.push({ kind: "lbracket", lexeme: "[", pos: i }); i++; break;
      case "]": toks.push({ kind: "rbracket", lexeme: "]", pos: i }); i++; break;
      case ",": toks.push({ kind: "comma", lexeme: ",", pos: i }); i++; break;
      case "+": toks.push({ kind: "plus", lexeme: "+", pos: i }); i++; break;
      case "-": toks.push({ kind: "minus", lexeme: "-", pos: i }); i++; break;
      case "*": toks.push({ kind: "star", lexeme: "*", pos: i }); i++; break;
      case "/": toks.push({ kind: "slash", lexeme: "/", pos: i }); i++; break;
      case "%": toks.push({ kind: "percent", lexeme: "%", pos: i }); i++; break;
      case "!": toks.push({ kind: "bang", lexeme: "!", pos: i }); i++; break;
      case ">": toks.push({ kind: "gt", lexeme: ">", pos: i }); i++; break;
      case "<": toks.push({ kind: "lt", lexeme: "<", pos: i }); i++; break;
      case "?": toks.push({ kind: "question", lexeme: "?", pos: i }); i++; break;
      case ":": toks.push({ kind: "colon", lexeme: ":", pos: i }); i++; break;
      default:
        throw new ExprError(`Unexpected character '${ch}'`, i);
    }
  }

  toks.push({ kind: "eof", lexeme: "", pos: src.length });
  return toks;
}

// ── 语法分析（递归下降）─────────────────────────────────────────────────────────

class ExprError extends Error {
  constructor(msg: string, public pos: number) {
    super(`表达式错误 @${pos}: ${msg}`);
  }
}

class Parser {
  private i = 0;
  constructor(private toks: Tok[]) {}

  private peek(): Tok { return this.toks[this.i]; }
  private advance(): Tok { return this.toks[this.i++]; }
  private expect(kind: TokKind): Tok {
    const t = this.advance();
    if (t.kind !== kind) throw new ExprError(`期望 ${kind}，实际 ${t.kind}("${t.lexeme}")`, t.pos);
    return t;
  }

  // expr → ternary
  expr(): ExprNode { return this.ternary(); }

  // ternary → logic ("?" expr ":" expr)?
  private ternary(): ExprNode {
    let node = this.logic();
    if (this.peek().kind === "question") {
      this.advance();
      const then = this.expr();
      this.expect("colon");
      const else_ = this.expr();
      node = { kind: "ternary", cond: node, then, else_ };
    }
    return node;
  }

  // logic → comparison (("&&" | "||") comparison)*
  private logic(): ExprNode {
    let node = this.comparison();
    while (this.peek().kind === "andand" || this.peek().kind === "oror") {
      const op = this.advance().lexeme;
      node = { kind: "binary", op, left: node, right: this.comparison() };
    }
    return node;
  }

  // comparison → additive (("=="|"!="|">"|">="|"<"|"<=") additive)?
  private comparison(): ExprNode {
    let node = this.additive();
    const opKinds: TokKind[] = ["eqeq", "noteq", "gt", "gte", "lt", "lte"];
    if (opKinds.includes(this.peek().kind)) {
      const op = this.advance().lexeme;
      node = { kind: "binary", op, left: node, right: this.additive() };
    }
    return node;
  }

  // additive → multiplicative (("+" | "-") multiplicative)*
  private additive(): ExprNode {
    let node = this.multiplicative();
    while (this.peek().kind === "plus" || this.peek().kind === "minus") {
      const op = this.advance().lexeme;
      node = { kind: "binary", op, left: node, right: this.multiplicative() };
    }
    return node;
  }

  // multiplicative → unary (("*" | "/" | "%") unary)*
  private multiplicative(): ExprNode {
    let node = this.unary();
    while (this.peek().kind === "star" || this.peek().kind === "slash" || this.peek().kind === "percent") {
      const op = this.advance().lexeme;
      node = { kind: "binary", op, left: node, right: this.unary() };
    }
    return node;
  }

  // unary → ("!" | "-")? member
  private unary(): ExprNode {
    if (this.peek().kind === "bang" || this.peek().kind === "minus") {
      const op = this.advance().lexeme;
      return { kind: "unary", op, arg: this.member() };
    }
    return this.member();
  }

  // member → primary ("." IDENT ("(" args? ")")? | "[" expr "]")*
  private member(): ExprNode {
    let node = this.primary();
    while (true) {
      if (this.peek().kind === "dot") {
        this.advance();
        const prop = this.expect("ident");
        // 方法调用: .method(args)
        if (this.peek().kind === "lparen") {
          this.advance();
          const args = this.peek().kind === "rparen" ? [] : this.args();
          this.expect("rparen");
          node = { kind: "call", obj: node, method: prop.lexeme, args };
        } else {
          node = { kind: "member", obj: node, prop: prop.lexeme, opt: false };
        }
      } else if (this.peek().kind === "lbracket") {
        this.advance();
        const idx = this.expr();
        this.expect("rbracket");
        node = { kind: "index", obj: node, idx };
      } else {
        break;
      }
    }
    return node;
  }

  // primary → IDENT | NUMBER | STRING | true | false | null | "(" expr ")"
  private primary(): ExprNode {
    const t = this.advance();
    switch (t.kind) {
      case "ident":  return { kind: "ident", name: t.lexeme };
      case "number":
      case "string":
      case "true":
      case "false":
      case "null":   return { kind: "literal", value: t.value };
      case "lparen": {
        const node = this.expr();
        this.expect("rparen");
        return node;
      }
      default:
        throw new ExprError(`意外的 token: "${t.lexeme}"`, t.pos);
    }
  }

  private args(): ExprNode[] {
    const args: ExprNode[] = [this.expr()];
    while (this.peek().kind === "comma") {
      this.advance();
      args.push(this.expr());
    }
    return args;
  }
}

// ── 解释器 ────────────────────────────────────────────────────────────────────

export interface EvalScope {
  /** 上一步结果（完整对象） */
  prev: unknown;
  /** 命名步骤结果 */
  named: Map<string, unknown>;
}

/** Extract numeric values from array items for aggregation */
function fieldValues(obj: unknown[], field?: string): number[] {
  const nums: number[] = [];
  for (const item of obj) {
    const v = field
      ? (item && typeof item === "object" ? (item as Record<string, unknown>)[field] : undefined)
      : item;
    if (typeof v === "number" && !isNaN(v)) nums.push(v);
  }
  return nums;
}

/** 内置方法实现 */
const METHODS: Record<string, (obj: unknown, args: unknown[]) => unknown> = {
  first(obj) { return Array.isArray(obj) ? obj[0] : undefined; },
  last(obj)  { return Array.isArray(obj) ? obj[obj.length - 1] : undefined; },
  take(obj, [n]) {
    if (!Array.isArray(obj)) return undefined;
    return obj.slice(0, Number(n));
  },
  skip(obj, [n]) {
    if (!Array.isArray(obj)) return undefined;
    return obj.slice(Number(n));
  },
  slice(obj, [start, end]) {
    if (!Array.isArray(obj)) return undefined;
    const a = Number(start);
    return end === undefined ? obj.slice(a) : obj.slice(a, Number(end));
  },
  pluck(obj, [field]) {
    if (!Array.isArray(obj)) return undefined;
    const f = String(field);
    return obj.map((item) => (item && typeof item === "object" ? (item as Record<string, unknown>)[f] : undefined));
  },
  where(obj, [field, op, val]) {
    if (!Array.isArray(obj)) return undefined;
    const f = String(field);
    return obj.filter((item) => {
      const v = item && typeof item === "object" ? (item as Record<string, unknown>)[f] : undefined;
      return compare(v, String(op), val);
    });
  },
  includes(obj, args) {
    if (!Array.isArray(obj)) return false;
    if (args.length === 1) return obj.includes(args[0]);
    const f = String(args[0]);
    return obj.some((item) => {
      const v = item && typeof item === "object" ? (item as Record<string, unknown>)[f] : undefined;
      return v === args[1];
    });
  },
  join(obj, [sep]) {
    if (!Array.isArray(obj)) return String(obj);
    return obj.map(String).join(sep !== undefined ? String(sep) : ",");
  },
  length(obj) { return Array.isArray(obj) ? obj.length : typeof obj === "string" ? obj.length : undefined; },
  concat(obj, args) {
    const left = Array.isArray(obj) ? obj : [];
    const right = args.flatMap((arg) => Array.isArray(arg) ? arg : [arg]);
    return left.concat(right);
  },
  compact(obj) {
    if (!Array.isArray(obj)) return undefined;
    return obj.filter((item) => item !== null && item !== undefined);
  },
  uniqueBy(obj, [field]) {
    if (!Array.isArray(obj)) return undefined;
    const seen = new Set<unknown>();
    const f = String(field);
    return obj.filter((item) => {
      const key = item && typeof item === "object"
        ? (item as Record<string, unknown>)[f]
        : item;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  },
  sortBy(obj, [field, direction]) {
    if (!Array.isArray(obj)) return undefined;
    const f = String(field);
    const multiplier = String(direction ?? "asc").toLowerCase() === "desc" ? -1 : 1;
    return [...obj].sort((left, right) => {
      const leftValue = left && typeof left === "object"
        ? (left as Record<string, unknown>)[f]
        : left;
      const rightValue = right && typeof right === "object"
        ? (right as Record<string, unknown>)[f]
        : right;
      return compareSortValues(leftValue, rightValue) * multiplier;
    });
  },
  flat(obj) {
    if (!Array.isArray(obj)) return undefined;
    return obj.flat(1);
  },
  groupBy(obj, [field]) {
    if (!Array.isArray(obj)) return undefined;
    const f = String(field);
    const groups: Record<string, unknown[]> = {};
    for (const item of obj) {
      const key = item && typeof item === "object"
        ? String((item as Record<string, unknown>)[f] ?? "")
        : String(item);
      (groups[key] ??= []).push(item);
    }
    return groups;
  },
  keys(obj) {
    if (obj === null || obj === undefined) return [];
    return Object.keys(obj as object);
  },
  values(obj) {
    if (obj === null || obj === undefined) return [];
    return Object.values(obj as object);
  },
  // ── 聚合方法 ──────────────────────────────────────────────────────────
  sum(obj, [field]) {
    if (!Array.isArray(obj)) return undefined;
    const nums = fieldValues(obj, field ? String(field) : undefined);
    return nums.reduce((a, b) => a + b, 0);
  },
  avg(obj, [field]) {
    if (!Array.isArray(obj)) return undefined;
    const nums = fieldValues(obj, field ? String(field) : undefined);
    return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
  },
  min(obj, [field]) {
    if (!Array.isArray(obj)) return undefined;
    const nums = fieldValues(obj, field ? String(field) : undefined);
    return nums.length ? Math.min(...nums) : null;
  },
  max(obj, [field]) {
    if (!Array.isArray(obj)) return undefined;
    const nums = fieldValues(obj, field ? String(field) : undefined);
    return nums.length ? Math.max(...nums) : null;
  },
  // ── 字符串方法 ──────────────────────────────────────────────────────────
  replace(obj, [pat, repl]) {
    if (typeof obj !== "string") return obj;
    try {
      return obj.replace(new RegExp(String(pat), "g"), String(repl ?? ""));
    } catch {
      return obj.replace(String(pat), String(repl ?? ""));
    }
  },
  split(obj, [sep]) {
    if (typeof obj !== "string") return [];
    return obj.split(String(sep ?? ","));
  },
  trim(obj) {
    return typeof obj === "string" ? obj.trim() : obj;
  },
  toLowerCase(obj) { return typeof obj === "string" ? obj.toLowerCase() : obj; },
  toUpperCase(obj) { return typeof obj === "string" ? obj.toUpperCase() : obj; },
  format(obj, args) {
    if (typeof obj !== "string") return obj;
    return obj.replace(/\{(\d+)\}/g, (_, idx) => String(args[Number(idx)] ?? ""));
  },
  // ── 数学方法 ──────────────────────────────────────────────────────────
  round(obj, [n]) {
    if (typeof obj !== "number") return obj;
    const decimals = n !== undefined ? Math.round(Number(n)) : 0;
    const factor = 10 ** decimals;
    return Math.round(obj * factor) / factor;
  },
  floor(obj) { return typeof obj === "number" ? Math.floor(obj) : obj; },
  ceil(obj)  { return typeof obj === "number" ? Math.ceil(obj) : obj; },
  toFixed(obj, [n]) {
    return typeof obj === "number" ? obj.toFixed(Math.round(Number(n ?? 0))) : String(obj);
  },
  abs(obj) { return typeof obj === "number" ? Math.abs(obj) : obj; },
};

function compareSortValues(left: unknown, right: unknown): number {
  if (left === right) return 0;
  if (left === null || left === undefined) return 1;
  if (right === null || right === undefined) return -1;
  if (typeof left === "number" && typeof right === "number") return left - right;
  return String(left).localeCompare(String(right));
}

function compare(a: unknown, op: string, b: unknown): boolean {
  switch (op) {
    case "==": return a == b;
    case "!=": return a != b;
    case ">":  return Number(a) > Number(b);
    case ">=": return Number(a) >= Number(b);
    case "<":  return Number(a) < Number(b);
    case "<=": return Number(a) <= Number(b);
    default: return false;
  }
}

function isTruthy(v: unknown): boolean {
  if (v === null || v === undefined) return false;
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (typeof v === "string") return v.length > 0;
  return true;
}

export class EvalError extends Error {
  constructor(msg: string, public source: string, public pos: number) {
    super(`表达式求值: ${msg}\n  ${source}\n  ${" ".repeat(pos)}^`);
  }
}

export function evaluate(ast: ExprNode, scope: EvalScope): unknown {
  switch (ast.kind) {
    case "literal":
      return ast.value;

    case "ident": {
      if (ast.name === "prev") return scope.prev;
      if (scope.named.has(ast.name)) return scope.named.get(ast.name);
      return undefined;
    }

    case "member": {
      const obj = evaluate(ast.obj, scope);
      if (obj == null) return ast.opt ? undefined : obj;
      if (typeof obj === "object") return (obj as Record<string, unknown>)[ast.prop];
      return undefined;
    }

    case "index": {
      const obj = evaluate(ast.obj, scope);
      const idx = evaluate(ast.idx, scope);
      if (Array.isArray(obj) && typeof idx === "number") return obj[idx];
      if (obj && typeof obj === "object" && typeof idx === "string") return (obj as Record<string, unknown>)[idx];
      return undefined;
    }

    case "call": {
      const obj = evaluate(ast.obj, scope);
      const fn = METHODS[ast.method];
      if (!fn) throw new EvalError(`未知方法 ".${ast.method}()"`, "", 0);
      const args = ast.args.map((a) => evaluate(a, scope));
      return fn(obj, args);
    }

    case "unary": {
      const arg = evaluate(ast.arg, scope);
      switch (ast.op) {
        case "!": return !isTruthy(arg);
        case "-": return -Number(arg);
        default: return undefined;
      }
    }

    case "binary": {
      const left = evaluate(ast.left, scope);
      const right = evaluate(ast.right, scope);
      switch (ast.op) {
        case "+":  return (Number(left) || 0) + (Number(right) || 0);
        case "-":  return (Number(left) || 0) - (Number(right) || 0);
        case "*":  return (Number(left) || 0) * (Number(right) || 0);
        case "/":  return (Number(left) || 0) / (Number(right) || 0);
        case "%":  return (Number(left) || 0) % (Number(right) || 0);
        case "==": return left == right;
        case "!=": return left != right;
        case ">":  return Number(left) > Number(right);
        case ">=": return Number(left) >= Number(right);
        case "<":  return Number(left) < Number(right);
        case "<=": return Number(left) <= Number(right);
        case "&&": return isTruthy(left) ? right : left;
        case "||": return isTruthy(left) ? left : right;
        default: return undefined;
      }
    }

    case "ternary":
      return isTruthy(evaluate(ast.cond, scope))
        ? evaluate(ast.then, scope)
        : evaluate(ast.else_, scope);
  }
}

// ── 公共 API ──────────────────────────────────────────────────────────────────

/** 解析并求值单个表达式 */
export function evalExpr(src: string, scope: EvalScope): unknown {
  const toks = tokenize(src);
  const parser = new Parser(toks);
  const ast = parser.expr();
  if (parser["peek"]().kind !== "eof") {
    throw new ExprError(`表达式结束后多余的 token: "${parser["peek"]().lexeme}"`, parser["peek"]().pos);
  }
  return evaluate(ast, scope);
}

/** 解析并求值模板字符串: "path/${name}.html" → "path/foo.html" */
export function evalTemplate(tmpl: string, scope: EvalScope): string {
  return String(evalTemplateValue(tmpl, scope, { stringify: true }));
}

/** 解析并求值模板值。单个 ${expr} 会保留表达式的原始类型。 */
export function evalTemplateValue(
  tmpl: string,
  scope: EvalScope,
  options: { stringify?: boolean } = {}
): unknown {
  const single = parseSingleTemplate(tmpl);
  if (single !== null && !options.stringify) {
    return evalExpr(single, scope);
  }

  let result = "";
  let i = 0;

  while (i < tmpl.length) {
    const dollar = tmpl.indexOf("$", i);
    if (dollar === -1) { result += tmpl.slice(i); break; }

    result += tmpl.slice(i, dollar);

    if (tmpl[dollar + 1] === "{") {
      // ${expr}
      const close = tmpl.indexOf("}", dollar + 2);
      if (close === -1) { result += "${"; i = dollar + 2; continue; }
      const exprSrc = tmpl.slice(dollar + 2, close);
      const val = evalExpr(exprSrc, scope);
      result += val === null || val === undefined ? "" : String(val);
      i = close + 1;
    } else {
      // 普通 $，继续
      result += "$";
      i = dollar + 1;
    }
  }

  return result;
}

function parseSingleTemplate(tmpl: string): string | null {
  const trimmed = tmpl.trim();
  if (!trimmed.startsWith("${") || !trimmed.endsWith("}")) return null;
  return trimmed.slice(2, -1);
}

/** 判断字符串是否包含 ${} 模板语法 */
export function isTemplate(s: string): boolean {
  return /\$\{.+?\}/.test(s);
}

// ── 语法校验（不执行） ──────────────────────────────────────────────────────

export interface ExprIssue {
  message: string;
  pos: number;
  snippet: string;
}

/** 仅解析单个表达式，不执行。返回 issue 或 null。 */
export function validateExpr(src: string): ExprIssue | null {
  try {
    const toks = tokenize(src);
    const parser = new Parser(toks);
    parser.expr();
    if (parser["peek"]().kind !== "eof") {
      throw new ExprError(
        `表达式结束后多余的 token: "${parser["peek"]().lexeme}"`,
        parser["peek"]().pos,
      );
    }
    return null;
  } catch (e) {
    if (e instanceof ExprError) {
      return { message: e.message, pos: e.pos, snippet: src };
    }
    return { message: `解析失败: ${(e as Error).message}`, pos: 0, snippet: src };
  }
}

/** 校验模板字符串中所有 ${expr}，返回所有问题列表。 */
export function validateTemplate(tmpl: string): ExprIssue[] {
  const issues: ExprIssue[] = [];
  const re = /\$\{([^}]+)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(tmpl)) !== null) {
    const expr = m[1];
    const offset = m.index + 2; // 跳过 ${
    const issue = validateExpr(expr);
    if (issue) {
      issues.push({ ...issue, pos: issue.pos + offset, snippet: expr });
    }
  }
  return issues;
}

/** 递归校验 params 对象中所有模板表达式 */
export function validateParams(
  params: Record<string, unknown>,
): Array<{ key: string; issues: ExprIssue[] }> {
  const result: Array<{ key: string; issues: ExprIssue[] }> = [];
  for (const [k, v] of Object.entries(params)) {
    if (typeof v === "string" && isTemplate(v)) {
      const found = validateTemplate(v);
      if (found.length > 0) result.push({ key: k, issues: found });
    }
  }
  return result;
}

/** 解析并求值一個值：如果是模板字符串則求值，否則原樣返回 */
export function resolveValue(value: unknown, scope: EvalScope): unknown {
  if (typeof value === "string" && isTemplate(value)) {
    return evalTemplateValue(value, scope);
  }
  if (Array.isArray(value)) return value.map((v) => resolveValue(v, scope));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = resolveValue(v, scope);
    }
    return out;
  }
  return value;
}
