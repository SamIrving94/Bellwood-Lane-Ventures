import { describe, expect, it } from 'vitest';
import { Say, saidBy } from '../lib/say';

/** All that Next lets through from the server in a finished build. */
const afterTheTrip = (err: { digest?: string }) =>
  Object.assign(new Error('An error occurred in the Server Components…'), {
    digest: err.digest,
  });

describe('why a save failed', () => {
  it('reaches the person in our own words', () => {
    expect(saidBy(afterTheTrip(new Say('Add a reason first.')))).toBe(
      'Add a reason first.'
    );
  });

  it('says nothing for an error nobody wrote words for', () => {
    expect(saidBy(afterTheTrip({ digest: '2718281828' }))).toBeNull();
    expect(saidBy(new Error('connect ECONNREFUSED'))).toBeNull();
    expect(saidBy(null)).toBeNull();
  });
});
