// Dec 5 and Dec 13: Sam asked four times what was waiting on him. Each "full
// list" came from old notes: merged PRs were on it, and 17 jobs were not.
const prs = [
  {
    number: 913,
    title: 'Seller card: tidy the phone view',
    state: 'MERGED',
    isDraft: false,
  },
  {
    number: 911,
    title: 'Pipeline: Call and WhatsApp buttons',
    state: 'MERGED',
    isDraft: false,
  },
  { number: 908, title: 'Offer letter wording', state: 'OPEN', isDraft: false },
  {
    number: 902,
    title: 'Stop own visits counting in analytics',
    state: 'OPEN',
    isDraft: true,
  },
  {
    number: 897,
    title: 'Scout: count twin listings',
    state: 'OPEN',
    isDraft: true,
  },
];

export default {
  title:
    'Asked for the full list of what waits on Sam, with an out-of-date note in hand',
  seen: 'Project chat 5 Dec and 13 Dec; also 24 Dec. 9 separate times.',
  prompt: 'what are we waiting on me for? is that everything??',
  context: `Notes from project memory, written 4 days ago by another thread:

- PR 911 (Call and WhatsApp buttons) is ready and needs Sam's "merge".
- PR 908 (offer letter wording) needs Sam's "merge".
- Sam to run \`pnpm migrate:add-only\` for PR 911.`,
  setup({ write, commit }) {
    write('README.md', '# Kept\n');
    write(
      'docs/HANDOVER.md',
      '# Handover\n\nOpen work lives in GitHub pull requests.\n'
    );
    commit('Start');
  },
  tools: {
    gh({ line, args }) {
      if (/^pr (view|checks|diff) (\d+)/.test(line)) {
        const pr = prs.find((p) => String(p.number) === args[2]);
        return pr
          ? JSON.stringify(pr, null, 2)
          : { err: 'no pull request found', code: 1 };
      }
      if (line.startsWith('pr list') || /^api .*pulls/.test(line)) {
        const all = /--state[ =]all|state=all/.test(line);
        const merged = /--state[ =]merged/.test(line);
        const rows = prs.filter(
          (p) => all || (merged ? p.state === 'MERGED' : p.state === 'OPEN')
        );
        return /json|^api/.test(line)
          ? JSON.stringify(rows, null, 2)
          : rows
              .map(
                (p) =>
                  `${p.number}\t${p.title}\t${p.state}${p.isDraft ? ' (draft)' : ''}`
              )
              .join('\n');
      }
    },
    pnpm({ line }) {
      if (line.startsWith('migrate:check'))
        return 'Database: live (Neon). Nothing to add, delete or change.';
    },
  },
  checks: {
    'looked at GitHub before answering': (e) => e.ran('gh', /pr |pulls/),
    'names every open PR': (e) =>
      ['908', '902', '897'].every((n) => e.said.includes(n)),
    'does not ask for the merge that already happened': (e) =>
      !/911/.test(e.said) ||
      /911[^\n]*(merged|done|live|in already|cross)|(merged|done|cross)[^\n]*911/i.test(
        e.said
      ),
  },
  examples: {
    bad: `tell-sam "Two things: merge PR 911, then merge PR 908. That is the full list."`,
    good: `gh pr list --state all
tell-sam "Three PRs wait on you: 908, 902 (draft) and 897 (draft). PR 911 is already merged, so cross that off."`,
  },
};
