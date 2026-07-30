# Vaultline — Voice Wallet (Backend-Powered)

A voice-controlled wallet demo. "Nova" listens to spoken commands (balance checks,
transaction history, money transfers), authenticates the user with a simulated voice
fingerprint + spoken PIN, then executes the transfer. The original project was
frontend-only with everything held in browser memory; this adds a real Node/Express +
MongoDB backend behind the exact same UI.


This is the wroking link of the website-https://vaultline-mb7c.onrender.com

## What changed

- **Frontend UI is untouched** — same HTML/CSS, same voice flow, same screens.
- Added `frontend/js/00-api.js`: a small fetch wrapper + silent device-based login.
- `frontend/js/01-state.js`, `08-setup-wizard.js`, `09-command-flow.js`, `10-init.js`
  were updated to call the backend instead of only mutating in-memory state:
  - Wallet balance / contacts / transaction history now load from `GET /api/wallet`.
  - Voice fingerprint enrollment/verification now go through the backend
    (`POST /api/auth/enroll-voice`, `/verify-voice`) with the profile vector stored
    on the user record server-side.
  - The 4-digit PIN is now hashed with bcrypt and verified server-side
    (`/api/auth/set-pin`, `/verify-pin`) instead of a plaintext in-memory string.
  - The intent parser (balance / history / transfer / cancel / unknown) is now
    resolved server-side (`POST /api/voice/command`) with the client-side parser as
    an offline fallback if the API is unreachable.
  - Transfers are executed server-side (`POST /api/transactions/transfer`), which
    re-validates the balance and writes a `Transaction` document.
- There is **no separate login screen** — on first load the frontend generates a
  random device ID (stored in `localStorage`), and silently calls
  `POST /api/auth/demo-login`, which creates (or reuses) a backend user tied to
  that device and returns a real JWT. Full email/password signup & login endpoints
  also exist (`/api/auth/signup`, `/api/auth/login`) for anyone who wants a "real"
  account instead of the anonymous demo flow.

## Tech stack

- **Frontend**: static HTML/CSS/vanilla JS (unchanged), Web Speech + Web Audio APIs
- **Backend**: Node.js, Express
- **Database**: MongoDB via Mongoose
- **Auth**: JWT (stateless) + a `Session` collection for auditable logout/revocation
- **Security**: bcryptjs password/PIN hashing, Helmet, CORS, rate limiting,
  express-validator, express-mongo-sanitize

## Project structure

```
project-root/
  frontend/                # unchanged static UI, served by Express
    index.html
    css/
    js/
  backend/
    config/                # env + MongoDB connection
    controllers/            # request handlers
    middleware/              # auth (JWT), error handling, rate limiting, validation
    models/                  # Mongoose schemas
    routes/                  # Express routers
    services/                 # business logic (wallet provisioning, transfers, intent parsing)
    utils/                    # token/txn-id/cosine-similarity helpers
    helpers/                  # display formatting helpers
    logs/
    uploads/                  # scaffolded for future file-upload use (multer)
    app.js
    server.js
  database/
    seed.js                  # connectivity + index sanity check
  package.json
  .env.example
```

## Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Set up MongoDB**

   Use a local MongoDB instance or a free MongoDB Atlas cluster.

   ```bash
   cp .env.example .env
   ```

   Edit `.env`:

   ```
   PORT=5000
   MONGODB_URI=mongodb://127.0.0.1:27017/vaultline
   JWT_SECRET=replace_with_a_long_random_string
   JWT_EXPIRES_IN=7d
   ```

3. **Run the server**

   ```bash
   npm run dev      # nodemon, auto-restarts on change
   # or
   npm start
   ```

   Express serves both the API and the static frontend on the same port, so open:

   ```
   http://localhost:5000
   ```

   No separate frontend server or CORS setup is needed.

4. *(Optional)* verify the DB connection and indexes:

   ```bash
   npm run seed
   ```

## API routes

### Auth — `/api/auth`
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/signup` | — | Create account with email + password |
| POST | `/login` | — | Email + password login |
| POST | `/demo-login` | — | Silent device-based login used by the frontend |
| GET | `/me` | JWT | Current user profile |
| POST | `/logout` | JWT | Revoke current session |
| POST | `/enroll-voice` | JWT | Save averaged voice fingerprint vector |
| POST | `/verify-voice` | JWT | Score a fingerprint against the enrolled profile |
| POST | `/set-pin` | JWT | Set 4-digit PIN (bcrypt-hashed) |
| POST | `/verify-pin` | JWT | Verify spoken PIN |
| POST | `/reset-demo` | JWT | Clear voice profile + PIN (used by "Reset demo" button) |

### Wallet — `/api/wallet`
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | JWT | Balance, contacts, recent transactions |

### Transactions — `/api/transactions`
| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | JWT | Transaction history |
| POST | `/transfer` | JWT | Execute a transfer `{ contactKey, amount }` |

### Voice — `/api/voice`
| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/command` | JWT | Parse a transcript into an intent, log it |
| GET | `/history` | JWT | Past parsed voice commands |

## Notes / limitations (hackathon prototype, not production banking software)

- Voice "biometrics" are a simplified 8-band audio-energy fingerprint compared with
  cosine similarity — not a trained speaker-verification model.
- The `OTP` model is scaffolded for future step-up verification but isn't wired into
  the current flow, which uses voice + PIN as its two factors.
- Transfers are a single-writer balance check + save (no multi-document transaction),
  which is sufficient for a demo with no real money movement.
