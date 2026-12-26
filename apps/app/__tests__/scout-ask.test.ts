import { describe, expect, it } from 'vitest';
import {
  type Cell,
  PLAIN,
  STEP,
  askHref,
  countFor,
  picked,
  readAsk,
  sourcesFor,
} from '../lib/scout-ask';

const plain = readAsk({});

const cell = (part: Partial<Cell>): Cell => ({
  status: 'new',
  source: 'propertydata_reduced-properties',
  verdict: 'STRONG',
  prime: false,
  valued: false,
  count: 1,
  ...part,
});

describe('readAsk', () => {
  it('is the new ones, newest first, when nothing is asked', () => {
    expect(plain).toEqual({ list: 'new', show: STEP, ...PLAIN });
    expect(askHref(plain)).toBe('/leads');
  });

  it('comes back the same from its own address', () => {
    const ask = readAsk({
      filter: 'shortlist',
      sort: 'best',
      score: 'viable',
      from: 'probate',
      prime: '1',
      valued: '1',
      show: '90',
    });
    const again = Object.fromEntries(
      new URL(askHref(ask), 'https://example.com').searchParams
    );
    expect(readAsk(again)).toEqual(ask);
    expect(ask.show).toBe(90);
  });

  it('tells "not valued yet" from not asking', () => {
    const not = readAsk({ valued: '0' });
    expect(not.valued).toBe(false);
    expect(askHref(not)).toBe('/leads?valued=0');
    expect(picked(not)).toEqual([{ title: 'Not valued yet', off: plain }]);
    expect(plain.valued).toBeNull();
  });

  it('still opens the links from before', () => {
    expect(readAsk({ filter: 'STRONG' })).toMatchObject({
      list: 'new',
      score: 'strong',
    });
    expect(readAsk({ filter: 'primeblock' })).toMatchObject({
      list: 'all',
      prime: true,
    });
    expect(readAsk({ filter: 'unrated' }).list).toBe('new');
  });

  it('leaves out what it does not know', () => {
    expect(
      readAsk({ filter: 'x', sort: 'x', score: 'x', from: 'x', show: 'x' })
    ).toEqual(plain);
    expect(readAsk({ filter: ['passed', 'all'] }).list).toBe('passed');
  });

  it('never loads more than a phone can hold', () => {
    expect(readAsk({ show: '999999' }).show).toBeLessThan(1000);
    expect(readAsk({ show: '-5' }).show).toBe(STEP);
    expect(readAsk({ show: '31' }).show).toBe(STEP * 2);
  });
});

describe('countFor', () => {
  const cells = [
    cell({ count: 3 }),
    cell({ status: 'shortlisted', count: 2, valued: true }),
    cell({ source: 'gazette', verdict: 'THIN', count: 4 }),
    cell({ source: 'gazette_receivership', verdict: 'VIABLE', count: 5 }),
    cell({ prime: true, count: 1 }),
  ];
  const count = (params: Record<string, string>) =>
    countFor(cells, readAsk(params));

  it('counts a list, and what is picked in it', () => {
    expect(count({})).toBe(13);
    expect(count({ filter: 'shortlist' })).toBe(2);
    expect(count({ filter: 'all' })).toBe(15);
    expect(count({ score: 'thin' })).toBe(4);
    expect(count({ prime: '1' })).toBe(1);
    expect(count({ filter: 'all', valued: '1' })).toBe(2);
    expect(count({ filter: 'all', valued: '0' })).toBe(13);
  });

  it('keeps receivers out of the probate notices', () => {
    expect(count({ from: 'probate' })).toBe(4);
    expect(count({ from: 'company' })).toBe(5);
    expect(sourcesFor(cells, 'probate')).toEqual(['gazette']);
  });
});

describe('picked', () => {
  it('names each choice, with the way to take it off', () => {
    const ask = readAsk({ sort: 'best', score: 'strong', show: '60' });
    const now = picked(ask);
    expect(now.map((p) => p.title)).toEqual(['Best score first', 'Strong']);
    expect(now[1]?.off).toMatchObject({ score: null, best: true, show: STEP });
    expect(picked(plain)).toEqual([]);
  });
});
