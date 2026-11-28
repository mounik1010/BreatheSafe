import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

const loaderSource = `
export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('@/')) {
    const base = new URL('../src/' + specifier.slice(2), ${JSON.stringify(import.meta.url)});
    const withExt = specifier.endsWith('.ts') ? base.href : base.href + '.ts';
    return nextResolve(withExt, context);
  }
  if ((specifier.startsWith('./') || specifier.startsWith('../')) && !/\\.[a-z0-9]+$/i.test(specifier)) {
    try {
      return await nextResolve(specifier + '.ts', context);
    } catch {
      return nextResolve(specifier, context);
    }
  }
  return nextResolve(specifier, context);
}
`;

register(`data:text/javascript;charset=utf-8,${encodeURIComponent(loaderSource)}`, pathToFileURL('./'));
