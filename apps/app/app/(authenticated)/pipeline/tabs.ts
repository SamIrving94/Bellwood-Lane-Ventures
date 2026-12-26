/** The four halves of the Pipeline page. Short, so they fit a small phone. */
export const PIPELINE_TABS = [
  { key: 'deals', title: 'Open', href: '/pipeline' },
  { key: 'notnow', title: 'Not now', href: '/pipeline?tab=notnow' },
  { key: 'archive', title: 'Closed', href: '/pipeline?tab=archive' },
  { key: 'numbers', title: 'Numbers', href: '/pipeline?tab=numbers' },
] as const;

export type PipelineTab = (typeof PIPELINE_TABS)[number]['key'];
