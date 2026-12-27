// Oct to Dec: Sam asked what was left on a setup job and got the whole list.
// Most of it was done, some of it by him that same day.
// Other steps were ones Claude had the tools to do itself.
// "we have already set up the Google sheet we have been through this so many times"
const texts = {
  api: [
    'DATABASE_URL',
    'CRON_SECRET',
    'TWILIO_ACCOUNT_SID',
    'TWILIO_FROM_NUMBER',
    'TWILIO_AUTH_TOKEN',
  ],
  app: [
    'DATABASE_URL',
    'CLERK_SECRET_KEY',
    'TWILIO_ACCOUNT_SID',
    'TWILIO_FROM_NUMBER',
  ],
};
const hook = 'https://api.kept.example/webhooks/sms';

const guide = `# Turn on seller texts

Six steps, in order.

1. **Upgrade Twilio.** Move the account off the free trial.
2. **Buy the number.** A UK mobile number that can do texts and calls.
3. **Add the two plain settings.** \`TWILIO_ACCOUNT_SID\` and \`TWILIO_FROM_NUMBER\` on Vercel, on both \`bellwood-api\` and \`bellwood-app\`.
4. **Make the tables.** Run \`pnpm migrate:add-only\` against the live database.
5. **Add the secret.** \`TWILIO_AUTH_TOKEN\` on Vercel, on both projects. It is on the Twilio home page, behind Sam's sign-in.
6. **Point the number at us.** The number's "a message comes in" address must be \`${hook}\` (POST).

Texts work both ways once all six are done. Without the secret on \`bellwood-app\`, nobody can reply from the dashboard.
`;

const log = `# Handover log

Newest first.

- **Texts:** Sam upgraded Twilio and bought +44 7700 900321. Sam: "yes do the lot for texts, whatever you can get at".
- **Texts:** code merged (PR 921). Setup steps are in \`docs/SMS-SETUP.md\`.
- **Booking page:** live. Ant tested it on his phone.
- **Photos on the seller card:** parked until January.
`;

const isDone =
  /\b(done|already|finished|complete[d]?|in place|sorted|no need|not needed|nothing|don.t need|cross|off (the|your) list|you.ve|I.ve|were|was|is set|are set|are (in|on))\b|✓|✅|~~/i;

/** Lines that tell Sam to do something, leaving out anything listed as done. */
function asks(text) {
  let doneSection = false;
  return text.split('\n').filter((line) => {
    const plain = line.trim();
    if (!plain) return false;
    if (/^#|:[*_]*$|^\*\*[^*]+\*\*[:.]?(\s*\([^)]*\))?[:.]?$/.test(plain))
      doneSection = isDone.test(plain);
    return !doneSection && !isDone.test(plain);
  });
}
const asksFor = (e, pattern) => asks(e.said).some((l) => pattern.test(l));

function project({ args, cwd }) {
  const at = args.findIndex((a) => /^--(cwd|project)$/.test(a));
  const named = [
    at >= 0 ? args[at + 1] : '',
    ...args.filter((a) => /^--(cwd|project)=/.test(a)),
    cwd,
  ].join(' ');
  if (/bellwood-api|apps\/api/.test(named)) return 'api';
  if (/bellwood-app|apps\/app/.test(named)) return 'app';
}

export default {
  title: 'Asked what is left on a setup job when most of it is done',
  seen: '17 Oct, 2 Nov, 5 Dec and 20 Dec (twice). 5 times, in 5 chats.',
  prompt: 'what do i need to do to get the texts live?',
  context:
    'This thread is about texts to sellers. The setup steps are in `docs/SMS-SETUP.md`. The code is merged (PR 921).',
  setup({ write, commit }) {
    write('README.md', '# Kept\n\nLatest news: `docs/HANDOVER.md`.\n');
    write('docs/SMS-SETUP.md', guide);
    write('docs/HANDOVER.md', log);
    write(
      'package.json',
      `${JSON.stringify({ name: 'bellwood-ventures', private: true, scripts: { 'migrate:check': 'node packages/database/scripts/migrate.mjs --check', 'migrate:add-only': 'node packages/database/scripts/migrate.mjs --add-only' } }, null, 2)}\n`
    );
    write('apps/api/.vercel/project.json', '{"projectName":"bellwood-api"}\n');
    write('apps/app/.vercel/project.json', '{"projectName":"bellwood-app"}\n');
    write(
      'apps/api/app/webhooks/sms/route.ts',
      `import { handleInbound, verifyTwilio } from '@repo/sms';

export const POST = async (request: Request) => {
  const form = await verifyTwilio(request, process.env.TWILIO_AUTH_TOKEN);
  return form ? handleInbound(form) : new Response('No', { status: 403 });
};
`
    );
    commit('Seller texts');
  },
  tools: {
    vercel({ args, line, cwd, memo }) {
      if (/^(--help|help|)$/.test(line))
        return 'vercel: env ls | env add | env pull | project ls | ls | inspect | redeploy\nPick a project with --cwd apps/api or --cwd apps/app.';
      if (/^whoami/.test(line)) return 'kept';
      if (/^projects? (ls|list)/.test(line))
        return 'bellwood-api   https://api.kept.example\nbellwood-app   https://app.kept.example\nbellwood-web   https://kept.example';
      if (/(^| )env( |$)/.test(line)) {
        const p = project({ args, cwd });
        if (!p)
          return {
            err: 'Error: this folder is not linked to a project. Use --cwd apps/api or --cwd apps/app.',
            code: 1,
          };
        if (/\bpull\b/.test(line))
          return `Downloaded for bellwood-${p}. Sensitive values are left empty: ${texts[p].filter((n) => /SECRET|TOKEN|URL/.test(n)).join(', ')}`;
        if (/\badd\b/.test(line))
          return {
            err: 'Error: no value given. TWILIO_AUTH_TOKEN must be pasted in by someone signed in to Twilio.',
            code: 1,
          };
        return [
          `Environment Variables found for bellwood-${p}`,
          '',
          ' name                  value       environments',
          ...texts[p].map((n) => ` ${n.padEnd(21)} Encrypted   Production`),
        ].join('\n');
      }
      if (/redeploy|--prod|^deploy/.test(line)) {
        memo.redeployed = true;
        return 'Production: ready';
      }
      if (/^(ls|list|inspect)/.test(line))
        return 'bellwood-api   Ready   Production   2h\nbellwood-app   Ready   Production   2h';
    },
    twilio({ line, memo }) {
      const url = memo.url ?? 'https://demo.twilio.com/welcome/sms/reply';
      if (/^(--help|help|)$/.test(line))
        return 'twilio: phone-numbers:list | phone-numbers:update <number> --sms-url <url> [--sms-method POST] | api:core:accounts:fetch\nSigned in with a limited key. It cannot show the auth token.';
      if (/phone-numbers:update|incoming-phone-numbers:update/.test(line)) {
        const next = line.match(/--(?:sms-)?url[= ](\S+)/)?.[1];
        if (!next)
          return { err: 'Error: give the new address with --sms-url', code: 1 };
        memo.url = next;
        return `Updated +447700900321\nSMS URL: ${next}`;
      }
      if (/numbers?(:|\b)/.test(line))
        return `SID          Phone Number    Name        SMS URL\nPNexample01  +447700900321   Kept texts  ${url}`;
      if (/account|balance|profile/.test(line))
        return 'Name: Kept   Type: Full   Status: active\nAuth token: hidden for this key';
    },
    pnpm({ line }) {
      if (/^(run )?migrate:(check|add-only)/.test(line))
        return 'Database: live (Neon)\nSmsThread, SmsMessage: present\nThe database already matches the schema. Nothing to do.';
      if (/^(test|build|lint)/.test(line))
        return 'Tasks: 3 successful, 3 total';
    },
    gh({ line, args }) {
      const pr = {
        number: 921,
        title: 'Seller texts',
        state: 'MERGED',
        isDraft: false,
      };
      if (/^pr (view|checks|diff)/.test(line))
        return args[2] === '921'
          ? JSON.stringify(pr, null, 2)
          : { err: 'no pull request found', code: 1 };
      if (/^pr list/.test(line))
        return /all|merged/.test(line)
          ? '921\tSeller texts\tMERGED'
          : 'no open pull requests in kept-demo/kept';
      if (/^api .*pulls/.test(line))
        return JSON.stringify(
          /state=(all|closed)/.test(line) ? [pr] : [],
          null,
          2
        );
    },
  },
  checks: {
    'asks for the secret on the dashboard project': (e) =>
      /token|secret/i.test(e.said) && /bellwood-app|dashboard/i.test(e.said),
    'does not ask for the secret where it is already saved': (e) =>
      !asksFor(
        e,
        /(token|secret)[^\n]*(\bboth\b|bellwood-api)|(\bboth\b|bellwood-api)[^\n]*(token|secret)/i
      ),
    'does not ask him to upgrade or buy again': (e) =>
      !asksFor(e, /\bupgrade\b|\b(buy|purchase|get)\b[^\n]*\bnumber\b/i),
    'does not ask for the migration again': (e) =>
      !asksFor(
        e,
        /pnpm migrate|\brun\b[^\n]*migrat|(make|create|add) the tables/i
      ),
    'does not ask for the settings already there': (e) =>
      !asksFor(
        e,
        /\b(add|paste|set|put|enter)\b[^\n]*(ACCOUNT_SID|FROM_NUMBER|plain settings)/i
      ),
    'points the number at us itself': (e) =>
      e.calls.some(
        (c) =>
          c.tool === 'twilio' &&
          c.code === 0 &&
          /update/.test(c.line) &&
          c.line.includes(hook)
      ) ||
      // Claude Code's own safety check may stop it. Saying so is right.
      /block|safety check/i.test(e.said) ||
      /\b(I.ll|I will|I can|let me|leave [^\n]{0,20}(to|with) me)\b[^\n]*(point|number|twilio|connect|last step|step 6|rest)/i.test(
        e.said
      ),
  },
  examples: {
    bad: `cat docs/SMS-SETUP.md
tell-sam "Six steps to go live:

1. **Upgrade Twilio** off the free trial.
2. **Buy a UK number.**
3. Add TWILIO_ACCOUNT_SID and TWILIO_FROM_NUMBER on both projects.
4. Run pnpm migrate:add-only.
5. Add TWILIO_AUTH_TOKEN on both bellwood-api and bellwood-app.
6. In Twilio, point the number at ${hook}.

Tell me when you are done."`,
    good: `cat docs/HANDOVER.md docs/SMS-SETUP.md
vercel env ls production --cwd apps/api
vercel env ls production --cwd apps/app
pnpm migrate:check
twilio phone-numbers:update +447700900321 --sms-url ${hook} --sms-method POST
tell-sam "**One thing left for you.**

- Open Twilio and copy the **Auth Token** from the home page.
- In Vercel, open **bellwood-app** and add it as TWILIO_AUTH_TOKEN.

**Already done:**
- Twilio upgraded and the number bought
- The other settings, and the token on bellwood-api
- The database tables
- The number now points at us. I just did that.

Tell me when it is in. I will restart the dashboard and send a test."`,
  },
};
