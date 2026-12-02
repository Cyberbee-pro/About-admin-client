import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToString } from "react-dom/server";
import * as THREE from "three";
import {
  analyzeAndPrepareModel,
  applyExplosionAmount,
  computeCapturedRotationRadians,
  disposeThreeResources,
  isExplosionAvailable,
} from "@/components/model-viewer/modelViewerMath";
import { ModelViewer } from "@/components/model-viewer";
import { Large3DViewerModal } from "@/app/admin/projects/components/Large3DViewerModal";
import { ProjectMediaManager } from "@/app/admin/projects/components/ProjectMediaManager";
import { ProjectMediaDropzone } from "@/app/admin/projects/components/ProjectMediaDropzone";
import {
  buildThreeDModelUpdatePayload,
  deriveFilenameFromUrl,
  hasProject3DModel,
} from "@/app/admin/projects/utils";
import { Project } from "@/lib/api/types";

function makeTwoPartScene(): THREE.Group {
  const root = new THREE.Group();
  const geoA = new THREE.BoxGeometry(1, 1, 1);
  const matA = new THREE.MeshBasicMaterial();
  const meshA = new THREE.Mesh(geoA, matA);
  meshA.position.set(-2, 0.5, 0);

  const geoB = new THREE.BoxGeometry(1, 1, 1);
  const matB = new THREE.MeshBasicMaterial();
  const meshB = new THREE.Mesh(geoB, matB);
  meshB.position.set(2, 1.5, 0);

  root.add(meshA, meshB);
  return root;
}

describe("Phase 3c / Phase 4 — ModelViewer math & disposal", () => {
  test("analyzeAndPrepareModel centers root, captures exact part positions, and fits camera", () => {
    const root = makeTwoPartScene();
    const { parts, fit } = analyzeAndPrepareModel(root);

    assert.equal(parts.length, 2);
    assert.deepEqual(parts[0].originalPosition.toArray(), [-2, 0.5, 0]);
    assert.deepEqual(parts[1].originalPosition.toArray(), [2, 1.5, 0]);
    assert.ok(fit.maxDimension > 0);
    assert.ok(fit.cameraPosition.z > 0);
    assert.ok(fit.near > 0 && fit.far > fit.near);
  });

  test("isExplosionAvailable requires enableExplodedView=true AND >=2 mesh parts", () => {
    assert.equal(isExplosionAvailable(true, 2), true);
    assert.equal(isExplosionAvailable(true, 5), true);
    assert.equal(isExplosionAvailable(true, 1), false);
    assert.equal(isExplosionAvailable(true, 0), false);
    assert.equal(isExplosionAvailable(false, 4), false);
    assert.equal(isExplosionAvailable(undefined, 3), false);
  });

  test("applyExplosionAmount displaces outward and restores exact originalPosition at 0", () => {
    const root = makeTwoPartScene();
    const { parts } = analyzeAndPrepareModel(root);

    applyExplosionAmount(parts, 0.75);
    assert.notDeepEqual(parts[0].mesh.position.toArray(), [-2, 0.5, 0]);
    assert.notDeepEqual(parts[1].mesh.position.toArray(), [2, 1.5, 0]);

    applyExplosionAmount(parts, 0);
    assert.deepEqual(parts[0].mesh.position.toArray(), [-2, 0.5, 0]);
    assert.deepEqual(parts[1].mesh.position.toArray(), [2, 1.5, 0]);
  });

  test("computeCapturedRotationRadians yields finite [x, y, z] radians", () => {
    const camPos = new THREE.Vector3(2, 1, 3);
    const target = new THREE.Vector3(0, 0, 0);
    const rot = computeCapturedRotationRadians(
      camPos,
      target,
      new THREE.Euler(0.1, 0.2, 0.3)
    );
    assert.equal(rot.length, 3);
    rot.forEach((v) => assert.ok(Number.isFinite(v)));

    const samePosRot = computeCapturedRotationRadians(
      target.clone(),
      target,
      new THREE.Euler(0.25, -0.5, 0.75)
    );
    assert.deepEqual(samePosRot, [0.25, -0.5, 0.75]);
  });

  test("disposeThreeResources disposes geometries, materials, textures, controls, and renderer", () => {
    let geoDisposed = 0;
    let matDisposed = 0;
    let texDisposed = 0;
    let controlsDisposed = 0;
    let rendererDisposed = 0;

    const tex = new THREE.Texture();
    tex.dispose = () => {
      texDisposed += 1;
    };

    const geo = new THREE.BoxGeometry(1, 1, 1);
    geo.dispose = () => {
      geoDisposed += 1;
    };

    const mat = new THREE.MeshStandardMaterial({ map: tex });
    mat.dispose = () => {
      matDisposed += 1;
    };

    const mesh = new THREE.Mesh(geo, mat);
    const scene = new THREE.Scene();
    scene.add(mesh);

    disposeThreeResources({
      scene,
      controls: {
        dispose: () => {
          controlsDisposed += 1;
        },
      },
      renderer: {
        dispose: () => {
          rendererDisposed += 1;
        },
      },
    });

    assert.equal(geoDisposed, 1);
    assert.equal(matDisposed, 1);
    assert.equal(texDisposed, 1);
    assert.equal(controlsDisposed, 1);
    assert.equal(rendererDisposed, 1);
  });
});

describe("Phase 3c / Phase 4 — Extensionless Cloudinary raw URL support", () => {
  const rawUrl = "https://res.cloudinary.com/demo/raw/upload/v1700001234/eva_unit_01_raw";

  test("helpers handle extensionless Cloudinary URLs cleanly", () => {
    assert.equal(
      hasProject3DModel({
        threeDModel: {
          fileUrl: rawUrl,
          enableExplodedView: true,
          initialRotation: [0, 0, 0],
        },
      } as Project),
      true
    );
    assert.equal(deriveFilenameFromUrl(rawUrl, "model.glb"), "eva_unit_01_raw");
    const preserved = buildThreeDModelUpdatePayload(rawUrl, {
      enableExplodedView: true,
      initialRotation: [0.1, 0.2, 0.3],
    });
    assert.equal(preserved?.fileUrl, rawUrl);
    assert.equal(preserved?.enableExplodedView, true);
    assert.deepEqual(preserved?.initialRotation, [0.1, 0.2, 0.3]);
  });

  test("ModelViewerCanvas handles reduced motion, webglcontextlost, and never restricts URLs to .glb suffix", () => {
    const canvasSource = fs.readFileSync(
      path.join(process.cwd(), "src/components/model-viewer/ModelViewerCanvas.tsx"),
      "utf8"
    );
    assert.match(canvasSource, /prefers-reduced-motion:\s*reduce/);
    assert.match(canvasSource, /webglcontextlost/);
    assert.match(canvasSource, /setPixelRatio\(Math\.min\(window\.devicePixelRatio \|\| 1,\s*2\)\)/);
    assert.equal(canvasSource.includes(".endsWith(\".glb\")"), false);
  });
});

describe("Phase 3c / Phase 4 — SSR component contracts (ModelViewer, Large3DViewerModal, MediaManager, Dropzone)", () => {
  test("ModelViewer renders SSR dynamic placeholder without server WebGL crash", () => {
    const html = renderToString(
      <ModelViewer
        modelUrl="https://res.cloudinary.com/demo/raw/upload/v1/eva_mesh"
        mode="free"
      />
    );
    assert.match(html, /Initializing 3D Viewport/);
  });

  test("Large3DViewerModal returns empty when closed and renders large overlay controls when open", () => {
    const closedHtml = renderToString(
      <Large3DViewerModal
        isOpen={false}
        modelUrl="https://res.cloudinary.com/demo/raw/upload/v1/eva_mesh"
        filename="unit01.glb"
        onClose={() => {}}
      />
    );
    assert.equal(closedHtml, "");

    const openHtml = renderToString(
      <Large3DViewerModal
        isOpen={true}
        modelUrl="https://res.cloudinary.com/demo/raw/upload/v1/eva_mesh"
        filename="unit01.glb"
        fallbackImageUrl="https://res.cloudinary.com/demo/image/upload/v1/cover.png"
        enableExplodedView={true}
        initialRotation={[0, 1.5, 0]}
        onClose={() => {}}
        onReplaceFile={() => {}}
      />
    );
    assert.match(openHtml, /3d Preview pane \[large\]/);
    assert.match(openHtml, /bg-\[#a80000\]/);
    assert.match(openHtml, />free</);
    assert.match(openHtml, />explosion</);
    assert.match(openHtml, /Reset view/);
    assert.match(openHtml, /unit01\.glb/);
    assert.match(openHtml, /haz_strip\.svg/);
  });

  test("ProjectMediaManager Preview 3d uses crimson surface, shows viewer controls, and keeps versions in free move mode", () => {
    const projectPreviewHtml = renderToString(
      <ProjectMediaManager
        mode="preview"
        onModeChange={() => {}}
        activeTab="3d"
        onTabChange={() => {}}
        imageUrl="https://res.cloudinary.com/demo/image/upload/v1/cover.png"
        threeDModel={{
          fileUrl: "https://res.cloudinary.com/demo/raw/upload/v1/eva_raw_asset",
          enableExplodedView: true,
          initialRotation: [0, 0.5, 0],
        }}
        gallery={[]}
        stagedImage={null}
        stagedVideo={null}
        stagedThreeD={null}
        onStageImage={() => {}}
        onStageVideo={() => {}}
        onStageThreeD={() => {}}
        supportsThreeDSettings={true}
        threeDSettings={{
          enableExplodedView: true,
          initialRotation: [0, 0.5, 0],
        }}
        onThreeDSettingsChange={() => {}}
        onGalleryUpload={async () => {}}
        onGalleryUpdateItem={async () => {}}
        onGalleryReorder={async () => {}}
        onGalleryDeleteItem={async () => {}}
      />
    );

    assert.match(projectPreviewHtml, /bg-\[#9d0b0b\]/);
    assert.match(projectPreviewHtml, /Initializing 3D Viewport/);
    assert.match(projectPreviewHtml, /free move/);
    assert.match(projectPreviewHtml, /explosion/);
    assert.match(projectPreviewHtml, /Reset view/);
    assert.match(projectPreviewHtml, /eva_raw_asset/);

    // Version SubView renders without project explosion/initialRotation controls
    const versionPreviewHtml = renderToString(
      <ProjectMediaManager
        mode="preview"
        onModeChange={() => {}}
        activeTab="3d"
        onTabChange={() => {}}
        threeDFileUrl="https://res.cloudinary.com/demo/raw/upload/v1/ver_mesh"
        gallery={[]}
        stagedImage={null}
        stagedVideo={null}
        stagedThreeD={null}
        onStageImage={() => {}}
        onStageVideo={() => {}}
        onStageThreeD={() => {}}
        supportsThreeDSettings={false}
        onGalleryUpload={async () => {}}
        onGalleryUpdateItem={async () => {}}
        onGalleryReorder={async () => {}}
        onGalleryDeleteItem={async () => {}}
      />
    );

    assert.match(versionPreviewHtml, /bg-\[#9d0b0b\]/);
    assert.match(versionPreviewHtml, /free move/);
    assert.doesNotMatch(versionPreviewHtml, /value="explosion"/);
  });

  test("ProjectMediaManager Upload 3d renders exploded view checkbox, radians inputs, and use current view", () => {
    const uploadHtml = renderToString(
      <ProjectMediaManager
        mode="upload"
        onModeChange={() => {}}
        activeTab="3d"
        onTabChange={() => {}}
        threeDModel={{
          fileUrl: "https://res.cloudinary.com/demo/raw/upload/v1/eva_raw_asset",
          enableExplodedView: false,
          initialRotation: [0.1, 0.2, 0.3],
        }}
        gallery={[]}
        stagedImage={null}
        stagedVideo={null}
        stagedThreeD={null}
        onStageImage={() => {}}
        onStageVideo={() => {}}
        onStageThreeD={() => {}}
        supportsThreeDSettings={true}
        threeDSettings={{
          enableExplodedView: false,
          initialRotation: [0.1, 0.2, 0.3],
        }}
        onThreeDSettingsChange={() => {}}
        onGalleryUpload={async () => {}}
        onGalleryUpdateItem={async () => {}}
        onGalleryReorder={async () => {}}
        onGalleryDeleteItem={async () => {}}
      />
    );

    assert.match(uploadHtml, /exploded view/);
    assert.match(uploadHtml, /use current view/);
    assert.match(uploadHtml, /Rot X \(rad\)/);
    assert.match(uploadHtml, /Rot Y \(rad\)/);
    assert.match(uploadHtml, /Rot Z \(rad\)/);
    assert.match(uploadHtml, /Cloudinary free tier limit: 10 MB/);
  });

  test("ProjectMediaDropzone 3d tab renders ModelViewer preview, exploded view, and use current view when glb staged", () => {
    const stagedGlb = new File([new Uint8Array(16)], "eva_rig.glb", {
      type: "model/gltf-binary",
    });

    const html = renderToString(
      <ProjectMediaDropzone
        activeTab="3d"
        onTabChange={() => {}}
        imageFile={null}
        videoFile={null}
        threeDFile={stagedGlb}
        galleryFiles={[]}
        threeDConfig={{
          enableExplodedView: true,
          initialRotation: [0.5, 1, 0],
        }}
        onImageSelect={() => {}}
        onVideoSelect={() => {}}
        onThreeDSelect={() => {}}
        onThreeDConfigChange={() => {}}
        onGalleryAdd={() => {}}
        onGalleryRemove={() => {}}
        onGalleryMetaChange={() => {}}
      />
    );

    assert.match(html, /Initializing 3D Viewport/);
    assert.match(html, /GLB Staged: eva_rig\.glb/);
    assert.match(html, /exploded view/);
    assert.match(html, /use current view/);
    assert.match(html, /Rot X \(rad\)/);
  });
});
