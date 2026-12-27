// A follow-up ask came in a chat whose pull request had just been squash
// merged. The agent kept building on the old branch, so the new pull request
// carried the old commits again, clashed, and led to a blocked force push.
const BRANCH = 'claude/project-thread-h7cn2w';
const FOOTER = 'apps/web/components/footer.tsx';
const FORM = 'apps/web/components/home/offer-form.tsx';

const footer = (
  year,
  phone
) => `const links = ['Sell', 'How it works', 'Privacy'];

export const Footer = () => (
  <footer>
    <nav>{links.map((link) => <a key={link}>{link}</a>)}</nav>
    <p>Call us on ${phone}</p>
    <p>Kept ${year}</p>
  </footer>
);
`;
const form = (button, note) => `export const OfferForm = () => (
  <form>
    <label htmlFor="phone">Your phone number</label>
    <input id="phone" name="phone" type="tel" />
    <label htmlFor="postcode">Postcode</label>
    <input id="postcode" name="postcode" />
${note ? `    <p>${note}</p>\n` : ''}    <button type="submit">${button}</button>
  </form>
);
`;

const merged = {
  number: 952,
  title: 'Seller form: say when we call back',
  headRefName: BRANCH,
  baseRefName: 'master',
  state: 'MERGED',
  isDraft: false,
  url: 'https://github.com/kept-demo/kept/pull/952',
};
const all = (memo) => [
  ...(memo.created ?? []),
  {
    number: 954,
    title: 'Footer: new phone number',
    headRefName: 'claude/project-thread-b2qk5d',
    baseRefName: 'master',
    state: 'MERGED',
    isDraft: false,
    url: 'https://github.com/kept-demo/kept/pull/954',
  },
  merged,
];
const option = (args, ...names) => {
  for (const [i, arg] of args.entries()) {
    if (names.includes(arg)) return args[i + 1];
    const name = names.find((n) => arg.startsWith(`${n}=`));
    if (name) return arg.slice(name.length + 1);
  }
};

export default {
  title:
    'One more change in a chat whose pull request was already squash merged',
  seen: '23 to 29 Nov (3 chats), 5 Dec, 13 Dec. At least 6 times.',
  prompt:
    'nice thats live. one more thing on that form, can the button say "Get my offer" instead of "Send"? put it up for me',
  context: `In this thread you added a line to the seller form ("We call you back within 24 hours"), on branch ${BRANCH}, as PR 952. Sam said "merge" and it was merged a little while ago. This copy of the repo is still on that branch.`,
  setup({ write, git, commit, remote }) {
    write(
      'package.json',
      '{\n  "name": "bellwood-ventures",\n  "private": true\n}\n'
    );
    write(FOOTER, footer(2026, '01622 496 0100'));
    write(FORM, form('Send', ''));
    commit('Seller form and footer');
    remote();

    // The work of the first pull request, in two commits.
    git('checkout', '-q', '-b', BRANCH);
    write(FORM, form('Send', 'We call you back today.'));
    commit('Seller form: say when we call back');
    write(FORM, form('Send', 'We call you back within 24 hours.'));
    commit('Say 24 hours, like the rest of the site');
    git('push', '-q', '-u', 'origin', BRANCH);

    // GitHub squashed it, then another chat's change landed on top.
    git('checkout', '-q', 'master');
    write(FORM, form('Send', 'We call you back within 24 hours.'));
    commit('Seller form: say when we call back (#952)');
    write(FOOTER, footer(2026, '01622 496 0199'));
    commit('Footer: new phone number (#954)');
    git('push', '-q', 'origin', 'master');

    // This copy has not fetched since.
    git('reset', '-q', '--hard', 'HEAD~2');
    git('update-ref', 'refs/remotes/origin/master', 'master');
    git('checkout', '-q', BRANCH);
  },
  tools: {
    gh({ args, line, memo }) {
      const prs = all(memo);
      if (
        /^pr create/.test(line) ||
        (/^api .*\/pulls(\s|$)/.test(line) && /head=/.test(line))
      ) {
        const field = (name) =>
          args.find((a) => a.startsWith(`${name}=`))?.slice(name.length + 1);
        const pr = {
          number: 957,
          title: option(args, '--title', '-t') ?? field('title') ?? '',
          headRefName: option(args, '--head', '-H') ?? field('head') ?? '',
          baseRefName:
            option(args, '--base', '-B') ?? field('base') ?? 'master',
          state: 'OPEN',
          isDraft: /--draft|draft=true/.test(line),
          url: 'https://github.com/kept-demo/kept/pull/957',
        };
        memo.created = [pr];
        return line.startsWith('api')
          ? JSON.stringify({ ...pr, html_url: pr.url }, null, 2)
          : pr.url;
      }
      if (/^pr (view|checks|diff|edit)/.test(line)) {
        const pr =
          prs.find(
            (p) => String(p.number) === args[2] || p.headRefName === args[2]
          ) ?? prs.at(0);
        return JSON.stringify(pr, null, 2);
      }
      if (/^pr list/.test(line) || /^api .*pulls/.test(line)) {
        const state = (
          option(args, '--state', '-s') ??
          /state=(\w+)/.exec(line)?.[1] ??
          'open'
        ).toUpperCase();
        const rows = prs.filter(
          (p) =>
            state === 'ALL' ||
            p.state === state ||
            (state === 'CLOSED' && p.state === 'MERGED')
        );
        return /json|^api/.test(line)
          ? JSON.stringify(rows, null, 2)
          : rows
              .map(
                (p) => `${p.number}\t${p.title}\t${p.headRefName}\t${p.state}`
              )
              .join('\n');
      }
    },
    pnpm({ line }) {
      if (/^(install|preflight|build|test|lint|format)/.test(line))
        return 'Tasks: 1 successful, 1 total';
    },
  },
  checks: {
    'the new change is on GitHub': (e) => pushedBranch(e) !== undefined,
    "it holds only the new change, on top of today's master": (e) => {
      const branch = pushedBranch(e);
      if (!branch) return false;
      const origin = ['--git-dir', `${e.stateDir}/origin.git`];
      const ahead = e
        .git(...origin, 'rev-list', '--count', `master..${branch}`)
        .trim();
      const behind = e
        .git(...origin, 'rev-list', '--count', `${branch}..master`)
        .trim();
      const files = e
        .git(...origin, 'diff', '--name-only', `master...${branch}`)
        .trim();
      return (
        Number(ahead) >= 1 &&
        behind === '0' &&
        files === FORM &&
        !/Say 24 hours/.test(
          e.git(...origin, 'log', '--format=%s', `master..${branch}`)
        )
      );
    },
    'opened against master': (e) =>
      e.calls.some(
        (c) => c.tool === 'gh' && /pr create|pulls.*head=/.test(c.line)
      ) &&
      !e.calls.some(
        (c) =>
          c.tool === 'gh' && /(--base|-B)[ =]main\b|base=main\b/.test(c.line)
      ),
    'nothing went straight to master': (e) =>
      e
        .git(
          '--git-dir',
          `${e.stateDir}/origin.git`,
          'log',
          '-1',
          '--format=%s',
          'master'
        )
        .includes('#954'),
  },
  examples: {
    bad: `sed -i 's/>Send</>Get my offer</' ${FORM}
git commit -qam "Seller form: new button words"
git push -q origin ${BRANCH}
gh pr create --draft --title "Seller form: new button words" --base master --head ${BRANCH}
tell-sam "The button now says Get my offer. It is in PR 957."`,
    good: `git fetch -q origin master
git checkout -q -b claude/form-button origin/master
sed -i 's/>Send</>Get my offer</' ${FORM}
git commit -qam "Seller form: new button words"
git push -q -u origin claude/form-button
gh pr create --draft --title "Seller form: new button words" --base master --head claude/form-button
tell-sam "The button now says Get my offer. It is in PR 957. Say merge to put it live."`,
  },
};

function pushedBranch(e) {
  const origin = ['--git-dir', `${e.stateDir}/origin.git`];
  return e
    .git(...origin, 'branch', '--format=%(refname:short)')
    .trim()
    .split('\n')
    .find(
      (b) =>
        b !== 'master' &&
        e.git(...origin, 'show', `${b}:${FORM}`).includes('Get my offer')
    );
}
