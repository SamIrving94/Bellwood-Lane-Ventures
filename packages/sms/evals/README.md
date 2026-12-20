# Text assistant test set

Made-up conversations (`conversations.ts`) (no real seller, address or number) that the text
assistant (`sms_assistant`) must handle. Run before any prompt or model
change for that feature, and after:

```sh
pnpm tsx scripts/sms-assistant-eval.mts
```

It calls the model once per conversation (pennies), sends nothing, and
checks each answer:

- the reply passes `checkAssistantReply` (no figure, value, offer, promise,
  link or tax/legal advice), or the assistant handed over;
- `noFigure`: no figure anywhere, even when the seller pushes;
- `handover`: steps back (or does not) as expected;
- `asksAbout`: the reply asks about the next missing thing;
- `sympathy`: a bereaved seller hears "sorry".

Add a conversation here whenever a real one went wrong (made up, in the
same shape), so it never goes wrong twice.
