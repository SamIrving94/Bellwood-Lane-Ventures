/** How every menu that drops from a button looks. */
export const MENU = 'min-w-[min(13rem,80vw)] rounded-xl p-1.5 shadow-lg';
export const MENU_ITEM = 'min-h-10 gap-3 rounded-lg px-3 text-base';

/**
 * For its `onCloseAutoFocus`: the keyboard goes back to the button, unless
 * what was picked has opened something that took it. Left to itself, the menu
 * also scrolls the page to its button, which is in sight already.
 */
export function backToButton(e: Event) {
  e.preventDefault();
  if (document.activeElement === document.body) {
    const button = (e.target as Element).getAttribute('aria-labelledby');
    document.getElementById(button ?? '')?.focus({ preventScroll: true });
  }
}
