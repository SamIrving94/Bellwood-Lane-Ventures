import { findTowns } from '@repo/property-data/src/postcodes-io';
import { outwardCode } from '@repo/scouting/src/track';
import {
  DISTRICT_SAMPLES,
  TOWN_SAMPLES,
  resolveArea,
  titleCase,
} from './area-resolution';

/** A place the scout could look in. */
export type Place = {
  label: string;
  /** Null when we have only its district so far. */
  seedPostcode: string | null;
  district: string;
  /** "Kent", for telling two of the same name apart. */
  county?: string | null;
};

const TOWNS = 5;
const PLACES = 8;

/**
 * Places that start with what was typed. Our own list first, which needs no
 * internet. Then the whole country, from postcodes.io. A full postcode, or a
 * district we do not list, is checked there too, the same way adding it is.
 */
export async function placesLike(typed: string): Promise<Place[]> {
  const words = typed.trim();
  const found = new Map<string, Place>();
  const add = (place: Omit<Place, 'district'>, district: string | null) => {
    if (district && !found.has(district) && found.size < PLACES) {
      found.set(district, { ...place, district });
    }
  };

  for (const [town, seedPostcode] of Object.entries(TOWN_SAMPLES)) {
    if (found.size < TOWNS && town.startsWith(words.toLowerCase())) {
      add({ label: titleCase(town), seedPostcode }, outwardCode(seedPostcode));
    }
  }
  const code = words.toUpperCase().replace(/\s/g, '');
  for (const [district, seedPostcode] of Object.entries(DISTRICT_SAMPLES)) {
    if (district.startsWith(code)) {
      add({ label: district, seedPostcode }, district);
    }
  }
  if (found.size >= PLACES) {
    return [...found.values()];
  }
  // Our own list still helps when postcodes.io does not answer.
  if (/\d/.test(words)) {
    const live = await resolveArea(words).catch(() => null);
    if (live?.ok) {
      add(
        { label: live.label, seedPostcode: live.seedPostcode },
        live.district
      );
    }
  } else {
    for (const town of (await findTowns(words)) ?? []) {
      if (town.name.toLowerCase().startsWith(words.toLowerCase())) {
        add(
          { label: town.name, seedPostcode: null, county: town.county },
          town.outcode
        );
      }
    }
  }
  return [...found.values()];
}
