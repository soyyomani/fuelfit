# FuelFit

FuelFit is a React nutrition tracker with Vercel or Netlify Functions, MongoDB Atlas persistence, and username/password accounts.

## Requirements

- Node.js 22.12 or newer
- npm
- A MongoDB Atlas database for cloud accounts
- A Vercel or Netlify site for deployment

## Run locally

1. Install packages:

   ```bash
   npm install
   ```

2. Create a local `.env` file in the project root and set `MONGODB_URI`, `MONGODB_DB`, and `SESSION_SECRET`. Use a MongoDB database user with access only to the FuelFit database. Generate a session secret with:

   ```bash
   openssl rand -base64 48
   ```

   The file should contain:

   ```dotenv
   MONGODB_URI=mongodb+srv://<database-user>:<url-encoded-password>@<cluster-host>/?retryWrites=true&w=majority
   MONGODB_DB=fuelfit
   SESSION_SECRET=<random-secret-at-least-32-characters>
   ```

3. Start the frontend and API functions together:

   ```bash
   npm run dev
   ```

   Open http://localhost:8888. `npm run dev:vite` starts only Vite; it does not serve the authentication or database functions.

## MongoDB Atlas

Create a cluster and a database user with the minimum permissions needed (read/write to the FuelFit database). Add the development machine to Atlas Network Access for local testing. For Netlify, configure network access according to the outbound networking options available for your Netlify plan; do not commit database credentials to the repository.

The app creates a `users` collection and a unique index on normalized usernames. Passwords are stored as salted scrypt hashes. Session cookies are HttpOnly and signed with `SESSION_SECRET`.

## Create an account

The app does not ship with a pre-created account or a hard-coded password. On first use, select **Create account**, enter `Mani` as the username if desired, and choose a password of at least 10 characters. Existing FuelFit data in this browser is copied into MongoDB when that first account is created. Later sign-ins load the account's cloud data.

Usernames are case-insensitive. There is currently no email verification or password-reset flow; users who forget their password cannot recover the account through the app.

## Deploy to Vercel

1. Import the GitHub repository into Vercel and use the Vite preset.
2. In **Project Settings → Environment Variables**, add:
   - `MONGODB_URI`
   - `MONGODB_DB` (for example, `fuelfit`)
   - `SESSION_SECRET` (a unique random secret of at least 32 characters)
3. Apply the variables to Production and any Preview environments you use, then redeploy. Vercel discovers the API functions under `api/`.

## Deploy to Netlify

1. Connect the GitHub repository to Netlify.
2. In Netlify site environment variables, add `MONGODB_URI`, `MONGODB_DB`, and `SESSION_SECRET`.
3. Deploy. `netlify.toml` configures the Vite build, `dist` publish directory, Functions directory, and `/api/*` rewrites.

Never put production credentials in frontend code or a committed `.env` file. `.env` is ignored by Git. Configure Atlas Network Access to allow the chosen hosting provider's outbound connections.

## Checks

```bash
npm test
npm run build
```

## Features and limitations

- Food diary and profile with automatic cloud sync for signed-in accounts; local browser storage is also used as a cache.
- Monthly expense tracking with multiple editable transactions per day, expandable daily history, notes, INR amounts, and payment methods including Google Pay, PhonePe, iMobile Pay, and Paytm.
- Searchable food list, Indian-food filter, custom food entries, water and workout tracking.
- Preference-filtered meal ideas, portion adjustment, and meal swapping.
- Nutrition values are estimates and vary by recipe and portion. Ingredient filters cannot guarantee allergy safety or prevent cross-contamination.
- There is no barcode scanner, email-based account recovery, or medical advice.
