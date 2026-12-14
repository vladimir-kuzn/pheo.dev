import ts from 'typescript';

import { scriptJson } from './script-json.ts';

// Inspect the emitted tree after type erasure and CommonJS lowering. Static
// dependencies, re-exports and dynamic imports all introduce require here.
function checkDependencies(node: ts.Node): void {
  if (
    (ts.isIdentifier(node) && node.text === 'require') ||
    node.kind === ts.SyntaxKind.ImportKeyword ||
    (ts.isMetaProperty(node) && node.keywordToken === ts.SyntaxKind.ImportKeyword)
  )
    throw new Error('Inline browser module cannot import runtime dependencies or use import.meta');
  ts.forEachChild(node, checkDependencies);
}

// Compile only our import-free browser entry modules at build time. The
// compiler itself never reaches dist. Type-only imports are erased; runtime
// imports are rejected. The wrapper has no eval, dynamic imports or globals.
export function inlineModule(source: string, entry: string, config: unknown): string {
  if (!/^[A-Za-z_$][\w$]*$/.test(entry)) throw new Error('Invalid inline entry name');
  const result = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      removeComments: true,
      isolatedModules: true,
    },
    reportDiagnostics: true,
    transformers: {
      after: [
        () => (file) => {
          checkDependencies(file);
          return file;
        },
      ],
    },
  });
  const error = result.diagnostics?.find(
    (diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error,
  );
  if (error) throw new Error(ts.flattenDiagnosticMessageText(error.messageText, '\n'));
  const output =
    '(()=>{const exports={};\n' +
    result.outputText +
    '\nexports.' +
    entry +
    '(' +
    scriptJson(config) +
    ');\n})();';
  if (/<\/script/i.test(output)) throw new Error('Unsafe script closing tag');
  return output;
}
