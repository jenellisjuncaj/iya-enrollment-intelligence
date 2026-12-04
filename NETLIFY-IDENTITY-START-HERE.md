# Faculty workspace: invite-only Netlify sign-in

This update replaces the need for USC/Entra registration with a separate Netlify Identity dashboard login. Your private GitHub JSON remains the source. No faculty data, passwords, or credentials are in this code package.

## 1. Upload the code

Extract the ZIP and upload its contents into the existing iya-enrollment-intelligence DASHBOARD repository, preserving folder paths. Replace matching files, commit and wait for Netlify Published. Include package.json, pnpm-lock.yaml, pnpm-workspace.yaml, index.html, build.cjs and faculty-identity-entry.js as well as the netlify functions/lib files. Netlify installs and bundles @netlify/identity automatically during the build; do not upload node_modules or the private JSON.

## 2. Add two Netlify environment variables

Keep your four existing GitHub source variables unchanged. Add these for Functions scope, Production value only:

| Key | Production value |
|---|---|
| FACULTY_AUTH_PROVIDER | netlify |
| FACULTY_ALLOWED_EMAILS | The exact email address you will invite and use to sign in |

The second value is your real email, not the words in the table. No wildcard or whole-domain access is supported. Later, append the Dean's exact email separated by a comma. Both a confirmed Netlify Identity session and an exact allowlist match are required. Do not put your GitHub token in either variable.

With FACULTY_AUTH_PROVIDER=netlify, no Entra tenant/client IDs or Microsoft Graph credentials are needed. The Netlify runtime verifies the user's session on the server before private GitHub is read. Client-supplied headers, email fields and editable profile metadata cannot grant access.

## 3. Deploy before sending invitations

Trigger a new production deploy after saving the environment variables. Check Published. Your Identity settings should stay Invite only and Email confirmation Required. Keep external providers off unless intentionally configured later.

## 4. Invite yourself

In Netlify > Identity > Users > Invite users, enter the same exact email used in FACULTY_ALLOWED_EMAILS and send the invitation. Open the invitation email and follow its link to the dashboard. The updated site handles the invitation and asks you to set a dashboard password (minimum 12 characters). This is a separate account from USC sign-in and your Netlify administrator account.

Use the production site as the Identity email Site URL/redirect destination. If invitation links lead to the wrong address, check Identity Configuration and Emails before sending a fresh invitation. Never share invitation links, reset links or passwords in screenshots/chat.

## 5. Open Faculty & Teaching

The app loads the connected records after sign-in. On later visits it reuses a valid Identity session. Sign out/Lock workspace clears the displayed faculty records and signs out of Identity. Use Forgot password? on the dashboard login form when needed; the site handles the emailed recovery link too.

No file-opening button or manual download/upload step is part of this flow. The local code update preserves course-assistant exclusions for Bellissima Arriaga and Shreya Shastry, all 59 enrollment sections, and the existing faculty review charts and written feedback.

## 6. Check the first release

- /api/faculty-config returns {"mode":"netlify"}; it must not reveal credentials or your allowed-email list.
- Signed-out or unapproved accounts receive 401/403 from /api/faculty and no private source read occurs.
- Your invited/confirmed allowed account sees the dataset after signing in; responses are private/no-store.
- Open an incognito window to confirm faculty data stays unavailable when signed out. It is expected that the public enrollment pages remain public.
- The prepared source still contains 24 faculty, with the two user-identified course assistants excluded by the code even if an older JSON is accidentally selected as the connected source.

## Evaluation scores

This login update does not change the existing ratings policy. The connected service withholds score means until FACULTY_EVALUATION_POLICY_APPROVED=true and verified FACULTY_MIN_RESPONSES, FACULTY_SCALE_MIN and FACULTY_SCALE_MAX are configured. Enrollment, assignment and normalized written feedback records remain available. These settings need verified reporting values, not guesses.

## Sharing with the Dean later

Add his exact email to FACULTY_ALLOWED_EMAILS, separated from yours by a comma, then redeploy. Invite him through Identity > Users. He sets his own password and gets the same read access. To remove someone, remove their email from the allowlist and redeploy, then disable/delete their Identity account. Already downloaded/exported copies cannot be recalled.

## Verification limits

The local build, mocked login/invitation/password-reset flows, server authorization, GitHub-source failures and enrollment reconciliation are tested. A live invitation, production Identity session and private GitHub fetch still need to be verified after deployment with your account. Your GitHub token is not present in this workspace or package.

Reference: https://docs.netlify.com/manage/security/secure-access-to-sites/identity/get-started/
