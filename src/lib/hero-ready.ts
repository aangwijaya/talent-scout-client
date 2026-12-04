export const HERO_MOUNTED = 'data-hero-mounted';
export const HERO_FALLBACK_MS = 2500;

type Later = (run: () => void, ms: number) => unknown;
type Root = Pick<Element, 'hasAttribute'> & { classList: Pick<DOMTokenList, 'add' | 'remove'> };

export function startHeroFallback(_root: Root, _later: Later) {}

export function markHeroMounted(_root: Pick<Element, 'setAttribute'>) {}
