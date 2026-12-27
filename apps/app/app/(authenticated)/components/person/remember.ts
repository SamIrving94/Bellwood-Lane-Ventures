'use client';

/**
 * Who was just tapped, so their page can say their name the moment it opens
 * and not only once it has loaded. In memory only: gone with the tab.
 */

export type Known = {
  name: string;
  /** The line under it. Undefined when the row that was tapped had none. */
  under?: string | null;
};

const known = new Map<string, Known>();

export const remember = (dealId: string, { name, under }: Known): void => {
  known.set(dealId, { name, under: under ?? known.get(dealId)?.under });
};

export const recall = (dealId: string): Known | null =>
  known.get(dealId) ?? null;
