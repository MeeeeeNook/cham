/** Vercel preview builds may share production DB. Require explicit opt-in there for new demo imports. */
export function allowDemoAddition(env: Record<string,string|undefined>, flag: 'SEED_DEMO_EXPANSION'|'SEED_DEMO_GUIDES'|'SEED_DEMO_COMMUNITY'|'SEED_DEMO_EDITORIAL_CORRECTIONS'|'SEED_DEMO_LEGACY_EDITORIAL_CORRECTIONS'|'SEED_DEMO_PRODUCT_SAFETY') {
  return env[flag] !== '0' && (env.VERCEL_ENV !== 'preview' || env[flag] === '1');
}
