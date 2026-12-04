> Automatic source retrieval is now the default when Faculty & Teaching opens. See AUTOMATIC-FACULTY-SETUP.md. Manual file opening remains a backup.

# Restricted Faculty & Teaching deployment

## Architecture

Browser → MSAL / USC Microsoft Entra sign-in → access token for the Faculty API → Netlify server function validates signature, tenant, issuer, audience, authorized SPA, delegated scope, expiry and reviewer role → Microsoft Graph app-only read of one configured SharePoint file → allowlisted response to the reviewer.

The public build publishes an explicit file allowlist to `dist`. Real faculty records are never embedded into JS, HTML, browser storage, GitHub source, or static JSON. MSAL authentication tokens use per-tab sessionStorage; explicit Lock workspace clears this cache. The backend sets private/no-store cache headers and exposes no anonymous faculty endpoint or local-preview switch. The separate preview server binds only to 127.0.0.1 and is not a production function.

## Configuration owned by the institutional administrator

1. Register a single-tenant **Faculty API** app in the approved USC tenant. Expose delegated scope `api://<API-CLIENT-ID>/access_as_user`. Set the API application manifest `api.requestedAccessTokenVersion` to `2`.
2. Define API app roles with allowed member type **User** and values `Faculty.Reviewer`, `Faculty.Dean`, `Faculty.Provost`. Assign approved users/groups through this API's Enterprise Application; require assignment. All three roles have the same read-only access in this first release. There is no faculty self-service view. Do not assign the general student or all-faculty group.
3. Register a separate single-tenant public **SPA** client. Add a SPA redirect URI of `https://YOUR-SITE.netlify.app/auth-redirect.html` (and each explicitly approved preview domain). Add delegated permission to the Faculty API scope and obtain required admin consent. No client secret belongs in the SPA.
4. Grant the API app Microsoft Graph **application** permission `Sites.Selected`, and explicitly grant it **read** access only to the approved SharePoint site. Tenant consent alone is not a site grant. Upload the private `fall-2025.json` to a restricted library in that site and obtain its Graph drive ID and item ID. The endpoint reads that configured item; browser requests cannot select another site/file.
5. Provision the API app credential according to USC policy. This implementation uses a client secret stored only as a Netlify function environment secret. If USC requires certificate/workload identity instead, replace this credential exchange before live use. Do not paste secrets into GitHub, browser code, docs, or chat. Rotate credentials according to institutional policy.

## Netlify function environment variables

Configure these for the intended deploy context only:

| Variable | Meaning |
|---|---|
| FACULTY_ENTRA_TENANT_ID | USC single-tenant directory UUID |
| FACULTY_SPA_CLIENT_ID | Approved public SPA application UUID |
| FACULTY_API_CLIENT_ID | Protected API application UUID; expected v2 token audience |
| FACULTY_API_CLIENT_SECRET | API server credential, secret/functions scope only |
| FACULTY_SHAREPOINT_DRIVE_ID | Approved restricted library drive |
| FACULTY_SHAREPOINT_ITEM_ID | Prepared fall-2025.json file item |

Do not share the secret variables with arbitrary pull-request deploy previews or untrusted builds. Initial public configuration endpoint returns only tenant/client IDs and the API scope; IDs are not credentials. Missing configuration leaves the data endpoint unavailable.

### Evaluation ratings: default withheld

The evaluation questionnaire codebook and institutional suppression/reporting rules were not supplied. The backend strips means unless all of the following are configured after verification:

- `FACULTY_EVALUATION_POLICY_APPROVED=true`
- `FACULTY_MIN_RESPONSES=<approved positive integer>`
- `FACULTY_SCALE_MIN=<verified scale minimum>`
- `FACULTY_SCALE_MAX=<verified scale maximum>`

Values below the approved response minimum or with unavailable counts remain withheld. Out-of-range source means remain withheld. These are administrator settings, not reviewer-editable assumptions. The local preview intentionally leaves rating means withheld. Do not interpret the synthetic 1–4 test fixture as the real questionnaire codebook.

## Verification before leadership rollout

Local tests exercise real data reconciliation and synthetic signed-JWT authorization, plus mocked Graph responses. They cannot certify the live institutional configuration.

On the deployed site, verify these cases with designated test accounts:

1. Anonymous request to `/api/faculty` gets 401 when configured (503 before configuration); no faculty data is returned.
2. A valid USC account without an allowed app role gets 403, and the backend never reads SharePoint for that request.
3. Assigned reviewer, Dean and Provost accounts can retrieve the prepared dataset. Confirm the access token has the API audience, v2 issuer, SPA `azp`, delegated `scp`, and allowed role.
4. Tokens for another tenant, application, audience or expired session fail. Graph source failures produce an unavailable state, not stale private records.
5. A revoked SharePoint site grant prevents source retrieval. Confirm app permissions are limited to the approved site.
6. Confirm 25 faculty, 56 assignments, 52 matched evaluation sections, all 59 enrollment sections and 1,444 enrollments. Confirm only prepared, normalized feedback is returned, without raw CSV rows or PV_ID values.
7. Confirm static requests for `.private/fall-2025.json`, faculty data JSON/CSV, source code and environment files are unavailable. Verify the publish directory is `dist`.
8. Confirm ratings are absent before policy approval and appropriately suppressed afterward. Verify unknown versus zero and co-teaching counts with the source owner.
9. Lock and reload the workspace; verify private content clears and no faculty records are persisted in browser local/session storage. Existing public planning scenarios still use their pre-existing localStorage workflow.

The API is read-only. It currently has no shared review notes, approval workflow, detailed access audit store, row-level faculty self-service, or trained faculty prediction model. Add these as separately designed releases. Token role revocation follows token lifetime; the client also locks 20 minutes after loading, not a server-side revocation guarantee.

## References

- MSAL initialization: https://learn.microsoft.com/en-us/entra/msal/javascript/browser/initialization
- Token acquisition: https://learn.microsoft.com/en-us/entra/msal/javascript/browser/acquire-token
- Selected SharePoint permissions: https://learn.microsoft.com/en-us/graph/permissions-selected-overview
- API access tokens: https://learn.microsoft.com/en-us/entra/identity-platform/access-tokens
