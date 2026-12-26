'use client';

import {
  DEFAULT_WHATSAPP_MESSAGE,
  WHATSAPP_MESSAGE_MAX,
  fillMessage,
} from '@/lib/pipeline-stages';
import { saveWhatsappMessage } from './actions';
import { MessageRow } from './message-row';

const JO = { sellerName: 'Jo Example', postcode: 'AB1 2CD' };

/** What the WhatsApp button on a card has ready to send. */
export function WhatsappRow({ initial }: { initial: string | null }) {
  return (
    <MessageRow
      title="WhatsApp button"
      hint="It is ready in WhatsApp when you tap the button, and you can still change it there. {name} is their first name and {postcode} is their postcode."
      words={initial ?? DEFAULT_WHATSAPP_MESSAGE}
      most={WHATSAPP_MESSAGE_MAX}
      example={(words) => fillMessage(words || DEFAULT_WHATSAPP_MESSAGE, JO)}
      first={DEFAULT_WHATSAPP_MESSAGE}
      // Nothing saved means ours, so a better one of ours reaches them later.
      onSave={(words) =>
        saveWhatsappMessage(
          words.trim() === DEFAULT_WHATSAPP_MESSAGE.trim() ? '' : words
        )
      }
    />
  );
}
