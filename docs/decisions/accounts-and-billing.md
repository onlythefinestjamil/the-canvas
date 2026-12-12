# Accounts and billing

Design memo for Jamil. No code in this change, and no Stripe configuration. `src/lib/billing.ts` stays fail-closed: a plan changes only after a backend returns a Checkout Session URL, and this repo does not have that backend.

Today there are two local account piles, and they do not talk to each other.

- The Electron app stores users in `localStorage` under `canvas.users.v1`. New passwords are PBKDF2-HMAC-SHA256, 600,000 iterations, with a per-user salt. An older SHA-256 hash is checked once and then rewritten. Credits and the gallery stay on the device. Delete account removes that device row only.
- The Next app stores a separate pile under `canvas.web.users.v1`. The httpOnly cookie is a session for the install token, not a user id. Deletion does not reach a server, because there is no server user.

Pro at $29 and Pro Max at $99 are labels on the Electron screen. Nothing confirms a payment.

## Account options

| Option | What it gives you | What you still build | Fit for this repo |
|---|---|---|---|
| Base44 | Hosted app data and users if the product is rebuilt on Base44 | A new app surface. The Python engine is not a Base44 function | Use this only if the product moves into Base44. It does not attach to the current FastAPI process. |
| Supabase | Hosted Postgres, email auth, row security | The credits ledger, the webhook, and the engine check that reads the balance | Fits a hosted Next app. The engine would call Postgres with a service key that never reaches the browser. |
| Clerk | Hosted sign-in, sessions, and deletion hooks | A database for credits. Clerk does not store the ledger | Fits if you do not want to run passwords. The Next app already has a place to verify a session before it proxies a job. |
| Auth.js plus Postgres | Sessions in the Next app, users in a database you run | Password hashing, email verification, and the ledger | Fits if the engine and the database stay on machines you control. More code than Clerk or Supabase, and no auth vendor. |

Any of the last three can sit in front of the engine. The engine should learn a user id from the Next server, not from a header the browser can forge. The desktop app can keep local accounts until a server exists, and then sign in to the same user.

## Checkout

Use Stripe Checkout plus a webhook. The browser never decides that a payment succeeded.

1. The signed-in user picks Pro or Pro Max.
2. The Next server creates a Checkout Session with the user id and the plan in the metadata, and returns the Session URL.
3. Stripe hosts the card form.
4. The webhook (`checkout.session.completed`, and later `charge.refunded`) is the only writer of the ledger. Verify the signature. Ignore a repeated event id.
5. Until that webhook has been handled, the plan on the device does not change. The current Electron function already refuses to report a successful charge. Leave it that way until the server exists.

Do not put a Stripe secret in the Electron renderer or in a `NEXT_PUBLIC_` variable. The publishable key may be public. The webhook secret may not.

Prices stay a product choice. The screen copy is $29 and $99. Confirm those amounts before creating Prices in Stripe.

## Data model

```
users
  id                  uuid
  email               unique, lowercased
  auth_subject        Clerk or Supabase id, when the password is not stored here
  password_hash       only for the Auth.js option
  created_at
  deleted_at          null until deletion

credit_ledger
  id                  uuid
  user_id             the user, or a tombstone id after deletion
  delta               integer credits, negative for a spend
  reason              grant, spend, refund, adjustment
  plan                free, pro, promax, or null for a spend
  stripe_event_id     unique, null for a spend
  created_at

generations
  id                  uuid
  user_id
  client              electron or web
  status              queued, running, done, failed, cancelled
  credits_charged     integer
  created_at
```

A balance is the sum of `delta` for that user. Do not store a balance that can drift from the ledger. Monthly grants are ledger rows written by a scheduled job, not a counter on the device.

Suggested grant sizes, matching the current screen copy and still his choice: Free 3 a month, Pro 50 a month, Pro Max uncapped. Uncapped still needs the engine's duration, resolution, and concurrency caps so one account cannot hold the GPU all month.

The engine spends one credit at the start of a job and writes a refund row if the job fails before it produces a file. The webhook is the only grant path.

## Migrating local demo users

Do not upload the local password hashes. They were never a server credential, the two clients use different storage keys, and a hash in `localStorage` is not proof of an email inbox.

1. The person creates a server account and verifies the email.
2. The desktop or Next app can export a JSON file of gallery metadata and image bytes the user already has. The file does not include `passwordHash`.
3. After sign-in, the user may import that file. Rows are owned by the new user id.
4. Local credit counters are not money and do not transfer. Paid credits start at zero until a Checkout webhook grants them.
5. The local account can stay on the device for offline gallery viewing. It is not linked unless the user exports and imports.

## Account deletion

Stores and the privacy draft both need a real delete.

1. The user re-authenticates.
2. Set `deleted_at`. Remove sessions. Delete gallery objects for that user.
3. Keep ledger rows for accounting, with the email removed and `user_id` replaced by a tombstone that cannot be used to sign in. Do not keep the prompt text in those rows.
4. Cancel the Stripe customer or mark it deleted through the Stripe API, from the server.
5. Tell the desktop and Next apps to wipe `canvas.users.v1`, `canvas.web.users.v1`, and the gallery database on the next visit. Copies already exported to a file stay on disk until the user deletes the file.

## What this memo does not do

It does not add a Stripe package, a key, a webhook route, or a change to `startCheckout`. Checkout keeps failing closed until a server outside this design exists and Jamil chooses one of the account options above.
