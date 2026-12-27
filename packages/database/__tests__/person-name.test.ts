import { describe, expect, it } from 'vitest';
import { firstName, greetingName, tidyName } from '../person-name';

describe('firstName', () => {
  it.each([
    ['Margaret Smith', 'Margaret'],
    ['  margaret   smith ', 'Margaret'],
    ['MARGARET SMITH', 'Margaret'],
    ['mrs jane doe', 'Jane'],
    ['Mr John Smith', 'John'],
    ['Mr. John Smith', 'John'],
    ['Mr J Edgar Hill', 'Edgar'],
    ['Jean-Paul Martin', 'Jean-Paul'],
    ['JEAN-PAUL MARTIN', 'Jean-Paul'],
    ["o'neil brady", "O'Neil"],
    ['DeShawn Carter', 'DeShawn'],
    ['JJ Okafor', 'JJ'],
    ['JO SMITH', 'Jo'],
    ['Jo', 'Jo'],
    ['Bartholomew, eldest son', 'Bartholomew'],
    ['Łukasz Nowak', 'Łukasz'],
  ])('%s → %s', (typed, name) => {
    expect(firstName(typed)).toBe(name);
  });

  it('keeps the title when only a surname follows', () => {
    expect(firstName('Mr Smith')).toBe('Mr Smith');
    expect(firstName('MR SMITH')).toBe('Mr Smith');
    expect(firstName('Dr. A. Patel')).toBe('Dr Patel');
    expect(firstName('Mr & Mrs Smith')).toBe('Mr & Mrs Smith');
    expect(firstName('mr and mrs smith')).toBe('Mr & Mrs Smith');
    expect(firstName('Mr/Mrs Smith')).toBe('Mr & Mrs Smith');
  });

  it('keeps an initial with the surname', () => {
    expect(firstName('J Smith')).toBe('J Smith');
    expect(firstName('j. smith')).toBe('J Smith');
  });

  it.each([
    null,
    undefined,
    '',
    '   ',
    'Mr',
    'J',
    '😀',
    'jane@example.com',
    '07700 900123',
    'Estate of John Smith',
    'The Executors of J Smith',
    'Smith & Co Solicitors',
    'Unknown',
  ])('says nothing for %j', (typed) => {
    expect(firstName(typed)).toBeNull();
  });
});

describe('greetingName', () => {
  it('is what goes after "Hi"', () => {
    expect(greetingName('Mr John Smith')).toBe('John');
    expect(greetingName('Mr Smith')).toBe('Mr Smith');
    expect(greetingName('J Smith')).toBeNull();
    expect(greetingName(null)).toBeNull();
  });
});

describe('tidyName', () => {
  it.each([
    ['MARGARET SMITH', 'Margaret Smith'],
    ['margaret smith', 'Margaret Smith'],
    ['mr john smith', 'Mr John Smith'],
    ['Margaret SMITH', 'Margaret Smith'],
    ['ANGUS MCDONALD', 'Angus McDonald'],
    ['  Jo   Marsh ', 'Jo Marsh'],
    ['Ludwig van der Berg', 'Ludwig van der Berg'],
    ['Ursula von Trapp-Hughes', 'Ursula von Trapp-Hughes'],
    ['KFH LTD', 'KFH LTD'],
    ['jane@example.com', 'jane@example.com'],
  ])('%s → %s', (typed, name) => {
    expect(tidyName(typed)).toBe(name);
  });
});
