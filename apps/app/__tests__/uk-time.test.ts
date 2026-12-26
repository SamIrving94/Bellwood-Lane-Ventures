import { describe, expect, it } from 'vitest';
import { nextStepChoices } from '../lib/next-step-choices';
import { OWN_STEPS } from '../lib/pipeline-stages';
import {
  howLong,
  ukAt,
  ukFuture,
  ukFutureDay,
  ukGreeting,
  ukInputValue,
  ukMonthsAt,
  ukOn,
  ukPast,
} from '../lib/uk-time';

const iso = (d: Date) => d.toISOString();

describe('UK clock times', () => {
  it('books 10am by the UK clock in winter and in summer', () => {
    expect(iso(ukAt(new Date('2027-01-04T09:00:00Z'), 1, 10))).toBe(
      '2027-01-05T10:00:00.000Z'
    );
    expect(iso(ukAt(new Date('2027-07-01T09:00:00Z'), 1, 10))).toBe(
      '2027-07-02T09:00:00.000Z'
    );
  });

  it('counts days by the UK calendar, not the server one', () => {
    // 11:30pm in UTC is already tomorrow in the UK in summer.
    expect(iso(ukAt(new Date('2027-07-01T23:30:00Z'), 0, 10))).toBe(
      '2027-07-02T09:00:00.000Z'
    );
  });

  it('adds months without spilling into the next one', () => {
    expect(iso(ukMonthsAt(new Date('2027-01-31T09:00:00Z'), 1, 10))).toBe(
      '2027-02-28T10:00:00.000Z'
    );
    expect(iso(ukMonthsAt(new Date('2026-12-24T09:00:00Z'), 3, 10))).toBe(
      '2027-03-24T10:00:00.000Z'
    );
  });

  it('says when, in the fewest words', () => {
    const now = new Date('2027-01-06T12:00:00Z');
    expect(ukFuture(new Date('2027-01-06T14:00:00Z'), now)).toBe('today, 2pm');
    expect(ukFuture(new Date('2027-01-07T10:00:00Z'), now)).toBe(
      'tomorrow, 10am'
    );
    expect(ukFuture(new Date('2027-01-14T10:00:00Z'), now)).toBe(
      'Thu 14 Jan, 10am'
    );
    expect(ukFutureDay(new Date('2027-01-06T14:00:00Z'), now)).toBe('today');
    expect(ukFutureDay(new Date('2027-01-07T10:00:00Z'), now)).toBe('tomorrow');
    expect(ukFutureDay(new Date('2027-01-14T10:00:00Z'), now)).toBe(
      'Thu 14 Jan'
    );
    expect(ukPast(new Date('2027-01-06T09:12:00Z'), now)).toBe('9:12am');
    expect(ukPast(new Date('2027-01-05T23:00:00Z'), now)).toBe('Yesterday');
    expect(ukPast(new Date('2027-01-03T09:00:00Z'), now)).toBe('Sunday');
    // Last month is last month, whatever the year. Last year is not.
    expect(ukPast(new Date('2026-12-20T09:00:00Z'), now)).toBe('20 Dec');
    expect(ukPast(new Date('2026-01-20T09:00:00Z'), now)).toBe('20 Jan 2026');
    expect(howLong(new Date('2027-01-06T11:35:00Z'), now)).toBe('25 min');
    expect(howLong(new Date('2027-01-03T09:00:00Z'), now)).toBe('3 days');
    expect(ukInputValue(new Date('2027-07-02T09:00:00Z'))).toBe(
      '2027-07-02T10:00'
    );
  });

  it('greets by the UK clock', () => {
    expect(ukGreeting(new Date('2027-07-01T11:30:00Z'))).toBe('Good afternoon');
    expect(ukGreeting(new Date('2027-01-04T08:00:00Z'))).toBe('Good morning');
  });
});

describe('when something happened, in a sentence', () => {
  it('reads as people say it', () => {
    const now = new Date('2027-01-08T15:30:00Z');
    const said = (at: string) => `We looked ${ukOn(new Date(at), now)}.`;
    expect(said('2027-01-08T10:00:00Z')).toBe('We looked today at 10am.');
    expect(said('2027-01-07T10:00:00Z')).toBe('We looked yesterday.');
    expect(said('2027-01-04T10:00:00Z')).toBe('We looked on Monday.');
    expect(said('2026-12-20T10:00:00Z')).toBe('We looked on 20 Dec.');
  });
});

describe('the "when do you talk next" buttons', () => {
  it('offers a named weekday that is not today or tomorrow', () => {
    const labels = (at: string) =>
      nextStepChoices(new Date(at)).map((c) => `${c.label}: ${c.when}`);
    expect(labels('2027-01-04T09:00:00Z')).toEqual([
      'Later today: 4pm',
      'Tomorrow: 10am',
      'Wednesday: 6 Jan, 10am',
      'In a week: Mon 11 Jan, 10am',
      'In a month: Wed 3 Feb, 10am',
    ]);
    // Friday afternoon: today is over, tomorrow is a Saturday and says so,
    // and a month on would be a Sunday.
    expect(labels('2027-01-08T15:30:00Z')).toEqual([
      'Tomorrow: Saturday, 10am',
      'Monday: 11 Jan, 10am',
      'In a week: Fri 15 Jan, 10am',
      'In a month: Mon 8 Feb, 10am',
    ]);
    // Saturday: a week on is the Monday after, not another Saturday.
    expect(labels('2027-01-09T09:00:00Z')).toContain(
      'In a week: Mon 18 Jan, 10am'
    );
  });

  it('keeps off days nobody is at work, and says when we are back', () => {
    const at = new Date('2026-12-26T09:00:00Z');
    const labels = (backOn: string | null) =>
      nextStepChoices(at, { taken: [], backOn }).map(
        (c) => `${c.label}: ${c.when}`
      );
    // Tomorrow is a Sunday, so it says so. Monday is a bank holiday.
    expect(labels(null)).toEqual([
      'Later today: 4pm',
      'Tomorrow: Sunday, 10am',
      'Tuesday: 29 Dec, 10am',
      'In a week: Mon 4 Jan, 10am',
      'In a month: Mon 25 Jan, 10am',
    ]);
    // Once each: a week on would be that same Monday.
    expect(labels('2027-01-04')).toEqual([
      'Later today: 4pm',
      'Tomorrow: Sunday, 10am',
      'When we are back: Mon 4 Jan, 10am',
      'In a month: Mon 25 Jan, 10am',
    ]);
  });

  it('never puts two calls at the same time', () => {
    const now = new Date('2027-01-04T09:00:00Z');
    const tomorrow = (...times: string[]) =>
      nextStepChoices(now, {
        taken: times.map((t) => `2027-01-05T${t}:00.000Z`),
        backOn: null,
      })[1].when;
    expect(tomorrow()).toBe('10am');
    expect(tomorrow('10:00')).toBe('10:30am');
    expect(tomorrow('10:00', '10:30', '11:15')).toBe('12pm');
    // Somebody at 9:45 is still talking at 10.
    expect(tomorrow('09:45')).toBe('10:30am');
    const full = Array.from({ length: 16 }, (_, i) =>
      new Date(Date.UTC(2027, 0, 5, 10, i * 30)).toISOString().slice(11, 16)
    );
    expect(tomorrow(...full)).toBe('10am');
  });

  it('shows days and no clock for a thing to do some time that day', () => {
    const now = new Date('2027-01-04T09:00:00Z');
    const diary = { taken: ['2027-01-05T10:00:00.000Z'], backOn: null };
    expect(
      nextStepChoices(now, diary, OWN_STEPS.sendOffer).map(
        (c) => `${c.label}: ${c.when}`
      )
    ).toEqual([
      'Today: Mon 4 Jan',
      // A call at 10 is not in the way of an email.
      'Tomorrow: Tue 5 Jan',
      'Wednesday: 6 Jan',
      'In a week: Mon 11 Jan',
      'In a month: Wed 3 Feb',
    ]);
  });

  it('never offers a time that has passed', () => {
    for (let hour = 0; hour < 24; hour++) {
      const now = new Date(Date.UTC(2027, 0, 4, hour, 59));
      for (const c of nextStepChoices(now)) {
        expect(c.at.getTime()).toBeGreaterThan(now.getTime());
      }
    }
  });
});
