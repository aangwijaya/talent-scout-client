import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

// Cloudflare previews are public and inherit nothing from production, so wrangler.jsonc must name
// every variable of src/env.ts, and a preview must never call the real API.
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const { previews } = JSON.parse(read('../wrangler.jsonc')) as {
	previews?: { vars?: Record<string, string> };
};
const names = [...read('./env.ts').matchAll(/^\t([A-Z_]+): \{/gm)].map(([, name]) => name);

it('gives previews a value for every variable in src/env.ts', () => {
	expect(names).toContain('USE_MOCK');
	expect(Object.keys(previews?.vars ?? {}).sort()).toEqual([...names].sort());
});

it('keeps previews on mock data, away from the real API', () => {
	expect(previews?.vars?.USE_MOCK).toBe('true');
	expect(previews?.vars?.API_BASE_URL).toBe('http://localhost:8080');
});
