// `src/app.html` inlines the same logic as `startHeroFallback` (it runs before any bundle loads);
// hero-ready.test.ts runs both, so keep them in step.

/** Set on `<html>` by the landing hero once it has mounted. */
export const HERO_MOUNTED = 'data-hero-mounted';
/** How long the hero has to mount before its server-rendered frame is shown anyway. */
export const HERO_FALLBACK_MS = 2500;

type Later = (run: () => void, ms: number) => unknown;
type Root = Pick<Element, 'hasAttribute'> & { classList: Pick<DOMTokenList, 'add' | 'remove'> };

export function startHeroFallback(root: Root, later: Later) {
	root.classList.add('js');
	later(() => {
		if (!root.hasAttribute(HERO_MOUNTED)) root.classList.remove('js');
	}, HERO_FALLBACK_MS);
}

export function markHeroMounted(root: Pick<Element, 'setAttribute'>) {
	root.setAttribute(HERO_MOUNTED, '');
}
