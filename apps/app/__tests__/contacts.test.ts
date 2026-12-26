import { describe, expect, it } from 'vitest';
import {
  type Contact,
  NO_CONTACT,
  checkContact,
  contactLine,
  contactRow,
  isContact,
  notContacted,
} from '../lib/contacts';

const jo: Contact = {
  ...NO_CONTACT,
  id: 'c1',
  type: 'solicitor',
  name: 'Jo Marsh',
  company: 'Marsh Legal',
  phone: '01622496000',
  email: 'jo@marsh.example',
  location: 'Maidstone',
};

describe('checkContact', () => {
  it('needs a name or a firm, and nothing else', () => {
    expect(checkContact(NO_CONTACT).name).toBeTruthy();
    expect(checkContact({ ...NO_CONTACT, company: 'Finch and Co' })).toEqual(
      {}
    );
  });

  it('spots a number or an address typed wrong', () => {
    expect(checkContact({ ...jo, phone: '0162' }).phone).toBeTruthy();
    expect(checkContact({ ...jo, email: 'jo@marsh' }).email).toBeTruthy();
    expect(checkContact(jo)).toEqual({});
  });
});

describe('contactRow', () => {
  it('stores digits, and nothing for an empty box', () => {
    const row = contactRow(
      { ...NO_CONTACT, company: ' Finch and Co ', phone: '020 7946 0123' },
      []
    );
    expect(row).toMatchObject({
      name: 'Finch and Co',
      company: 'Finch and Co',
      phone: '02079460123',
      email: null,
      notes: null,
    });
  });

  it('keeps the other labels when somebody has been in touch', () => {
    const tags = ['source:propertydata', 'status:not_yet_contacted'];
    expect(contactRow({ ...jo, contacted: true }, tags).tags).toEqual([
      'source:propertydata',
    ]);
    const back = contactRow({ ...jo, contacted: false }, tags).tags;
    expect(notContacted(back)).toBe(true);
    expect(back).toHaveLength(2);
  });
});

describe('finding one', () => {
  it('says who they are, once', () => {
    expect(contactLine(jo)).toBe('Marsh Legal, Solicitor, Maidstone');
    expect(contactLine({ ...jo, company: 'Jo Marsh' })).toBe(
      'Solicitor, Maidstone'
    );
  });

  it('finds them by any words in any order, or by number', () => {
    expect(isContact(jo, 'maidstone solicitor')).toBe(true);
    expect(isContact(jo, 'MARSH jo')).toBe(true);
    expect(isContact(jo, '01622 496000')).toBe(true);
    expect(isContact(jo, 'agent')).toBe(false);
  });
});
