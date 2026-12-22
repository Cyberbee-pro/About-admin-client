Yes — go ahead with the doc sync and Playwright browser setup, then pause for my login before running authenticated Phase 3 checks:

1. **Sync stale docs in this repo:**
   - Copy repo-root `API_HANDOFF.md` → `.agents/backend mem/API_HANDOFF.md` (and update `.agents/backend mem/api_working.md` if it exists) and repo-root `api_working.md` → `.agents/api_working.md`.
   - Do **not** touch `about-core` from here; just update Section 4.7 (lines 928–950) of `API_HANDOFF.md` and `.agents/backend mem/API_HANDOFF.md` to include the unified `socials` and `resume` fields in the example JSON (and confirm the example parses with `JSON.parse`). Remember to flag that I should mirror that Section 4.7 edit back into `about-core/.agents/API_HANDOFF.md`.
   - Leave root files or note whether you want me to delete duplicate root `API_HANDOFF.md` / `api_working.md` after verifying.

2. **Install Playwright MCP browser:**
   - Run `npx @playwright/mcp install-browser chrome-for-testing` and verify `browser_tabs` opens `http://localhost:3000/login`.
   - Pause here and tell me when the browser window is ready so I can sign in manually with GitHub OAuth (`Cyberbee-pro`) + password (do NOT read `web/.env.local` or bypass auth).

3. **Guard before testing `resume.pdf` (once I sign in):**
   - Current live `resume.url` is `https://drive.google.com/file/d/resume/view` (a Drive link, not a Cloudinary PDF). `POST /api/v1/admin/resume` cannot restore a Drive URL. Before uploading or deleting a test PDF, verify whether `CONFIG` / the config update endpoint can restore `resumeUrl` verbatim to `https://drive.google.com/file/d/resume/view` (plus `resumeFileName` / `resumeUpdatedAt`). If not, **skip destructive resume deletion/replacement** on this live DB record and only test client-side rejections (non-PDF and `> 15 MB`) plus reading/opening the current link.

4. **After I reply "signed in", run Phase 3 live verification:**
   - **Socials:** create, edit (verify changing `platform` updates `icon`), hide/show (`PATCH { visible }`), reorder, and delete a test social link; read back from `GET /api/v1/config` and `GET /api/v1/connect` to confirm only visible links show, sorted by `order`, and delete the test link when done.
   - **Resume:** client-side reject a non-PDF and `> 15 MB` file; run upload/replace/delete only if safe restore of `https://drive.google.com/file/d/resume/view` was confirmed in Step 3.
   - **Messages & sidebar badge:** check `GET /api/v1/admin/messages` against `data-testid="sidebar-connect-unread-badge"`, toggle `Mark Read` / `Mark Unread` (`PATCH { read }`), verify `Reply ↗` `mailto:` encoding, and delete any test message created.
   - **Visual check:** confirm zero console errors, no horizontal divider in `AdminSidebar` (above `LOGOUT`), clean empty state when inbox is empty, and clean layout at `1440px` and `390px`.

Constraints:
- Do NOT touch backend files, `web/.env.local`, `.env*`, unrelated admin pages, or run `git commit`.
- Report exact files updated, `JSON.parse` result for Section 4.7, endpoints tested with real read-back values, and anything skipped/unverified.