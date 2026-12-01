import * as THREE from "three";

export interface ExplodablePart {
  mesh: THREE.Mesh;
  originalPosition: THREE.Vector3;
  displacement: THREE.Vector3;
}

export interface CameraFitPose {
  center: THREE.Vector3;
  size: THREE.Vector3;
  maxDimension: number;
  cameraPosition: THREE.Vector3;
  target: THREE.Vector3;
  near: number;
  far: number;
}

/**
 * Analyzes mesh parts inside a loaded GLTF scene root, captures their exact local positions,
 * centers the root around origin, and computes radial explosion vectors for >=2 parts.
 */
export function analyzeAndPrepareModel(root: THREE.Object3D): {
  parts: ExplodablePart[];
  fit: CameraFitPose;
} {
  root.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(root);
  const rawCenter = rawBox.getCenter(new THREE.Vector3());

  // Recenter root around world origin for predictable orbit & explosion origin
  root.position.sub(rawCenter);
  root.updateMatrixWorld(true);

  const centeredBox = new THREE.Box3().setFromObject(root);
  const modelCenter = centeredBox.getCenter(new THREE.Vector3());
  const centeredSize = centeredBox.getSize(new THREE.Vector3());
  const maxDimension = Math.max(centeredSize.x, centeredSize.y, centeredSize.z, 0.25);

  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      meshes.push(obj as THREE.Mesh);
    }
  });

  const parts: ExplodablePart[] = meshes.map((mesh, idx) => {
    const originalPosition = mesh.position.clone();

    const meshWorldBox = new THREE.Box3().setFromObject(mesh);
    const meshCenter = meshWorldBox.getCenter(new THREE.Vector3());

    // Convert world outward direction into mesh parent's local coordinate frame
    const worldDir = meshCenter.clone().sub(modelCenter);
    if (worldDir.lengthSq() < 1e-6) {
      // Deterministic radial fallback when stacked meshes share the exact center
      const angle = (idx / Math.max(meshes.length, 1)) * Math.PI * 2;
      worldDir.set(Math.cos(angle), 0.35 + (idx % 3) * 0.15, Math.sin(angle));
    }
    worldDir.normalize();

    const parentScale = new THREE.Vector3(1, 1, 1);
    const parentQuat = new THREE.Quaternion();
    if (mesh.parent) {
      mesh.parent.getWorldQuaternion(parentQuat);
      mesh.parent.getWorldScale(parentScale);
    }
    const localDir = worldDir
      .clone()
      .applyQuaternion(parentQuat.invert())
      .divide(
        new THREE.Vector3(
          Math.abs(parentScale.x) > 1e-5 ? parentScale.x : 1,
          Math.abs(parentScale.y) > 1e-5 ? parentScale.y : 1,
          Math.abs(parentScale.z) > 1e-5 ? parentScale.z : 1
        )
      )
      .normalize();

    const displacement = localDir.multiplyScalar(maxDimension * 0.75);

    return {
      mesh,
      originalPosition,
      displacement,
    };
  });

  const distance = maxDimension * 1.95;
  const cameraPosition = new THREE.Vector3(0, maxDimension * 0.35, distance);
  const target = new THREE.Vector3(0, 0, 0);

  return {
    parts,
    fit: {
      center: modelCenter,
      size: centeredSize,
      maxDimension,
      cameraPosition,
      target,
      near: Math.max(0.01, maxDimension / 200),
      far: Math.max(100, maxDimension * 100),
    },
  };
}

/**
 * Checks whether exploded view is valid (`enableExplodedView === true` and `parts.length >= 2`).
 */
export function isExplosionAvailable(
  enableExplodedView: boolean | undefined,
  meshPartCount: number
): boolean {
  return Boolean(enableExplodedView) && meshPartCount >= 2;
}

/**
 * Applies explosion displacement [0..1] or restores exact original local positions at 0.
 */
export function applyExplosionAmount(
  parts: ExplodablePart[],
  amount: number
): void {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(amount) ? amount : 0));
  for (const part of parts) {
    if (clamped === 0) {
      part.mesh.position.copy(part.originalPosition);
    } else {
      part.mesh.position
        .copy(part.originalPosition)
        .addScaledVector(part.displacement, clamped);
    }
  }
}

/**
 * Converts current camera orbit offset + model group rotation into equivalent Euler radians
 * [x, y, z] so `"use current view"` reproduces the active view when camera resets to +Z.
 */
export function computeCapturedRotationRadians(
  cameraPosition: THREE.Vector3,
  target: THREE.Vector3,
  modelRotation: THREE.Euler
): [number, number, number] {
  const viewDir = cameraPosition.clone().sub(target);
  if (viewDir.lengthSq() < 1e-8) {
    return [
      roundRad(modelRotation.x),
      roundRad(modelRotation.y),
      roundRad(modelRotation.z),
    ];
  }
  viewDir.normalize();

  const defaultDir = new THREE.Vector3(0, 0.35, 1.95).normalize();
  const orbitDeltaQuat = new THREE.Quaternion().setFromUnitVectors(viewDir, defaultDir);
  const modelQuat = new THREE.Quaternion().setFromEuler(modelRotation);
  const combinedQuat = orbitDeltaQuat.multiply(modelQuat);
  const euler = new THREE.Euler().setFromQuaternion(combinedQuat, "XYZ");

  return [roundRad(euler.x), roundRad(euler.y), roundRad(euler.z)];
}

function roundRad(value: number): number {
  return Math.round(value * 1000) / 1000;
}

const TEXTURE_KEYS = [
  "map",
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "emissiveMap",
  "aoMap",
  "alphaMap",
  "bumpMap",
  "displacementMap",
  "envMap",
  "lightMap",
] as const;

function disposeMaterial(material: THREE.Material): void {
  const record = material as unknown as Record<string, unknown>;
  for (const key of TEXTURE_KEYS) {
    const tex = record[key];
    if (tex && typeof (tex as THREE.Texture).dispose === "function") {
      (tex as THREE.Texture).dispose();
    }
  }
  material.dispose();
}

/**
 * Fully disposes all Three.js geometries, materials, textures, controls, and renderer.
 */
export function disposeThreeResources(params: {
  scene?: THREE.Scene | null;
  controls?: { dispose: () => void } | null;
  renderer?: { dispose: () => void } | null;
}): void {
  if (params.scene) {
    params.scene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && typeof mesh.geometry.dispose === "function") {
        mesh.geometry.dispose();
      }
      const mat = mesh.material;
      if (Array.isArray(mat)) {
        mat.forEach(disposeMaterial);
      } else if (mat) {
        disposeMaterial(mat);
      }
    });
    params.scene.clear();
  }

  params.controls?.dispose();
  params.renderer?.dispose();
}
