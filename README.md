# FileSure Company Search

Production-style company discovery for Chartered Accountants, lawyers, and business owners. Search 600 fictional Indian company records by current name, previous name, or CIN — including typos, incomplete names, and similar entities.

## Live demo

- **Application:** `/search`
- **Deployment:** see the latest Vercel/Netlify URL after publish

## Search algorithm

1. **Filter first.** State, status, incorporation date range, and paid-up capital range are applied to the full dataset. Invalid ranges never silently return the wrong subset.
2. **Normalize.** Queries and fields are lowercased, trimmed, and stripped of noisy punctuation. CINs keep their alphanumeric structure with spaces and separators removed.
3. **Exact match.** If the normalized query equals a company number, current name, or previous name, those rows are returned immediately. Company-number hits rank first. Duplicate names are all kept.
4. **Fuzzy match.** If nothing is exact, Damerau–Levenshtein (optimal string alignment) similarity is computed against all three fields:

   `Similarity = (1 − Edit Distance / Maximum String Length) × 100`

   Incomplete names and CIN prefixes use the same formula on the best equal-length window of the target (queries shorter than 4 characters stay on full-string comparison only). A company’s score is the **maximum** of its three field scores. Rows scoring **≥ 70%** are confirmed matches, sorted by score, then higher paid-up capital, then earlier incorporation date.
5. **Fallback.** If nothing clears 70%, the UI shows 3–5 closest names as suggestions — not as confirmed matches. Clicking a suggestion fills the search box and runs a new search.

Instant search is **debounced at 300ms**. Autocomplete supports exact, prefix/substring, and lower-confidence fuzzy hints with keyboard navigation.

## Run locally

```bash
npm install
npm run convert-data   # regenerates src/data/companies.json from companies.csv
npm run test:search
npm run dev
```

Open [http://localhost:5173/search](http://localhost:5173/search).

```bash
npm run build
npm run preview
```

## Dataset

Source: [companies.csv](https://careers.filesure.in/public/data/companies.csv) (600 fictional records). Converted at build time into `src/data/companies.json`. `company_number` is the unique key; names are not unique.

## Stack

React 19, Vite, CSS design system (FileSure navy/teal), no backend.
# CompanySearch