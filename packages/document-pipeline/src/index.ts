/**
 * Reads a grant of probate (PDF) into a typed `ProbateExtract`, each value
 * with the words it was read from. Server only.
 */

export { extractProbateFromPdf } from './probate-extract';
export type { ExtractOptions, ProbatePdfInput } from './probate-extract';

export { emptyProbateExtract } from './types';
export type {
  Citation,
  CitedExecutor,
  CitedPropertyAddress,
  CitedValue,
  GrantType,
  ProbateExtract,
} from './types';
