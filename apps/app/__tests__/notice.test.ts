import {
  GOING_MS,
  noticesNow,
  onScreen,
  putAway,
  runClock,
  showFor,
  tell,
  tryingAgain,
} from '@/app/(authenticated)/components/notice';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const words = () => onScreen(noticesNow()).map((n) => n.words);
const undo = { label: 'Undo', onClick: () => undefined };

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  for (const notice of Object.values(noticesNow())) {
    if (notice) {
      putAway(notice);
    }
  }
  vi.advanceTimersByTime(GOING_MS);
  vi.useRealTimers();
});

describe('how long a notice is up', () => {
  it('goes by how much there is to read', () => {
    expect(showFor('said', { words: 'Saved.' })).toBe(4000);
    expect(
      showFor('said', {
        words: 'Fiona is booked.',
        hint: 'We text her the day before, so she knows you ring.',
      })
    ).toBe(2000 + 14 * 400);
  });

  it('is never too short to press Undo', () => {
    expect(showFor('said', { words: 'Done.', action: undo })).toBe(8000);
  });

  it('is long for what went wrong, and for ever when it has to stay', () => {
    expect(showFor('bad', { words: 'No.' })).toBe(20_000);
    expect(showFor('stays', { words: 'No.' })).toBe(Number.POSITIVE_INFINITY);
  });
});

describe('what is on the screen', () => {
  it('is only the answer to the last tap', () => {
    tell('One is booked.', { action: undo });
    tell('Two is booked.', { action: undo });
    expect(words()).toEqual(['Two is booked.']);
  });

  it('drops a failure once the same thing is tried again, and no other', () => {
    const save = {};
    tell('That did not save.', { as: 'bad', about: save });
    tryingAgain({});
    tryingAgain(undefined);
    expect(words()).toEqual(['That did not save.']);
    tryingAgain(save);
    tell('Saved.');
    vi.advanceTimersByTime(GOING_MS);
    expect(words()).toEqual(['Saved.']);
  });

  it('keeps what went wrong beside it, one of those at a time', () => {
    tell('Your text to Hazel did not go.', { as: 'stays' });
    tell('Saved.');
    expect(words()).toEqual(['Your text to Hazel did not go.', 'Saved.']);
    const takeBack = tell('No internet, so that was not saved.', { as: 'bad' });
    expect(words()).toEqual(['No internet, so that was not saved.', 'Saved.']);
    takeBack();
    vi.advanceTimersByTime(GOING_MS);
    // It was only out of sight.
    expect(words()).toEqual(['Your text to Hazel did not go.', 'Saved.']);
  });

  it('is not taken down by what it replaced', () => {
    const first = tell('One.');
    tell('Two.');
    first();
    vi.advanceTimersByTime(GOING_MS);
    expect(words()).toEqual(['Two.']);
  });
});

describe('its clock', () => {
  const up = () => onScreen(noticesNow())[0];

  it('puts it away when the time is up', () => {
    tell('Saved.');
    runClock(up());
    vi.advanceTimersByTime(3999);
    expect(up().going).toBe(false);
    vi.advanceTimersByTime(1);
    expect(up().going).toBe(true);
    vi.advanceTimersByTime(GOING_MS);
    expect(words()).toEqual([]);
  });

  it('stands still while nobody can read it', () => {
    tell('Saved.');
    const notice = up();
    const stop = runClock(notice);
    vi.advanceTimersByTime(3900);
    stop();
    vi.advanceTimersByTime(60_000);
    expect(words()).toEqual(['Saved.']);
    // And it is not gone the moment they are back.
    runClock(notice);
    vi.advanceTimersByTime(1499);
    expect(up().going).toBe(false);
    vi.advanceTimersByTime(1);
    expect(up().going).toBe(true);
  });
});
