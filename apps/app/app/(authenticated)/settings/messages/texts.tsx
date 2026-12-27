'use client';

import { Say } from '@/lib/say';
import {
  AB_MIN_EACH,
  DEFAULT_SMS_SETTINGS,
  type SmsSettings,
  type VariantStats,
  abWinner,
  dayLabel,
  fillTemplate,
  firstTextFor,
  holidayTextFor,
  isHolidayOn,
  isRealDay,
  nudgeFor,
} from '@repo/sms/rules';
import { useRef, useState } from 'react';
import { useConfirm } from '../../components/confirm';
import { TextField } from '../../components/form';
import { tryingAgain } from '../../components/notice';
import { Panel, Section } from '../../components/page-frame';
import { sayNotSaved, tried, useSave } from '../../components/saving';
import { buttonStyle } from '../../components/seller/button-style';
import { SwitchRow } from '../../components/switch-row';
import { pickFirstTextWinner, saveSmsSettings } from './actions';
import { MessageRow } from './message-row';

/**
 * Everything about texts to sellers: what goes by itself, the words of each
 * one, and the test of two first texts. A switch saves as you tap it, and
 * each message saves on its own. Saving checks the words against our rules.
 */

/** A made-up seller, for the examples. */
const JO = {
  name: 'Jo',
  host: 'Ant',
  link: 'https://calendar.app.google/sample',
  callTime: 'Tuesday 10am',
  caller: 'Ant',
  choice: 'later today or tomorrow morning',
  when: 'Tue 5 Jan, 2pm',
  times:
    '1. Tue 5 Jan, 10am\n2. Tue 5 Jan, 1pm\n3. Wed 6 Jan, 10am\nReply 1, 2 or 3.',
};

const CALL_TEXTS = [
  {
    key: 'offerTimes',
    title: 'Times to pick from',
    hint: 'Sent once we have their address. It must have {times} and {link}. You can use {name} and {caller}.',
  },
  {
    key: 'firstTextOfferTimes',
    title: 'Times to pick from, as the first text',
    hint: 'When the form gave the address. It must have {times} and {link}. You can use {name} and {caller}.',
  },
  {
    key: 'held',
    title: 'They picked a time',
    hint: 'It is only held until you say yes, so do not call it booked. It must have {when}. You can use {caller} and {link}.',
  },
  {
    key: 'confirmed',
    title: 'You said yes',
    hint: 'It must have {when}. You can use {caller} and {link}.',
  },
  {
    key: 'cantMake',
    title: 'You said no',
    hint: 'It must have {when} and {link}. You can use {caller}.',
  },
  {
    key: 'timeGone',
    title: 'Somebody else took that time',
    hint: 'It must have {link}.',
  },
] as const;

const OTHER_TEXTS = [
  {
    key: 'nudge',
    title: 'Reminder, the next day',
    hint: 'Sent once if they never replied, and never on Christmas Day, Boxing Day or New Year’s Day. While you are away it also says when you are back. You can use {name} and {caller}.',
  },
  {
    key: 'closingWithLink',
    title: 'Booking text',
    hint: 'Sent once we have their address. It offers a time to call, and then the assistant stops. It must have {link}. You can use {name}, {caller} and {choice}.',
  },
  {
    key: 'closingNoLink',
    title: 'Booking text, with no booking page',
    hint: 'You can use {name}, {caller} and {choice}.',
  },
  {
    key: 'inheritedLine',
    title: 'Kind words for an inherited home',
    hint: 'Added after “Hi Jo, it’s Kept.” when the home was inherited.',
  },
  {
    key: 'botAnswer',
    title: 'Answer to “Is this a real person?”',
    hint: 'It must say it is an assistant. You can use {caller}.',
  },
  {
    key: 'handover',
    title: 'When the assistant hands over to you',
    hint: 'You can use {name}.',
  },
  {
    key: 'stopConfirm',
    title: 'Answer to STOP',
    hint: 'The very last text they get.',
  },
] as const;

const NAME_HINT =
  '{name} is their first name. End with a question, so they reply. “Reply STOP to stop texts.” is added if you leave it out.';

const share = (n: number, of: number) =>
  of > 0 ? `${Math.round((n / of) * 100)}%` : 'none yet';

/** One save at a time, each on top of the one before it. */
function useTexts(initial: SmsSettings) {
  const [now, setNow] = useState(initial);
  const last = useRef(initial);
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const change = (part: Partial<SmsSettings>) => {
    const run = queue.current.then(async () => {
      const next = { ...last.current, ...part };
      const r = await saveSmsSettings(next);
      if (!r.ok) {
        // Its own words say which rule was broken.
        throw new Say(r.error);
      }
      last.current = next;
      setNow(next);
    });
    queue.current = run.catch(() => undefined);
    return run;
  };

  /** A switch moves on the tap, and goes back if it did not save. */
  const flip = async (part: Partial<SmsSettings>) => {
    setNow((was) => ({ ...was, ...part }));
    const about = `texts ${Object.keys(part)}`;
    tryingAgain(about);
    const r = await tried(() => change(part));
    if (!r.ok) {
      setNow(last.current);
      sayNotSaved(r, () => flip(part), about);
    }
  };
  /** The server has changed them already. */
  const put = (part: Partial<SmsSettings>) => {
    last.current = { ...last.current, ...part };
    setNow(last.current);
  };
  return { now, change, flip, put };
}

export function Texts({
  initial,
  stats,
}: { initial: SmsSettings; stats: VariantStats[] | null }) {
  const { now, change, flip, put } = useTexts(initial);
  const away = isHolidayOn(now);
  const dayKnown = isRealDay(now.holidayBackOn);

  return (
    <>
      <Section title="What goes by itself">
        <Panel flush>
          <SwitchRow
            title="The first text"
            hint="Within a minute of every enquiry with a mobile number. From 8am to 9pm: a late one gets it at 8am."
            on={now.autoFirstText}
            onChange={(autoFirstText) => flip({ autoFirstText })}
          />
          <SwitchRow
            title="The assistant’s replies"
            hint="It asks for the address, why they are selling, their full name and a time to call. It never gives a price. If anything is odd, it stops and emails you."
            on={now.assistantOn}
            onChange={(assistantOn) => flip({ assistantOn })}
          />
        </Panel>
      </Section>

      <Section
        title="When you are away"
        intro={
          away
            ? `On now. It stops by itself on ${dayLabel(now.holidayBackOn)}.`
            : 'The second text says when you are back, and does not offer a call.'
        }
      >
        <Panel flush>
          <SwitchRow
            title="We are away"
            on={now.holidayOn}
            onChange={(holidayOn) => flip({ holidayOn })}
          />
          <div className="border-t p-5">
            <TextField
              label="First day back"
              type="date"
              value={now.holidayBackOn}
              onChange={(e) =>
                e.target.value && flip({ holidayBackOn: e.target.value })
              }
              className="max-w-52"
            />
          </div>
          <MessageRow
            title="Second text while you are away"
            hint="Sent once we have their address. It must have {backOn}, the day you are back. You can use {name}."
            words={now.holidayText}
            first={DEFAULT_SMS_SETTINGS.holidayText}
            example={(holidayText) =>
              dayKnown
                ? holidayTextFor({ ...now, holidayText }, 'Jo')
                : 'Pick the day you are back.'
            }
            onSave={(holidayText) => change({ holidayText })}
          />
        </Panel>
      </Section>

      <Section title="First text">
        <Panel flush>
          <MessageRow
            // When a test ends, the words here may be the other version's.
            key={now.firstTextB ? 'a' : 'only'}
            title={
              now.firstTextB
                ? 'First text, version A'
                : 'When we need the address'
            }
            hint={NAME_HINT}
            words={now.firstText}
            first={DEFAULT_SMS_SETTINGS.firstText}
            example={(words) => firstTextFor(words, 'Jo Example')}
            onSave={(firstText) => change({ firstText })}
          />
          <MessageRow
            title="When the form gave the address"
            hint="It goes straight to a time to call. You can use {name}, {caller} (who takes the call) and {choice} (picked from the time of day)."
            words={now.firstTextHaveAddress}
            first={DEFAULT_SMS_SETTINGS.firstTextHaveAddress}
            example={(words) => fillTemplate(words, JO)}
            onSave={(firstTextHaveAddress) => change({ firstTextHaveAddress })}
          />
          <MessageRow
            title={
              now.firstTextB ? 'First text, version B' : 'Try a second version'
            }
            hint="Write another first text to see which gets more replies. Leave it empty for no test."
            words={now.firstTextB ?? ''}
            none="No test running"
            example={(words) => firstTextFor(words, 'Jo Example')}
            onSave={(words) =>
              change({
                firstTextB: words.trim() || null,
                ...(words.trim() ? {} : { abTestOn: false }),
              })
            }
          />
          {now.firstTextB && (
            <SwitchRow
              title="Test A against B"
              hint="Half of new sellers get A and half get B. The same seller always gets the same one."
              on={now.abTestOn}
              onChange={(abTestOn) => flip({ abTestOn })}
            />
          )}
          {now.firstTextB && stats?.some((v) => v.sent > 0) && (
            <Results
              stats={stats}
              onKept={(variant) =>
                put({
                  firstText:
                    (variant === 'B' && now.firstTextB) || now.firstText,
                  firstTextB: null,
                  abTestOn: false,
                })
              }
            />
          )}
        </Panel>
      </Section>

      <Section
        title="Booking a call"
        intro="Used when your hours are on, in Booking a call."
      >
        <Panel flush>
          {CALL_TEXTS.map(({ key, title, hint }) => (
            <MessageRow
              key={key}
              title={title}
              hint={hint}
              words={now[key]}
              first={DEFAULT_SMS_SETTINGS[key]}
              example={(words) => fillTemplate(words, JO)}
              onSave={(words) => change({ [key]: words })}
            />
          ))}
        </Panel>
      </Section>

      <Section title="Other texts">
        <Panel flush>
          {OTHER_TEXTS.map(({ key, title, hint }) => (
            <MessageRow
              key={key}
              title={title}
              hint={hint}
              words={now[key]}
              first={DEFAULT_SMS_SETTINGS[key]}
              example={(words) =>
                key === 'nudge'
                  ? nudgeFor({ ...now, nudge: words }, JO, new Date())
                  : fillTemplate(words, JO)
              }
              onSave={(words) => change({ [key]: words })}
            />
          ))}
        </Panel>
      </Section>
    </>
  );
}

/** How the two first texts are doing. */
function Results({
  stats,
  onKept,
}: { stats: VariantStats[]; onKept: (variant: 'A' | 'B') => void }) {
  const confirm = useConfirm();
  const { busy, save } = useSave();
  const winner = abWinner(stats);

  const keep = async (variant: 'A' | 'B') => {
    const yes = await confirm({
      title: `Keep version ${variant}?`,
      hint: 'The test ends, and every new seller gets this one. The other is thrown away.',
      yes: `Keep ${variant}`,
      no: 'Go on testing',
    });
    if (yes) {
      save(() => pickFirstTextWinner(variant), {
        say: `Version ${variant} is now the first text.`,
        after: () => onKept(variant),
      });
    }
  };

  return (
    <div className="flex flex-col gap-4 border-t p-5">
      <p className="font-medium">
        {winner
          ? `Version ${winner} gets clearly more replies.`
          : `Too early to tell. Wait until each has gone to ${AB_MIN_EACH}, and one is clearly ahead.`}
      </p>
      {stats.map((v) => (
        <div
          key={v.variant}
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
        >
          <p className="min-w-0 flex-1 basis-60">
            <span className="font-semibold">Version {v.variant}</span>
            <span className="block text-muted-foreground text-sm">
              Sent {v.sent}. Replied: {share(v.replied, v.sent)}. Gave
              everything we asked: {share(v.allFour, v.sent)}. Said STOP:{' '}
              {share(v.stopped, v.sent)}.
            </span>
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => keep(v.variant)}
            className={`${buttonStyle(winner === v.variant)} flex-none px-4`}
          >
            Keep {v.variant}
          </button>
        </div>
      ))}
    </div>
  );
}
