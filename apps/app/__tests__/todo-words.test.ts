import { describe, expect, it } from 'vitest';
import { todoText, todoTitle } from '../lib/todo-words';

/** Every string on the left is one a job really writes. */
describe('todoTitle', () => {
  it.each([
    [
      'SLA breach: 73 HAZEL GROVE stuck in "contacted" for 8 days',
      '73 Hazel Grove: 8 days in Talking',
    ],
    [
      'Approve offer on 27 Orchard Rise — £184,000 (margin 17.2%)',
      'Offer to approve: 27 Orchard Rise, £184,000',
    ],
    [
      'Approve outreach draft: Finch and Co (SE9)',
      'Email to Finch and Co, SE9',
    ],
    [
      'Approve LinkedIn topics for week of 2026-12-21 (5 angles)',
      'LinkedIn ideas for the week of 21 Dec',
    ],
    [
      'Email needs a deal: (no subject)',
      'Whose is this email? It has no subject',
    ],
    ['Vendor triage: wants_viewing · Jo Farley', 'Email to check: Jo Farley'],
    [
      'Cron "sms-first-text" has gone silent',
      'Stopped working: the first text to a new seller',
    ],
    [
      'Scouting degraded — 2 of 5 core sources down',
      'The scout could not read some of its sources',
    ],
    ['1 NEW lead to review (1 scored 70+)', '1 new home to look at'],
    ['12 leads — 4 NEW (2 scored 70+)', '4 new homes to look at'],
  ])('puts %s in plain words', (stored, plain) => {
    expect(todoTitle(stored)).toBe(plain);
  });

  it('leaves one it does not know, but not its long dash', () => {
    expect(todoTitle('Ring the council — about the drains')).toBe(
      'Ring the council, about the drains'
    );
  });
});

describe('todoText', () => {
  it('says how a valuation went without the jargon', () => {
    expect(
      todoText('Auto-valuation complete. Risk: 34/100. No pre-RICS flags.')
    ).toBe('The app has valued this home. Risk: 34 out of 100.');
    expect(
      todoText(
        'Auto-valuation complete. Risk: 61/100. Pre-RICS flags: damp, short lease Check this one by hand before the offer goes out (3 comps): The range is wide.'
      )
    ).toContain('it rests on 3 sold homes');
  });

  it('never shows the ids the app keeps for itself', () => {
    const text = todoText(
      'Scout cron found 3 leads scored ≥ 70 (2 STRONG). For each, draft a first-touch email. Top examples: cmabc123 | cmdef456.'
    );
    expect(text).toBe(
      'The scout found 3 homes worth writing to. Open each one to see who to contact.'
    );
  });

  it('says what the scout found', () => {
    expect(
      todoText(
        "All 9 leads from today's scout run are **new**. 3 STRONG, 5 scored 70+.\n\nOpen Pipeline → Leads to review each: invest / pass / refer."
      )
    ).toBe('9 homes, all new. 3 of them look strong.');
    expect(
      todoText(
        '**1 new**, 8 already seen. 0 STRONG, 1 scored 70+.\n\nOpen Pipeline → Leads to review each: invest / pass / refer.'
      )
    ).toBe('1 new home, and 8 we had already seen. 0 look strong.');
  });

  it('drops an address meant for the app, and keeps the rest', () => {
    expect(
      todoText('Jo Farley booked a call for Monday at 10am. Quote: /quotes/abc')
    ).toBe('Jo Farley booked a call for Monday at 10am.');
  });

  it('takes the long dashes out, and an empty one is nothing', () => {
    expect(todoText('No answer — try again')).toBe('No answer, try again');
    expect(todoText('  ')).toBeNull();
    expect(todoText(null)).toBeNull();
  });
});
