'use client';

import {
  type PackInput,
  draftInvestorPackCopy,
  getPackPreviewUrl,
  saveInvestorPack,
  sendInvestorPack,
  setInvestorPackStatus,
  uploadPackImage,
} from '@/app/actions/investors/packs';
import { penceFrom, pounds, poundsText } from '@/lib/money';
import { smallerPhoto } from '@/lib/smaller-photo';
import type { InvestorPack } from '@repo/database/generated/client';
import {
  EyeIcon,
  ImagePlusIcon,
  Loader2Icon,
  SendIcon,
  SparklesIcon,
  XIcon,
} from 'lucide-react';
import Link from 'next/link';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { useConfirm } from '../../../components/confirm';
import {
  AreaField,
  MoneyField,
  SelectField,
  TextField,
} from '../../../components/form';
import { tell, tryingAgain } from '../../../components/notice';
import { NoticeSpot } from '../../../components/notice-spot';
import { Panel, Section } from '../../../components/page-frame';
import { attempt, sayNotSaved, useSave } from '../../../components/saving';
import { buttonStyle } from '../../../components/seller/button-style';

/**
 * Writes up one home for our investors: a price, the figures, the words and
 * the pictures, then who it goes to. Nothing leaves until "Send" is tapped
 * and answered.
 */

export type Pack = Omit<
  InvestorPack,
  'id' | 'dealId' | 'createdBy' | 'createdAt' | 'updatedAt' | 'publishedAt'
>;

const people = (n: number) => (n === 1 ? '1 investor' : `${n} investors`);

const STATUS: Record<Pack['status'], string> = {
  draft: 'A draft. Nobody has seen it.',
  live: 'Out with investors now.',
  closed: 'Closed. Nobody else can say yes.',
  withdrawn: 'Taken back. The link no longer works.',
};

type Boxes = {
  sellerPrice: string;
  fee: string;
  marketValue: string;
  refurb: string;
  gdv: string;
  rent: string;
  tenure: string;
  epc: string;
  sqft: string;
  headline: string;
  snippet: string;
  summary: string;
  highlights: string;
};

type Pictures = { photos: string[]; renders: string[]; floorPlan: string[] };

/** The action takes pounds, the boxes hold what was typed. */
const inPounds = (text: string) => {
  const pence = penceFrom(text);
  return pence === null ? null : pence / 100;
};

const toInput = (f: Boxes, p: Pictures): PackInput => ({
  headline: f.headline,
  snippet: f.snippet,
  summary: f.summary,
  highlights: f.highlights
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean),
  photos: p.photos,
  renders: p.renders,
  floorPlanUrl: p.floorPlan[0] ?? null,
  sellerPrice: inPounds(f.sellerPrice) ?? 0,
  fee: inPounds(f.fee) ?? 0,
  marketValue: inPounds(f.marketValue),
  refurbEstimate: inPounds(f.refurb),
  gdv: inPounds(f.gdv),
  monthlyRent: inPounds(f.rent),
  tenure: f.tenure || null,
  epcRating: f.epc.trim().toUpperCase() || null,
  floorAreaSqft: Number(f.sqft.replace(/\D/g, '')) || null,
});

/** What has to be there before it can be saved, by box. */
const missing = (f: Boxes) => {
  const short = (text: string, least: number) => text.trim().length < least;
  return {
    sellerPrice: penceFrom(f.sellerPrice) ? null : 'Put in the price agreed.',
    headline: short(f.headline, 3) ? 'It needs a headline.' : null,
    snippet: short(f.snippet, 10) ? 'Write a sentence for the email.' : null,
    summary: short(f.summary, 10) ? 'Say why it is worth buying.' : null,
  };
};

export function PackEditor({
  dealId,
  pack,
  start,
  viewingPhotos,
  recipients,
}: {
  dealId: string;
  pack: Pack | null;
  start: {
    sellerPricePence: number | null;
    marketValuePence: number | null;
    refurbEstimatePence: number | null;
  };
  viewingPhotos: string[];
  recipients: number;
}) {
  const [f, setF] = useState<Boxes>({
    sellerPrice: poundsText(pack?.sellerPricePence ?? start.sellerPricePence),
    fee: poundsText(pack?.feePence),
    marketValue: poundsText(pack?.marketValuePence ?? start.marketValuePence),
    refurb: poundsText(pack?.refurbEstimatePence ?? start.refurbEstimatePence),
    gdv: poundsText(pack?.gdvPence),
    rent: poundsText(pack?.monthlyRentPence),
    tenure: pack?.tenure ?? '',
    epc: pack?.epcRating ?? '',
    sqft: pack?.floorAreaSqft ? String(pack.floorAreaSqft) : '',
    headline: pack?.headline ?? '',
    snippet: pack?.snippet ?? '',
    summary: pack?.summary ?? '',
    highlights: (pack?.highlights ?? []).join('\n'),
  });
  const [pictures, setPictures] = useState<Pictures>({
    photos: pack?.photos ?? [],
    renders: pack?.renders ?? [],
    floorPlan: pack?.floorPlanUrl ? [pack.floorPlanUrl] : [],
  });
  const [changed, setChanged] = useState(false);
  const { busy, save } = useSave();
  const [doing, setDoing] = useState<'draft' | 'look' | 'send' | null>(null);
  const confirm = useConfirm();
  useKeepUnsaved(changed);

  const put = (key: keyof Boxes) => (text: string) => {
    setF((was) => ({ ...was, [key]: text }));
    setChanged(true);
  };
  const box = (key: keyof Boxes) => ({
    value: f[key],
    onChange: (e: { target: { value: string } }) => put(key)(e.target.value),
  });
  const putPictures = (
    kind: keyof Pictures,
    next: (was: string[]) => string[]
  ) => {
    setPictures((was) => ({ ...was, [kind]: next(was[kind]) }));
    setChanged(true);
  };

  const status = pack?.status ?? null;
  const sellerPrice = penceFrom(f.sellerPrice);
  const price = (sellerPrice ?? 0) + (penceFrom(f.fee) ?? 0);
  const worth = penceFrom(f.marketValue);
  const under =
    worth && price > 0 ? Math.round(((worth - price) / worth) * 100) : null;

  // Said by the boxes once a save has been tried, and gone as they are filled.
  const [checked, setChecked] = useState(false);
  const gaps = missing(f);
  const errors = checked ? gaps : null;
  const form = useRef<HTMLDivElement>(null);
  /** Runs what was asked for once nothing is missing, or shows what is. */
  const whenWhole = (go: () => void) => {
    tryingAgain(form);
    if (Object.values(gaps).every((gap) => gap === null)) {
      go();
      return;
    }
    setChecked(true);
    tell('Not yet. Some boxes still need filling in.', {
      as: 'bad',
      about: form,
    });
    requestAnimationFrame(() =>
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    );
  };

  const saveFirst = () => saveInvestorPack(dealId, toInput(f, pictures));
  const run = async (
    what: NonNullable<typeof doing>,
    work: () => Promise<unknown>,
    say: Parameters<typeof save>[1]
  ) => {
    setDoing(what);
    await save(work, say);
    setDoing(null);
  };

  const draft = async () => {
    const wrote = [f.headline, f.snippet, f.summary, f.highlights].some((t) =>
      t.trim()
    );
    if (
      wrote &&
      !(await confirm({
        title: 'Write it again?',
        hint: 'Kept’s words take the place of what is there now.',
        yes: 'Write it again',
        no: 'Keep mine',
      }))
    ) {
      return;
    }
    const i = toInput(f, pictures);
    setDoing('draft');
    await save(
      () =>
        draftInvestorPackCopy(dealId, {
          price: price > 0 ? price / 100 : null,
          marketValue: i.marketValue ?? null,
          refurbEstimate: i.refurbEstimate ?? null,
          gdv: i.gdv ?? null,
          monthlyRent: i.monthlyRent ?? null,
          tenure: i.tenure ?? null,
          epcRating: i.epcRating ?? null,
          floorAreaSqft: i.floorAreaSqft ?? null,
        }),
      {
        say: 'Written. Read it, change it, then save.',
        after: (d) => {
          setF((was) => ({
            ...was,
            headline: d.headline,
            snippet: d.snippet,
            summary: d.summary,
            highlights: d.highlights.join('\n'),
          }));
          setChanged(true);
        },
      }
    );
    setDoing(null);
  };

  const look = () => {
    // Opened on the tap: a phone blocks a page that opens after a wait.
    const tab = window.open('', '_blank');
    run(
      'look',
      async () => {
        await saveFirst();
        return getPackPreviewUrl(dealId);
      },
      {
        say: null,
        after: (r) => {
          setChanged(false);
          const { url } = r as { url: string };
          if (tab) {
            tab.location.href = url;
          } else {
            window.location.href = url;
          }
        },
      }
    ).finally(() => {
      if (tab && tab.location.href === 'about:blank') {
        tab.close();
      }
    });
  };

  const send = async () => {
    const yes = await confirm({
      title: `Send it to ${people(recipients)}?`,
      hint: `They see ${pounds(price)}. ${status === 'live' ? 'The last day to say yes stays the same.' : 'They have two weeks to say yes.'}`,
      yes: 'Send it',
      no: 'Not yet',
    });
    if (yes) {
      run(
        'send',
        async () => {
          await saveFirst();
          return sendInvestorPack(dealId);
        },
        {
          say: null,
          after: (answer) => {
            setChanged(false);
            const r = answer as Awaited<ReturnType<typeof sendInvestorPack>>;
            if (r.failed.length > 0) {
              tell(
                `Sent to ${r.sent} of ${r.total}. It did not reach ${r.failed.join(', ')}.`,
                { as: 'bad' }
              );
            } else {
              tell(`Sent to ${people(r.sent)}.`);
            }
          },
        }
      );
    }
  };

  const change = (to: 'draft' | 'closed' | 'withdrawn', said: string) =>
    save(() => setInvestorPackStatus(dealId, to), { say: said });

  const spare = viewingPhotos.filter((url) => !pictures.photos.includes(url));

  return (
    <div ref={form} className="flex flex-col gap-8">
      {pack && status && (
        <p className="-mt-3 text-base">
          <strong className="font-semibold">{STATUS[status]}</strong>{' '}
          {pack.sentCount > 0 &&
            `Sent to ${people(pack.sentCount)}, looked at ${pack.viewCount} ${pack.viewCount === 1 ? 'time' : 'times'}.`}
        </p>
      )}
      <Section title="The price">
        <Panel className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <MoneyField
              label="We agreed with the seller"
              error={errors?.sellerPrice}
              value={f.sellerPrice}
              onChange={put('sellerPrice')}
            />
            <MoneyField label="Our fee" value={f.fee} onChange={put('fee')} />
          </div>
          <p className="border-t pt-4 text-base">
            Investors see{' '}
            <strong className="font-semibold text-xl tabular-nums">
              {price > 0 ? pounds(price) : 'no price yet'}
            </strong>
            {under !== null &&
              under !== 0 &&
              `, ${Math.abs(under)}% ${under > 0 ? 'under' : 'over'} what it is worth`}
            .
          </p>
        </Panel>
      </Section>

      <Section title="The figures" intro="Leave out what you do not know.">
        <Panel className="grid grid-cols-2 gap-4">
          <MoneyField
            label="Worth now"
            value={f.marketValue}
            onChange={put('marketValue')}
          />
          <MoneyField
            label="Work it needs"
            value={f.refurb}
            onChange={put('refurb')}
          />
          <MoneyField label="Worth after" value={f.gdv} onChange={put('gdv')} />
          <MoneyField
            label="Rent a month"
            value={f.rent}
            onChange={put('rent')}
          />
          <SelectField label="Owned as" {...box('tenure')}>
            <option value="">Not known</option>
            <option value="Freehold">Freehold</option>
            <option value="Leasehold">Leasehold</option>
            <option value="Share of freehold">Share of freehold</option>
          </SelectField>
          <SelectField label="Energy rating" {...box('epc')}>
            <option value="">Not known</option>
            {'ABCDEFG'.split('').map((letter) => (
              <option key={letter}>{letter}</option>
            ))}
          </SelectField>
          <TextField
            label="Size in square feet"
            inputMode="numeric"
            className="col-span-2 sm:col-span-1"
            {...box('sqft')}
          />
        </Panel>
      </Section>

      <Section
        title="The words"
        side={
          <button
            type="button"
            disabled={busy}
            onClick={draft}
            className={`${buttonStyle(false)} flex-none px-4`}
          >
            {doing === 'draft' ? (
              <Loader2Icon
                aria-hidden
                className="size-[1.125rem] animate-spin"
              />
            ) : (
              <SparklesIcon aria-hidden className="size-[1.125rem] text-link" />
            )}
            {doing === 'draft' ? 'Writing…' : 'Write it for me'}
          </button>
        }
      >
        <Panel className="flex flex-col gap-4">
          <TextField
            label="Headline"
            hint="The kind of home, where, and why it is worth a look."
            maxLength={120}
            error={errors?.headline}
            {...box('headline')}
          />
          <AreaField
            label="For the email"
            hint="One or two sentences."
            rows={2}
            maxLength={400}
            error={errors?.snippet}
            {...box('snippet')}
          />
          <AreaField
            label="Why buy it"
            hint="The home, the figures, and what could go wrong."
            rows={6}
            maxLength={4000}
            error={errors?.summary}
            {...box('summary')}
          />
          <AreaField
            label="Short points"
            hint="One on each line, eight at most."
            rows={4}
            {...box('highlights')}
          />
        </Panel>
      </Section>

      <Section
        title="The pictures"
        intro="You need at least one photo to send it."
      >
        <Panel className="flex flex-col gap-6">
          <PictureGroup
            dealId={dealId}
            title="Photos"
            hint="The first one is the cover."
            urls={pictures.photos}
            onChange={(next) => putPictures('photos', next)}
            cover
          />
          {spare.length > 0 && (
            <div>
              <p className="mb-2 font-medium text-sm">
                From the viewing. Tap one to add it
              </p>
              <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                {spare.map((url, i) => (
                  <li key={url}>
                    <button
                      type="button"
                      aria-label={`Add viewing photo ${i + 1}`}
                      data-press
                      onClick={() => putPictures('photos', (p) => [...p, url])}
                      className="block w-full overflow-hidden rounded-xl opacity-75 hover:opacity-100"
                    >
                      {/* biome-ignore lint/nursery/noImgElement: any size, from storage */}
                      <img
                        src={url}
                        alt=""
                        className="aspect-square w-full bg-muted object-cover"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <PictureGroup
            dealId={dealId}
            title="How it could look"
            hint="Drawings, not photos. Investors are told so."
            urls={pictures.renders}
            onChange={(next) => putPictures('renders', next)}
          />
          <PictureGroup
            dealId={dealId}
            title="Floor plan"
            urls={pictures.floorPlan}
            one
            onChange={(next) => putPictures('floorPlan', next)}
          />
        </Panel>
      </Section>

      <Section
        title="Send it"
        intro={
          recipients > 0
            ? `It goes to ${people(recipients)}: everybody on the investors page with an email.`
            : 'There is nobody to send it to yet.'
        }
      >
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => whenWhole(look)}
            className={`${buttonStyle(false)} flex-none px-4`}
          >
            <EyeIcon aria-hidden className="size-[1.125rem]" />
            {doing === 'look' ? 'Opening…' : 'See it as they do'}
          </button>
          {recipients === 0 ? (
            <Link
              href="/investors"
              className={`${buttonStyle(false)} flex-none px-4`}
            >
              Add investors
            </Link>
          ) : (
            status !== 'closed' &&
            status !== 'withdrawn' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => whenWhole(send)}
                className={`${buttonStyle(true)} flex-none px-4`}
              >
                <SendIcon aria-hidden className="size-[1.125rem]" />
                {doing === 'send'
                  ? 'Sending…'
                  : status === 'live'
                    ? 'Send it again'
                    : 'Send it'}
              </button>
            )
          )}
        </div>
        {status && (
          <div className="-ml-2 flex flex-wrap gap-1">
            {status === 'live' && (
              <Quiet
                disabled={busy}
                onClick={() => change('closed', 'Closed.')}
              >
                Close it to new people
              </Quiet>
            )}
            {(status === 'draft' || status === 'live') && (
              <Quiet
                disabled={busy}
                onClick={() => change('withdrawn', 'Taken back.')}
              >
                Take it back
              </Quiet>
            )}
            {(status === 'closed' || status === 'withdrawn') && (
              <Quiet
                disabled={busy}
                onClick={() => change('draft', 'Open again, as a draft.')}
              >
                Open it again
              </Quiet>
            )}
          </div>
        )}
      </Section>

      {(changed || !pack) && (
        <div
          data-save-bar
          className="sticky bottom-[calc(var(--tabs)+--spacing(3)+env(safe-area-inset-bottom))] z-10 flex animate-rise items-center gap-3 rounded-2xl border bg-card py-2 pr-2 pl-4 shadow-lg md:bottom-4"
        >
          <p className="min-w-0 flex-1 text-base">
            {pack ? 'Not saved yet' : 'Save it as a draft'}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              whenWhole(() =>
                save(saveFirst, { after: () => setChanged(false) })
              )
            }
            className={`${buttonStyle(true)} flex-none px-6`}
          >
            {busy && !doing ? 'Saving…' : 'Save'}
          </button>
          <NoticeSpot className="absolute inset-x-0 bottom-full mb-2" />
        </div>
      )}
    </div>
  );
}

function Quiet({
  disabled,
  onClick,
  children,
}: { disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="min-h-11 rounded-lg px-2 font-semibold text-muted-foreground text-sm hover:bg-accent hover:text-foreground disabled:opacity-50"
    >
      {children}
    </button>
  );
}

/** The browser asks before a page with unsaved words is closed. */
function useKeepUnsaved(changed: boolean) {
  useEffect(() => {
    if (!changed) {
      return;
    }
    const hold = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', hold);
    return () => window.removeEventListener('beforeunload', hold);
  }, [changed]);
}

function PictureGroup({
  dealId,
  title,
  hint,
  urls,
  onChange,
  cover = false,
  one = false,
}: {
  dealId: string;
  title: string;
  hint?: string;
  urls: string[];
  onChange: (next: (was: string[]) => string[]) => void;
  /** The first is the cover, and any other can be made it. */
  cover?: boolean;
  /** Room for one only. */
  one?: boolean;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [left, setLeft] = useState(0);

  const add = async (files: File[]) => {
    tryingAgain(picker);
    setLeft(files.length);
    for (const file of files) {
      const data = new FormData();
      data.append('file', await smallerPhoto(file));
      const r = await attempt(async () => ({
        ok: true as const,
        url: (await uploadPackImage(dealId, data)).url,
      }));
      if (r.ok) {
        onChange((was) => (one ? [r.url] : [...was, r.url]));
      } else {
        sayNotSaved(r, undefined, picker);
        break;
      }
      setLeft((n) => n - 1);
    }
    setLeft(0);
  };

  return (
    <div>
      <p className="mb-2 text-sm">
        <span className="block font-medium">{title}</span>
        {hint && <span className="text-muted-foreground">{hint}</span>}
      </p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {urls.map((url, i) => (
          <li key={url} className="relative min-w-0">
            {/* biome-ignore lint/nursery/noImgElement: any size, from storage */}
            <img
              src={url}
              alt={`${title}, ${i + 1}`}
              className="aspect-4/3 w-full rounded-xl bg-muted object-cover"
            />
            <button
              type="button"
              aria-label={`Take off ${title.toLowerCase()} ${i + 1}`}
              onClick={() => onChange((was) => was.filter((u) => u !== url))}
              className="absolute top-1.5 right-1.5 flex size-9 items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm hover:bg-background"
            >
              <XIcon aria-hidden className="size-4" />
            </button>
            {cover &&
              (i === 0 ? (
                <span className="absolute bottom-1.5 left-1.5 rounded-lg bg-foreground px-2.5 py-1 font-medium text-background text-sm">
                  Cover
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    onChange((was) => [url, ...was.filter((u) => u !== url)])
                  }
                  className="absolute bottom-1.5 left-1.5 min-h-9 rounded-lg bg-background/90 px-2.5 font-medium text-sm hover:bg-background"
                >
                  Make it the cover
                </button>
              ))}
          </li>
        ))}
        {!(one && urls.length > 0) && (
          <li>
            <button
              type="button"
              disabled={left > 0}
              onClick={() => picker.current?.click()}
              className="flex aspect-4/3 w-full flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-input border-dashed font-medium text-muted-foreground text-sm hover:bg-accent/50 hover:text-foreground"
            >
              {left > 0 ? (
                <Loader2Icon aria-hidden className="size-6 animate-spin" />
              ) : (
                <ImagePlusIcon aria-hidden className="size-6" />
              )}
              {left > 0 ? `${left} to go` : 'Add'}
            </button>
          </li>
        )}
      </ul>
      <input
        ref={picker}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={!one}
        className="hidden"
        onChange={(e) => {
          add([...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
    </div>
  );
}
