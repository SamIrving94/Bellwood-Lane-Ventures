/** Why somebody is selling, and how they reached us, in plain words. */

export const REASONS: Record<string, string> = {
  probate: 'Inherited home',
  chain_break: 'Their sale fell through',
  short_lease: 'Short lease',
  repossession: 'Behind on the mortgage',
  relocation: 'Moving away',
};

const FORMS: Record<string, string> = {
  meta_instant_form: 'Facebook form',
  public_web: 'Website form',
  agent_portal: 'From an agent',
  agent_quick_form: 'From an agent',
};

export const formName = (source: string | null): string =>
  (source && FORMS[source]) || 'New enquiry';
