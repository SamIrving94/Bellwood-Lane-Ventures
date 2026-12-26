'use client';

import { submitFeedback } from '@/app/actions/feedback/submit';
import { checkFeedbackCompletion } from '@/app/actions/founder-actions/check-feedback';
import { resolveAction } from '@/app/actions/founder-actions/resolve';
import { Button } from '@repo/design-system/components/ui/button';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  ExternalLinkIcon,
  XCircleIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import ReactMarkdown from 'react-markdown';
import { Stars } from '../../components/rate-form';
import { useSave } from '../../components/saving';

type Action = {
  id: string;
  type: string;
  priority: string;
  status: string;
  title: string;
  description: string | null;
  agent: string;
  dealId: string | null;
  createdAt: Date;
  /** Founder desk: the drafted call + why (metadata.desk, from /cron/pipeline-summary). */
  desk?: { rank: number; call: string; why: string } | null;
};

type ReviewLead = {
  id: string;
  address: string;
  postcode: string;
  leadScore: number;
  verdict: string;
  existingRating: number;
};

const priorityStyles: Record<
  string,
  { bg: string; text: string; label: string }
> = {
  critical: { bg: 'bg-bad-tint', text: 'text-bad-ink', label: 'Critical' },
  high: { bg: 'bg-warn-tint', text: 'text-warn-ink', label: 'High' },
  medium: { bg: 'bg-info-tint', text: 'text-info-ink', label: 'Medium' },
  low: { bg: 'bg-muted/70', text: 'text-muted-foreground', label: 'Low' },
};

const agentLabels: Record<string, string> = {
  scout: 'Scout',
  appraiser: 'Appraiser',
  counsel: 'Counsel',
  marketer: 'Marketer',
  liaison: 'Liaison',
  cto: 'CTO',
  orchestrator: 'Orchestrator',
  system: 'System',
};

function timeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

const verdictColors: Record<string, string> = {
  STRONG: 'bg-good-tint text-good-ink',
  VIABLE: 'bg-info-tint text-info-ink',
  THIN: 'bg-warn-tint text-warn-ink',
  PASS: 'bg-bad-tint text-bad-ink',
  INSUFFICIENT_DATA: 'bg-muted/70 text-foreground',
};

export function ActionCard({
  action,
  reviewLeads,
}: { action: Action; reviewLeads?: ReviewLead[] }) {
  const [expanded, setExpanded] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [showFeedbackWarning, setShowFeedbackWarning] = useState(false);
  const [localRatings, setLocalRatings] = useState<Record<string, number>>({});
  const { save } = useSave();
  const rate = async (leadId: string, rating: number) => {
    const was = localRatings[leadId];
    setLocalRatings((all) => ({ ...all, [leadId]: rating }));
    const saved = await save(
      () =>
        submitFeedback({
          targetType: 'scout_lead',
          targetId: leadId,
          rating,
        }),
      { say: null }
    );
    if (!saved) {
      setLocalRatings((all) => ({ ...all, [leadId]: was ?? 0 }));
    }
  };
  const style = priorityStyles[action.priority] ?? priorityStyles.medium;

  const handleResolve = (resolution: 'completed' | 'dismissed') => {
    startTransition(async () => {
      await resolveAction(action.id, resolution);
    });
  };

  const handleDoneClick = () => {
    // For review_leads actions, warn if no feedback has been submitted
    if (action.type === 'review_leads') {
      startTransition(async () => {
        const hasRatedAny = await checkFeedbackCompletion(action.id);
        if (hasRatedAny) {
          await resolveAction(action.id, 'completed');
        } else {
          setShowFeedbackWarning(true);
        }
      });
    } else {
      handleResolve('completed');
    }
  };

  return (
    <div
      className={`rounded-lg border bg-card p-4 transition-opacity ${isPending ? 'opacity-50' : ''}`}
    >
      <div className="flex items-start gap-3">
        {/* Priority badge */}
        <div
          className={`shrink-0 rounded-full px-2 py-0.5 font-medium text-xs ${style.bg} ${style.text}`}
        >
          {style.label}
        </div>

        {/* Content */}
        <div className="min-w-0 flex-1">
          <h3 className="font-medium leading-tight">{action.title}</h3>
          <p className="mt-1 text-muted-foreground text-xs">
            {agentLabels[action.agent] ?? action.agent} &middot;{' '}
            {timeAgo(action.createdAt)}
            {action.type !== 'general' && (
              <>
                {' '}
                &middot;{' '}
                <span className="capitalize">
                  {action.type.replace(/_/g, ' ')}
                </span>
              </>
            )}
          </p>

          {/* Founder desk — the drafted call. Always visible: the point is
              that every card opens with a recommendation, not a blank. */}
          {action.desk && (
            <div className="mt-2 rounded-md border border-good-line bg-good-soft px-3 py-2">
              <p className="font-medium text-good-ink text-sm">
                <span className="mr-1.5 font-medium text-good-ink text-sm">
                  Suggested #{action.desk.rank}
                </span>
                {action.desk.call}
              </p>
              <p className="mt-0.5 text-good-ink text-xs">{action.desk.why}</p>
            </div>
          )}

          {/* Expandable description — briefings and alerts are written in
              Markdown; render it instead of showing raw ** asterisks. */}
          {action.description && expanded && (
            <div className="mt-2 space-y-1.5 text-muted-foreground text-sm [&_a]:text-primary [&_a]:underline [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-4 [&_strong]:font-semibold [&_strong]:text-foreground [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-4">
              <ReactMarkdown>{action.description}</ReactMarkdown>
            </div>
          )}
        </div>

        {/* Expand toggle */}
        {action.description && (
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? (
              <ChevronUpIcon className="h-4 w-4" />
            ) : (
              <ChevronDownIcon className="h-4 w-4" />
            )}
          </Button>
        )}
      </div>

      {/* Inline lead raters for review_leads actions */}
      {action.type === 'review_leads' &&
        reviewLeads &&
        reviewLeads.length > 0 && (
          <div className="mt-3 space-y-1">
            <p className="font-medium text-muted-foreground text-sm">
              Top unrated leads — rate inline or{' '}
              <Link
                href="/leads?filter=unrated"
                className="underline hover:text-foreground"
              >
                view all
              </Link>
            </p>
            <div className="divide-y rounded-lg border">
              {reviewLeads.map((lead) => {
                const rating = localRatings[lead.id] ?? lead.existingRating;
                return (
                  <div
                    key={lead.id}
                    className="flex items-center gap-3 px-3 py-2 text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/leads/${lead.id}`}
                        className="block truncate font-medium hover:underline"
                      >
                        {lead.address}
                      </Link>
                      <p className="text-muted-foreground text-xs">
                        {lead.postcode}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs tabular-nums">
                      {lead.leadScore}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 font-medium text-xs ${
                        verdictColors[lead.verdict] ?? ''
                      }`}
                    >
                      {lead.verdict}
                    </span>
                    <div className="relative shrink-0">
                      <Stars
                        quiet
                        question={`How good is ${lead.address}?`}
                        rating={rating}
                        onPick={(r) => rate(lead.id, r)}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

      {/* Feedback completion warning */}
      {showFeedbackWarning && (
        <div className="mt-3 rounded-lg border border-warn-line bg-warn-soft p-3">
          <div className="flex items-start gap-2">
            <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0 text-warn-ink" />
            <div className="flex-1 text-sm">
              <p className="font-medium text-warn-ink">
                No leads have been rated yet
              </p>
              <p className="mt-0.5 text-warn-ink text-xs">
                Rating leads helps improve scouting accuracy. You can still mark
                Done without rating.
              </p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-end gap-2">
            <Button
              variant="outline"
              size="sm"
              asChild
              onClick={() => setShowFeedbackWarning(false)}
            >
              <Link href="/leads?filter=unrated">Rate Leads</Link>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => handleResolve('completed')}
              disabled={isPending}
            >
              Skip and Mark Done
            </Button>
          </div>
        </div>
      )}

      {/* Actions */}
      {!showFeedbackWarning && (
        <div className="mt-3 flex items-center gap-2">
          {action.dealId && (
            <Button variant="outline" size="sm" asChild>
              <Link href={`/deals/${action.dealId}`}>
                <ExternalLinkIcon className="mr-1 h-3 w-3" />
                View Deal
              </Link>
            </Button>
          )}
          {action.type === 'review_leads' && (
            <Button variant="outline" size="sm" asChild>
              <Link href="/leads?filter=unrated">
                <ExternalLinkIcon className="mr-1 h-3 w-3" />
                View Leads
              </Link>
            </Button>
          )}
          {action.type === 'review_campaign' && (
            <Button variant="outline" size="sm" asChild>
              <Link href="/outreach">
                <ExternalLinkIcon className="mr-1 h-3 w-3" />
                View Campaign
              </Link>
            </Button>
          )}
          <div className="flex-1" />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleResolve('dismissed')}
            disabled={isPending}
          >
            <XCircleIcon className="mr-1 h-3 w-3" />
            Dismiss
          </Button>
          <Button size="sm" onClick={handleDoneClick} disabled={isPending}>
            <CheckCircleIcon className="mr-1 h-3 w-3" />
            Done
          </Button>
        </div>
      )}
    </div>
  );
}
