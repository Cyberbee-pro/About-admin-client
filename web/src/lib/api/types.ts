/**
 * Authoritative API Types & Data Transfer Objects (DTOs)
 * Verified against about-core (src/models/*, src/controllers/*, src/routes/*)
 * and .agents/backend mem/API_HANDOFF.md.
 *
 * Kotlin Client Mapping Note:
 * Each interface here maps 1:1 to Kotlin kotlinx.serialization data classes:
 * - string -> String
 * - number -> Int / Double / Long
 * - boolean -> Boolean
 * - Array<T> -> List<T>
 * - [number, number, number] -> List<Double> (size 3)
 */

export type ProjectStatus =
  | "invisible"
  | "planning"
  | "work_in_progress"
  | "delay_hold"
  | "active";

export type ProjectHost = "self" | "people";

export interface Person {
  _id: string;
  name: string;
  profilePicUrl: string;
  profileLink?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface PersonResponse {
  _id: string;
  name: string;
  profilePicUrl: string;
  profileLink: string | null;
}

export interface CreatePersonInput {
  name: string;
  profilePicUrl?: string;
  profileLink?: string;
}

export type UpdatePersonInput = Partial<CreatePersonInput>;

export interface PersonFiles {
  profilePicUrl?: File | Blob;
}

export interface ProjectContributorInput {
  contributor: string;
  role?: string;
}

export interface ContributorResponse extends PersonResponse {
  role: string | null;
}

export type Contributor = ContributorResponse;

export interface SocialLink {
  platform: string;
  url: string;
}

export interface ThreeDModelConfig {
  fileUrl: string;
  /** Euler rotation in radians [x, y, z] passed directly to Three.js */
  initialRotation?: [number, number, number];
  enableExplodedView: boolean;
}

export interface GalleryImage {
  _id: string;
  url: string;
  tags: string[];
  caption: string;
}

export interface GalleryMetaItem {
  tags?: string[];
  caption?: string;
}

export interface GalleryUrlItem {
  url: string;
  tags?: string[];
  caption?: string;
}

export interface UpdateGalleryImageInput {
  tags?: string[] | "";
  caption?: string;
  galleryImage?: string;
}

export interface GalleryFiles {
  galleryImages?: (File | Blob)[];
}

export interface SingleGalleryFile {
  galleryImage?: File | Blob;
}

export interface ProjectVersion {
  _id?: string;
  versionTag: string;
  releaseDate?: string;
  changelog: string[];
  image?: string | null;
  videoDemo?: string | null;
  demoUrl?: string | null;
  threeDFileUrl?: string | null;
  isLatest: boolean;
  gallery: GalleryImage[];
  status?: ProjectStatus | null;
  startDate?: string | null;
  endDate?: string | null;
  deployedLink?: string | null;
  githubLink?: string | null;
  contributors?: ContributorResponse[];
  socialLinks?: SocialLink[];
  host?: ProjectHost | null;
  hostedBy?: PersonResponse[];
  effectiveHost?: ProjectHost;
  effectiveHostedBy?: PersonResponse[];
}

export interface Project {
  _id: string;
  title: string;
  slug: string;
  category: string;
  description: string;
  image: string;
  featured: boolean;
  tags: string[];
  skills?: string[];
  startDate: string;
  endDate?: string | null;
  status: ProjectStatus;
  host: ProjectHost;
  hostedBy: PersonResponse[];
  forkedFrom: string | null;
  contributors: ContributorResponse[];
  socialLinks: SocialLink[];
  videoDemo?: string | null;
  deployedLink?: string | null;
  githubLink?: string | null;
  threeDModel?: ThreeDModelConfig;
  versions: ProjectVersion[];
  gallery: GalleryImage[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateProjectInput {
  title: string;
  slug?: string;
  category: string;
  description: string;
  image?: string;
  featured?: boolean;
  tags?: string[];
  skills?: string[];
  startDate?: string;
  endDate?: string;
  status?: ProjectStatus;
  host?: ProjectHost;
  hostedBy?: string[];
  forkedFrom?: string | null;
  contributors?: ProjectContributorInput[];
  socialLinks?: SocialLink[];
  videoDemo?: string;
  deployedLink?: string;
  githubLink?: string;
  threeDModel?: Partial<ThreeDModelConfig>;
  galleryMeta?: GalleryMetaItem[];
}

export type UpdateProjectInput = Partial<Omit<CreateProjectInput, "galleryMeta">> & {
  endDate?: string | null;
  videoDemo?: string | null;
  deployedLink?: string | null;
  githubLink?: string | null;
  forkedFrom?: string | null;
};

export interface CreateVersionInput {
  versionTag: string;
  releaseDate?: string;
  changelog?: string[];
  image?: string;
  videoDemo?: string;
  demoUrl?: string;
  threeDFileUrl?: string;
  isLatest?: boolean;
  status?: ProjectStatus;
  startDate?: string;
  endDate?: string;
  deployedLink?: string;
  githubLink?: string;
  contributors?: ProjectContributorInput[];
  socialLinks?: SocialLink[];
  host?: ProjectHost;
  hostedBy?: string[];
  threeDModel?: {
    fileUrl?: string;
  };
  galleryMeta?: GalleryMetaItem[];
}

export type UpdateVersionInput = Partial<
  Omit<CreateVersionInput, "galleryMeta" | "host" | "status">
> & {
  status?: ProjectStatus | "" | null;
  host?: ProjectHost | "" | null;
  endDate?: string | null;
  startDate?: string | null;
  deployedLink?: string | null;
  githubLink?: string | null;
  image?: string | null;
  videoDemo?: string | null;
  demoUrl?: string | null;
  threeDFileUrl?: string | null;
};

export interface ProjectFiles {
  image?: File | Blob;
  videoDemo?: File | Blob;
  threeDModel?: File | Blob;
  galleryImages?: (File | Blob)[];
}

export interface VersionFiles {
  image?: File | Blob;
  videoDemo?: File | Blob;
  threeDModel?: File | Blob;
  galleryImages?: (File | Blob)[];
}

export interface PfpItem {
  url: string;
  publicId: string;
  uploadedAt: string;
}

export interface SiteConfig {
  _id?: string;
  name?: string;
  pfpUrl?: string;
  pfpPublicId?: string;
  pfpHistory?: PfpItem[];
  jobTitles?: string[];
  resumeUrl?: string;
  resumeDriveUrl?: string;
  resumePublicId?: string;
  statusMessage: string;
  bioSummary: string;
  createdAt?: string;
  updatedAt?: string;
}

export type UpdateConfigInput = Partial<Omit<SiteConfig, "_id" | "createdAt" | "updatedAt">>;

export type SkillType = "tool" | "language" | "framework";

export interface Skill {
  _id: string;
  name: string;
  type?: SkillType;
  logoUrl?: string;
  featured?: boolean;
  weight: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateSkillInput {
  name: string;
  type?: SkillType;
  logoUrl?: string;
  featured?: boolean;
  weight?: number;
}

export type UpdateSkillInput = Partial<CreateSkillInput>;

export interface GetSkillsParams {
  type?: SkillType;
}

export interface SkillFiles {
  logoUrl?: File | Blob;
}

// --- Certificate Models ---
export interface Certificate {
  _id: string;
  title: string;
  description: string;
  link?: string;
  mediaUrl: string;
  organization: string;
  weight: number;
  featured: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateCertificateInput {
  title: string;
  description?: string;
  organization: string;
  mediaUrl?: string;
  link?: string;
  weight?: number;
  featured?: boolean;
  createdAt?: string;
}

export type UpdateCertificateInput = Partial<CreateCertificateInput>;

export interface GetCertificatesParams {
  featured?: boolean | "true" | "false";
}

export interface CertificateFiles {
  mediaUrl?: File | Blob;
}

// --- Achievement Models ---
export interface Achievement {
  _id: string;
  title: string;
  date: string; // e.g. "October 2024" or "mm/yyyy"
  detail: string;
  weight: number;
  featured?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateAchievementInput {
  title: string;
  date: string;
  detail: string;
  weight?: number;
  featured?: boolean;
}

export type UpdateAchievementInput = Partial<CreateAchievementInput>;

// --- Experience Models ---
export type ExperienceTag = "focus" | "extracurricular";
export type ExperienceType =
  | "internship"
  | "contract"
  | "freelance"
  | "full_time"
  | "part_time"
  | "club"
  | "volunteering";

export interface ExperiencePosition {
  _id?: string;
  position: string;
  description: string;
  startDate: string;
  endDate?: string;
  mediaUrls?: string[];
  certificateUrls?: string[];
  isCurrent: boolean;
}

export interface Experience {
  _id: string;
  organization: string;
  tag: ExperienceTag;
  type: ExperienceType;
  iconUrl?: string;
  skills: string[]; // ObjectId refs to Skill
  weight: number;
  positions: ExperiencePosition[];
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateExperienceInput {
  organization: string;
  tag?: ExperienceTag;
  type?: ExperienceType;
  iconUrl?: string;
  skills?: string[];
  weight?: number;
  positions?: ExperiencePosition[];
}

export type UpdateExperienceInput = Partial<CreateExperienceInput>;

export interface CreatePositionInput {
  position?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  isCurrent?: boolean;
  mediaUrls?: string[];
  certificateUrls?: string[];
}

export interface ExperienceFiles {
  iconUrl?: File | Blob;
  mediaUrls?: (File | Blob)[];
  certificateUrls?: (File | Blob)[];
}

export interface HealthResponse {
  status: "healthy" | string;
  service?: string;
  version?: string;
  timestamp?: string;
  dbStatus: "connected" | "disconnected" | string;
  memoryUsageMB: number;
  nodeVersion?: string;
  env?: string;
}

export type LogLevel = "INFO" | "WARN" | "ERROR";

export interface ILogEntry {
  _id: string;
  timestamp: string; // ISO 8601
  level: LogLevel;
  method: string;
  endpoint: string;
  statusCode: number;
  ip: string;
  userAgent?: string;
  dayKey?: string; // "YYYY-MM-DD"
  visits?: number;
  message: string;
  metadata?: Record<string, unknown>;
  stack?: string | null;
}

export interface NormalizedLogEntry extends Omit<ILogEntry, "visits"> {
  visits: number;
}

export type LogEntry = ILogEntry;

export interface ILogsResponse {
  success: boolean;
  count: number;
  total: number;
  page: number;
  totalPages: number;
  data: ILogEntry[];
  message?: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface ApiListResponse<T> {
  success: boolean;
  count: number;
  data: T[];
  message?: string;
}

export interface ApiPaginatedResponse<T> {
  success: boolean;
  count: number;
  total: number;
  page: number;
  totalPages: number;
  data: T[];
  message?: string;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  errors?: Record<string, unknown> | string[];
}

// --- Get in Touch / Connect Models ---
export interface SiteSocialLink {
  id: string;
  _id: string;
  label: string;
  url: string;
  platform: string;
  icon?: string;
  order: number;
  visible: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateSiteSocialLinkInput {
  label: string;
  url: string;
  platform: string;
  icon?: string;
  order?: number;
  visible?: boolean;
}

export type UpdateSiteSocialLinkInput = Partial<CreateSiteSocialLinkInput>;

export interface ResumeAssetSummary {
  url: string | null;
  fileName: string;
  updatedAt: string | null;
}

export interface ConnectPayload {
  socials: SiteSocialLink[];
  resume: ResumeAssetSummary;
}

export interface ConnectResponse {
  success: boolean;
  socials: SiteSocialLink[];
  resume: ResumeAssetSummary;
  data: ConnectPayload;
}

export interface ResumeMutationResponse {
  success: boolean;
  message: string;
  url: string | null;
  fileName: string;
  updatedAt: string | null;
  data: ResumeAssetSummary;
}

export interface ContactMessage {
  id: string;
  _id: string;
  name: string;
  email: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface ContactMessagesResponse {
  success: boolean;
  count: number;
  unreadCount: number;
  data: ContactMessage[];
}

export interface UpdateContactMessageInput {
  read: boolean;
}
