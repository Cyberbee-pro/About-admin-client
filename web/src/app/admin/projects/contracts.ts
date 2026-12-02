import {
  GalleryImage,
  GalleryMetaItem,
  Person,
  Project,
  ProjectContributorInput,
  ProjectHost,
  ProjectStatus,
  ProjectVersion,
  Skill,
  SocialLink,
  ThreeDModelConfig,
} from "@/lib/api/types";

export type ProjectMediaTab = "image" | "video" | "3d" | "gallery";
export type MediaPaneMode = "preview" | "upload";
export type ModelViewerMode = "free" | "explosion" | "rotate";

export interface StagedGalleryEntry {
  id: string;
  file: File;
  previewUrl: string;
  tags: string[];
  caption: string;
}

export interface PeoplePickerProps {
  people: Person[];
  selectedContributors: ProjectContributorInput[];
  onChange: (contributors: ProjectContributorInput[]) => void;
  onPersonCreated: (person: Person) => void;
  disabled?: boolean;
}

export interface HostForkControlsProps {
  host: ProjectHost;
  hostedBy: string[];
  forkedFrom: string;
  people: Person[];
  onHostChange: (host: ProjectHost) => void;
  onHostedByChange: (personIds: string[]) => void;
  onForkedFromChange: (url: string) => void;
  onPersonCreated: (person: Person) => void;
  disabled?: boolean;
}

export interface ProjectMediaDropzoneProps {
  activeTab: ProjectMediaTab;
  onTabChange: (tab: ProjectMediaTab) => void;
  imageFile: File | null;
  videoFile: File | null;
  threeDFile: File | null;
  galleryFiles: StagedGalleryEntry[];
  threeDConfig: {
    initialRotation: [number, number, number];
    enableExplodedView: boolean;
  };
  onImageSelect: (file: File | null) => void;
  onVideoSelect: (file: File | null) => void;
  onThreeDSelect: (file: File | null) => void;
  onThreeDConfigChange: (config: {
    initialRotation: [number, number, number];
    enableExplodedView: boolean;
  }) => void;
  onGalleryAdd: (files: File[]) => void;
  onGalleryRemove: (id: string) => void;
  onGalleryMetaChange: (id: string, meta: GalleryMetaItem) => void;
  onOpenLarge3D?: () => void;
  error?: string | null;
  disabled?: boolean;
}

export interface ProjectFormFieldsState {
  title: string;
  description: string;
  category: string;
  tags: string[];
  skills: string[];
  status: ProjectStatus;
  featured: boolean;
  startDateInput: string;
  endDateInput: string;
  isOngoing: boolean;
  host: ProjectHost;
  hostedBy: string[];
  forkedFrom: string;
  githubLink: string;
  deployedLink: string;
  socialLinks: SocialLink[];
  contributors: ProjectContributorInput[];
}

export interface AddProjectFormProps {
  availableSkills: Skill[];
  availablePeople: Person[];
  existingCategories: string[];
  onPersonCreated: (person: Person) => void;
  onSuccess: () => Promise<void>;
  onErrorNotice: (message: string) => void;
  onSuccessNotice: (message: string) => void;
}

export interface ProjectCardProps {
  project: Project;
  onEdit: (project: Project) => void;
  onDelete: (project: Project) => void;
}

export interface PastProjectsGridProps {
  projects: Project[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  onEdit: (project: Project) => void;
  onDelete: (project: Project) => void;
}

export interface ModelViewerProps {
  modelUrl: string;
  fallbackImageUrl?: string | null;
  mode: ModelViewerMode;
  explodeAmount?: number; // 0..1
  initialRotation?: [number, number, number]; // Radians
  enableExplodedView?: boolean;
  resetSignal?: number;
  onModeAvailabilityChange?: (canExplode: boolean) => void;
  onCurrentRotationChange?: (rotationRadians: [number, number, number]) => void;
  onLoadError?: (message: string) => void;
  className?: string;
}

export interface Large3DViewerModalProps {
  isOpen: boolean;
  modelUrl: string;
  filename: string;
  fallbackImageUrl?: string | null;
  initialRotation?: [number, number, number];
  enableExplodedView?: boolean;
  onClose: () => void;
  onReplaceFile?: (file: File) => void;
}

export interface ProjectMediaManagerProps {
  mode: MediaPaneMode;
  onModeChange: (mode: MediaPaneMode) => void;
  activeTab: ProjectMediaTab;
  onTabChange: (tab: ProjectMediaTab) => void;
  // Current persisted assets
  imageUrl?: string | null;
  videoUrl?: string | null;
  threeDModel?: ThreeDModelConfig | null;
  threeDFileUrl?: string | null;
  gallery: GalleryImage[];
  // Single-slot staged replacements
  stagedImage: File | null;
  stagedVideo: File | null;
  stagedThreeD: File | null;
  onStageImage: (file: File | null) => void;
  onStageVideo: (file: File | null) => void;
  onStageThreeD: (file: File | null) => void;
  // 3D settings (project-level)
  supportsThreeDSettings?: boolean;
  threeDSettings?: {
    initialRotation: [number, number, number];
    enableExplodedView: boolean;
  };
  onThreeDSettingsChange?: (settings: {
    initialRotation: [number, number, number];
    enableExplodedView: boolean;
  }) => void;
  onOpenLarge3D?: () => void;
  // Gallery actions (dedicated endpoints)
  onGalleryUpload: (files: File[], meta: GalleryMetaItem[]) => Promise<void>;
  onGalleryUpdateItem: (
    imageId: string,
    updates: { tags?: string[]; caption?: string },
    replacementFile?: File
  ) => Promise<void>;
  onGalleryReorder: (orderedIds: string[]) => Promise<void>;
  onGalleryDeleteItem: (imageId: string) => Promise<void>;
  isGalleryBusy?: boolean;
  // Optional staging mode used ONLY when creating a brand new version (`POST /versions`)
  allowCreateGalleryStaging?: boolean;
  stagedGallery?: StagedGalleryEntry[];
  onStageGalleryAdd?: (files: File[]) => void;
  onStageGalleryRemove?: (id: string) => void;
  onStageGalleryMetaChange?: (id: string, meta: GalleryMetaItem) => void;
  disabled?: boolean;
}

export interface EditProjectDrawerProps {
  project: Project | null;
  availableSkills: Skill[];
  availablePeople: Person[];
  existingCategories: string[];
  onPersonCreated: (person: Person) => void;
  onClose: () => void;
  onProjectUpdated: (updated: Project) => Promise<void>;
  onNotice: (notice: { type: "success" | "error"; message: string }) => void;
}

export interface EditVersionSubViewProps {
  project: Project;
  version: ProjectVersion | null; // null = creating new version
  availablePeople: Person[];
  onPersonCreated: (person: Person) => void;
  onSelectBaseProject: () => void;
  onSelectSiblingVersion: (version: ProjectVersion) => void;
  onDeleteVersion: (version: ProjectVersion) => void;
  onSaved: (updatedProject: Project, savedVersionId?: string) => Promise<void>;
  onDirtyChange: (isDirty: boolean) => void;
  onNotice: (notice: { type: "success" | "error"; message: string }) => void;
}
