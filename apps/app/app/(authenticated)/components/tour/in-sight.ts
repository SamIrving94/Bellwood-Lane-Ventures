/**
 * The thing with this `data-tour` name that can be seen. A phone and a
 * computer each draw their own menu, and one of the two is always hidden.
 */
export function inSight(name: string): HTMLElement | null {
  const all = document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`);
  for (const thing of all) {
    const box = thing.getBoundingClientRect();
    const onScreen =
      box.width > 0 &&
      box.height > 0 &&
      box.right > 0 &&
      box.left < window.innerWidth;
    if (onScreen && !thing.closest('[inert]')) {
      return thing;
    }
  }
  return null;
}
