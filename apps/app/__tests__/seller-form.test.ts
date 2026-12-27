import { tidyPostcode } from '@/lib/postcode';
import { type SellerForm, changedLine, checkSeller } from '@/lib/seller-form';
import { describe, expect, it } from 'vitest';

const form = (over: Partial<SellerForm> = {}): SellerForm => ({
  name: 'Hazel Finch',
  phone: '07700 900123',
  email: 'hazel@example.com',
  address: '9 Mill Lane',
  postcode: 'CT1 2AB',
  propertyType: 'terraced',
  bedrooms: '3',
  sellerType: 'probate',
  asking: '245,000',
  notes: '',
  ...over,
});

describe('changing a seller’s details', () => {
  it('tidies what was typed', () => {
    const { data, wrong } = checkSeller(
      form({
        name: '  Hazel   Finch ',
        email: ' Hazel@Example.com ',
        postcode: 'ct12ab',
        asking: '245k',
      })
    );
    expect(wrong).toEqual({});
    expect(data).toMatchObject({
      sellerName: 'Hazel Finch',
      sellerEmail: 'hazel@example.com',
      postcode: 'CT1 2AB',
      bedrooms: 3,
      askingPricePence: 24_500_000,
    });
  });

  it('lets everything be empty', () => {
    const { data, wrong } = checkSeller(
      form({
        name: '',
        phone: '',
        email: '',
        address: '',
        postcode: '',
        propertyType: '',
        bedrooms: '',
        sellerType: 'standard',
        asking: '',
      })
    );
    expect(wrong).toEqual({});
    expect(data).toMatchObject({
      sellerName: null,
      sellerPhone: null,
      address: 'Address not given yet',
      postcode: '',
      propertyType: 'unknown',
      bedrooms: null,
      askingPricePence: null,
    });
  });

  it('says what is wrong beside the box', () => {
    const { wrong } = checkSeller(
      form({
        phone: '12',
        email: 'hazel at home',
        postcode: 'somewhere',
        bedrooms: '2.5',
        asking: 'lots',
      })
    );
    expect(Object.keys(wrong).sort()).toEqual([
      'asking',
      'bedrooms',
      'email',
      'phone',
      'postcode',
    ]);
  });

  it('keeps a phone as digits, however it is typed', () => {
    const saved = (phone: string) => checkSeller(form({ phone })).data;
    expect(saved('07700 900 555').sellerPhone).toBe('07700900555');
    expect(saved('7700 900555').sellerPhone).toBe('07700900555');
    expect(saved('+44 7700 900555').sellerPhone).toBe('+447700900555');
    expect(saved('(020) 7946-0188').sellerPhone).toBe('02079460188');
    expect(checkSeller(form({ phone: '0770090' })).wrong.phone).toBeTruthy();
    expect(checkSeller(form({ phone: 'ask Jo' })).wrong.phone).toBeTruthy();
  });

  it('reads a postcode any way it is typed', () => {
    expect(tidyPostcode('sw1a1aa')).toBe('SW1A 1AA');
    expect(tidyPostcode(' m1  1ae ')).toBe('M1 1AE');
    expect(tidyPostcode('CT1')).toBe('CT1');
    expect(tidyPostcode('CT1 2A')).toBeNull();
  });

  it('says which things changed, and never what they are', () => {
    expect(changedLine(['sellerPhone'])).toBe('Changed their phone.');
    expect(changedLine(['sellerPhone', 'address', 'notes'])).toBe(
      'Changed their phone, address and notes.'
    );
    expect(changedLine([])).toBeNull();
  });
});
