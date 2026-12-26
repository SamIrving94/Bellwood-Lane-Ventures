import { describe, expect, it } from 'vitest';
import { type FormRow, formAnswers } from '../lib/form-answers';

const form = (over: Partial<FormRow> = {}): FormRow => ({
  source: 'public_web',
  sellerSituation: 'probate',
  propertyType: 'terraced_house',
  bedrooms: 3,
  condition: 4,
  urgencyDays: 14,
  askingPricePence: 24_500_000,
  notes: ' Empty since the spring. ',
  ...over,
});

describe('what they put on the form', () => {
  it('reads back as they chose it, not as we store it', () => {
    expect(formAnswers(form())).toEqual({
      title: 'Website form',
      answers: [
        { label: 'Home', value: '3 bed terraced' },
        { label: 'Why', value: 'Inherited home' },
        { label: 'Condition', value: 'Needs work' },
        { label: 'How soon', value: 'As soon as possible' },
        { label: 'Hoping for', value: '£245,000' },
      ],
      words: 'Empty since the spring.',
    });
  });

  it('leaves out what they did not say, and never guesses', () => {
    const empty = form({
      sellerSituation: 'standard',
      propertyType: 'house',
      bedrooms: null,
      condition: null,
      urgencyDays: null,
      askingPricePence: null,
      notes: null,
    });
    expect(formAnswers(empty)).toEqual({
      title: 'Website form',
      answers: [],
      words: null,
    });
    expect(formAnswers(form({ condition: 6, urgencyDays: 30 }))).toMatchObject({
      answers: expect.arrayContaining([
        { label: 'Condition', value: '6 out of 10' },
        { label: 'How soon', value: 'In about 30 days' },
      ]),
    });
  });

  it('takes the website’s own questions apart from what they typed', () => {
    // The shape apps/web writes (api/quote/route.ts, notesLines).
    const notes = [
      'Source: inherited',
      'Relationship to the home: Executor',
      'Probate stage: Applied, waiting',
      "Seller's note: Mum's house. Two things:",
      'the roof: it leaks',
      'and the shed',
    ].join('\n');
    const { answers, words } = formAnswers(form({ notes }));
    expect(answers.slice(-2)).toEqual([
      { label: 'Relationship to the home', value: 'Executor' },
      { label: 'Probate stage', value: 'Applied, waiting' },
    ]);
    expect(words).toBe(
      "Mum's house. Two things:\nthe roof: it leaks\nand the shed"
    );
  });

  it('says what an agent tapped, and not which page it was', () => {
    const { answers, words } = formAnswers(
      form({
        source: 'agent_quick_form',
        notes: 'Trigger: Mortgage refused\nSource: agent_quick_form',
      })
    );
    expect(answers.at(-1)).toEqual({
      label: 'What happened',
      value: 'Mortgage refused',
    });
    expect(words).toBeNull();
  });

  it('leaves an old note alone, colon or not', () => {
    const notes = 'It is empty now. Best to ring: 07700 900123\nThank you';
    expect(formAnswers(form({ notes })).words).toBe(notes);
  });

  it('keeps a Facebook form’s own questions, and none of the advert', () => {
    // The shape apps/api writes (cron/_lib/meta-leads.ts, buildNotes).
    const notes = [
      'Source: Meta instant form (Facebook)',
      'Campaign: Kent sellers',
      'Ad: Inherited a house',
      '',
      'Their answers:',
      '- why are you selling?: Inherited it',
      '- best time to call?: After 5: evenings only',
      '',
      'The form did not ask for an address. Ask on the first call.',
      '',
      'Meta lead id: 1234567890',
    ].join('\n');
    expect(
      formAnswers(
        form({
          source: 'meta_instant_form',
          sellerSituation: null,
          condition: null,
          urgencyDays: null,
          askingPricePence: null,
          notes,
        })
      )
    ).toEqual({
      title: 'Facebook form',
      answers: [
        { label: 'Home', value: '3 bed terraced' },
        { label: 'Why are you selling?', value: 'Inherited it' },
        { label: 'Best time to call?', value: 'After 5: evenings only' },
      ],
      words: null,
    });
  });
});
