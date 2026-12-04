# Private GitHub faculty connection

Data repository: https://github.com/jenellisjuncaj/faculty

Data file (repository root): IYA-Faculty-Fall-2025-With-Student-Feedback.json

## 1. Install the code in the dashboard repository

Upload this package's code files into the EXISTING iya-enrollment-intelligence dashboard repository. Preserve folders, including netlify/lib and netlify/functions. This is separate from the private faculty DATA repository. No private data or credentials are included in this package.

## 2. Give Netlify read access to the private data repository

In GitHub personal Settings > Developer settings > Personal access tokens > Fine-grained tokens, create a token for resource owner jenellisjuncaj. Choose Only select repositories > faculty. Set repository Contents permission to Read-only; retain the automatically required Metadata read permission. Use an expiration date and replace the credential before expiry. No write or administration permission is needed.

Copy the token directly into Netlify's environment variable FACULTY_GITHUB_TOKEN. Do not paste it into chat, GitHub files, or browser JavaScript. Organization restrictions may require repository-owner approval.

## 3. Configure the Netlify DASHBOARD project

Open iya-enrollment-intelligence in Netlify > Environment variables. Add the following values for Production / Functions. Keep credentials out of untrusted deploy previews and builds.

| Name | Value |
|---|---|
| FACULTY_DATA_SOURCE | github |
| FACULTY_GITHUB_REPO | jenellisjuncaj/faculty |
| FACULTY_GITHUB_PATH | IYA-Faculty-Fall-2025-With-Student-Feedback.json |
| FACULTY_GITHUB_TOKEN | Your repository-scoped read-only credential; mark secret |
| FACULTY_GITHUB_REF | Optional branch/tag/commit; omit to use the repository default branch |

## 4. Configure who can view the dashboard data

Private GitHub storage does not authenticate the Dean in the public Netlify dashboard. The current protected endpoint requires USC Entra sign-in and reviewer roles. Set these three function variables using approved app registrations:

- FACULTY_ENTRA_TENANT_ID: USC tenant ID
- FACULTY_SPA_CLIENT_ID: dashboard browser application ID
- FACULTY_API_CLIENT_ID: protected Faculty API application ID

Use the Entra app-registration and role steps in FACULTY-DEPLOYMENT.md: a v2 API with access_as_user scope, a SPA with https://iya-enrollment-intelligence.netlify.app/auth-redirect.html as its SPA redirect URI, delegated scope consent, and the approved Dean assigned Faculty.Dean (or Faculty.Reviewer/Faculty.Provost). Restrict assignment to approved reviewers. USC identity administrators may need to complete or approve this stage.

For GitHub storage, SKIP the SharePoint Sites.Selected grant, drive/item IDs, and FACULTY_API_CLIENT_SECRET. The server validates USC JWTs and uses the GitHub credential to read the JSON. It does not call Microsoft Graph.

Rating means remain subject to the existing verified reporting settings: FACULTY_EVALUATION_POLICY_APPROVED, FACULTY_MIN_RESPONSES, FACULTY_SCALE_MIN, FACULTY_SCALE_MAX. See FACULTY-DEPLOYMENT.md; do not guess policy values.

## 5. Redeploy and verify

Trigger a new production deploy after saving variables. /api/faculty-config should return mode=entra without any GitHub credential. /api/faculty without a reviewer bearer token must return 401. Test both an authorized Dean and an unauthorized account.

The Dean opens Faculty & Teaching. A valid authorized session loads automatically; otherwise the page offers Sign in with USC. No file downloads or uploads are required. The manual file-opening button has been removed. Browser restrictions, MFA, and session expiry can still require sign-in.

Replace the JSON at the same private-repository path for future updates. Refresh records or reopen the page to fetch the new version. GitHub mode never silently falls back to SharePoint or a stale dataset if the request fails. Explicit refresh fetches the connected file; the dashboard does not poll for changes while open.

## References

- GitHub content API / read-only token permissions: https://docs.github.com/en/rest/repos/contents
- Fine-grained tokens: https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens

Status: Code and mocked access/source tests prepared locally. The private repository contents, live credential, Entra settings and production end-to-end connection have not been verified from this workspace.
