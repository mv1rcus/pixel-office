// test/query-loader.mjs — hook de resolve que ignora o ?v=N de cache-busting
// nos imports relativos. O navegador usa `office.js?v=10`; o Node não
// resolve query string em arquivo, então o loader reescreve pra sem query.
export async function resolve(specifier, context, nextResolve) {
  const m = specifier.match(/^(\.{1,2}\/[^?]+)\?v=\d+$/);
  if (m) return nextResolve(m[1], context);
  return nextResolve(specifier, context);
}
