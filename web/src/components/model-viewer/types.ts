export type ModelViewerMode = "free" | "explosion" | "rotate";

export interface ModelViewerProps {
  modelUrl: string;
  fallbackImageUrl?: string | null;
  mode: ModelViewerMode;
  explodeAmount?: number; // 0..1
  initialRotation?: [number, number, number]; // Radians
  enableExplodedView?: boolean;
  resetSignal?: number;
  onModeAvailabilityChange?: (canExplode: boolean, meshCount?: number) => void;
  onCurrentRotationChange?: (rotationRadians: [number, number, number]) => void;
  onLoadError?: (message: string) => void;
  className?: string;
}
