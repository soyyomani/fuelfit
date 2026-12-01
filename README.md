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

Signed-in users are automatically logged out after 10 minutes without interaction. Active sessions are refreshed while the user is interacting with the app.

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
- First/last-name profile, initials avatar, and a daily food timeline grouped by meal.
- Dedicated Gym log for workout/rest days, training type, duration, notes, and recent sessions. The exercise library browses the [wger public API](https://wger.de/api/v2/) by muscle group, shows available images with author/license credits, and supports custom movements; entries without catalog images use an icon fallback.
- Adult nutrition-target estimates using the Mifflin–St Jeor resting-energy equation, activity level, and goal; targets remain editable. Protein and calcium values are general starting estimates, not medical advice.
- Monthly expense tracking with multiple editable transactions per day, expandable daily history, notes, INR amounts, and payment methods including Google Pay, PhonePe, iMobile Pay, and Paytm.
- Searchable food list, Indian-food filter, custom food entries, water and workout tracking.
- Nutrition information is approximate and should not be used as medical advice.
- There is no barcode scanner, email-based account recovery, or medical advice.

## Food catalog

Add Fuel bundles 2,000 searchable entries from the [USDA FoodData Central FNDDS 2021–2023 dataset](https://fdc.nal.usda.gov/download-datasets.html), with Indian dishes and common staples prioritized. USDA entries show values per 100 g; a small set of India-specific foods not represented in that source is included as clearly labeled FuelFit estimates. Recipes, brands, and serving sizes vary, so use custom entries when you need label-specific values.

The catalog is local, so searching works without an API key or external search requests. To regenerate it from USDA's October 2024 download, run `python3 scripts/build-food-catalog.py`.

## Nutrition calculator references

The calculator follows the kinds of inputs used by established tools: the [NIDDK Body Weight Planner](https://www.niddk.nih.gov/bwp) and the [USDA DRI Calculator](https://www.nal.usda.gov/human-nutrition-and-food-safety/dri-calculator) request age, sex, height, weight, and activity to estimate energy and nutrient needs. FuelFit uses the [Mifflin–St Jeor equation](https://pubmed.ncbi.nlm.nih.gov/2305711/) for resting energy and activity multipliers (1.2–1.9), then applies a 15% deficit for fat loss or 10% surplus for muscle gain. Protein is estimated at 0.8 g/kg for general/maintenance goals or 1.6 g/kg for exercise goals, centered within the [ISSN position stand's 1.4–2.0 g/kg range for exercising adults](https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153/). Fat is set to 25% of calories and carbohydrates use the remaining calories. Calcium defaults use general age/formula-input reference values and can be edited. These estimates are for adults and are not intended for pregnancy, breastfeeding, or clinical nutrition needs.
