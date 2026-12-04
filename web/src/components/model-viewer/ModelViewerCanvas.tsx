"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { animate, type JSAnimation } from "animejs";
import { AsciiLoader } from "@/components/AsciiLoader";
import {
  analyzeAndPrepareModel,
  applyExplosionAmount,
  computeCapturedRotationRadians,
  disposeThreeResources,
  ExplodablePart,
  isExplosionAvailable,
} from "./modelViewerMath";
import { ModelViewerProps } from "./types";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function ModelViewerCanvas({
  modelUrl,
  fallbackImageUrl,
  mode,
  explodeAmount = 0,
  initialRotation = [0, 0, 0],
  enableExplodedView = false,
  resetSignal = 0,
  onModeAvailabilityChange,
  onCurrentRotationChange,
  onLoadError,
  className = "",
}: ModelViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loadState, setLoadState] = useState<{
    readyUrl: string | null;
    errorUrl: string | null;
    errorMessage: string | null;
  }>({
    readyUrl: null,
    errorUrl: null,
    errorMessage: null,
  });

  const status: "loading" | "ready" | "error" =
    loadState.errorUrl === modelUrl
      ? "error"
      : loadState.readyUrl === modelUrl
      ? "ready"
      : "loading";
  const errorMessage =
    loadState.errorUrl === modelUrl ? loadState.errorMessage : null;

  // Latest callbacks & live props via refs updated in effects so WebGL setup does not restart
  const callbacksRef = useRef({
    onModeAvailabilityChange,
    onCurrentRotationChange,
    onLoadError,
  });
  useEffect(() => {
    callbacksRef.current = {
      onModeAvailabilityChange,
      onCurrentRotationChange,
      onLoadError,
    };
  });

  const livePropsRef = useRef({
    mode,
    explodeAmount,
    initialRotation,
    enableExplodedView,
  });
  useEffect(() => {
    livePropsRef.current = {
      mode,
      explodeAmount,
      initialRotation,
      enableExplodedView,
    };
  });

  const sceneRefs = useRef<{
    renderer: THREE.WebGLRenderer | null;
    scene: THREE.Scene | null;
    camera: THREE.PerspectiveCamera | null;
    controls: OrbitControls | null;
    pivotGroup: THREE.Group | null;
    parts: ExplodablePart[];
    defaultCamPos: THREE.Vector3;
    defaultTarget: THREE.Vector3;
    requestRender: () => void;
    startRotate: () => void;
    activeTween: JSAnimation | null;
    explodeTween: JSAnimation | null;
    appliedExplosion: { value: number };
    isVisible: boolean;
  }>({
    renderer: null,
    scene: null,
    camera: null,
    controls: null,
    pivotGroup: null,
    parts: [],
    defaultCamPos: new THREE.Vector3(0, 1, 4),
    defaultTarget: new THREE.Vector3(0, 0, 0),
    requestRender: () => {},
    startRotate: () => {},
    activeTween: null,
    explodeTween: null,
    appliedExplosion: { value: 0 },
    isVisible: true,
  });

  // Main Three.js & GLTFLoader lifecycle tied ONLY to modelUrl
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !modelUrl) return;

    let cancelled = false;

    let renderer: THREE.WebGLRenderer;
    let canvas: HTMLCanvasElement;

    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(
        Math.max(container.clientWidth, 1),
        Math.max(container.clientHeight, 1)
      );
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      canvas = renderer.domElement;
      canvas.style.display = "block";
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      container.innerHTML = "";
      container.appendChild(canvas);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "WebGL renderer could not be initialized.";
      queueMicrotask(() => {
        if (cancelled) return;
        setLoadState({ readyUrl: null, errorUrl: modelUrl, errorMessage: msg });
        callbacksRef.current.onLoadError?.(msg);
      });
      return () => {
        cancelled = true;
      };
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#404040");

    const width = Math.max(container.clientWidth, 1);
    const height = Math.max(container.clientHeight, 1);
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.05, 500);
    camera.position.set(0, 1, 4);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;

    const ambient = new THREE.AmbientLight(0xffffff, 1.15);
    const hemi = new THREE.HemisphereLight(0xffffff, 0x2a2a2a, 0.9);
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.8);
    keyLight.position.set(5, 8, 6);
    const fillLight = new THREE.DirectionalLight(0xdbeafe, 0.8);
    fillLight.position.set(-5, 3, -5);
    scene.add(ambient, hemi, keyLight, fillLight);

    const grid = new THREE.GridHelper(10, 12, 0x6b7280, 0x52525b);
    const axes = new THREE.AxesHelper(3);
    scene.add(grid, axes);

    const pivotGroup = new THREE.Group();
    scene.add(pivotGroup);

    let rafId: number | null = null;
    let rotateRafId: number | null = null;

    const renderFrame = () => {
      if (cancelled) return;
      controls.update();
      renderer.render(scene, camera);
    };

    const requestRender = () => {
      if (cancelled || rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        renderFrame();
      });
    };

    const startRotateLoop = () => {
      if (cancelled || rotateRafId !== null) return;
      const tick = () => {
        if (
          cancelled ||
          livePropsRef.current.mode !== "rotate" ||
          !sceneRefs.current.isVisible ||
          document.visibilityState === "hidden"
        ) {
          rotateRafId = null;
          return;
        }
        pivotGroup.rotation.y += 0.008;
        renderFrame();
        rotateRafId = window.requestAnimationFrame(tick);
      };
      rotateRafId = window.requestAnimationFrame(tick);
    };

    const handleControlsChange = () => {
      requestRender();
      callbacksRef.current.onCurrentRotationChange?.(
        computeCapturedRotationRadians(
          camera.position,
          controls.target,
          pivotGroup.rotation
        )
      );
    };
    controls.addEventListener("change", handleControlsChange);

    const handleContextLost = (event: Event) => {
      event.preventDefault();
      if (cancelled) return;
      const msg = "WebGL context lost while rendering 3D model.";
      setLoadState({ readyUrl: null, errorUrl: modelUrl, errorMessage: msg });
      callbacksRef.current.onLoadError?.(msg);
      disposeThreeResources({ scene, controls, renderer });
    };
    canvas.addEventListener("webglcontextlost", handleContextLost);

    const resizeObserver = new ResizeObserver((entries) => {
      if (cancelled) return;
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 1);
        const h = Math.max(entry.contentRect.height, 1);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver((entries) => {
      const visible = entries.some((e) => e.isIntersecting);
      sceneRefs.current.isVisible = visible;
      if (visible && livePropsRef.current.mode === "rotate") {
        startRotateLoop();
      }
    });
    intersectionObserver.observe(container);

    sceneRefs.current.renderer = renderer;
    sceneRefs.current.scene = scene;
    sceneRefs.current.camera = camera;
    sceneRefs.current.controls = controls;
    sceneRefs.current.pivotGroup = pivotGroup;
    sceneRefs.current.parts = [];
    sceneRefs.current.requestRender = requestRender;
    sceneRefs.current.startRotate = startRotateLoop;
    sceneRefs.current.appliedExplosion.value = 0;

    // Load GLB (never checks .glb extension — Cloudinary raw URLs omit suffixes)
    const dracoLoader = new DRACOLoader();
    dracoLoader.setDecoderPath("/draco/");
    const loader = new GLTFLoader();
    loader.setDRACOLoader(dracoLoader);
    loader.load(
      modelUrl,
      (gltf) => {
        if (cancelled) {
          disposeThreeResources({ scene: new THREE.Scene().add(gltf.scene) });
          return;
        }

        const { parts, fit } = analyzeAndPrepareModel(gltf.scene);
        pivotGroup.add(gltf.scene);

        const rot = livePropsRef.current.initialRotation ?? [0, 0, 0];
        pivotGroup.rotation.set(rot[0], rot[1], rot[2]);

        grid.scale.setScalar(Math.max(fit.maxDimension / 3, 0.5));
        axes.scale.setScalar(Math.max(fit.maxDimension / 2.5, 0.4));

        camera.near = fit.near;
        camera.far = fit.far;
        camera.position.copy(fit.cameraPosition);
        controls.target.copy(fit.target);
        camera.updateProjectionMatrix();
        controls.update();

        sceneRefs.current.parts = parts;
        sceneRefs.current.defaultCamPos = fit.cameraPosition.clone();
        sceneRefs.current.defaultTarget = fit.target.clone();

        const canExplode = isExplosionAvailable(
          livePropsRef.current.enableExplodedView,
          parts.length
        );
        callbacksRef.current.onModeAvailabilityChange?.(canExplode, parts.length);

        const targetExplode =
          livePropsRef.current.mode === "explosion" && canExplode
            ? livePropsRef.current.explodeAmount
            : 0;
        sceneRefs.current.appliedExplosion.value = targetExplode;
        applyExplosionAmount(parts, targetExplode);

        callbacksRef.current.onCurrentRotationChange?.(
          computeCapturedRotationRadians(
            camera.position,
            controls.target,
            pivotGroup.rotation
          )
        );

        setLoadState({
          readyUrl: modelUrl,
          errorUrl: null,
          errorMessage: null,
        });
        renderFrame();

        if (livePropsRef.current.mode === "rotate") {
          startRotateLoop();
        }
      },
      undefined,
      (err) => {
        if (cancelled) return;
        const msg =
          err instanceof Error
            ? err.message
            : "Failed to load 3D model (.glb).";
        setLoadState({
          readyUrl: null,
          errorUrl: modelUrl,
          errorMessage: msg,
        });
        callbacksRef.current.onLoadError?.(msg);
      }
    );

    const onVisibilityChange = () => {
      if (
        document.visibilityState === "visible" &&
        livePropsRef.current.mode === "rotate"
      ) {
        startRotateLoop();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const refsSnapshot = sceneRefs.current;

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (rotateRafId !== null) window.cancelAnimationFrame(rotateRafId);
      refsSnapshot.activeTween?.cancel();
      refsSnapshot.explodeTween?.cancel();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      controls.removeEventListener("change", handleControlsChange);
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      dracoLoader.dispose();
      disposeThreeResources({ scene, controls, renderer });
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
      refsSnapshot.renderer = null;
      refsSnapshot.scene = null;
      refsSnapshot.camera = null;
      refsSnapshot.controls = null;
      refsSnapshot.pivotGroup = null;
      refsSnapshot.parts = [];
    };
  }, [modelUrl]);

  // React to mode, explodeAmount, enableExplodedView, and initialRotation updates without reloading WebGL
  useEffect(() => {
    const { pivotGroup, parts, requestRender } = sceneRefs.current;
    if (!pivotGroup || status !== "ready") return;

    const canExplode = isExplosionAvailable(enableExplodedView, parts.length);
    callbacksRef.current.onModeAvailabilityChange?.(canExplode, parts.length);

    pivotGroup.rotation.set(
      initialRotation[0] ?? 0,
      initialRotation[1] ?? 0,
      initialRotation[2] ?? 0
    );

    const targetAmount =
      mode === "explosion" && canExplode ? explodeAmount : 0;

    sceneRefs.current.explodeTween?.cancel();

    // Immediately restore original positions if 0 / exiting explosion or reduced motion enabled
    if (
      prefersReducedMotion() ||
      Math.abs(sceneRefs.current.appliedExplosion.value - targetAmount) < 0.001
    ) {
      sceneRefs.current.appliedExplosion.value = targetAmount;
      applyExplosionAmount(parts, targetAmount);
      requestRender();
    } else {
      // Smoothly transition into or out of exploded pose using animejs v4
      sceneRefs.current.explodeTween = animate(
        sceneRefs.current.appliedExplosion,
        {
          value: targetAmount,
          duration: 240,
          ease: "outCubic",
          onUpdate: () => {
            applyExplosionAmount(parts, sceneRefs.current.appliedExplosion.value);
            requestRender();
          },
          onComplete: () => {
            applyExplosionAmount(parts, targetAmount);
            requestRender();
          },
        }
      );
    }

    if (mode === "rotate") {
      sceneRefs.current.startRotate();
    }
  }, [mode, explodeAmount, enableExplodedView, initialRotation, status]);

  // React to Reset View signal
  useEffect(() => {
    if (resetSignal === 0 || status !== "ready") return;
    const {
      camera,
      controls,
      pivotGroup,
      defaultCamPos,
      defaultTarget,
      requestRender,
    } = sceneRefs.current;
    if (!camera || !controls || !pivotGroup) return;

    sceneRefs.current.activeTween?.cancel();
    pivotGroup.rotation.set(
      initialRotation[0] ?? 0,
      initialRotation[1] ?? 0,
      initialRotation[2] ?? 0
    );

    if (prefersReducedMotion()) {
      camera.position.copy(defaultCamPos);
      controls.target.copy(defaultTarget);
      controls.update();
      requestRender();
      return;
    }

    const poseState = {
      px: camera.position.x,
      py: camera.position.y,
      pz: camera.position.z,
      tx: controls.target.x,
      ty: controls.target.y,
      tz: controls.target.z,
    };

    sceneRefs.current.activeTween = animate(poseState, {
      px: defaultCamPos.x,
      py: defaultCamPos.y,
      pz: defaultCamPos.z,
      tx: defaultTarget.x,
      ty: defaultTarget.y,
      tz: defaultTarget.z,
      duration: 420,
      ease: "outCubic",
      onUpdate: () => {
        camera.position.set(poseState.px, poseState.py, poseState.pz);
        controls.target.set(poseState.tx, poseState.ty, poseState.tz);
        requestRender();
      },
      onComplete: () => {
        camera.position.copy(defaultCamPos);
        controls.target.copy(defaultTarget);
        controls.update();
        requestRender();
      },
    });
  }, [resetSignal, initialRotation, status]);

  if (status === "error") {
    return (
      <div
        data-testid="model-viewer-fallback"
        className={`relative flex flex-col items-center justify-center bg-[#262626] border border-eva-red/70 overflow-hidden ${className}`}
      >
        {fallbackImageUrl && (
          <img
            src={fallbackImageUrl}
            alt="3D fallback preview"
            className="w-full h-full object-contain opacity-65"
          />
        )}
        <div
          role="alert"
          className="absolute inset-x-2 bottom-2 px-2.5 py-1.5 bg-black/85 border border-eva-red text-eva-red font-mono text-[11px] text-center"
        >
          {errorMessage || "Unable to render 3D model."}
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="model-viewer-root"
      className={`relative bg-[#404040] overflow-hidden ${className}`}
    >
      <div ref={containerRef} className="w-full h-full" />
      {status === "loading" && (
        <AsciiLoader
          variant="overlay"
          rows={3}
          blockWidth={100}
          blockHeight={40}
          label="Loading 3D Mesh..."
          className="bg-black/55"
        />
      )}
    </div>
  );
}

export default ModelViewerCanvas;
