// Check A3 of the quality standard: no unused source files and no unused exports.
// Uses the TypeScript compiler already in the project, so nothing is installed.
// An export counts as used when another file imports it, or when src/index.ts (the public library) re-exports it.
//   node scripts/check-unused.mjs
import ts from "typescript";
import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? (e.name === "fixtures" || e.name === "runs" ? [] : walk(join(d, e.name))) : e.name.endsWith(".ts") ? [resolve(d, e.name)] : []);
const options = { ...ts.parseJsonConfigFileContent(ts.readConfigFile("tsconfig.check.json", ts.sys.readFile).config, ts.sys, ".").options, noEmit: true };
const roots = ["src", "tests", "examples", "evals"].flatMap(walk);
const program = ts.createProgram(roots, options);
const checker = program.getTypeChecker();
const src = resolve("src") + "/";
const real = (s) => (s && s.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(s) : s);
const usedBy = new Map(); // symbol -> set of files using it
const importedFiles = new Set();
const mark = (sym, file) => { const r = real(sym); if (!r) return; if (!usedBy.has(r)) usedBy.set(r, new Set()); usedBy.get(r).add(file); };

for (const sf of program.getSourceFiles()) {
  if (sf.isDeclarationFile || !roots.includes(resolve(sf.fileName))) continue;
  const file = resolve(sf.fileName);
  const visit = (n) => {
    if ((ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) && n.moduleSpecifier) {
      const mod = checker.getSymbolAtLocation(n.moduleSpecifier);
      if (mod?.valueDeclaration) importedFiles.add(resolve(mod.valueDeclaration.getSourceFile().fileName));
      if (ts.isExportDeclaration(n) && !n.exportClause && mod) for (const e of checker.getExportsOfModule(mod)) mark(e, file);
    }
    if (ts.isCallExpression(n) && n.expression.kind === ts.SyntaxKind.ImportKeyword && ts.isStringLiteralLike(n.arguments[0])) {
      const mod = checker.getSymbolAtLocation(n.arguments[0]);
      if (mod?.valueDeclaration) { importedFiles.add(resolve(mod.valueDeclaration.getSourceFile().fileName)); for (const e of checker.getExportsOfModule(mod)) mark(e, file); }
    }
    if (ts.isIdentifier(n)) { const s = checker.getSymbolAtLocation(n); if (s) mark(s, file); }
    ts.forEachChild(n, visit);
  };
  visit(sf);
}

// Entry points: run directly, so nothing imports them.
const ENTRY = new Set(["src/index.ts", "src/cli.ts"].map((f) => resolve(f)));
const problems = [];
for (const sf of program.getSourceFiles()) {
  const file = resolve(sf.fileName);
  if (!file.startsWith(src) || sf.isDeclarationFile) continue;
  if (!ENTRY.has(file) && !importedFiles.has(file)) problems.push(`unused file: ${file.slice(src.length - 4)}`);
  if (file === resolve("src/index.ts")) continue;
  const mod = checker.getSymbolAtLocation(sf);
  if (!mod) continue;
  for (const e of checker.getExportsOfModule(mod)) {
    const users = [...(usedBy.get(real(e)) ?? [])].filter((f) => f !== file);
    if (!users.length) problems.push(`unused export: ${file.slice(src.length - 4)}: ${e.name}`);
  }
}
for (const p of problems.sort()) console.log(p);
console.log(`${program.getSourceFiles().filter((f) => resolve(f.fileName).startsWith(src)).length} source files checked; ${problems.length} unused.`);
process.exit(problems.length ? 1 : 0);
