import { database } from '@repo/database';
import { WHATSAPP_MESSAGE_KEY } from './pipeline-stages';

/**
 * The founders' own WhatsApp button wording (Settings → Messages), or null
 * for the default. Never breaks a page: a failed read is the default.
 */
export async function getWhatsappTemplate(): Promise<string | null> {
  const row = await database.setting
    .findUnique({
      where: { key: WHATSAPP_MESSAGE_KEY },
      select: { value: true },
    })
    .catch(() => null);
  const v = row?.value as { text?: unknown } | null | undefined;
  return typeof v?.text === 'string' && v.text.trim() ? v.text : null;
}
