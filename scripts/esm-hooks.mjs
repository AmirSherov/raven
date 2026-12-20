// Node module hooks so the extensionless ESM imports used by the generators (and src/data) resolve
// without a bundler: `import x from './rng'` -> './rng.js'.
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (err) {
    if ((specifier.startsWith('.') || specifier.startsWith('/')) && !/\.[cm]?js$/.test(specifier)) {
      return next(`${specifier}.js`, context);
    }
    throw err;
  }
}
