# Graph Report - About-client  (2026-12-01)

## Corpus Check
- 201 files · ~202,321 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 9 file(s) not represented in the graph (top: .css 5, .ico 2, .example 1)

## Summary
- 1042 nodes · 2644 edges · 67 communities (50 shown, 17 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 107 edges (avg confidence: 0.89)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `59d7dcb9`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Auth, Proxy & Core Config
- types.ts
- config/page.tsx
- Error Pages & Routing
- react
- Next.js Cache Adoption Skills
- Backend API Handoff Specs
- Backend & Cloud Security Skills
- projectService.ts
- Design System & WebGL Shaders
- Frontend Dev Dependencies
- Admin SideDrawer Animation
- TypeScript Compiler Config
- Kotlin Coroutines & Flows
- Frontend Runtime Dependencies
- Backend Models & Gallery Rules
- Cloudinary Storage & Context
- Benchmark, QA & SEO Skills
- Kotlin Language Idioms
- SlideCommit & Motion UI
- PixelBlast Three.js Shader
- Client Auth & Agent Mandates
- Backend Server & Middleware
- Ktor Server & Auth Testing
- Skills Spec & Media Flow
- Exposed ORM & CI Pipeline
- Exposed Migrations & DI
- Kotlin Testing & Kotest
- About-client Monorepo Layout
- People Model & Client Sync Gaps
- Tailwind CSS v4 Kit
- eslint
- NPM Build & Test Scripts
- Audit Logging & LogEntry DB
- TDD Workflow & Coverage Gate
- Skill DTO & Kotlin Contract
- Experiences UI & Upload Tabs
- Achievements API & Schema
- Certificates API & Schema
- Repository & Cache Patterns
- Kotlin Kotest Spec Styles
- Workspace Rules & Standards
- Token Budget Advisor
- Backend Structure & Jest Suite
- API Error & Auth Middleware
- Code Standards & Readability
- Ktor WebSockets & Chat
- Cache Components Codemods
- Cache Divergence Boundaries
- PostCSS Configuration
- Turbopack Empty Shim
- Client Architecture Doc
- Backend Skills Spec Doc
- Backend Environment Variables
- Certificates Design Route
- Experiences Design Route
- Kotlin Generic Envelopes
- apiClient
- admin-components.test.ts
- projects/utils.ts
- overview/page.tsx
- experiences/page.tsx
- LoginClient.tsx
- PatternWaves.tsx
- ConfigResumeCard.tsx
- skillService.ts
- projects/page.tsx

## God Nodes (most connected - your core abstractions)
1. `react` - 67 edges
2. `apiClient()` - 64 edges
3. `next` - 42 edges
4. `Skill` - 27 edges
5. `ascii-reveal` - 20 edges
6. `WeightSelect()` - 19 edges
7. `SkillsAndAchievementsPage()` - 19 edges
8. `EditVersionSubView()` - 18 edges
9. `Project` - 17 edges
10. `AdminConfigPage()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `Core Development Rules & Architectural Mandates` --semantically_similar_to--> `About-client Engineering Constraints & Rules`  [INFERRED] [semantically similar]
  agents.md → .agents/context.md
- `Kotlin Project & ProjectVersion DTOs` --implements--> `Project Mongoose Model (Project.ts)`  [INFERRED]
  web/src/lib/api/KOTLIN_CONTRACT.md → .agents/backend mem/architecture-spec.md
- `Next.js Agent Rules Notice (web/AGENTS.md)` --conceptually_related_to--> `web Next.js Admin Portal`  [INFERRED]
  web/AGENTS.md → .agents/architecture.md
- `Structured Concurrency` --semantically_similar_to--> `Structured Concurrency, Flow & NonCancellable Cleanup`  [INFERRED] [semantically similar]
  .agents/skills/kotlin/kotlin-coroutines-flows.md → .agents/skills/kotlin/kotlin-patterns.md
- `Kotlin Certificate & Achievement DTOs` --implements--> `Achievement Mongoose Model (Achievement.ts)`  [INFERRED]
  web/src/lib/api/KOTLIN_CONTRACT.md → .agents/backend mem/architecture-spec.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **About-client Agent Orchestration & Security Mandates** — agents_doc, agents_context_doc, agents_core_mandates, agents_context_two_factor_auth, agents_context_zero_fallback_env [EXTRACTED 1.00]
- **about-core Backend Specification & Media Pipeline** — agents_backend_mem_architecture_spec_doc, agents_backend_mem_backend_working_doc, agents_backend_mem_cloudinary_doc, agents_backend_mem_context_doc [EXTRACTED 1.00]
- **Cache Components Adoption & Static-Shell Optimization Suite** — agents_skills_vercel_nextjs_canary_skills_next_cache_components_adoption_skill_doc, agents_skills_vercel_nextjs_canary_skills_next_cache_components_optimizer_skill_doc, agents_skills_vercel_nextjs_canary_skills_next_dev_loop_skill_doc, agents_skills_vercel_nextjs_canary_skills_next_cache_components_optimizer_reference_patterns_doc, agents_skills_vercel_nextjs_canary_skills_next_cache_components_optimizer_reference_real_app_patterns_doc [EXTRACTED 1.00]
- **Design Fidelity System & Imported UI Effect Components** — agents_skills_designs_index_design_index, agents_skills_designs_design_fidelity_mandate, agents_skills_designs_ascii_reveal_skill_ascii_reveal_guide, agents_skills_designs_imported_components_pattern_waves_component, agents_skills_designs_imported_components_pixel_blast_component, agents_skills_designs_imported_components_slide_commit_component, agents_skills_designs_imported_components_target_cursor_component [EXTRACTED 1.00]
- **ECC Code Quality, TDD & Verification Gate Ecosystem** — agents_skills_bettercode_code_standards_skill, agents_skills_bettercode_codehealth_skill, agents_skills_bettercode_plankton_code_quality_skill, agents_skills_bettercode_tdd_workflow_skill, agents_skills_bettercode_verification_loop_skill [EXTRACTED 1.00]
- **Experiences Admin Page Specification Sources** — _agents_lastprompt_doc, web_agents_doc, agents_doc, agents_backend_mem_architecture_spec_doc, agents_backend_mem_cloudinary_doc [EXTRACTED 1.00]
- **Production instant() Rig & RED-to-GREEN Verification System** — agents_skills_vercel_nextjs_canary_skills_next_cache_components_optimizer_skill_instant_playwright, agents_skills_vercel_nextjs_canary_skills_next_cache_components_optimizer_skill_expose_testing_api, agents_skills_vercel_nextjs_canary_skills_next_cache_components_optimizer_rig_template_instant_nav_rig, agents_skills_vercel_nextjs_canary_skills_next_cache_components_optimizer_test_template_nav_variants, agents_skills_vercel_nextjs_canary_skills_next_cache_components_optimizer_reference_red_test_robustness_doc, agents_skills_vercel_nextjs_canary_skills_next_partial_prefetching_optimizer_reference_red_test_robustness_doc [EXTRACTED 1.00]
- **Structured Concurrency & Reactive Flow Architecture** — agents_skills_kotlin_kotlin_coroutines_flows_structured_concurrency, agents_skills_kotlin_kotlin_coroutines_flows_coroutine_scope_async, agents_skills_kotlin_kotlin_coroutines_flows_supervisor_scope, agents_skills_kotlin_kotlin_coroutines_flows_flow_patterns, agents_skills_kotlin_kotlin_coroutines_flows_state_flow, agents_skills_kotlin_kotlin_coroutines_flows_shared_flow, agents_skills_kotlin_kotlin_coroutines_flows_cooperative_cancellation [EXTRACTED 1.00]
- **Kotlin Testing Stack (Kotest + MockK + Coroutines Test + Kover)** — agents_skills_kotlin_kotlin_testing_kotest_specs, agents_skills_kotlin_kotlin_testing_kotest_matchers, agents_skills_kotlin_kotlin_testing_mockk, agents_skills_kotlin_kotlin_testing_coroutine_testing, agents_skills_kotlin_kotlin_testing_kover_coverage [EXTRACTED 1.00]
- **Multipart Cloudinary Upload & Failure Rollback Pipeline** — agents_backend_mem_api_handoff_cloudinary_upload_mapping, agents_backend_mem_api_working_process_experience_uploads, agents_backend_mem_api_working_process_media_uploads, agents_backend_mem_api_working_cloudinary_rollback_safeguards, agents_backend_mem_api_working_isvalidhttpurl [EXTRACTED 1.00]
- **Partial Prefetching Adoption & Per-Link Optimization Suite** — agents_skills_vercel_nextjs_canary_skills_next_partial_prefetching_adoption_skill_doc, agents_skills_vercel_nextjs_canary_skills_next_partial_prefetching_optimizer_skill_doc, agents_skills_vercel_nextjs_canary_skills_next_partial_prefetching_adoption_skill_partial_prefetching_flag, agents_skills_vercel_nextjs_canary_skills_next_partial_prefetching_optimizer_skill_prefetch_contract, agents_skills_vercel_nextjs_canary_skills_next_partial_prefetching_optimizer_skill_prefetch_navigation_apis [EXTRACTED 1.00]
- **Portfolio Project, Version, Gallery, People, and Skill Relational Ecosystem** — agents_backend_mem_api_working_project_model, agents_backend_mem_api_working_person_model, agents_backend_mem_api_working_skill_model, agents_backend_mem_api_handoff_projects_endpoints, agents_backend_mem_api_handoff_versions_endpoints, agents_backend_mem_api_handoff_gallery_endpoints [EXTRACTED 1.00]
- **React & Next.js Engineering Guidelines** — agents_skills_next_nextjs_turbopack_guide, agents_skills_react_js_react_patterns_guide, agents_skills_react_js_react_performance_guide, agents_skills_react_js_react_testing_guide [EXTRACTED 1.00]
- **Express Request Security, CORS, Error Normalization & DB Audit Pipeline** — agents_backend_mem_api_handoff_request_pipeline, agents_backend_mem_api_handoff_cors_policy, agents_backend_mem_api_handoff_auth_mechanism, agents_backend_mem_api_working_error_middleware, agents_backend_mem_api_working_db_logger_middleware, agents_backend_mem_api_working_logentry_model [EXTRACTED 1.00]
- **Tailwind CSS v4 Skill Kit Documentation** — agents_skills_blencorp_claude_code_kit_main_cli_kits_tailwindcss_readme_tailwind_kit, agents_skills_blencorp_claude_code_kit_main_cli_kits_tailwindcss_skills_tailwindcss_skill_tailwindcss_v4_guidelines, agents_skills_blencorp_claude_code_kit_main_cli_kits_tailwindcss_skills_tailwindcss_resources_component_library_doc, agents_skills_blencorp_claude_code_kit_main_cli_kits_tailwindcss_skills_tailwindcss_resources_configuration_doc, agents_skills_blencorp_claude_code_kit_main_cli_kits_tailwindcss_skills_tailwindcss_resources_utility_patterns_doc [EXTRACTED 1.00]
- **Ktor + Exposed + Koin Backend Architecture** — agents_skills_kotlin_kotlin_ktor_patterns_application_module, agents_skills_kotlin_kotlin_ktor_patterns_koin_di, agents_skills_kotlin_kotlin_ktor_patterns_routing_dsl, agents_skills_kotlin_kotlin_exposed_patterns_repository_pattern, agents_skills_kotlin_kotlin_exposed_patterns_hikaricp, agents_skills_kotlin_kotlin_exposed_patterns_new_suspended_transaction [INFERRED 0.85]
- **Pre-Ship Core Web Vitals, QA & Search Readiness Triad** — agents_skills_benchmark_skill, agents_skills_browserqa_skill, agents_skills_seo_skill [INFERRED 0.85]
- **Backend, Application & Cloud Infrastructure Security Stack** — agents_skills_backend_patterns_skill, agents_skills_bettercode_security_review_skill, agents_skills_bettercode_cloud_infrastructure_security_skill_skill [INFERRED 0.95]
- **Skill Resource Cross-Platform Contract** — agents_skills_data_model, agents_skills_ts_interfaces, agents_skills_kotlin_dto, agents_backend_mem_architecture_spec_skill_model [INFERRED 0.95]

## Communities (67 total, 17 thin omitted)

### Community 0 - "Auth, Proxy & Core Config"
Cohesion: 0.06
Nodes (63): next, nextConfig, DELETE(), dynamic, GET(), handleAdminProxy(), PATCH(), POST() (+55 more)

### Community 1 - "types.ts"
Cohesion: 0.09
Nodes (30): ApiClientError, buildQueryString(), RequestOptions, uploadResume, LogFilterParams, deletePerson(), getPersonById(), ServiceAuthOption (+22 more)

### Community 2 - "config/page.tsx"
Cohesion: 0.17
Nodes (18): ConfigAvatarCard(), ConfigAvatarCardProps, ConfigPfpCard, ConfigInput(), ConfigInputProps, ValidationResult, AdminConfigPage(), buildSetAsPfpPayload() (+10 more)

### Community 3 - "Error Pages & Routing"
Cohesion: 0.09
Nodes (31): gsap, react-dom, gsap@^3.15.0, ErrorCodePage(), ErrorPageProps, generateMetadata(), generateStaticParams(), ErrorBoundary() (+23 more)

### Community 4 - "react"
Cohesion: 0.07
Nodes (71): ascii-reveal, react, AddCertificateForm(), AddCertificateFormProps, prepareCertificateData(), scrollFieldIntoViewAndFocus(), validateCertificateForm(), CertificatesGrid() (+63 more)

### Community 5 - "Next.js Cache Adoption Skills"
Cohesion: 0.06
Nodes (38): Dev-Only Validation Sweep Reference, Dev Overlay Insights Tab Sweep (validationLevel warning), Per-Page Decisions Reference, Three Blocker Classes (Request-time Reads, Sync-IO, use cache with Request Data), cacheComponents Config Flag & instant Export, --debug-build-paths and --debug-prerender Flags, next-cache-components-adoption Skill, Refactor Patterns Reference (+30 more)

### Community 6 - "Backend API Handoff Specs"
Cohesion: 0.07
Nodes (36): about-core REST API, Admin Static Secret Authentication (ADMIN_SECRET), Multer & Cloudinary Media Upload Folder Mapping, Experiences API Endpoints (/api/v1/experiences), Frontend Integration Guidance (Viewer & Admin), Tagged Image Galleries Endpoints (/gallery), Health & MAGI Dashboard Endpoints, IExperience & IExperiencePosition Data Models (+28 more)

### Community 7 - "Backend & Cloud Security Skills"
Cohesion: 0.06
Nodes (36): Database Optimization (N+1 Prevention & PL/pgSQL Transactions), Background JobQueue & Structured JSON Logger, Shared-Store Rate Limiting, Backend Patterns Skill, CI/CD OIDC Auth, Secret Scanning & Supply Chain Security, Cloud Secrets Manager & Automatic Rotation, Cloudflare Workers Security Headers & WAF Rules, IAM Principle of Least Privilege & MFA (+28 more)

### Community 8 - "projectService.ts"
Cohesion: 0.11
Nodes (31): getLogs(), updatePerson(), AddGalleryInput, addProjectGallery(), addVersionGallery(), AdminProjectListQuery, buildAddGalleryBody(), buildProjectFormData() (+23 more)

### Community 9 - "Design System & WebGL Shaders"
Cohesion: 0.09
Nodes (25): <AsciiReveal />, ascii-reveal Skill Guide, <AsciiSkeleton />, Next.js App Layout (web/), <PatternWaves /> WebGL2 Component, PatternWaves GLSL 300 ES Shaders (field, ripple, mark), <PixelBlast /> Three.js Bayer-Dither Component, PixelBlast Touch Texture & Liquid Effect (+17 more)

### Community 10 - "Frontend Dev Dependencies"
Cohesion: 0.13
Nodes (20): tailwindcss, @tailwindcss/postcss, tsx, @types/node, @types/react, @types/react-dom, @types/three, typescript (+12 more)

### Community 11 - "Admin SideDrawer Animation"
Cohesion: 0.16
Nodes (12): DrawerAnimationController, DrawerAnimationState, DURATION_CLOSE_MS, DURATION_OPEN_MS, DURATION_REDUCED_MS, EASING_CLOSE, EASING_OPEN, getReducedMotionServerSnapshot() (+4 more)

### Community 12 - "TypeScript Compiler Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 13 - "Kotlin Coroutines & Flows"
Cohesion: 0.14
Nodes (13): Cooperative Cancellation & try/finally Cleanup, coroutineScope & async Parallel Decomposition, Coroutine Dispatchers (Default, IO, Main), Cold Flow & Flow Operators, android-clean-architecture (Referenced Skill), compose-multiplatform-patterns (Referenced Skill), SharedFlow for One-Time Events, Kotlin Coroutines & Flows Skill (+5 more)

### Community 14 - "Frontend Runtime Dependencies"
Cohesion: 0.13
Nodes (15): @hugeicons/core-free-icons, motion, ogl, pdfjs-dist, @react-pdf-viewer/core, dependencies, ascii-reveal@github:quanhoangindex/ascii-reveal, @hugeicons/core-free-icons@^4.3.5 (+7 more)

### Community 15 - "Backend Models & Gallery Rules"
Cohesion: 0.21
Nodes (13): Achievement Mongoose Model (Achievement.ts), Certificate Mongoose Model (Certificate.ts), Architecture & Database Specification (about-core), Experience Mongoose Model (Experience.ts), Project Mongoose Model (Project.ts), SiteConfig Mongoose Model (SiteConfig.ts), Skill Mongoose Model (Skill.ts), Gallery Upload Pipeline & Constraints (Max 10/batch, 30/collection) (+5 more)

### Community 16 - "Cloudinary Storage & Context"
Cohesion: 0.19
Nodes (12): Cloudinary Media Storage Architecture, Cloudinary SDK Configuration (src/config/cloudinary.ts), getUniquePublicId Suffix Naming Algorithm, In-Memory Multer Streaming & File Validation Pipeline, about-core: Current Repository Context, about-core Implemented API Overview, about-core Current Work State, Implementation Status & Audit (295 tests / 88 suites) (+4 more)

### Community 17 - "Benchmark, QA & SEO Skills"
Cohesion: 0.15
Nodes (12): API Performance Percentiles (p50, p95, p99), Git-Tracked Performance Baselines (.ecc/benchmarks/), Build & Test Feedback Loop Benchmarking, Page Performance & Core Web Vitals (LCP, CLS, INP, FCP, TTFB), Benchmark Skill, Four-Phase Browser QA (Smoke, Interaction, Visual Regression, axe-core Accessibility), Browser QA Skill, Browser QA Report & Verdict (SHIP / SHIP WITH FIXES / DO NOT SHIP) (+4 more)

### Community 18 - "Kotlin Language Idioms"
Cohesion: 0.17
Nodes (12): Idiomatic Collection Operations, Property & Interface Delegation (by), Type-Safe DSL Builders (@DslMarker), Error Handling (Result, runCatching, require, check), Expression Bodies & Exhaustive when, Extension Functions, Immutability, Data Classes & @JvmInline Value Classes, Null Safety & Elvis Operator (+4 more)

### Community 19 - "SlideCommit & Motion UI"
Cohesion: 0.24
Nodes (11): @hugeicons/react, @hugeicons/react@^1.1.10, clamp(), EASE_OUT, finePointer(), onColor(), SHAKE, SlideCommit() (+3 more)

### Community 20 - "PixelBlast Three.js Shader"
Cohesion: 0.21
Nodes (11): postprocessing, three, postprocessing@^6.39.5, three@^0.186.1, createLiquidEffect(), createTouchTexture(), emptySubscribe(), PixelBlast() (+3 more)

### Community 21 - "Client Auth & Agent Mandates"
Cohesion: 0.24
Nodes (7): Experiences Admin Page Prompt Specification, Next.js 16 Route Protection & Proxy (web/src/proxy.ts), Two-Factor Authentication & Identity Guard (Cyberbee-pro), Agent Instructions & Workspace Orchestration (About-admin-client), 4-Step Agent Execution Workflow, Skill Directory Routing Matrix, Next.js Agent Rules Notice (web/AGENTS.md)

### Community 22 - "Backend Server & Middleware"
Cohesion: 0.20
Nodes (9): LogEntry Mongoose Model (LogEntry.ts), Middleware Architecture & Execution Sequence (src/server.ts), about-core Headless CMS Backend (Express 4 + TypeScript), about-core Working Structure, about-core Middleware Pipeline (server.ts), about-core Purpose & Decoupled Clients (Next.js & Kotlin Android), Mobile Client Contract (App/ & KOTLIN_CONTRACT.md), About-client Ecosystem Overview (web/ & App/) (+1 more)

### Community 23 - "Ktor Server & Auth Testing"
Cohesion: 0.25
Nodes (8): Ktor Application Module & Project Layout, ContentNegotiation & kotlinx.serialization Setup, CORS Plugin Configuration, JWT Authentication Plugin, Ktor Routing DSL (userRoutes, authRoutes), StatusPages Global Error Handling, Ktor testApplication Integration Testing, Ktor testApplication Testing in Kotest

### Community 24 - "Skills Spec & Media Flow"
Cohesion: 0.25
Nodes (8): Cloudinary Media Storage Hierarchy Summary, Cloudinary portfolio/ Directory Hierarchy, about-core Data and Media Flow, Skill Data Model Schema, Skills API & Data Models Specification (about-core), Skills Endpoints Reference (/api/v1/skills), Skill Kotlin Android DTO Mapping, Skill TypeScript Interfaces (web/src/lib/api/types.ts)

### Community 25 - "Exposed ORM & CI Pipeline"
Cohesion: 0.29
Nodes (8): Exposed DAO Pattern (UserEntity, OrderEntity), Exposed DSL Queries (CRUD, Joins, Aggregation, Pagination, Batch), Custom JSONB Column with kotlinx.serialization, Kotlin Exposed Patterns Skill, Exposed Table Definitions (UsersTable, OrdersTable, OrderItemsTable, UserRolesTable), Gradle Kotlin DSL & Stack Dependencies, GitHub Actions CI/CD Test & Kover Pipeline, Kover Code Coverage Configuration & Targets

### Community 26 - "Exposed Migrations & DI"
Cohesion: 0.25
Nodes (8): Flyway Database Migrations, In-Memory H2 Database Testing with Kotest, HikariCP Connection Pooling (DatabaseFactory), newSuspendedTransaction & Isolation Levels, Exposed Repository Pattern (UserRepository & ExposedUserRepository), Koin Dependency Injection (appModule & KoinTest), application.yaml Configuration, MockK (every, coEvery, verify, slot, spyk)

### Community 27 - "Kotlin Testing & Kotest"
Cohesion: 0.29
Nodes (7): Flow & Coroutine Testing (Turbine, runTest, TestDispatcher), Coroutine & Flow Testing (runTest, StandardTestDispatcher), Data-Driven Testing with Kotest withData, Test Lifecycle Fixtures & Kotest Extensions, Kotest Matchers & Custom Matchers, Kotest Property-Based Testing (Arb, forAll, checkAll), Kotlin Testing Patterns Skill

### Community 28 - "About-client Monorepo Layout"
Cohesion: 0.40
Nodes (6): About-admin-client Monorepo, about-core Backend API, App Kotlin Android Client, shared API Contracts & Wrappers, web Next.js Admin Portal, web Next.js Application README

### Community 29 - "People Model & Client Sync Gaps"
Cohesion: 0.33
Nodes (6): about-core API Endpoints Specification, Person Mongoose Model (Person.ts), about-core Protected Admin Endpoints Summary, about-core Public Endpoints Summary, People Profile Pictures Storage & Rollback, Shared API Client (web/src/lib/api/) & Backend Sync Gaps

### Community 30 - "Tailwind CSS v4 Kit"
Cohesion: 0.33
Nodes (6): Tailwind CSS Kit README, Tailwind Component Library Patterns, Tailwind Configuration Guide, Tailwind Utility Patterns, Tailwind v4 CSS-First @theme & OKLCH Configuration, Tailwind CSS v4 Development Guidelines

### Community 31 - "eslint"
Cohesion: 0.33
Nodes (5): eslint, eslint-config-next, eslintConfig, eslint@^9, eslint-config-next@16.3.8

### Community 32 - "NPM Build & Test Scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, start, test

### Community 33 - "Audit Logging & LogEntry DB"
Cohesion: 0.50
Nodes (4): Admin Request Logs Endpoint (/api/v1/admin/logs), ILogEntry Data Model, dbLoggerMiddleware Audit Interceptor, LogEntry Mongoose Schema (src/models/LogEntry.ts)

### Community 34 - "TDD Workflow & Coverage Gate"
Cohesion: 0.50
Nodes (4): 80%+ Coverage Gate & TDD Evidence Report (*.tdd.md), Untrusted *.plan.md Handoff & Plan Safety Checklist, RED-GREEN-Refactor Cycle & Git Checkpoint Commits, Package Manager & Test Runner Detection (npm, pnpm, yarn, Bun)

### Community 35 - "Skill DTO & Kotlin Contract"
Cohesion: 0.67
Nodes (3): Skill Kotlin Android DTO, Skill TypeScript Interfaces, Kotlin Client DTO Mapping Contract

### Community 36 - "Experiences UI & Upload Tabs"
Cohesion: 0.67
Nodes (3): AsciiSkeleton / AsciiReveal Loading Pattern, Experiences Admin Page & Edit Drawer, Tabbed Media Upload Box (Icon / Cert / Media)

### Community 37 - "Achievements API & Schema"
Cohesion: 0.67
Nodes (3): Achievements API Endpoints (/api/v1/achievements), IAchievement TypeScript Data Model, Achievement Mongoose Schema (src/models/Achievement.ts)

### Community 38 - "Certificates API & Schema"
Cohesion: 0.67
Nodes (3): Certificates API Endpoints (/api/v1/certificates), ICertificate TypeScript Data Model, Certificate Mongoose Schema (src/models/Certificate.ts)

### Community 39 - "Repository & Cache Patterns"
Cohesion: 0.67
Nodes (3): Redis Cache-Aside Pattern (CachedMarketRepository), Repository Pattern (MarketRepository & Supabase), Service Layer Pattern (MarketService)

### Community 57 - "apiClient"
Cohesion: 0.26
Nodes (13): createAchievement(), deleteAchievement(), getAchievementById(), getAchievements(), updateAchievement(), createCertificate(), deleteCertificate(), getCertificateById() (+5 more)

### Community 58 - "admin-components.test.ts"
Cohesion: 0.20
Nodes (15): AdminLayout(), CoreStatusBox(), CoreStatusBoxProps, getMemoryThreshold(), HexNode(), IndicatorHaz(), IndicatorNormH(), AdminSidebar() (+7 more)

### Community 59 - "projects/utils.ts"
Cohesion: 0.06
Nodes (97): parseDateInput(), AddProjectForm(), DrawerMediaPane(), DrawerMediaPaneProps, TABS, BaseProjectEditor(), BaseProjectEditorProps, DrawerActiveView (+89 more)

### Community 60 - "overview/page.tsx"
Cohesion: 0.19
Nodes (14): OverviewBackground(), PatternWaves, ProfileAvatarCard(), ProfileAvatarCardProps, ProfileDetails(), ProfileDetailsProps, SkillIcon(), sortSkillsByWeight() (+6 more)

### Community 61 - "experiences/page.tsx"
Cohesion: 0.44
Nodes (9): EditExperienceDrawer(), ExperiencesPage(), PatternWaves, addExperiencePosition(), createExperience(), deleteExperience(), getExperienceById(), getExperiences() (+1 more)

### Community 62 - "LoginClient.tsx"
Cohesion: 0.26
Nodes (10): LoginClient(), LoginClientProps, PatternWaves, PixelBlast, SlideCommit, TargetCursor, BUBBLES, LiquidButton() (+2 more)

### Community 63 - "PatternWaves.tsx"
Cohesion: 0.24
Nodes (11): buildAtlas(), clamp(), emptySubscribe(), FADES, luminance(), parseColor(), PATTERNS, PatternWaves() (+3 more)

### Community 64 - "ConfigResumeCard.tsx"
Cohesion: 0.29
Nodes (7): ConfigResumeCard(), ConfigResumeCardProps, getPdfContentUrl(), ResumePreviewCard(), ResumePreviewCardProps, PdfViewer(), PdfViewerProps

### Community 65 - "skillService.ts"
Cohesion: 0.29
Nodes (8): createSkill(), deleteSkill(), getSkillById(), updateSkill(), CreateSkillInput, GetSkillsParams, SkillFiles, UpdateSkillInput

### Community 66 - "projects/page.tsx"
Cohesion: 0.46
Nodes (7): PatternWaves, ProjectsAdminPage(), extractUniqueCategories(), getPeople(), deleteProject(), getAdminProjects(), getSkills()

## Knowledge Gaps
- **153 isolated node(s):** `Cooperative Cancellation & try/finally Cleanup`, `coroutineScope & async Parallel Decomposition`, `Coroutine Dispatchers (Default, IO, Main)`, `SharedFlow for One-Time Events`, `StateFlow & SharingStarted.WhileSubscribed` (+148 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 298 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `ConfigResumeCard.tsx`, `Auth, Proxy & Core Config`, `config/page.tsx`, `projects/page.tsx`, `Error Pages & Routing`, `Frontend Dev Dependencies`, `Admin SideDrawer Animation`, `Frontend Runtime Dependencies`, `SlideCommit & Motion UI`, `PixelBlast Three.js Shader`, `admin-components.test.ts`, `projects/utils.ts`, `overview/page.tsx`, `experiences/page.tsx`, `LoginClient.tsx`, `PatternWaves.tsx`?**
  _High betweenness centrality (0.109) - this node is a cross-community bridge._
- **What connects `Cooperative Cancellation & try/finally Cleanup`, `coroutineScope & async Parallel Decomposition`, `Coroutine Dispatchers (Default, IO, Main)` to the rest of the system?**
  _153 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Auth, Proxy & Core Config` be split into smaller, more focused modules?**
  _Cohesion score 0.05867082035306334 - nodes in this community are weakly interconnected._
- **Why does `next` connect `Auth, Proxy & Core Config` to `ConfigResumeCard.tsx`, `config/page.tsx`, `projects/page.tsx`, `react`, `Error Pages & Routing`, `Frontend Dev Dependencies`, `Frontend Runtime Dependencies`, `admin-components.test.ts`, `overview/page.tsx`, `experiences/page.tsx`, `LoginClient.tsx`?**
  _High betweenness centrality (0.093) - this node is a cross-community bridge._
- **Should `types.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.08708708708708708 - nodes in this community are weakly interconnected._
- **Should `Error Pages & Routing` be split into smaller, more focused modules?**
  _Cohesion score 0.08985200845665962 - nodes in this community are weakly interconnected._
- **Should `react` be split into smaller, more focused modules?**
  _Cohesion score 0.07258771929824562 - nodes in this community are weakly interconnected._