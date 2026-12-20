import Link from 'next/link';

/**
 * The line under every seller contact form that tells people we will call
 * and text them (founders, 20 Dec 2026). Since that day the first text and
 * the text assistant send by themselves (docs/SMS.md), so a seller must be
 * told, before they press the button, that a text is coming and how to stop
 * it. UK GDPR asks us to say how we will use the number; PECR treats texts
 * about their own enquiry as service messages, which is why we say "about
 * this enquiry only" and never send marketing to it. If texts ever carry
 * anything else, this line and the privacy notice change first.
 *
 * Keep it this short: it sits right under the button, and it must be read.
 */
export function ContactConsent({ className = '' }: { className?: string }) {
  return (
    <p className={className}>
      We&rsquo;ll call, text or email you about this enquiry only. Reply STOP to
      any text and we stop. We never sell your details.{' '}
      <Link className="underline" href="/legal/privacy#texts">
        Privacy notice
      </Link>
    </p>
  );
}
