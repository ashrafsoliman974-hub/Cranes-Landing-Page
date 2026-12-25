import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  X,
} from 'lucide-react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { FleetCategoryId } from '../../lib/types';
import {
  buildCraneModel,
  createContactShadowTexture,
  createGroundGridTexture,
  type OutriggerPreset,
} from './buildCraneModel';

export type CameraViewId = 'hero' | 'side' | 'top' | 'outriggers';

export interface Crane3DViewerOverlayProps {
  open: boolean;
  onClose: () => void;
  category: FleetCategoryId;
  title: string;
  capacityLabel?: string;
  bookingHref?: string;
}

interface RigMetrics {
  boomLengthM: number;
  workingRadiusM: number;
  tipHeightM: number;
  outriggerSpanM: number;
}

interface CameraPresetDef {
  pos: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: Record<CameraViewId, CameraPresetDef> = {
  hero: { pos: [16, 10.5, 19], target: [0, 4.5, 1.5] },
  side: { pos: [24, 7.5, 3.0], target: [0, 5.2, 3.0] },
  top: { pos: [0.01, 29, 8.0], target: [0, 1.0, 2.0] },
  outriggers: { pos: [10.5, 3.4, 9.5], target: [0, 0.8, 0.0] },
};

const OUTRIGGER_VALUES: Record<OutriggerPreset, number> = {
  retracted: 0,
  half: 0.5,
  full: 1,
};

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ||
      canvas.getContext('webgl') ||
      canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '')
      : String(gl.getParameter(gl.RENDERER) || '');
    const loseExt = gl.getExtension('WEBGL_lose_context');
    loseExt?.loseContext();
    return /swiftshader|llvmpipe|software|mesa offscreen|subzero/i.test(
      rendererStr
    );
  } catch {
    return true;
  }
}

function readIsLightTheme(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.getAttribute('data-theme') === 'light';
}

export const Crane3DViewerOverlay: React.FC<Crane3DViewerOverlayProps> = ({
  open,
  onClose,
  category,
  title,
  capacityLabel,
  bookingHref,
}) => {
  const { t, i18n } = useTranslation();
  const isRtl = i18n.language === 'ar';

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [isLight, setIsLight] = useState<boolean>(readIsLightTheme);
  const [controlsOpen, setControlsOpen] = useState<boolean>(true);
  const [webglError, setWebglError] = useState<string | null>(null);

  // Target control states (UI-controlled)
  const [boomExtPct, setBoomExtPct] = useState<number>(38);
  const [boomAngleDeg, setBoomAngleDeg] = useState<number>(48);
  const [slewDeg, setSlewDeg] = useState<number>(18);
  const [outriggerPreset, setOutriggerPreset] =
    useState<OutriggerPreset>('full');
  const [activeView, setActiveView] = useState<CameraViewId>('hero');

  // Live metrics readout (throttled updates when value changes)
  const [metrics, setMetrics] = useState<RigMetrics>({
    boomLengthM: 32.6,
    workingRadiusM: 21.8,
    tipHeightM: 28.0,
    outriggerSpanM: 8.6,
  });

  // Imperative refs shared with WebGL loop (no stale closures, no re-mounts)
  const targetRigRef = useRef({
    telescope: 0.38,
    boomAngleDeg: 48,
    slewDeg: 18,
    outriggerSpan: 1.0,
  });
  const targetCameraRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...CAMERA_PRESETS.hero.pos),
    target: new THREE.Vector3(...CAMERA_PRESETS.hero.target),
  });
  const requestRenderRef = useRef<() => void>(() => {});
  const applyThemeRef = useRef<(light: boolean) => void>(() => {});
  const lastMetricsKeyRef = useRef<string>('');

  // Keep target rig ref synced with UI controls & wake render loop
  useEffect(() => {
    targetRigRef.current.telescope = boomExtPct / 100;
    targetRigRef.current.boomAngleDeg = boomAngleDeg;
    targetRigRef.current.slewDeg = slewDeg;
    targetRigRef.current.outriggerSpan = OUTRIGGER_VALUES[outriggerPreset];
    requestRenderRef.current();
  }, [boomExtPct, boomAngleDeg, slewDeg, outriggerPreset]);

  // Watch document data-theme changes live
  useEffect(() => {
    if (!open) return;
    setIsLight(readIsLightTheme());
    const observer = new MutationObserver(() => {
      const next = readIsLightTheme();
      setIsLight(next);
      applyThemeRef.current(next);
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
    return () => observer.disconnect();
  }, [open]);

  // Lock page scroll + keyboard shortcuts (Esc to close, H to toggle controls)
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (
        (e.key === 'h' || e.key === 'H') &&
        !(e.target instanceof HTMLInputElement) &&
        !(e.target instanceof HTMLTextAreaElement)
      ) {
        setControlsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  const handleSelectView = useCallback((viewId: CameraViewId) => {
    setActiveView(viewId);
    const preset = CAMERA_PRESETS[viewId];
    targetCameraRef.current.pos.set(...preset.pos);
    targetCameraRef.current.target.set(...preset.target);
    targetCameraRef.current.active = true;
    requestRenderRef.current();
  }, []);

  const handleResetRig = useCallback(() => {
    setBoomExtPct(38);
    setBoomAngleDeg(48);
    setSlewDeg(18);
    setOutriggerPreset('full');
    handleSelectView('hero');
  }, [handleSelectView]);

  // Main Three.js lifecycle (mounts cleanly per open/category, disposes completely on unmount)
  useEffect(() => {
    if (!open) return;
    const mount = canvasMountRef.current;
    if (!mount) return;

    setWebglError(null);
    const isSoftwareGl = detectSoftwareWebGL();
    const initialLight = readIsLightTheme();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: isSoftwareGl ? 'default' : 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError('WebGL is unavailable in this browser.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    if (!isSoftwareGl) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const dpr = isSoftwareGl
      ? 1
      : Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);

    const initW = Math.max(1, mount.clientWidth || window.innerWidth);
    const initH = Math.max(1, mount.clientHeight || window.innerHeight);
    renderer.setSize(initW, initH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    mount.appendChild(renderer.domElement);

    const maxAnisotropy = Math.min(
      isSoftwareGl ? 1 : 8,
      renderer.capabilities.getMaxAnisotropy() || 1
    );

    // Scene & atmosphere
    const scene = new THREE.Scene();
    const bgHex = initialLight ? 0xe9e9e2 : 0x0d0d0b;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, 0.0115);

    // Camera & OrbitControls
    const camera = new THREE.PerspectiveCamera(38, initW / initH, 0.25, 180);
    camera.position.set(...CAMERA_PRESETS.hero.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.hero.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.065;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.minDistance = 6;
    controls.maxDistance = 44;
    controls.panSpeed = 0.8;
    controls.update();

    // Environment reflections via RoomEnvironment + PMREMGenerator
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = initialLight ? 0.92 : 0.72;
    roomEnv.dispose();
    pmremGenerator.dispose();

    // Lighting rig (warm key, cool sky/ground fill, cool subtle rim)
    const hemiLight = new THREE.HemisphereLight(
      initialLight ? 0xf6f8fc : 0x9ab3d4,
      initialLight ? 0xc8c3b6 : 0x26241f,
      initialLight ? 1.1 : 0.72
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(
      0xfff4e0,
      initialLight ? 2.4 : 2.6
    );
    keyLight.position.set(16, 26, 18);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.near = 4;
      keyLight.shadow.camera.far = 70;
      keyLight.shadow.camera.left = -18;
      keyLight.shadow.camera.right = 18;
      keyLight.shadow.camera.top = 18;
      keyLight.shadow.camera.bottom = -18;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(
      0xb7ceee,
      initialLight ? 0.55 : 0.95
    );
    rimLight.position.set(-18, 12, -16);
    scene.add(rimLight);

    // Ground plane with procedural yard grid texture
    let groundTex = createGroundGridTexture(initialLight, maxAnisotropy);
    const groundGeo = new THREE.PlaneGeometry(110, 110);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.92,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Soft radial contact shadow directly beneath undercarriage
    const contactShadowTex = createContactShadowTexture();
    const shadowPlaneGeo = new THREE.PlaneGeometry(16, 16);
    shadowPlaneGeo.rotateX(-Math.PI / 2);
    const shadowPlaneMat = new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: initialLight ? 0.36 : 0.55,
      depthWrite: false,
    });
    const shadowPlane = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
    shadowPlane.position.y = 0.02;
    scene.add(shadowPlane);

    // Subtle compass/slew ring on the ground
    const ringGeo = new THREE.RingGeometry(6.8, 6.95, 72);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: initialLight ? 0x8c6711 : 0xdcac3f,
      transparent: true,
      opacity: initialLight ? 0.35 : 0.28,
      depthWrite: false,
    });
    const slewRing = new THREE.Mesh(ringGeo, ringMat);
    slewRing.position.y = 0.025;
    scene.add(slewRing);

    // Procedural articulated crane model
    const crane = buildCraneModel(category, maxAnisotropy, isSoftwareGl);
    scene.add(crane.root);

    // Initialize current rig state immediately so first frame matches props
    const currentRig = {
      telescope: targetRigRef.current.telescope,
      boomAngleDeg: targetRigRef.current.boomAngleDeg,
      slewDeg: targetRigRef.current.slewDeg,
      outriggerSpan: targetRigRef.current.outriggerSpan,
    };
    const initMetrics = crane.updateRig(currentRig);
    setMetrics(initMetrics);
    lastMetricsKeyRef.current = `${initMetrics.boomLengthM}|${initMetrics.workingRadiusM}|${initMetrics.tipHeightM}|${initMetrics.outriggerSpanM}`;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Cancel camera preset transitions immediately when user drags/zooms
    const onControlStart = () => {
      targetCameraRef.current.active = false;
    };
    controls.addEventListener('start', onControlStart);

    // Theme updater hook (live toggle without recreating WebGL context)
    applyThemeRef.current = (light: boolean) => {
      const nextHex = light ? 0xe9e9e2 : 0x0d0d0b;
      (scene.background as THREE.Color).setHex(nextHex);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.setHex(nextHex);
      }
      scene.environmentIntensity = light ? 0.92 : 0.72;
      hemiLight.color.setHex(light ? 0xf6f8fc : 0x9ab3d4);
      hemiLight.groundColor.setHex(light ? 0xc8c3b6 : 0x26241f);
      hemiLight.intensity = light ? 1.1 : 0.72;
      keyLight.intensity = light ? 2.4 : 2.6;
      rimLight.intensity = light ? 0.55 : 0.95;
      shadowPlaneMat.opacity = light ? 0.36 : 0.55;
      ringMat.color.setHex(light ? 0x8c6711 : 0xdcac3f);
      ringMat.opacity = light ? 0.35 : 0.28;

      const oldTex = groundTex;
      groundTex = createGroundGridTexture(light, maxAnisotropy);
      groundMat.map = groundTex;
      groundMat.needsUpdate = true;
      oldTex.dispose();

      requestRender();
    };

    // On-demand coalesced render loop with software WebGL pacing
    let rafId: number | null = null;
    let pacingTimer: number | null = null;
    let disposed = false;
    let lastTime = performance.now();

    const afterDraw = (callback: () => void) => {
      if (isSoftwareGl) {
        pacingTimer = window.setTimeout(() => {
          pacingTimer = null;
          if (!disposed) callback();
        }, 28);
      } else {
        rafId = requestAnimationFrame(callback);
      }
    };

    const tick = () => {
      rafId = null;
      if (disposed) return;

      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      let needsMore = false;
      const tRig = targetRigRef.current;
      const lambda = isSoftwareGl ? 18 : 9.5;

      const nextTele = THREE.MathUtils.damp(
        currentRig.telescope,
        tRig.telescope,
        lambda,
        dt
      );
      const nextAngle = THREE.MathUtils.damp(
        currentRig.boomAngleDeg,
        tRig.boomAngleDeg,
        lambda,
        dt
      );
      const nextSlew = THREE.MathUtils.damp(
        currentRig.slewDeg,
        tRig.slewDeg,
        lambda,
        dt
      );
      const nextSpan = THREE.MathUtils.damp(
        currentRig.outriggerSpan,
        tRig.outriggerSpan,
        lambda,
        dt
      );

      if (
        Math.abs(nextTele - tRig.telescope) > 0.001 ||
        Math.abs(nextAngle - tRig.boomAngleDeg) > 0.04 ||
        Math.abs(nextSlew - tRig.slewDeg) > 0.06 ||
        Math.abs(nextSpan - tRig.outriggerSpan) > 0.002
      ) {
        needsMore = true;
      }

      currentRig.telescope =
        Math.abs(nextTele - tRig.telescope) <= 0.001
          ? tRig.telescope
          : nextTele;
      currentRig.boomAngleDeg =
        Math.abs(nextAngle - tRig.boomAngleDeg) <= 0.04
          ? tRig.boomAngleDeg
          : nextAngle;
      currentRig.slewDeg =
        Math.abs(nextSlew - tRig.slewDeg) <= 0.06 ? tRig.slewDeg : nextSlew;
      currentRig.outriggerSpan =
        Math.abs(nextSpan - tRig.outriggerSpan) <= 0.002
          ? tRig.outriggerSpan
          : nextSpan;

      const liveMetrics = crane.updateRig(currentRig);
      const metricsKey = `${liveMetrics.boomLengthM}|${liveMetrics.workingRadiusM}|${liveMetrics.tipHeightM}|${liveMetrics.outriggerSpanM}`;
      if (metricsKey !== lastMetricsKeyRef.current) {
        lastMetricsKeyRef.current = metricsKey;
        setMetrics(liveMetrics);
      }

      // Smoothly transition camera preset when active
      if (targetCameraRef.current.active) {
        const camLambda = isSoftwareGl ? 16 : 6.5;
        camera.position.lerp(
          targetCameraRef.current.pos,
          1 - Math.exp(-camLambda * dt)
        );
        controls.target.lerp(
          targetCameraRef.current.target,
          1 - Math.exp(-camLambda * dt)
        );
        if (
          camera.position.distanceTo(targetCameraRef.current.pos) < 0.06 &&
          controls.target.distanceTo(targetCameraRef.current.target) < 0.04
        ) {
          camera.position.copy(targetCameraRef.current.pos);
          controls.target.copy(targetCameraRef.current.target);
          targetCameraRef.current.active = false;
        } else {
          needsMore = true;
        }
      }

      const moved = controls.update();
      if (moved && !isSoftwareGl) {
        needsMore = true;
      }

      renderer.render(scene, camera);

      if (needsMore && rafId === null && pacingTimer === null) {
        afterDraw(tick);
      }
    };

    function requestRender() {
      if (disposed) return;
      if (rafId === null && pacingTimer === null) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    }

    requestRenderRef.current = requestRender;
    const onControlChange = () => requestRender();
    controls.addEventListener('change', onControlChange);

    // Resize observer handles dynamic layout & orientation changes
    const resizeObserver = new ResizeObserver((entries) => {
      if (disposed) return;
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(1, Math.floor(entry.contentRect.width));
      const h = Math.max(1, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    });
    resizeObserver.observe(mount);

    // First frame
    requestRender();

    return () => {
      disposed = true;
      requestRenderRef.current = () => {};
      applyThemeRef.current = () => {};
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (pacingTimer !== null) window.clearTimeout(pacingTimer);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      controls.dispose();
      crane.dispose();
      groundGeo.dispose();
      groundMat.dispose();
      groundTex.dispose();
      shadowPlaneGeo.dispose();
      shadowPlaneMat.dispose();
      contactShadowTex.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [open, category]);

  if (!open) return null;

  // Theme-matched opaque/translucent panel colors (NO backdrop-filter over WebGL!)
  const panelSurface = isLight
    ? 'bg-[rgba(247,247,243,0.95)] border-[rgba(20,20,16,0.16)] text-[#141410]'
    : 'bg-[rgba(16,16,14,0.92)] border-[rgba(255,255,255,0.16)] text-[#F6F6F2]';
  const mutedText = isLight ? 'text-[#55554C]' : 'text-neutral-400';
  const subtleBtn = isLight
    ? 'border-[rgba(20,20,16,0.18)] text-[#2B2B26] hover:border-[#8C6711] hover:text-[#8C6711]'
    : 'border-[rgba(255,255,255,0.18)] text-neutral-300 hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)]';
  const activeBtn = isLight
    ? 'border-[#8C6711] bg-[#8C6711] text-white'
    : 'border-[var(--accent-gold)] bg-[var(--accent-gold)] text-[#0D0D0B]';
  const accentText = isLight ? 'text-[#8C6711]' : 'text-[var(--accent-gold)]';
  const accentRange = isLight
    ? 'accent-[#8C6711]'
    : 'accent-[#DCAC3F]';

  const cameraButtons: { id: CameraViewId; label: string }[] = [
    { id: 'hero', label: t('fleet.viewer3d.views.hero') },
    { id: 'side', label: t('fleet.viewer3d.views.side') },
    { id: 'top', label: t('fleet.viewer3d.views.top') },
    { id: 'outriggers', label: t('fleet.viewer3d.views.outriggers') },
  ];

  const outriggerButtons: { id: OutriggerPreset; label: string }[] = [
    { id: 'retracted', label: t('fleet.viewer3d.outriggerPresets.retracted') },
    { id: 'half', label: t('fleet.viewer3d.outriggerPresets.half') },
    { id: 'full', label: t('fleet.viewer3d.outriggerPresets.full') },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${t('fleet.viewer3d.title')} - ${title}`}
      dir={isRtl ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[120] overflow-hidden select-none"
      style={{ backgroundColor: isLight ? '#E9E9E2' : '#0D0D0B' }}
    >
      {/* Isolated WebGL canvas mount — zero overlays with backdrop-filter */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
      />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none">
          <div
            className={`pointer-events-auto border p-6 max-w-md text-center space-y-3 ${panelSurface}`}
          >
            <p className="text-sm font-semibold">{title}</p>
            <p className={`text-xs ${mutedText}`}>{webglError}</p>
            <button
              type="button"
              onClick={onClose}
              className={`px-4 py-2 border text-xs cursor-pointer ${subtleBtn}`}
            >
              {t('common.close', { defaultValue: 'Close' })}
            </button>
          </div>
        </div>
      )}

      {/* Top-start compact title + live telemetry spec badge */}
      <div className="absolute top-4 start-4 z-10 pointer-events-none max-w-[min(420px,calc(100vw-72px))]">
        <div className={`pointer-events-auto border px-4 py-3 ${panelSurface}`}>
          <div className="flex items-baseline justify-between gap-3">
            <p
              className={`text-[10px] uppercase tracking-[0.14em] font-semibold ${accentText}`}
            >
              {t('fleet.viewer3d.title')}
            </p>
            {capacityLabel && (
              <span
                dir="ltr"
                className="text-xs font-bold tabular-nums"
              >
                {capacityLabel}
              </span>
            )}
          </div>
          <h3 className="text-base sm:text-lg font-bold leading-tight mt-0.5 truncate" dir="ltr">
            {title}
          </h3>

          <div
            className="grid grid-cols-4 gap-3 mt-2.5 pt-2.5 border-t border-current/12 tabular-nums"
            dir="ltr"
          >
            <div>
              <div className={`text-[10px] uppercase tracking-wider ${mutedText}`}>
                {t('fleet.viewer3d.metrics.boom')}
              </div>
              <div className="text-xs font-semibold">
                {metrics.boomLengthM.toFixed(1)} m
              </div>
            </div>
            <div>
              <div className={`text-[10px] uppercase tracking-wider ${mutedText}`}>
                {t('fleet.viewer3d.metrics.radius')}
              </div>
              <div className="text-xs font-semibold">
                {metrics.workingRadiusM.toFixed(1)} m
              </div>
            </div>
            <div>
              <div className={`text-[10px] uppercase tracking-wider ${mutedText}`}>
                {t('fleet.viewer3d.metrics.height')}
              </div>
              <div className="text-xs font-semibold">
                {metrics.tipHeightM.toFixed(1)} m
              </div>
            </div>
            <div>
              <div className={`text-[10px] uppercase tracking-wider ${mutedText}`}>
                {t('fleet.viewer3d.metrics.span')}
              </div>
              <div className="text-xs font-semibold">
                {metrics.outriggerSpanM.toFixed(1)} m
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Top-end close button */}
      <button
        type="button"
        onClick={onClose}
        aria-label={t('common.close', { defaultValue: 'Close' })}
        className={`absolute top-4 end-4 z-10 w-10 h-10 border flex items-center justify-center transition-colors cursor-pointer ${panelSurface} ${
          isLight
            ? 'hover:border-[#8C6711] hover:text-[#8C6711]'
            : 'hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)]'
        }`}
      >
        <X size={18} />
      </button>

      {/* Bottom-center collapsible control dock */}
      <div
        className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 w-full px-3 sm:px-0 pointer-events-none"
        style={{ maxWidth: 'min(920px, 94vw)' }}
      >
        <div className={`pointer-events-auto border ${panelSurface}`}>
          {/* Dock header bar: toggle, camera presets, reset & book */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
            <button
              type="button"
              onClick={() => setControlsOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer transition-colors ${accentText}`}
            >
              {controlsOpen ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
              <span>
                {controlsOpen
                  ? t('fleet.viewer3d.hideControls')
                  : t('fleet.viewer3d.showControls')}
              </span>
            </button>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`hidden sm:inline-flex items-center gap-1 text-[10px] me-1 ${mutedText}`}>
                <Camera size={12} />
              </span>
              {cameraButtons.map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => handleSelectView(btn.id)}
                  className={`px-2.5 py-1 border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    activeView === btn.id ? activeBtn : subtleBtn
                  }`}
                >
                  {btn.label}
                </button>
              ))}
              <button
                type="button"
                onClick={handleResetRig}
                title={t('calculator.reset', { defaultValue: 'Reset' })}
                aria-label={t('calculator.reset', { defaultValue: 'Reset' })}
                className={`p-1.5 border transition-colors cursor-pointer ${subtleBtn}`}
              >
                <RotateCcw size={13} />
              </button>
              {bookingHref && (
                <Link
                  to={bookingHref}
                  onClick={onClose}
                  className={`px-3 py-1 border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                    isLight
                      ? 'border-[#B22222] bg-[#B22222] text-white hover:bg-[#8E1B1B]'
                      : 'border-[var(--accent-gold)] text-[var(--accent-gold)] hover:bg-[var(--accent-gold)] hover:text-[#0D0D0B]'
                  }`}
                >
                  {t('fleet.bookModel')}
                </Link>
              )}
            </div>
          </div>

          {/* Expanded controls grid */}
          {controlsOpen && (
            <div className="px-3.5 pb-3.5 pt-2.5 border-t border-current/12 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-5 gap-y-3">
                {/* Boom Extension */}
                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={mutedText}>
                      {t('fleet.viewer3d.boomExtension')}
                    </span>
                    <span dir="ltr" className="font-semibold tabular-nums">
                      {boomExtPct}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={boomExtPct}
                    onChange={(e) => setBoomExtPct(Number(e.target.value))}
                    className={`w-full h-1.5 cursor-pointer ${accentRange}`}
                  />
                </label>

                {/* Boom Angle */}
                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={mutedText}>
                      {t('fleet.viewer3d.boomAngle')}
                    </span>
                    <span dir="ltr" className="font-semibold tabular-nums">
                      {boomAngleDeg}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={78}
                    step={1}
                    value={boomAngleDeg}
                    onChange={(e) => setBoomAngleDeg(Number(e.target.value))}
                    className={`w-full h-1.5 cursor-pointer ${accentRange}`}
                  />
                </label>

                {/* Slew Rotation */}
                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={mutedText}>
                      {t('fleet.viewer3d.slewAngle')}
                    </span>
                    <span dir="ltr" className="font-semibold tabular-nums">
                      {slewDeg > 0 ? `+${slewDeg}°` : `${slewDeg}°`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-180}
                    max={180}
                    step={1}
                    value={slewDeg}
                    onChange={(e) => setSlewDeg(Number(e.target.value))}
                    className={`w-full h-1.5 cursor-pointer ${accentRange}`}
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`text-[11px] me-1 ${mutedText}`}>
                    {t('fleet.viewer3d.outriggers')}
                  </span>
                  {outriggerButtons.map((btn) => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setOutriggerPreset(btn.id)}
                      className={`px-2.5 py-1 border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        outriggerPreset === btn.id ? activeBtn : subtleBtn
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                <p className={`text-[10px] hidden md:block ${mutedText}`}>
                  {t('fleet.viewer3d.hint')}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
