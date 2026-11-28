# Graph Report - About-client  (2026-11-28)

## Corpus Check
- 239 files · ~171,987 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 9 file(s) not represented in the graph (top: .css 5, .ico 2, .example 1)

## Summary
- 835 nodes · 1913 edges · 54 communities (35 shown, 19 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 79 edges (avg confidence: 0.88)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Auth, Proxy & Core Config
- Admin Config & Overview UI
- API Client & Service Layer
- Error Pages & Routing
- Experiences Admin & Uploads
- Next.js Cache Adoption Skills
- Certificates Admin & Forms
- Backend API Handoff Specs
- Backend & Cloud Security Skills
- Skills & Achievements Admin
- Design System & WebGL Shaders
- Frontend Dev Dependencies
- Admin SideDrawer Animation
- TypeScript Compiler Config
- Kotlin Coroutines & Flows
- Frontend Runtime Dependencies
- SlideCommit & Motion UI
- Benchmark, QA & SEO Skills
- Kotlin Language Idioms
- PixelBlast Three.js Shader
- Ktor Server & Auth Testing
- Exposed ORM & CI Pipeline
- Exposed Migrations & DI
- Media Uploads & DTO Mapping
- Kotlin Testing & Kotest
- Tailwind CSS v4 Kit
- ESLint Next Configuration
- NPM Build & Test Scripts
- Cloudinary Storage Pipeline
- Two-Factor Auth & Guards
- TDD Workflow & Coverage Gate
- Audit Logging & LogEntry DTO
- Certificate & Achievement DTOs
- Token Budget & Skill Routing
- Repository & Cache Patterns
- Kotlin Kotest Spec Styles
- SiteConfig Schema Migration
- API Error & Auth Middleware
- Code Standards & Readability
- Ktor WebSockets & Chat
- Cache Components Codemods
- Cache Divergence Boundaries
- PostCSS Configuration
- Turbopack Empty Shim
- Achievements REST API
- Certificates REST API
- MongoDB Atlas Connection
- Backend Jest Test Suite
- MAGI EVA-0 Static Dashboard
- Vercel Express Entrypoint
- Interactive Shader System
- Certificates Design Route
- Experiences Design Route
- Kotlin Generic Envelopes

## God Nodes (most connected - your core abstractions)
1. `react` - 53 edges
2. `apiClient()` - 47 edges
3. `next` - 41 edges
4. `ascii-reveal` - 19 edges
5. `WeightSelect()` - 19 edges
6. `SkillsAndAchievementsPage()` - 19 edges
7. `Skill` - 19 edges
8. `AdminConfigPage()` - 17 edges
9. `compilerOptions` - 16 edges
10. `ExperiencesPage()` - 14 edges

## Surprising Connections (you probably didn't know these)
- `Root Agent Instructions & Workspace Orchestration` --cites--> `Architecture: About-admin-client`  [EXTRACTED]
  agents.md → .agents/architecture.md
- `Next.js Agent Rules Notice (web/AGENTS.md)` --conceptually_related_to--> `web Next.js Admin Portal`  [INFERRED]
  web/AGENTS.md → .agents/architecture.md
- `web Next.js Application README` --conceptually_related_to--> `web Next.js Admin Portal`  [INFERRED]
  web/README.md → .agents/architecture.md
- `Kotlin Project & ProjectVersion DTOs` --implements--> `Project Mongoose Model (Project.ts)`  [INFERRED]
  web/src/lib/api/KOTLIN_CONTRACT.md → .agents/backend mem/architecture-spec.md
- `Kotlin Certificate & Achievement DTOs` --implements--> `Certificate Mongoose Model (Certificate.ts)`  [INFERRED]
  web/src/lib/api/KOTLIN_CONTRACT.md → .agents/backend mem/architecture-spec.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **about-core 7 Core Mongoose Collections** — _agents_backend_mem_architecture_spec_project_model, _agents_backend_mem_architecture_spec_site_config_model, _agents_backend_mem_architecture_spec_skill_model, _agents_backend_mem_architecture_spec_certificate_model, _agents_backend_mem_architecture_spec_achievement_model, _agents_backend_mem_architecture_spec_experience_model, _agents_backend_mem_architecture_spec_log_entry_model [EXTRACTED 1.00]
- **About-client 2FA & Route Security Layer** — _agents_context_two_factor_auth, _agents_context_auth_crypto, _agents_context_open_redirect_defense, _agents_context_nextjs_proxy, _agents_context_zero_fallback_env [EXTRACTED 1.00]
- **Experiences Admin Page Specification Sources** — _agents_lastprompt_doc, web_agents_doc, agents_doc, _agents_backend_mem_api_handoff_doc, _agents_backend_mem_architecture_spec_doc, _agents_backend_mem_cloudinary_doc, _agents_backend_mem_api_working_doc [EXTRACTED 1.00]
- **Tailwind CSS v4 Skill Kit Documentation** — agents_skills_blencorp_claude_code_kit_main_cli_kits_tailwindcss_readme_tailwind_kit, agents_skills_blencorp_claude_code_kit_main_cli_kits_tailwindcss_skills_tailwindcss_skill_tailwindcss_v4_guidelines, agents_skills_blencorp_claude_code_kit_main_cli_kits_tailwindcss_skills_tailwindcss_resources_component_library_doc, agents_skills_blencorp_claude_code_kit_main_cli_kits_tailwindcss_skills_tailwindcss_resources_configuration_doc, agents_skills_blencorp_claude_code_kit_main_cli_kits_tailwindcss_skills_tailwindcss_resources_utility_patterns_doc [EXTRACTED 1.00]
- **Design Fidelity System & Imported UI Effect Components** — agents_skills_designs_index_design_index, agents_skills_designs_design_fidelity_mandate, agents_skills_designs_ascii_reveal_skill_ascii_reveal_guide, agents_skills_designs_imported_components_pattern_waves_component, agents_skills_designs_imported_components_pixel_blast_component, agents_skills_designs_imported_components_slide_commit_component, agents_skills_designs_imported_components_target_cursor_component [EXTRACTED 1.00]
- **React & Next.js Engineering Guidelines** — agents_skills_next_nextjs_turbopack_guide, agents_skills_react_js_react_patterns_guide, agents_skills_react_js_react_performance_guide, agents_skills_react_js_react_testing_guide [EXTRACTED 1.00]
- **ECC Code Quality, TDD & Verification Gate Ecosystem** — agents_skills_bettercode_code_standards_skill, agents_skills_bettercode_codehealth_skill, agents_skills_bettercode_plankton_code_quality_skill, agents_skills_bettercode_tdd_workflow_skill, agents_skills_bettercode_verification_loop_skill [EXTRACTED 1.00]
- **Pre-Ship Core Web Vitals, QA & Search Readiness Triad** — agents_skills_benchmark_skill, agents_skills_browserqa_skill, agents_skills_seo_skill [INFERRED 0.85]
- **Backend, Application & Cloud Infrastructure Security Stack** — agents_skills_backend_patterns_skill, agents_skills_bettercode_security_review_skill, agents_skills_bettercode_cloud_infrastructure_security_skill_skill [INFERRED 0.95]
- **Ktor + Exposed + Koin Backend Architecture** — agents_skills_kotlin_kotlin_ktor_patterns_application_module, agents_skills_kotlin_kotlin_ktor_patterns_koin_di, agents_skills_kotlin_kotlin_ktor_patterns_routing_dsl, agents_skills_kotlin_kotlin_exposed_patterns_repository_pattern, agents_skills_kotlin_kotlin_exposed_patterns_hikaricp, agents_skills_kotlin_kotlin_exposed_patterns_new_suspended_transaction [INFERRED 0.85]
- **Kotlin Testing Stack (Kotest + MockK + Coroutines Test + Kover)** — agents_skills_kotlin_kotlin_testing_kotest_specs, agents_skills_kotlin_kotlin_testing_kotest_matchers, agents_skills_kotlin_kotlin_testing_mockk, agents_skills_kotlin_kotlin_testing_coroutine_testing, agents_skills_kotlin_kotlin_testing_kover_coverage [EXTRACTED 1.00]
- **Structured Concurrency & Reactive Flow Architecture** — agents_skills_kotlin_kotlin_coroutines_flows_structured_concurrency, agents_skills_kotlin_kotlin_coroutines_flows_coroutine_scope_async, agents_skills_kotlin_kotlin_coroutines_flows_supervisor_scope, agents_skills_kotlin_kotlin_coroutines_flows_flow_patterns, agents_skills_kotlin_kotlin_coroutines_flows_state_flow, agents_skills_kotlin_kotlin_coroutines_flows_shared_flow, agents_skills_kotlin_kotlin_coroutines_flows_cooperative_cancellation [EXTRACTED 1.00]
- **Cache Components Adoption & Static-Shell Optimization Suite** — agents_skills_vercel_nextjs_canary_skills_next_cache_components_adoption_skill_doc, agents_skills_vercel_nextjs_canary_skills_next_cache_components_optimizer_skill_doc, agents_skills_vercel_nextjs_canary_skills_next_dev_loop_skill_doc, agents_skills_vercel_nextjs_canary_skills_next_cache_components_optimizer_reference_patterns_doc, agents_skills_vercel_nextjs_canary_skills_next_cache_components_optimizer_reference_real_app_patterns_doc [EXTRACTED 1.00]
- **Partial Prefetching Adoption & Per-Link Optimization Suite** — agents_skills_vercel_nextjs_canary_skills_next_partial_prefetching_adoption_skill_doc, agents_skills_vercel_nextjs_canary_skills_next_partial_prefetching_optimizer_skill_doc, agents_skills_vercel_nextjs_canary_skills_next_partial_prefetching_adoption_skill_partial_prefetching_flag, agents_skills_vercel_nextjs_canary_skills_next_partial_prefetching_optimizer_skill_prefetch_contract, agents_skills_vercel_nextjs_canary_skills_next_partial_prefetching_optimizer_skill_prefetch_navigation_apis [EXTRACTED 1.00]
- **Production instant() Rig & RED-to-GREEN Verification System** — agents_skills_vercel_nextjs_canary_skills_next_cache_components_optimizer_skill_instant_playwright, agents_skills_vercel_nextjs_canary_skills_next_cache_components_optimizer_skill_expose_testing_api, agents_skills_vercel_nextjs_canary_skills_next_cache_components_optimizer_rig_template_instant_nav_rig, agents_skills_vercel_nextjs_canary_skills_next_cache_components_optimizer_test_template_nav_variants, agents_skills_vercel_nextjs_canary_skills_next_cache_components_optimizer_reference_red_test_robustness_doc, agents_skills_vercel_nextjs_canary_skills_next_partial_prefetching_optimizer_reference_red_test_robustness_doc [EXTRACTED 1.00]

## Communities (54 total, 19 thin omitted)

### Community 0 - "Auth, Proxy & Core Config"
Cohesion: 0.06
Nodes (62): next, nextConfig, DELETE(), dynamic, GET(), handleAdminProxy(), PATCH(), POST() (+54 more)

### Community 1 - "Admin Config & Overview UI"
Cohesion: 0.05
Nodes (66): ascii-reveal, ConfigAvatarCard(), ConfigAvatarCardProps, ConfigPfpCard, ConfigInput(), ConfigInputProps, ValidationResult, ConfigResumeCard() (+58 more)

### Community 2 - "API Client & Service Layer"
Cohesion: 0.07
Nodes (52): createAchievement(), deleteAchievement(), getAchievementById(), getAchievements(), updateAchievement(), apiClient(), ApiClientError, buildQueryString() (+44 more)

### Community 3 - "Error Pages & Routing"
Cohesion: 0.07
Nodes (40): react-dom, react-dom@19.2.8, ErrorCodePage(), ErrorPageProps, generateMetadata(), generateStaticParams(), ErrorBoundary(), GlobalError() (+32 more)

### Community 4 - "Experiences Admin & Uploads"
Cohesion: 0.13
Nodes (38): CertificateUploadBox(), CertificateUploadBoxProps, UploadTabItem, UploadTabKey, AddExperienceForm(), AddExperienceFormProps, AddExperienceSubmitPayload, EditExperienceDrawer() (+30 more)

### Community 5 - "Next.js Cache Adoption Skills"
Cohesion: 0.06
Nodes (38): Dev-Only Validation Sweep Reference, Dev Overlay Insights Tab Sweep (validationLevel warning), Per-Page Decisions Reference, Three Blocker Classes (Request-time Reads, Sync-IO, use cache with Request Data), cacheComponents Config Flag & instant Export, --debug-build-paths and --debug-prerender Flags, next-cache-components-adoption Skill, Refactor Patterns Reference (+30 more)

### Community 6 - "Certificates Admin & Forms"
Cohesion: 0.13
Nodes (29): AddCertificateForm(), AddCertificateFormProps, prepareCertificateData(), scrollFieldIntoViewAndFocus(), validateCertificateForm(), CertificatesGrid(), CertificatesGridProps, EditCertificateDrawer() (+21 more)

### Community 7 - "Backend API Handoff Specs"
Cohesion: 0.07
Nodes (36): About-admin-client Monorepo, about-core Backend API, App Kotlin Android Client, Architecture: About-admin-client, shared API Contracts & Wrappers, web Next.js Admin Portal, Admin Request Logs API (/api/v1/admin/logs), ADMIN_SECRET Bearer / x-admin-token Authentication (+28 more)

### Community 8 - "Backend & Cloud Security Skills"
Cohesion: 0.06
Nodes (36): Database Optimization (N+1 Prevention & PL/pgSQL Transactions), Background JobQueue & Structured JSON Logger, Shared-Store Rate Limiting, Backend Patterns Skill, CI/CD OIDC Auth, Secret Scanning & Supply Chain Security, Cloud Secrets Manager & Automatic Rotation, Cloudflare Workers Security Headers & WAF Rules, IAM Principle of Least Privilege & MFA (+28 more)

### Community 9 - "Skills & Achievements Admin"
Cohesion: 0.18
Nodes (25): react, AchievementsList(), AchievementsListProps, AddAchievementForm(), AddAchievementFormProps, AddSkillForm(), AddSkillFormProps, EditAchievementPanel() (+17 more)

### Community 10 - "Design System & WebGL Shaders"
Cohesion: 0.09
Nodes (25): <AsciiReveal />, ascii-reveal Skill Guide, <AsciiSkeleton />, Next.js App Layout (web/), <PatternWaves /> WebGL2 Component, PatternWaves GLSL 300 ES Shaders (field, ripple, mark), <PixelBlast /> Three.js Bayer-Dither Component, PixelBlast Touch Texture & Liquid Effect (+17 more)

### Community 11 - "Frontend Dev Dependencies"
Cohesion: 0.13
Nodes (20): tailwindcss, @tailwindcss/postcss, tsx, @types/node, @types/react, @types/react-dom, @types/three, typescript (+12 more)

### Community 12 - "Admin SideDrawer Animation"
Cohesion: 0.16
Nodes (12): DrawerAnimationController, DrawerAnimationState, DURATION_CLOSE_MS, DURATION_OPEN_MS, DURATION_REDUCED_MS, EASING_CLOSE, EASING_OPEN, getReducedMotionServerSnapshot() (+4 more)

### Community 13 - "TypeScript Compiler Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 14 - "Kotlin Coroutines & Flows"
Cohesion: 0.14
Nodes (13): Cooperative Cancellation & try/finally Cleanup, coroutineScope & async Parallel Decomposition, Coroutine Dispatchers (Default, IO, Main), Cold Flow & Flow Operators, android-clean-architecture (Referenced Skill), compose-multiplatform-patterns (Referenced Skill), SharedFlow for One-Time Events, Kotlin Coroutines & Flows Skill (+5 more)

### Community 15 - "Frontend Runtime Dependencies"
Cohesion: 0.14
Nodes (14): gsap, @hugeicons/react, ogl, pdfjs-dist, @react-pdf-viewer/core, dependencies, ascii-reveal@github:quanhoangindex/ascii-reveal, gsap@^3.15.0 (+6 more)

### Community 16 - "SlideCommit & Motion UI"
Cohesion: 0.20
Nodes (13): @hugeicons/core-free-icons, motion, @hugeicons/core-free-icons@^4.3.5, motion@^14.0.0, clamp(), EASE_OUT, finePointer(), onColor() (+5 more)

### Community 17 - "Benchmark, QA & SEO Skills"
Cohesion: 0.15
Nodes (12): API Performance Percentiles (p50, p95, p99), Git-Tracked Performance Baselines (.ecc/benchmarks/), Build & Test Feedback Loop Benchmarking, Page Performance & Core Web Vitals (LCP, CLS, INP, FCP, TTFB), Benchmark Skill, Four-Phase Browser QA (Smoke, Interaction, Visual Regression, axe-core Accessibility), Browser QA Skill, Browser QA Report & Verdict (SHIP / SHIP WITH FIXES / DO NOT SHIP) (+4 more)

### Community 18 - "Kotlin Language Idioms"
Cohesion: 0.17
Nodes (12): Idiomatic Collection Operations, Property & Interface Delegation (by), Type-Safe DSL Builders (@DslMarker), Error Handling (Result, runCatching, require, check), Expression Bodies & Exhaustive when, Extension Functions, Immutability, Data Classes & @JvmInline Value Classes, Null Safety & Elvis Operator (+4 more)

### Community 19 - "PixelBlast Three.js Shader"
Cohesion: 0.21
Nodes (11): postprocessing, three, postprocessing@^6.39.5, three@^0.186.1, createLiquidEffect(), createTouchTexture(), emptySubscribe(), PixelBlast() (+3 more)

### Community 20 - "Ktor Server & Auth Testing"
Cohesion: 0.25
Nodes (8): Ktor Application Module & Project Layout, ContentNegotiation & kotlinx.serialization Setup, CORS Plugin Configuration, JWT Authentication Plugin, Ktor Routing DSL (userRoutes, authRoutes), StatusPages Global Error Handling, Ktor testApplication Integration Testing, Ktor testApplication Testing in Kotest

### Community 21 - "Exposed ORM & CI Pipeline"
Cohesion: 0.29
Nodes (8): Exposed DAO Pattern (UserEntity, OrderEntity), Exposed DSL Queries (CRUD, Joins, Aggregation, Pagination, Batch), Custom JSONB Column with kotlinx.serialization, Kotlin Exposed Patterns Skill, Exposed Table Definitions (UsersTable, OrdersTable, OrderItemsTable, UserRolesTable), Gradle Kotlin DSL & Stack Dependencies, GitHub Actions CI/CD Test & Kover Pipeline, Kover Code Coverage Configuration & Targets

### Community 22 - "Exposed Migrations & DI"
Cohesion: 0.25
Nodes (8): Flyway Database Migrations, In-Memory H2 Database Testing with Kotest, HikariCP Connection Pooling (DatabaseFactory), newSuspendedTransaction & Isolation Levels, Exposed Repository Pattern (UserRepository & ExposedUserRepository), Koin Dependency Injection (appModule & KoinTest), application.yaml Configuration, MockK (every, coEvery, verify, slot, spyk)

### Community 23 - "Media Uploads & DTO Mapping"
Cohesion: 0.29
Nodes (7): processExperienceUploads Pre-Middleware Query, processMediaUploads Version Tag Resolution, Experience Mongoose Model (Experience.ts), Project Mongoose Model (Project.ts), Skill Mongoose Model (Skill.ts), Kotlin Experience & ExperiencePosition DTOs, Kotlin Project & ProjectVersion DTOs

### Community 24 - "Kotlin Testing & Kotest"
Cohesion: 0.29
Nodes (7): Flow & Coroutine Testing (Turbine, runTest, TestDispatcher), Coroutine & Flow Testing (runTest, StandardTestDispatcher), Data-Driven Testing with Kotest withData, Test Lifecycle Fixtures & Kotest Extensions, Kotest Matchers & Custom Matchers, Kotest Property-Based Testing (Arb, forAll, checkAll), Kotlin Testing Patterns Skill

### Community 25 - "Tailwind CSS v4 Kit"
Cohesion: 0.33
Nodes (6): Tailwind CSS Kit README, Tailwind Component Library Patterns, Tailwind Configuration Guide, Tailwind Utility Patterns, Tailwind v4 CSS-First @theme & OKLCH Configuration, Tailwind CSS v4 Development Guidelines

### Community 26 - "ESLint Next Configuration"
Cohesion: 0.33
Nodes (5): eslint, eslint-config-next, eslintConfig, eslint@^9, eslint-config-next@16.3.8

### Community 27 - "NPM Build & Test Scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, start, test

### Community 28 - "Cloudinary Storage Pipeline"
Cohesion: 0.40
Nodes (5): Cloudinary & Database Consistency Rollback Safeguards, portfolio/ Cloudinary Folder Hierarchy, Multer MemoryStorage & Cloudinary Stream Pipeline, Incremental Resume PDF Naming (getNextResumePublicId), Sequential Naming & Search API (getNextPublicId)

### Community 29 - "Two-Factor Auth & Guards"
Cohesion: 0.50
Nodes (4): Auth Crypto & Session Utilities (web/src/lib/auth/), Next.js 16 Route Protection Proxy (web/src/proxy.ts), Open Redirect Defense (getSafeReturnTo), Two-Factor Admin Auth (GitHub OAuth + Passphrase)

### Community 30 - "TDD Workflow & Coverage Gate"
Cohesion: 0.50
Nodes (4): 80%+ Coverage Gate & TDD Evidence Report (*.tdd.md), Untrusted *.plan.md Handoff & Plan Safety Checklist, RED-GREEN-Refactor Cycle & Git Checkpoint Commits, Package Manager & Test Runner Detection (npm, pnpm, yarn, Bun)

### Community 31 - "Audit Logging & LogEntry DTO"
Cohesion: 0.67
Nodes (3): dbLoggerMiddleware Audit Logging, LogEntry Mongoose Model (LogEntry.ts), Kotlin SiteConfig & LogEntry DTOs

### Community 32 - "Certificate & Achievement DTOs"
Cohesion: 0.67
Nodes (3): Achievement Mongoose Model (Achievement.ts), Certificate Mongoose Model (Certificate.ts), Kotlin Certificate & Achievement DTOs

### Community 33 - "Token Budget & Skill Routing"
Cohesion: 0.67
Nodes (3): Response Depth Levels (25%/50%/75%/100%), Token Budget Advisor (TBA) Skill, Skill Directory Routing Matrix

### Community 34 - "Repository & Cache Patterns"
Cohesion: 0.67
Nodes (3): Redis Cache-Aside Pattern (CachedMarketRepository), Repository Pattern (MarketRepository & Supabase), Service Layer Pattern (MarketService)

## Knowledge Gaps
- **137 isolated node(s):** `Architecture: About-admin-client`, `shared API Contracts & Wrappers`, `Dynamic Multi-Origin CORS Policy`, `Certificates REST API (/api/v1/certificates)`, `Achievements REST API (/api/v1/achievements)` (+132 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 259 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **19 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `Auth, Proxy & Core Config` to `Admin Config & Overview UI`, `Error Pages & Routing`, `Experiences Admin & Uploads`, `Certificates Admin & Forms`, `Skills & Achievements Admin`, `Frontend Dev Dependencies`, `Frontend Runtime Dependencies`?**
  _High betweenness centrality (0.110) - this node is a cross-community bridge._
- **What connects `Architecture: About-admin-client`, `shared API Contracts & Wrappers`, `Dynamic Multi-Origin CORS Policy` to the rest of the system?**
  _137 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Auth, Proxy & Core Config` be split into smaller, more focused modules?**
  _Cohesion score 0.06135531135531135 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Skills & Achievements Admin` to `Auth, Proxy & Core Config`, `Admin Config & Overview UI`, `Error Pages & Routing`, `Experiences Admin & Uploads`, `Certificates Admin & Forms`, `Frontend Dev Dependencies`, `Admin SideDrawer Animation`, `Frontend Runtime Dependencies`, `SlideCommit & Motion UI`, `PixelBlast Three.js Shader`?**
  _High betweenness centrality (0.099) - this node is a cross-community bridge._
- **Should `Admin Config & Overview UI` be split into smaller, more focused modules?**
  _Cohesion score 0.05107252298263534 - nodes in this community are weakly interconnected._
- **Why does `apiClient()` connect `API Client & Service Layer` to `Auth, Proxy & Core Config`, `Admin Config & Overview UI`, `Experiences Admin & Uploads`, `Certificates Admin & Forms`, `Skills & Achievements Admin`?**
  _High betweenness centrality (0.013) - this node is a cross-community bridge._
- **Should `API Client & Service Layer` be split into smaller, more focused modules?**
  _Cohesion score 0.07373271889400922 - nodes in this community are weakly interconnected._