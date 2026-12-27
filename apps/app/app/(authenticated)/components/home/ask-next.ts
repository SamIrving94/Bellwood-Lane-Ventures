/**
 * Hands a question to Ask Kept on Home, from anywhere in the app. It travels
 * in this tab's own storage, never in the web address: a question can hold a
 * seller's name, and addresses end up in logs.
 */

const KEY = 'kept.ask.next';
export const ASK_EVENT = 'kept:ask';

export function askNext(question: string): void {
  try {
    sessionStorage.setItem(KEY, question);
  } catch {
    // Storage is off: Home opens, and the person types it again.
  }
  // Home may already be open: changing nothing would leave it waiting.
  window.dispatchEvent(new Event(ASK_EVENT));
}

/** The question waiting to be asked. Reading it takes it away. */
export function takeAskNext(): string | null {
  try {
    const question = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return question;
  } catch {
    return null;
  }
}
