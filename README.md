<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="frontend/src/assets/logos/brand-lockup-white.png">
  <img src="frontend/src/assets/logos/brand-lockup.png" alt="TokenPap - Smart Metering & Vending Solutions" width="460">
</picture>

<br><br>

**From an M-Pesa PIN to a lit bulb.**

TokenPap turns mobile money into prepaid electricity and water tokens, delivered by SMS,<br>
and gives landlords one place to run the rent behind every meter.

![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=node.js&logoColor=white)
![Fastify](https://img.shields.io/badge/Fastify-5-000000?logo=fastify&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-end%20to%20end-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Prisma%207-4169E1?logo=postgresql&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Socket.IO](https://img.shields.io/badge/Socket.IO-live%20events-010101?logo=socket.io&logoColor=white)
![M-Pesa](https://img.shields.io/badge/M--Pesa-STK%20%C2%B7%20C2B-00A651)
![STS](https://img.shields.io/badge/STS-Prism%20vending-0B1F4B)

[Quick start](#quick-start) · [How it works](#the-journey-of-a-token) · [API](#api-reference) · [Operations](#operations-toolkit) · [Troubleshooting](#troubleshooting)

</div>

---

## Table of contents

- [Overview](#overview)
- [Architecture](#architecture)
- [The journey of a token](#the-journey-of-a-token)
- [Who uses TokenPap](#who-uses-tokenpap)
- [Token types](#token-types)
- [Rent management](#rent-management)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [API reference](#api-reference)
- [Data model](#data-model)
- [Project structure](#project-structure)
- [Operations toolkit](#operations-toolkit)
- [Deployment](#deployment)
- [Migrating from the legacy system](#migrating-from-the-legacy-system)
- [Troubleshooting](#troubleshooting)
- [Production checklist](#production-checklist)
- [References](#references)

---

## Overview

A prepaid meter only understands one thing: a 20-digit STS token. A customer only wants one thing: the lights on. TokenPap is everything in between.

| | What it does |
|---|---|
| **Sell** | Takes payment by M-Pesa STK push, Safaricom C2B or the NCBA paybill |
| **Vend** | Issues the token through the **Prism** STS vending network, over Thrift and TLS |
| **Deliver** | Sends the token by SMS, shows it on the payment page and keeps it in the customer's history |
| **Manage** | Gives admins, vendors and landlords their own meters, customers, prices and reports |
| **Collect** | Bills rent, keeps a ledger for every lease and reconciles payments that didn't match |

It replaces the original Laravel and MongoDB system, and keeps the same webhook URLs so payment providers need no changes.

---

## Architecture

```mermaid
flowchart LR
    subgraph People
        C[Customer or tenant]
        O[Admin, vendor or landlord]
    end

    subgraph TokenPap
        W[React web app]
        A[Fastify API]
        J[Background jobs<br/>rent billing and<br/>payment reconciler]
        D[(PostgreSQL)]
    end

    subgraph Providers
        M[Safaricom Daraja]
        N[NCBA paybill]
        P[Prism STS]
        S[SMS gateway]
    end

    C --> W
    O --> W
    W <-->|REST and Socket.IO| A
    A <--> D
    J <--> D
    J -->|STK query| M
    A <-->|STK push, callback, C2B| M
    N -->|payment webhook| A
    A <-->|Thrift over TLS| P
    A -->|token SMS| S
```

The API and Socket.IO share one HTTP server. The background jobs run in the same process, so there is no separate worker or queue to deploy.

---

## The journey of a token

```mermaid
sequenceDiagram
    autonumber
    participant U as Customer
    participant T as TokenPap API
    participant M as Safaricom Daraja
    participant P as Prism STS
    participant S as SMS gateway

    U->>T: Meter number, phone and amount
    T->>M: STK push
    M-->>T: CheckoutRequestID
    T-->>U: Check your phone
    M->>U: M-Pesa PIN prompt
    U->>M: Enters PIN
    alt Callback arrives
        M->>T: Payment result
    else Callback is late or lost
        T->>M: STK query
        M-->>T: Payment result
    end
    T->>P: Issue credit token
    P-->>T: 20-digit token
    T->>S: Token SMS
    S-->>U: Your token
    T-->>U: Token on the payment page
```

### Four ways to pay, one vending pipeline

| Route | Starts with | Matched to a meter by |
|---|---|---|
| **STK push** | The customer pays on `/buy` or in their account | The meter number sent as the reference |
| **NCBA paybill** | `POST /api/notifications/ncba` | `TILL#METER`, or the till and the meter in separate fields |
| **Safaricom C2B** | `POST /api/mpesa/c2b/confirmation` | The account reference |
| **Manual vend** | An admin, vendor or landlord uses **Token Vending** | The meter they select |

### Built for the bad days

- **Lost callbacks don't lose payments.** After 20 seconds, the API asks Safaricom for the result itself. A background sweep covers customers who closed the page.
- **No double vending.** A payment can leave `PENDING` only once, and the M-Pesa receipt number is unique, so a repeated webhook is ignored.
- **Failed vends are recorded.** If Prism is down, the payment stays confirmed, the failure is logged and the customer receives a payment confirmation. An admin can then vend it again.
- **Unmatched money is visible.** Payments with a wrong account number appear in **Collections**, where they can be vended, posted to a lease, refunded or written off.

---

## Who uses TokenPap

| Role | Signs in with | What they do |
|---|---|---|
| `SUPER_ADMIN` | Password | Everything, including managing other super admins |
| `ADMIN` | Password | Vendors, landlords, meters, customers, settings, audit log and Prism test |
| `VENDOR` | Password (email, username or account ID) | Prices their own meters, manages customers, vends tokens, sets branding and SMS gateway |
| `LANDLORD` | Password | Properties, units, tenants, leases, rent, staff and token vending |
| `LANDLORD_STAFF` | Password | Works for one landlord, limited by role and optionally by property |
| `TENANT` | One-time code by SMS | Sees their lease and balance, and reports payments |
| `CUSTOMER` | One-time code by SMS, or Google | Buys tokens and sees their purchase history |

Vendors can register themselves at `/register`, and stay `PENDING` until an admin approves them. Anyone can buy a token at `/buy` or find one at `/track-token` without an account.

<details>
<summary><strong>What each landlord staff role can do</strong></summary>

| Permission | Manager | Accountant | Caretaker | Viewer |
|---|:-:|:-:|:-:|:-:|
| View properties, tenants, leases, ledger and meters | ✅ | ✅ | ✅ | ✅ |
| Record payments | ✅ | ✅ | ✅ | |
| Manage tenants | ✅ | | ✅ | |
| Manage properties and leases | ✅ | | | |
| Charges, deposits, expenses and reversals | ✅ | ✅ | | |
| View reports | ✅ | ✅ | | ✅ |
| Manage staff and locations | | | | |

Only the landlord can manage staff and locations. Permissions are defined in [`access.ts`](backend/src/modules/rentals/access.ts) and enforced by the API.

</details>

---

## Token types

| Type | What it does to the meter | Setup needed |
|---|---|---|
| `CREDIT` | Adds units, bought by value (KES) or by units | None |
| `CLEAR_TAMPER` | Clears the tamper state | None |
| `CLEAR_CREDIT` | **Wipes the remaining balance** | None, but check the register for your meter type |
| `SET_MAX_OVERDRAFT` | Sets the overdraft limit | `TOKEN_CONTROL_MAX_OVERDRAFT_INDEX` from the meter manufacturer |

Clear tamper and clear credit are standard STS engineering tokens. Max overdraft is different: each manufacturer chooses its own control index, so it stays disabled until you set one.

<table>
<tr>
<td width="56" align="center">🛑</td>
<td>

**Get the index from the manufacturer**<br>
Never guess a control index. Prism can issue a valid token that changes a different setting on the meter.

</td>
</tr>
</table>

**Where the STS key values come from.** For supply group (SGC), key revision (KRN), tariff index (TI), encryption algorithm (EA) and key expiry (KEN), the first value found is used:

```text
The meter's own value  →  Settings > Vending Control  →  Built-in default
```

---

## Rent management

Landlords run the whole tenancy next to the meters that power it.

- **Portfolio:** group properties by location, add units one by one or in bulk, and link one meter to each unit.
- **Leases:** monthly, quarterly, semi-annual or annual billing, with deposits, statements and early termination.
- **Automatic billing:** an hourly job posts rent that has fallen due. Each billing period has a unique key, so a tenant is never charged twice for it.
- **Append-only ledger:** entries are never edited. A mistake is corrected with a reversal, so the history stays intact.
- **Rent by M-Pesa:** send the tenant an STK prompt. The money goes to the landlord's own Daraja account and posts to the lease.
- **Tenant portal:** tenants check their balance and report payments, which the landlord confirms or rejects.
- **Reports:** arrears and income summaries across the portfolio.

---

## Quick start

### Prerequisites

- **Node.js 22** and npm (the version used by the deployment build)
- A **PostgreSQL** database
- **Prism** credentials, to issue tokens
- **Daraja** credentials, to take M-Pesa payments ([developer.safaricom.co.ke](https://developer.safaricom.co.ke))

You can start the app and sign in without Prism or Daraja credentials. You only need them to vend and take payments.

### 1. Start the API

```bash
cd backend
cp .env.example .env          # set DATABASE_URL, DIRECT_URL and JWT_SECRET
npm install
npx prisma migrate deploy
npm run db:seed               # prints the super admin password once - save it
npm run dev                   # http://localhost:3000/api
```

### 2. Start the web app

```bash
cd frontend
cp .env.example .env          # the defaults point to the local API
npm install
npm run dev                   # http://localhost:5173
```

### 3. Sell your first token

1. Sign in as the super admin created by the seed.
2. Add M-Pesa and SMS credentials under **Settings**.
3. Create a vendor, then create a meter and assign it to them.
4. Sign in as the vendor and set the meter's price per unit.
5. Check the Prism connection under **Prism test**.
6. Open `/buy`, enter the meter number and pay.

<table>
<tr>
<td width="56" align="center">💡</td>
<td>

**Testing locally**<br>
Safaricom can't send callbacks to `localhost`. Payments still complete during development because the API asks Safaricom for the result, but use a tunnel such as ngrok to test the callback itself.

</td>
</tr>
</table>

---

## Configuration

### Backend: `backend/.env`

Only `DATABASE_URL` and `JWT_SECRET` are required to start. See [`.env.example`](backend/.env.example) for the full list.

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection used by the app. `?schema=` selects the schema, so TokenPap can share a database with other apps. |
| `DIRECT_URL` | Direct connection for migrations, which can't run through a transaction pooler |
| `JWT_SECRET` | Signs sessions. At least 16 characters. |
| `ENCRYPTION_KEY` | Encrypts saved gateway credentials. Defaults to `JWT_SECRET`. |
| `CORS_ORIGIN` | Allowed web origins, separated by commas. `*` allows any. |
| `APP_URL`, `FRONTEND_URL` | Public URLs of the API and web app |
| `PRISM_TOKEN_HOST`, `PRISM_TOKEN_PORT` | Prism server |
| `PRISM_TOKEN_USERNAME`, `PRISM_TOKEN_PASSWORD`, `PRISM_TOKEN_REALM` | Prism sign-in |
| `PRISM_TLS_VERIFY` | Set to `true` to verify Prism's certificate. Off by default. |
| `TOKEN_CONTROL_*` | Manufacturer-specific control tokens. See [Token types](#token-types). |
| `NCBA_PAYBILL_USERNAME`, `NCBA_PAYBILL_PASSWORD`, `NCBA_PAYBILL_SHORTCODE` | Credentials NCBA sends with each notification, and the paybill number |
| `SMTP_*`, `MAIL_FROM` | Password-reset email (optional) |
| `GOOGLE_*` | Google sign-in for customers (optional) |

### Frontend: `frontend/.env`

| Variable | Local value |
|---|---|
| `VITE_API_BASE_URL` | `http://localhost:3000/api` |
| `VITE_SOCKET_URL` | `http://localhost:3000` |

### Set in the app, not in `.env`

M-Pesa and SMS credentials are entered under **Settings** and stored encrypted with AES-256-GCM. Each payment uses the Daraja account of the vendor or landlord who owns the meter, or the global account if they have none.

<table>
<tr>
<td width="56" align="center">🔐</td>
<td>

**Protect this key**<br>
Changing `ENCRYPTION_KEY` makes saved credentials unreadable. If you never set one, changing `JWT_SECRET` has the same effect.

</td>
</tr>
</table>

---

## API reference

Base URL: `http://localhost:3000/api`. Send the token from `/auth/login` as `Authorization: Bearer <token>`.

### Public

| Method | Path | Description |
|---|---|---|
| `POST` | `/mpesa/stkpush` | Start a payment: `{ phone, amount, reference }`, where `reference` is the meter number |
| `GET` | `/mpesa/query/:checkoutRequestId` | Payment status and tokens. Add `?wait=1` to hold the request until there is a result. |
| `GET` | `/public/tokens/search?q=` | Find tokens by exact meter or phone number |
| `GET` | `/public/tokens/paybill/:meterNumber` | The paybill and exact account number for a meter |
| `POST` | `/public/vendor-registrations` | Vendor self-registration |
| `POST` | `/public/enquiries` | Contact form |

### Webhooks

| Provider | Path |
|---|---|
| M-Pesa STK callback | `POST /mpesa/callback` |
| Safaricom C2B | `POST /mpesa/c2b/validation` and `POST /mpesa/c2b/confirmation` |
| NCBA paybill | `POST /notifications/ncba` |

### Signed in

| Area | Path | Used by |
|---|---|---|
| Sessions, one-time codes, password reset | `/auth` | Everyone |
| Vending and transaction history | `/tokens` | Vending: admins, vendors, landlords. History: everyone, limited to their own. |
| Meters | `/meters` | Admins, vendors and landlords |
| Customers | `/customers` | Admins and vendors |
| Collections and reconciliation | `/collections` | Admins, vendors, landlords and staff |
| Properties, leases, ledger, reports, staff | `/landlord` | Landlords and staff |
| Tenant portal | `/tenant` | Tenants |
| Vendor profile, branding and gateways | `/vendor` | Vendors |
| Partner accounts | `/vendors`, `/landlords` | Admins |
| Payment records and recovery | `/payments` | Admins |
| Settings, operators, audit log, Prism test | `/settings`, `/admin` | Admins |

<details>
<summary><strong>Example: buy a token</strong></summary>

```bash
curl -X POST http://localhost:3000/api/mpesa/stkpush \
  -H "Content-Type: application/json" \
  -d '{"phone":"0712345678","amount":100,"reference":"12345678901"}'
```

```json
{
  "ok": true,
  "data": {
    "checkoutRequestId": "ws_CO_241220261430053925",
    "merchantRequestId": "29115-34620561-1",
    "customerMessage": "Success. Request accepted for processing"
  }
}
```

Then wait for the result:

```bash
curl "http://localhost:3000/api/mpesa/query/ws_CO_241220261430053925?wait=1"
```

```json
{
  "ok": true,
  "data": {
    "status": "CONFIRMED",
    "amount": "100",
    "resultCode": "0",
    "resultDesc": "The service request is processed successfully.",
    "mpesaReceipt": "NLJ7RT61SV",
    "accountReference": "12345678901",
    "purpose": null,
    "tokens": ["12345678901234567890"],
    "smsSent": true
  }
}
```

`status` is `PENDING`, `CONFIRMED` or `FAILED`. A failed payment includes `failureReason`. A confirmed payment whose token could not be issued includes `vendError`.

</details>

<details>
<summary><strong>Example: vend manually</strong></summary>

```bash
curl -X POST http://localhost:3000/api/tokens/generate \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"meterId":"<meter-id>","tokenType":"CREDIT","vendMode":"VALUE","amount":100,"sendSms":true}'
```

Use `"vendMode": "UNIT"` to enter units instead of KES. For control tokens, leave out `amount` and `vendMode`.

</details>

<details>
<summary><strong>Live events</strong></summary>

Connect with Socket.IO and pass the session token. Admins and the meter's owner receive `transaction:created` for each successful vend, and for failed vends of incoming payments.

```js
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000', { auth: { token } });
socket.on('transaction:created', ({ meterNumber, amount, status }) => {
  console.log(meterNumber, amount, status);
});
```

</details>

### Errors

Except for the provider webhooks, errors look like `{ "ok": false, "message": "..." }`.

| Status | Meaning |
|:-:|---|
| `400` | Invalid input, or M-Pesa rejected the request |
| `401` / `403` | Not signed in / not allowed |
| `404` / `409` | Not found / already exists |
| `422` | Valid request that can't be carried out, such as a meter with no price |
| `429` | Too many requests |
| `502` | Prism rejected the request or could not be reached |

---

## Data model

```mermaid
erDiagram
    VENDOR ||--o{ METER : owns
    LANDLORD ||--o{ METER : "is assigned"
    METER ||--o{ CUSTOMER : serves
    METER ||--o{ TOKEN_TRANSACTION : receives
    PAYMENT ||--o{ TOKEN_TRANSACTION : funds
    LANDLORD ||--o{ PROPERTY : owns
    PROPERTY ||--o{ PROPERTY_UNIT : contains
    PROPERTY_UNIT |o--o| METER : "is powered by"
    PROPERTY_UNIT ||--o{ LEASE : "is let under"
    LANDLORD_TENANT ||--o{ LEASE : signs
    LEASE ||--o{ LEDGER_ENTRY : records
    LEASE ||--o{ PAYMENT : "is paid by"
```

This shows the main tables only. The full schema is in [`schema.prisma`](backend/prisma/schema.prisma). Every payment and every vending attempt that reaches Prism is kept, including the ones that fail.

---

## Project structure

```text
backend/
├── prisma/
│   ├── schema.prisma         Data model
│   ├── migrations/           Versioned SQL migrations
│   └── seed.ts               Super admin, settings and Kenyan locations
├── scripts/                  Command-line tools
└── src/
    ├── app.ts, server.ts     Routes, startup and background jobs
    ├── integrations/         Prism (Thrift client), SMS and email
    ├── modules/              One folder per feature
    │   ├── tokens/           Vending, control tokens and Prism test
    │   ├── mpesa/, ncba/     Payment channels
    │   ├── rentals/          Leases, billing, ledger and permissions
    │   └── ...
    └── shared/               Errors, guards, types and utilities

frontend/
└── src/
    ├── api/                  Typed API calls
    ├── components/           Layout and shared UI
    ├── pages/                Screens, grouped by area
    ├── router/               Routes and role guards
    └── stores/               Session and notification state
```

---

## Operations toolkit

Run these from `backend/`.

| Command | What it does |
|---|---|
| `npm run dev` | Start the API and restart on changes |
| `npm run build` then `npm start` | Compile and run the production build |
| `npm run typecheck` | Check types |
| `npm run db:seed` | Add missing defaults. Safe to repeat. |
| `npm run prism:test -- <meter> <amount>` | Issue a test credit token |
| `npm run prism:test -- <meter> --control=clear_tamper` | Issue a test control token |
| `npx tsx scripts/paybill.ts process <transId> <amount> <phone> <till> <meter>` | Process a paybill payment whose webhook never arrived |
| `npx tsx scripts/paybill.ts register-c2b [shortcode] [vendorName]` | Register the C2B URLs with Safaricom |
| `npx tsx scripts/create-user.ts <email> <password> <name> [ADMIN\|SUPER_ADMIN]` | Create an operator or reset their password |
| `npx tsx scripts/set-super-admin.ts <email>` | Make an operator a super admin |

<table>
<tr>
<td width="56" align="center">⚡</td>
<td>

**This is not a simulation**<br>
`prism:test` issues a **real token** on whichever Prism server is configured. It doesn't save a transaction or send an SMS.

</td>
</tr>
</table>

---

## Deployment

Every push to `master` deploys to production through [GitHub Actions](.github/workflows/deploy.yml), including changes to documentation. You can also start a deployment from the **Actions** tab.

```mermaid
flowchart LR
    A[Push to master] --> B[Typecheck API]
    B --> C[Build web app]
    C --> D[Upload to server]
    D --> E[Run migrations<br/>and build API]
    E --> F{API healthy?}
    F -->|Yes| G[Switch to the<br/>new web app]
    F -->|No| H[Restore the<br/>previous API build]
```

- **Secrets:** the workflow needs `SSH_HOST`, `SSH_USER` and `SSH_PRIVATE_KEY` in the repository settings.
- **Server files:** `backend/.env` and `backend/uploads/` exist only on the server and are never overwritten.
- **Rollback:** a failed start restores the previous API build. It **doesn't undo database migrations**, so keep them backward compatible.

---

## Migrating from the legacy system

Start with a dry run, which performs the whole import and then rolls it back:

```bash
cd backend
export MONGO_URI="mongodb+srv://..." MONGO_DB=tokens LARAVEL_APP_KEY="base64:..."

npm run migrate:mongo -- --dry-run
npm run migrate:mongo
npm run db:seed               # adds any defaults the old data didn't have
```

- **Safe to repeat.** Rows are matched by their old MongoDB ID.
- **Passwords still work.** Everyone has to sign in again, but nobody needs a reset.
- **Use the production `APP_KEY`.** Gateway secrets encrypted with another key can't be read. They are left empty and reported.
- **Logos are copied** from `LARAVEL_STORAGE_DIR` (default `../../backend/storage/app/public`).

---

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| `Missing required environment variable(s)` | `backend/.env` is missing, or `DATABASE_URL` or `JWT_SECRET` is empty. |
| Prism: `Parameter 'username' out of range` | `PRISM_TOKEN_USERNAME` is empty. Set it and restart the API. |
| `Max overdraft is not configured` | Set `TOKEN_CONTROL_MAX_OVERDRAFT_INDEX` to the manufacturer's index and restart the API. |
| The token is issued, but the meter rejects it | The STS values, usually the SGC or KRN, don't match the meter. Compare them with the manufacturer's records. |
| `M-Pesa is not configured for this meter` | Add Daraja credentials for the meter's owner, or global ones, under **Settings**. |
| NCBA says `invalid account number` | The customer entered only the meter number. The account must be `TILL#METER`, as shown on `/buy`. |
| NCBA webhook returns `401` | `NCBA_PAYBILL_USERNAME` or `NCBA_PAYBILL_PASSWORD` doesn't match what NCBA sends. |
| The customer paid but has no token | Look in **Collections** first. If the payment isn't there, process it with `scripts/paybill.ts`. |
| Saved gateway credentials stopped working | `ENCRYPTION_KEY` or `JWT_SECRET` changed. Restore it, or enter the credentials again. |
| Migrations fail through the connection pooler | Set `DIRECT_URL` to a direct database connection. |

---

## Production checklist

- [ ] Set a long, random `JWT_SECRET` and a separate `ENCRYPTION_KEY`, and back both up securely
- [ ] Set `NODE_ENV=production`, and limit `CORS_ORIGIN` to your own domains
- [ ] Set `PRISM_TLS_VERIFY=true` if Prism's certificate can be verified
- [ ] Allow only the providers' IP addresses to reach the payment webhooks
- [ ] Serve the API over HTTPS, and register that URL with Safaricom and NCBA
- [ ] Confirm the STS values and control tokens on a spare meter before using them for customers
- [ ] Schedule database backups, and test restoring one
- [ ] Never commit `.env` files. Replace any key that has been pushed to a repository.

---

## References

- [Safaricom Daraja developer portal](https://developer.safaricom.co.ke/)
- [STS Association](https://www.sts.org.za/), which maintains the prepaid token standard
- [Fastify](https://fastify.dev/) · [Prisma](https://www.prisma.io/docs) · [Socket.IO](https://socket.io/docs/v4/) · [React](https://react.dev/)

<div align="center">
<br>

**TokenPap** · Smart Metering & Vending Solutions

</div>
