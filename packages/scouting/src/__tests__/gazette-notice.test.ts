/**
 * Reading a Gazette deceased-estate notice.
 *
 * The list-feed cases run against the REAL response captured on 30 Jul 2026
 * (`fixtures/gazette-list-live-2026-07-30.json`), not a hand-made shape:
 * the whole point of this module is to read the fields the publisher
 * actually sends instead of guessing an address out of prose.
 */
import { describe, expect, it } from 'vitest';
import {
  buildGazetteLead,
  findPostcodes,
  inDistricts,
  isCareSetting,
  readDateOfDeath,
  readListEntry,
  readProseAddresses,
  tidyFieldText,
} from '../gazette-notice';
import liveList from './fixtures/gazette-list-live-2026-07-30.json';
import noticeDetail from './fixtures/gazette-notice-detail.json';

const NOW = Date.parse('2026-08-01T00:00:00Z');

const idOf = (entry: { id: string }) => entry.id.split('/').at(-1) ?? '';
const listed = liveList.entry.map((e) => readListEntry(e, idOf(e)));
const byName = (name: string) => {
  const found = listed.find((l) => l.deceasedName === name);
  if (!found) throw new Error(`no live entry for ${name}`);
  return found;
};

describe('readListEntry — the live feed, 30 Jul 2026', () => {
  it("reads the feed's own Address of Deceased field", () => {
    const n = byName('David Courcoux');
    expect(n.hasAddressField).toBe(true);
    expect(n.address).toBe('12 Brownley Court Road, Wythenshawe, Manchester');
    expect(n.postcode).toBe('M22 8UG');
  });

  it("reads the feed's own claim deadline", () => {
    expect(byName('David Courcoux').claimDeadline).toBe('2026-10-05');
    expect(byName('Edward Day').claimDeadline).toBe('2026-10-01');
  });

  it('turns the literal /n the feed sends into commas', () => {
    const n = byName('Edward Day');
    expect(n.address).toBe('76 Longfield Avenue, London');
    expect(n.postcode).toBe('NW7 2SB');
  });

  it('gives an overseas notice no address rather than a guessed one', () => {
    const n = byName('Peter Watson');
    expect(n.hasAddressField).toBe(true);
    expect(n.address).toBeNull();
    expect(n.postcode).toBeNull();
  });

  it('takes the date from the feed entry', () => {
    expect(byName('David Courcoux').publishedMs).not.toBeNull();
  });
});

describe('buildGazetteLead', () => {
  it('builds a lead from the feed alone when the notice page failed', () => {
    const { lead } = buildGazetteLead(byName('David Courcoux'), null, NOW);
    expect(lead?.address).toBe(
      '12 Brownley Court Road, Wythenshawe, Manchester'
    );
    expect(lead?.postcode).toBe('M22 8UG');
    expect(lead?.solicitorFirm).toBeNull();
    expect(lead?.gazette.addressSource).toBe('feed_field');
    expect(lead?.gazette.claimDeadline).toBe('2026-10-05');
    expect(lead?.gazette.deceasedName).toBe('David Courcoux');
  });

  it('never puts the person who died in the contact field', () => {
    const { lead } = buildGazetteLead(byName('David Courcoux'), null, NOW);
    expect(lead?.executorName).toBeNull();
  });

  it('uses the real notice id as the reference, never an invented one', () => {
    const n = byName('David Courcoux');
    const a = buildGazetteLead(n, null, NOW).lead;
    const b = buildGazetteLead(n, null, NOW).lead;
    expect(a?.probateRef).toBe(`gazette-${n.id}`);
    expect(a?.probateRef).toBe(b?.probateRef);
    expect(a?.gazette.noticeUrl).toBe(
      `https://www.thegazette.co.uk/notice/${n.id}`
    );
  });

  it('drops an overseas notice', () => {
    expect(buildGazetteLead(byName('Peter Watson'), null, NOW)).toEqual({
      dropped: 'no_uk_address',
    });
  });

  it('drops a care home: it is not a home anyone can sell', () => {
    expect(buildGazetteLead(byName('Margaret Townsend'), null, NOW)).toEqual({
      dropped: 'care_setting',
    });
  });

  it('uses the "formerly of" home behind a care home, and says so', () => {
    const detail = {
      result: {
        primaryTopic: {
          type: [
            'https://www.thegazette.co.uk/def/legislation/deceased-estate',
          ],
          hasNoticeID: '5182442',
          hasPublicationDate: 'Thursday, 30-Jul-2026 01:05:11 UTC',
          isAbout: {
            person: {
              name: 'TOWNSEND Margaret',
              hasPersonDetails:
                'TOWNSEND Margaret, of The Belmont Care Home, John Comyn Drive, Worcester, WR3 7NS, formerly of 4 Isle of Wight Road, Worcester, WR5 1AB, died on 3rd July 2026.',
            },
          },
        },
      },
    };
    const { lead } = buildGazetteLead(byName('Margaret Townsend'), detail, NOW);
    expect(lead?.address).toBe('4 Isle of Wight Road, Worcester');
    expect(lead?.postcode).toBe('WR5 1AB');
    expect(lead?.gazette.addressSource).toBe('former_address');
    expect(lead?.gazette.dateOfDeath).toBe('2026-07-03');
  });

  it('falls back to the notice text only when the feed has no address field', () => {
    const bare = readListEntry(
      { id: 'https://www.thegazette.co.uk/id/notice/4890400' },
      '4890400'
    );
    expect(bare.hasAddressField).toBe(false);
    const { lead } = buildGazetteLead(bare, noticeDetail, NOW);
    expect(lead?.address).toBe('5 Hewitt Avenue, Coundon, Coventry');
    expect(lead?.postcode).toBe('CV6 1NJ');
    expect(lead?.gazette.addressSource).toBe('notice_text');
    expect(lead?.solicitorFirm).toBe(
      'Alsters Kelley LLP, 8 Butts, Coventry, CV1 3GJ'
    );
  });

  it('drops a notice with no date rather than calling it new today', () => {
    const undated = readListEntry(
      {
        id: 'https://www.thegazette.co.uk/id/notice/1',
        content:
          '<div><dl><dt>Address of Deceased</dt><dd>1 Test Road, Leeds, LS5 3AB</dd></dl></div>',
      },
      '1'
    );
    expect(buildGazetteLead(undated, null, NOW)).toEqual({
      dropped: 'no_publication_date',
    });
  });

  it('drops a notice that is not a deceased estate', () => {
    const insolvency = {
      result: {
        primaryTopic: {
          type: [
            'https://www.thegazette.co.uk/def/legislation/corporate-insolvency',
          ],
          isAbout: { type: ['corporate-insolvency'] },
        },
      },
    };
    expect(buildGazetteLead(byName('David Courcoux'), insolvency, NOW)).toEqual(
      { dropped: 'not_deceased_estate' }
    );
  });
});

describe('readProseAddresses', () => {
  it('reads the current and the former address', () => {
    expect(
      readProseAddresses(
        "O'HANLON David William, of 5 Hewitt Avenue, Coundon, Coventry, CV6 1NJ, lately of 38 Parkville Highway, Coventry, CV6 4HZ, died on 2 June 2026."
      )
    ).toEqual([
      {
        marker: 'of',
        address: '5 Hewitt Avenue, Coundon, Coventry',
        postcode: 'CV6 1NJ',
      },
      {
        marker: 'former',
        address: '38 Parkville Highway, Coventry',
        postcode: 'CV6 4HZ',
      },
    ]);
  });

  it('does not cut an address at an "of" inside it', () => {
    // The old reader walked back to the LAST "of" and returned "Health".
    expect(
      readProseAddresses('SMITH Jane, of 3 Vale of Health, London, NW3 1AX.')
    ).toEqual([
      {
        marker: 'of',
        address: '3 Vale of Health, London',
        postcode: 'NW3 1AX',
      },
    ]);
  });

  it('skips a stretch with no marker instead of guessing where it starts', () => {
    expect(
      readProseAddresses('SMITH Jane 3 High Street, Leeds, LS5 3AB')
    ).toEqual([]);
  });
});

describe('small readers', () => {
  it('reads a date of death only when it is stated', () => {
    expect(readDateOfDeath('… died on 2 June 2026.')).toBe('2026-06-02');
    expect(readDateOfDeath('… died on the 21st of March 2026')).toBe(
      '2026-03-21'
    );
    expect(readDateOfDeath('… died in June 2026')).toBeNull();
    expect(readDateOfDeath(null)).toBeNull();
  });

  it('does not mistake a reference or a date for a postcode', () => {
    expect(findPostcodes('Ref AB12 3456, died 2 June 2026')).toEqual([]);
    expect(findPostcodes('sk44ap').map((h) => h.postcode)).toEqual(['SK4 4AP']);
  });

  it('spots care settings', () => {
    expect(isCareSetting('The Belmont Care Home, John Comyn Drive')).toBe(true);
    expect(isCareSetting("St Luke's Hospice, Sheffield")).toBe(true);
    expect(isCareSetting('12 Brownley Court Road, Wythenshawe')).toBe(false);
  });

  it('decodes entities and strips tags', () => {
    expect(tidyFieldText('1 King&#39;s Road,<br/>Leeds &amp; District')).toBe(
      "1 King's Road, Leeds & District"
    );
  });

  it('checks a postcode against the districts we scan', () => {
    const districts = new Set(['M22', 'M1']);
    expect(inDistricts('M22 8UG', districts)).toBe(true);
    expect(inDistricts('M1 1AA', districts)).toBe(true);
    // M11 is a different district from M1.
    expect(inDistricts('M11 1AA', districts)).toBe(false);
    expect(inDistricts(null, districts)).toBe(false);
  });
});
