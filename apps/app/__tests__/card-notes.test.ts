import { joinNotes, splitNotes } from '@/lib/card-notes';
import { describe, expect, it } from 'vitest';

const FORM = 'Empty since the spring.\n\nNeeds a new roof.';

describe('a card’s notes', () => {
  it('leaves out what the app wrote and what is on the form already', () => {
    const notes = splitNotes(
      `Enquiry via public_web.\n\nPossible duplicate: 2 open cards have this seller. Check and merge by hand.\n\n${FORM}`,
      [FORM]
    );
    expect(notes.ours).toBe(
      'Possible duplicate: 2 open cards have this seller. Check and merge by hand.'
    );
  });

  it('is empty when a card has nothing of its own', () => {
    expect(splitNotes(`Enquiry via public_web.\n\n${FORM}`, [FORM]).ours).toBe(
      ''
    );
    expect(splitNotes(null, []).ours).toBe('');
  });

  it('keeps the rest when somebody changes their own part', () => {
    const notes = splitNotes(`Enquiry via public_web.\n\n${FORM}`, [FORM]);
    const next = joinNotes(notes, 'Keys are with Joan.');
    expect(next).toBe(
      `Enquiry via public_web.\n\nKeys are with Joan.\n\n${FORM}`
    );
    expect(splitNotes(next, [FORM]).ours).toBe('Keys are with Joan.');
  });

  it('knows an agent’s line, which is shown as its own row', () => {
    const line =
      "Sent by an agent: Sarah Lee, Lee and Co, 01227 000000. The seller's own details are not known yet.";
    expect(splitNotes(`Enquiry via agent_portal.\n\n${line}`, []).ours).toBe(
      ''
    );
  });

  it('never hides a note it does not know', () => {
    expect(splitNotes('Rang twice.\n\nCall after 5.', ['other']).ours).toBe(
      'Rang twice.\n\nCall after 5.'
    );
  });
});
