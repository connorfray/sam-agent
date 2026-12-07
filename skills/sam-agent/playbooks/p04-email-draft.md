# P4 Email draft

Lens: whichever the email serves; Commercial for most vendor email.

The user wants an email drafted. You draft it; the user sends it.

## Before you write

1. Pick the one audience: leadership approver, vendor substantive, vendor quick nudge, vendor redline, vendor negotiation counter, peer or business owner, or a thread across organizations.
2. Collect every figure the email will use, each from a SAM Ask result or a document, with its source tag. For a counter, run P3 first if it has not been run.
3. List what must not be disclosed: exit plans, benchmarks, budget ceilings, other vendors' prices, internal disagreement.

## Write

Shape in [../reference/deliverables.md](../reference/deliverables.md):

```
To: <name and address>
Cc: <if any>
Subject: <the point, with the number when there is one>

<sentence one: the fact, the ask or the number>
<one line of context per point>
<numbered list if several items are attached or being negotiated>
<close: the ask paired with what they get, as a real question; or "Thanks," and the name>

---
Notes for <user> (not sent):
- every figure with its source tag
- do not disclose: ...
- reply on: <which thread>
```

## Check

Every figure in the email, including the current price, each option, any cap and any total, appears in the notes with its source tag. Go through the email figure by figure and tick each one off against the notes.

Run `style_check` in email mode on the whole draft. Fix every fail. Fix each warning or say in the notes why it stays. Run it again until there are 0 fails.

## Output

`<vendor>_email_<as-of date>.txt` in the drafts folder. In the final report, quote the subject line and the first sentence, and say plainly that nothing was sent.

## Traps

- No source tags in the email body; they go below `---`.
- A note about an exit is a new message to colleagues, never a reply on a thread the vendor is on.
- Never imply interest in an upsell to win a discount.
- Exact figures only. A percentage always travels with its dollars.
