import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

export const metadata: Metadata = { title: 'Not found — Kept' };

/**
 * An address that is no page at all. Without this it falls to the bare
 * "not found" outside the signed-in area, with no menu and no way back.
 */
export default function Missing() {
  notFound();
}
