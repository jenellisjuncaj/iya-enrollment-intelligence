# Faculty & Teaching — Fall 2025

This release adds a faculty workspace to the existing IYA Enrollment Intelligence site. It is built against repository commit `6297a88e297d42f4d067982037d16106ecbd0dfd`. It has not been pushed to GitHub or deployed.

## First: review the local preview

On Jennifer's current computer, open the supplied **Start Faculty Preview.cmd**. It opens `http://127.0.0.1:4173/`. Choose **Faculty & Teaching**, then **Connect faculty workspace**. The source data stays on this computer. This is a private preview, not proof that USC sign-in has been configured.

You can search by faculty name, course or section, filter by program, inspect faculty profiles, open course enrollment details, review all section coverage, and export section coverage. Lock workspace removes the displayed faculty records. Records also lock 20 minutes after loading and when the page is left/reloaded. Exported CSVs are separate local files and are not removed by locking.

## What reconciles

- 25 faculty in the evaluation export, 56 teaching assignments.
- All 52 evaluation-covered sections match enrollment by term and section number.
- All 59 enrollment sections remain visible, totaling 1,444 course enrollments.
- The seven uncovered sections are IDSN 590; they account for nine course enrollments. One valid zero-enrollment section remains zero.
- Four co-taught sections count once in school enrollment totals. Faculty profile enrollments overlap and cannot be added across faculty.
- 4,670 known student credit hours. Nine sections and 16 enrollments have unverified units; no one-credit assumptions are added to the faculty view.
- Original enrollment source data, original forecasts, minor-program records, and enrollment refresh workflow are retained.

The existing Overview still shows its previous 4,686 total including assumptions. The faculty view explicitly uses the known-only basis; the release does not silently rewrite other modules' historical calculations.

## Next: GitHub upload (code only)

Use **IYA-Faculty-Release-GitHub-Code.zip**. Extract it and upload its contents to the root of **jenellisjuncaj/iya-enrollment-intelligence**. Preserve the `scripts`, `tests`, `netlify/functions`, `netlify/lib` and `.github` folder structure. Keep the existing `.github/workflows/refresh-spring-2027.yml`; it is included unchanged for reference. Uploading through GitHub may not preserve hidden folders; verify the tree after upload or use Git.

This code package contains no real faculty dataset. Do not upload `.private/fall-2025.json`, the earlier faculty starter ZIP, or the separate private data ZIP to GitHub/Netlify public files. `.gitignore` protects Git workflows; it does not protect files manually selected for browser upload.

Netlify settings: existing repository and main branch; build command `node build.cjs`; publish directory **dist**; Node 22; functions directory **netlify/functions**. The new `netlify.toml` supplies these values. If the Netlify UI has conflicting settings, update it to match. The package pins dependencies with `pnpm-lock.yaml` and `packageManager`.

After a code-only deploy, enrollment should work and Faculty & Teaching should show a locked connection state. That is expected until USC sign-in and the restricted source are configured. Uploading only `dist` through Netlify Drop does not deploy the protected functions and is not supported for this release.

## Restricted data and institutional setup

The file in **IYA-Faculty-Private-SharePoint-Data.zip** is only for the approved restricted SharePoint library. It contains identified faculty evaluation summaries. No raw student responses/comments are included. This release does not grant SharePoint or Microsoft Entra access.

Give **FACULTY-DEPLOYMENT.md** to the USC Microsoft/SharePoint administrator. It lists two application registrations, reviewer roles, selected-site read permission, environment variables, and the live acceptance checks. Real tenant sign-in, role assignments, and SharePoint retrieval remain unverified until that setup is completed.

Category ratings remain withheld by the server until the instrument scale and minimum-response reporting policy are verified and configured. Response/invitation counts remain visible to authorized reviewers. Appointment, FTE and teaching shares are unknown; no faculty performance score, allocation, or causal prediction is generated.

## Local developer commands

Use Node 22 and pnpm 11.25.0. Install with `pnpm install --frozen-lockfile`.

```
node scripts/prepare-faculty.cjs "PATH_TO_PRIVATE_STARTER_FOLDER"
node build.cjs
node --test tests/faculty.test.cjs tests/access.test.mjs
node scripts/preview.cjs
```

`prepare-faculty.cjs` consumes the earlier starter folder and writes only to `.private/fall-2025.json`. It is never part of the public build or enrollment refresh. To refresh evaluations later, regenerate a verified private dataset and replace the approved SharePoint file; preserve source hashes/dates and review the reconciliation before use.
