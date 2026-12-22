# About-client: Current Repository Context & Architecture

## 1. Purpose & System Overview
`About-client` is the client-side repository for Shibraj's personal portfolio ecosystem (`shibraj.dev`). It contains the administrative dashboard portal and client applications that interface with the decoupled **`about-core`** backend API.

The repository currently encompasses:
* **`web/`**: Next.js 16 (App Router, Turbopack) administrative portal featuring a cyberpunk/terminal-themed authentication flow, interactive WebGL/Three.js shaders, project CRUD management, site configuration editing, and backend request log inspection.
* **`App/`**: Native Kotlin Android client (planned/contracted) for mobile portfolio browsing and lightweight administrative actions.
* **`.agents/`**: Repository knowledge base containing architectural specifications, backend API handoff documentation, development standards, and specialized AI agent skills.

The architecture is strictly decoupled: `About-client` never connects directly to the MongoDB database. All data persistence, media uploads (via Cloudinary), and logging flow through the RESTful `about-core` API over HTTPS.

---

## 2. Implementation Status & Audit (November 2026)

### Key Metrics
* **Unit & Integration Tests**: 295 tests across 88 test suites passing (`npm test` via native Node.js runner with `tsx`).
* **TypeScript Health**: 0 type diagnostics under strict mode (`npx tsc --noEmit`).
* **Framework Stack**: Next.js `16.3.8`, React `19.2.8`, Tailwind CSS `^4`, TypeScript `^5`.
* **Admin Subsystem**: Admin shell (`AdminSidebar`, `HeaderTitle`, `SideDrawer`, `layout.tsx`), Overview (`/admin/overview`), Site Config (`/admin/config`), Skills & Achievements (`/admin/skills-achievements`), Certificates (`/admin/certificates`), and Experiences (`/admin/experiences`) are implemented with the Evangelion design system, WebGL `PatternWaves` background, `AsciiReveal` skeletons, and server-side `/api/admin/[[...path]]` proxy. `/admin/projects` and `/admin/logs` are linked in `AdminSidebar` and planned next.

---

## 3. Subsystem Architecture

### 3.1 Strict Two-Factor Authentication & Identity Guard
The admin portal implements a two-factor authentication pipeline designed for exclusive administrative access by `Cyberbee-pro`:

```
Unauthenticated Request -> /login
  │
  ├─► Factor 1: GitHub OAuth (/api/auth/github -> /api/auth/github/callback)
  │     │
  │     ├─► Validates OAuth state via HTTP-only cookie `admin_oauth_state` (10 min expiry)
  │     ├─► Strict Identity Check: Verifies GitHub username strictly matches `Cyberbee-pro`
  │     │     └─► Mismatch -> 401 Unauthorized
  │     └─► Success: Issues HMAC-SHA256 signed `admin_auth_stage` cookie (15 min expiry)
  │
  └─► Factor 2: Terminal Passphrase Gate (/api/auth/password)
        │
        ├─► Requires valid `admin_auth_stage` token
        ├─► Constant-time password verification (`timingSafeCompare`) against `ADMIN_PASSWORD`
        │     └─► Mismatch -> 401 Unauthorized
        └─► Success: Issues HMAC-SHA256 signed `admin_session` cookie (24 hr expiry)
              └─► Clears `admin_auth_stage` cookie
              └─► Redirects to `/dashboard` (or sanitized `returnTo` parameter)
```

#### Authentication Utilities & Security Modules (`web/src/lib/auth/`)
* **`crypto.ts`**: Provides `timingSafeCompare` for constant-time string equality (mitigating timing attacks), `generateRandomToken` using `crypto.randomBytes`, and HMAC-SHA256 signature generation/verification (`signHmacSha256`, `verifyHmacSha256`).
* **`session.ts`**: Implements token lifecycle management:
  * Signed token format: `<base64url-payload>.<hmac-sha256-signature>`.
  * `createAuthStageToken` / `verifyAuthStageToken` for intermediate GitHub verification.
  * `createAdminSessionToken` / `verifyAdminSessionToken` for active administrator sessions.
  * Cookie management utilities (`setHttpOnlyCookie`, `clearHttpOnlyCookie`) configured with `httpOnly: true`, `sameSite: "lax"`, and `secure: true` in production.
* **`guards.ts`**: Extracts and validates session/stage tokens from request cookie headers or Next.js cookies.
* **`returnTo.ts`**: Implements `getSafeReturnTo` using WHATWG `URL` parser against a dummy origin (`http://local`). Neutralizes open-redirect vectors:
  * Protocol-relative URLs (`//attacker.com`)
  * Windows backslash separators (`/\attacker.com`)
  * ASCII control character injections (tabs, newlines, carriage returns)
  * External schemes (`javascript:`, `data:`, `https://`)
  * Preserves valid relative paths, query strings, and hashes. Defaults safely to `/dashboard`.

---

### 3.2 Route Protection & Next.js 16 Proxy (`web/src/proxy.ts`)
Next.js 16 leverages a dedicated `proxy.ts` module (matching `/dashboard/:path*`, `/admin/:path*`, and `/api/admin/:path*`):
* **UI Routes (`/dashboard`, `/admin`)**: Validates the `admin_session` cookie for role `"admin"` and username `"Cyberbee-pro"`. Unauthorized requests are redirected to `/login?returnTo=<currentPath>`.
* **API Routes (`/api/admin/*`)**: Returns structured JSON 401 errors (`{ title: "Unauthorized", status: 401, detail: "..." }`) rather than redirects.
* Public paths (`/`, `/login`, `/api/auth/*`) pass through unhindered.

---

### 3.3 Strict Zero-Fallback Environment Policy (`web/src/lib/env.ts`)
The application enforces a strict zero-fallback policy for environment configuration. Missing or whitespace-only variables immediately throw a structured `ConfigurationError` and produce a standardized 500 JSON response:

```json
{
  "title": "Internal Configuration Error",
  "status": 500,
  "detail": "The required environment variable 'VARIABLE_NAME' is missing or not set.",
  "code": "ERR_ENV_MISSING_VARIABLE_NAME"
}
```

#### Required Variables
| Variable | Scope | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | Public / Runtime | Origin of the `about-core` backend API (e.g., `http://localhost:5000`) |
| `ADMIN_SECRET` | Server-only | Secret key for `about-core` mutation routes (`Authorization: Bearer <ADMIN_SECRET>`) |
| `GITHUB_CLIENT_ID` | Server-only | GitHub OAuth application client ID |
| `GITHUB_CLIENT_SECRET` | Server-only | GitHub OAuth application client secret |
| `ADMIN_PASSWORD` | Server-only | Secret passphrase for Factor 2 login terminal |
| `ADMIN_SESSION_SECRET` | Server-only | HMAC-SHA256 signing secret for authentication tokens |
| `NEXT_PUBLIC_PORTFOLIO_URL` | Public / Runtime | External link target for public portfolio viewer |

---

### 3.4 Shared API Client, Backend Contract (`about-core`) & Sync Status (`web/src/lib/api/`)
Provides type-safe HTTP communication with the `about-core` backend (authoritative specs in [`.agents/backend mem/API_HANDOFF.md`](file:///data/programing/My%20sites%20and%20stuff/Portfolio/About-client/.agents/backend%20mem/API_HANDOFF.md), [`api_working.md`](file:///data/programing/My%20sites%20and%20stuff/Portfolio/About-client/.agents/backend%20mem/api_working.md), [`architecture-spec.md`](file:///data/programing/My%20sites%20and%20stuff/Portfolio/About-client/.agents/backend%20mem/architecture-spec.md), [`cloudinary.md`](file:///data/programing/My%20sites%20and%20stuff/Portfolio/About-client/.agents/backend%20mem/cloudinary.md), and [`context.md`](file:///data/programing/My%20sites%20and%20stuff/Portfolio/About-client/.agents/backend%20mem/context.md)):

* **`client.ts` (`apiClient<T>`)**:
  * Normalizes base URLs and query parameters (omitting `null` and `undefined`).
  * On client-side requests with `auth: true`, automatically routes through the Next.js server-side proxy (`/api/admin/[[...path]]/route.ts`), which validates the HTTP-only `admin_session` cookie, enforces CSRF `Origin` / `Sec-Fetch-Site` checks on mutations, and injects `Authorization: Bearer <ADMIN_SECRET>` server-side.
  * Timeout management: Uses `AbortSignal.timeout(10000)` combined with caller-provided signals via `AbortSignal.any`.
  * FormData detection: Preserves runtime-calculated multipart boundaries when uploading files.
  * Normalizes API errors into `ApiClientError` instances with HTTP status code and server messages.
* **Implemented Client Services (`web/src/lib/api/`)**:
  * `projectService.ts`, `configService.ts`, `logService.ts`, `skillService.ts`, `achievementService.ts`, `certificateService.ts`, `experienceService.ts`, `healthService.ts` (re-exported via `index.ts`).
* **`about-core` Backend Capabilities (8 Core Collections)**:
  * **Collections**: `Project`, `Person`, `SiteConfig`, `Skill`, `Certificate`, `Achievement`, `Experience`, `LogEntry`.
  * **People (`/api/v1/people`)**: Shared people collection replacing legacy embedded contributors. `Project` and `ProjectVersion` reference `Person` via `contributors: [{ contributor: ObjectId, role? }]` and `hostedBy: ObjectId[]` on write, returning flattened `IContributorResponse[]` / `IPersonResponse[]` on read. Deleting a referenced person returns `409 Conflict` with project/version contributor & host counts.
  * **Projects & Versions (`/api/v1/projects`, `/api/v1/admin/projects`)**:
    * `GET /api/v1/admin/projects` returns all projects including `invisible` drafts, with `?status`, `?category`, `?featured`, `?tag`, `?host`, `?forked` filters.
    * `Project` includes `host` (`"self" | "people"`), `hostedBy`, `forkedFrom` (`string | null`), and `gallery: IGalleryImage[]`. `POST /projects` always starts with `versions: []`; `PUT /projects/:id` ignores `gallery` and `versions`.
    * `PUT` & `DELETE /api/v1/projects/:slug/versions/:versionId` provide in-place version updates/deletions, extended version metadata (`status`, `startDate`, `endDate`, `deployedLink`, `githubLink`, `contributors`, `socialLinks`, `host`, `hostedBy`), computed `effectiveHost`/`effectiveHostedBy`, and `gallery: []`.
  * **Tagged Image Galleries (`/gallery`)**: Both projects and versions support up to 30 `IGalleryImage` items (`_id`, `url`, `tags` max 8, `caption` max 200 chars), batch uploads up to 10 files (`galleryImages` + `galleryMeta`), reordering (`/gallery/order`), and atomic item `PUT`/`DELETE` (`/:imageId`).
  * **Achievements**: Includes `featured: boolean` and `GET /api/v1/achievements?featured=true|false`.
  * **Admin Request Logs (`/api/v1/admin/logs`)**: Successful `GET` requests (`statusCode < 400`) are deduplicated per UTC day (`dayKey`) by `(method, endpoint, ip, userAgent, dayKey)`, incrementing `visits` (`LogEntry` adds `userAgent`, `dayKey`, `visits`).
  * **Global URL Validation & Cloudinary Safeguards**: Strict WHATWG `http:`/`https:` validation across all writable URL fields (`""` clears optional fields) with Cloudinary rollback on failure. General media uses `getUniquePublicId` (`<base>_${timestamp}_${random}`, `overwrite: false`); `sanitizeVersionTag` preserves dots (e.g. `v1.0.0`); certificates use `${orgSlug}_${titleSlug}_${year}_${n}`; resumes use extensionless `resume_date_{num}` (`resource_type: "auto"`).
* **Pending Client-vs-Backend Sync Gaps** *(to address when implementing `/admin/projects`, `/admin/logs`, and `App/`)*:
  * `web/src/lib/api/types.ts` & `projectService.ts` still use the legacy embedded `Contributor` interface (`{ name, profilePicUrl, profileLink }`) and do not yet expose `Person`, `IGalleryImage`, `host`/`hostedBy`/`forkedFrom`, `GET /api/v1/admin/projects`, `PUT`/`DELETE` version endpoints, or `/gallery` endpoints.
  * `peopleService.ts` is not yet created in `web/src/lib/api/`.
  * `achievementService.ts` (`getAchievements`) does not yet accept `?featured`, and `LogEntry` in `types.ts` does not yet include `userAgent`, `dayKey`, or `visits`.

---

### 3.5 UI & Interactive Shader Design System (`web/src/components/designs/`)
The frontend incorporates interactive shader and animation components dynamically imported with SSR disabled:
* **`PatternWaves`**: WebGL/OGL background rendering procedural oscillating line patterns with presets (`terminal`, `cyber`, `matrix`), mouse interactivity, edge fading, and custom color palettes.
* **`PixelBlast`**: Three.js canvas component rendering an interactive dithered particle field with ripple physics and customizable particle density.
* **`SlideCommit`**: Interactive slider confirmation component powered by GSAP and Motion, replacing standard buttons for high-stakes actions like login confirmation.
* **`TargetCursor`**: Smooth GSAP-driven custom cursor with corner brackets that track and snap to `.cursor-target` elements with spring physics and rotation effects.

---

### 3.6 Mobile Client Contract (`App/`)
For the planned Kotlin Android client, `web/src/lib/api/KOTLIN_CONTRACT.md` documents 1:1 mappings between TypeScript interfaces and `kotlinx.serialization` `@Serializable` data classes (`Project`, `ProjectVersion`, `ThreeDModelConfig`, `Contributor`, `SocialLink`, `SiteConfig`, `LogEntry`, `Skill`, `Certificate`, `Achievement`, `Experience`). Note: `KOTLIN_CONTRACT.md` also needs updating alongside `types.ts` for `Person`, `GalleryImage`, `host`/`hostedBy`/`forkedFrom`, `Achievement.featured`, `SiteConfig.resumeUrl`, and `LogEntry` deduplication fields.

---

## 4. Monorepo Directory Layout

```
About-client/
├── .agents/                                # Agent knowledge base & workflow configurations
│   ├── architecture.md                     # Monorepo architecture overview
│   ├── backend mem/                        # Synced backend memory from about-core
│   │   ├── API_HANDOFF.md                  # Authoritative backend API specification
│   │   ├── api_working.md                  # Endpoint-to-Mongoose DB interaction guide
│   │   ├── architecture-spec.md            # Mongoose models, endpoints & Cloudinary layout
│   │   ├── backend-working.md              # Backend repo directory & middleware overview
│   │   ├── cloudinary.md                   # Cloudinary folder hierarchy & upload pipeline
│   │   ├── context.md                      # Backend repository context
│   │   └── skills.md                       # Skill resource specification
│   ├── context.md                          # Current repository state, audit, and context (this file)
│   ├── rules.md                            # Development principles and code standards
│   ├── rules/graphify.md                   # Always-on Graphify knowledge graph rule
│   ├── workflows/graphify.md               # Graphify workflow
│   ├── token-budget-advisor.md             # LLM context budget guidelines
│   └── skills/                             # Domain-specific skill guides (including graphify/)
├── graphify-out/                           # Persistent Graphify knowledge graph & reports
├── web/                                    # Next.js 16 Web Application
│   ├── src/
│   │   ├── app/                            # App Router routes & API endpoints
│   │   │   ├── admin/                      # Admin console (overview, config, skills-achievements, certificates, experiences)
│   │   │   ├── api/admin/[[...path]]/      # Server-side proxy injecting ADMIN_SECRET + CSRF checks
│   │   │   ├── api/auth/                   # OAuth, password verification, session, logout
│   │   │   ├── dashboard/                  # Redirects to /admin/overview
│   │   │   ├── error/                      # Dynamic Evangelion error routes (/error/[code])
│   │   │   ├── not-found.tsx               # Next.js 404 handler (Evangelion ErrorScreen)
│   │   │   ├── error.tsx                   # Next.js 500 runtime error boundary
│   │   │   ├── login/                      # 2FA Login terminal (LoginClient.tsx)
│   │   │   ├── layout.tsx                  # Root layout with fonts (Exo 2, Geist)
│   │   │   └── page.tsx                    # Root redirect to /dashboard
│   │   ├── components/                     # Reusable components (admin shell, ErrorScreen, LiquidButton, PdfViewer, designs/)
│   │   ├── lib/
│   │   │   ├── api/                        # Shared API client, types, services, Kotlin contract
│   │   │   ├── auth/                       # Crypto utilities, session tokens, security guards
│   │   │   ├── hooks/useLatestRequest.ts   # Latest-request-wins async hook
│   │   │   └── env.ts                      # Strict environment variable validation
│   │   └── proxy.ts                        # Next.js 16 route protection middleware
│   ├── tests/                              # Node.js test runner suites (295 passing tests / 88 suites)
│   ├── public/                             # Static public assets (fonts, SVGs, Evangelion artwork)
│   ├── package.json                        # Scripts and dependencies
│   └── tsconfig.json                       # Strict TypeScript configuration
└── agents.md                               # Root entry point & instructions for AI agents
```

---

## 5. Engineering Constraints & Rules

1. **Strict TypeScript (Zero `any`)**: All payloads, React props, state variables, and API responses must have explicit type declarations.
2. **Token Security & Client Bundle Hygiene**: `ADMIN_SECRET`, `ADMIN_PASSWORD`, and `GITHUB_CLIENT_SECRET` must never be prefixed with `NEXT_PUBLIC_` or bundled into client-side JavaScript. All protected mutations must execute through server actions or Next.js route handlers.
3. **Environment Fail-Closed Principle**: Never provide fallback default values for missing configuration keys. Always use `getRequiredEnv` or the typed accessors in `web/src/lib/env.ts`.
4. **Open Redirect Defense**: Always pass redirect destination query parameters through `getSafeReturnTo` before executing navigation or emitting redirect headers.
5. **Multipart Upload Protocol**: When uploading files (`image`, `videoDemo`, `threeDModel`), use `FormData` and serialize complex objects (contributors, social links, versions) to JSON strings matching `about-core` Multer expectations.
6. **Testing Requirement**: Every new service method, API route handler, authentication guard, and cryptographic helper must be covered by test suites in `web/tests/`.

---

## 6. Commands & Verification

From `web/`:
```bash
# Start development server
npm run dev

# Run full test suite (295 tests / 88 suites)
npm test

# Type-check TypeScript strictly
npx tsc --noEmit

# Run ESLint
npm run lint

# Compile production build
npm run build
```
