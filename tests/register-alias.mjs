import { register } from 'node:module';
import { pathToFileURL } from 'node:url';

// Ensure Supabase client initializes with the test stub during Node test runs.
process.env.EXPO_PUBLIC_SUPABASE_URL ||= 'https://test-mock.supabase.co';
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||= 'test-publishable-key';

const reactNativeStub = `
export const AppState = { addEventListener: () => ({ remove: () => {} }) };
export const Platform = { OS: 'web' };
`;

const asyncStorageStub = `
const store = (globalThis.__TEST_ASYNC_STORAGE__ ??= new Map());
export default {
  getItem: async (k) => (store.has(k) ? store.get(k) : null),
  setItem: async (k, v) => { store.set(k, String(v)); },
  removeItem: async (k) => { store.delete(k); },
  clear: async () => { store.clear(); },
};
`;

const expoConstantsStub = `
export default {
  expoConfig: {
    extra: {
      mapsConfigured: { android: false, ios: false },
    },
  },
};
`;

const supabaseStub = `
export function createClient() {
  const impl = () => globalThis.__TEST_SUPABASE_MOCK__ ?? {};
  return {
    auth: {
      startAutoRefresh: () => {},
      stopAutoRefresh: () => {},
      getSession: async () => {
        const fn = impl().getSession;
        return fn ? fn() : { data: { session: null } };
      },
    },
    functions: {
      invoke: async (name, options) => {
        const fn = impl().invoke;
        return fn ? fn(name, options) : { data: null, error: new Error('mock edge unavailable') };
      },
    },
    rpc: async (name, params) => {
      const fn = impl().rpc;
      return fn ? fn(name, params) : { data: [], error: null };
    },
    from: (table) => {
      const fn = impl().from;
      if (fn) return fn(table);
      const chain = {
        select: () => chain,
        eq: () => chain,
        in: () => chain,
        gte: () => chain,
        order: () => chain,
        limit: () => chain,
        returns: async () => ({ data: [], error: null }),
        upsert: () => chain,
        single: async () => ({ data: null, error: null }),
        update: () => chain,
        delete: () => chain,
        insert: () => Promise.resolve({ error: null }),
      };
      return chain;
    },
  };
}
`;

const STUBS = {
  'react-native': reactNativeStub,
  '@react-native-async-storage/async-storage': asyncStorageStub,
  'expo-constants': expoConstantsStub,
  '@supabase/supabase-js': supabaseStub,
};

const loaderSource = `
const stubs = ${JSON.stringify(STUBS)};

export async function resolve(specifier, context, nextResolve) {
  if (Object.prototype.hasOwnProperty.call(stubs, specifier)) {
    return { shortCircuit: true, url: 'breathesafe-test://' + encodeURIComponent(specifier) };
  }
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

export async function load(url, context, nextLoad) {
  if (url.startsWith('breathesafe-test://')) {
    const key = decodeURIComponent(url.slice('breathesafe-test://'.length));
    return { shortCircuit: true, format: 'module', source: stubs[key] };
  }
  return nextLoad(url, context);
}
`;

register(`data:text/javascript;charset=utf-8,${encodeURIComponent(loaderSource)}`, pathToFileURL('./'));
