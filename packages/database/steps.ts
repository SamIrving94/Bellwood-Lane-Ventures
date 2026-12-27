/**
 * The next steps the app books by itself. Nobody agreed a time, so each is
 * for some time that day: it shows a day and no clock, it is not late until
 * the day is over, it does not block a time a seller could book, and no
 * phone buzzes for it. These words are stored on cards, so do not reword
 * them. Pure. The dashboard and the jobs in apps/api both read it.
 */
export const OWN_STEPS = {
  secondTry: '2nd try',
  thirdTry: '3rd try',
  oneMore: 'One more try',
  again: 'Try again',
  replied: 'Did they reply?',
  followUp: 'Follow up after your call',
  checkOn: 'Check how they are getting on',
  stillSelling: 'Check in: still thinking of selling?',
  sendOffer: 'Send the offer',
  askOffer: 'Ask how they feel about the offer',
} as const;

/** The step a card gets after the last try: a person decides, not the app. */
export const CHASE_DONE_NOTE = 'No reply after 3 tries: close it?';

const ANY_TIME = new Set<string>([
  ...Object.values(OWN_STEPS),
  CHASE_DONE_NOTE,
]);

/** Some time that day will do: nobody is sitting by the phone. */
export const isAnyTime = (stepNote: string | null | undefined): boolean =>
  stepNote ? ANY_TIME.has(stepNote) : false;

/** A step that is a visit, not a call: "Viewing". */
export const isViewingStep = (stepNote: string | null | undefined): boolean =>
  stepNote?.startsWith('Viewing') ?? false;
