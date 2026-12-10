import ts from 'typescript';

function scriptJson(value: unknown): string {
  const json = JSON.stringify(value);
  if (json === undefined) throw new Error('Inline script configuration must be JSON serializable');
  return json.replace(
    /[<>&\u2028\u2029]/g,
    (char) => '\\u' + char.charCodeAt(0).toString(16).padStart(4, '0'),
  );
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
  });
  const error = result.diagnostics?.find(
    (diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error,
  );
  if (error) throw new Error(ts.flattenDiagnosticMessageText(error.messageText, '\n'));
  if (/\brequire\s*\(|\bimport\s*\(/.test(result.outputText))
    throw new Error('Inline browser module cannot import runtime dependencies');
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
