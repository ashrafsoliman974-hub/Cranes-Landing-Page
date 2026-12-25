import * as THREE from 'three';
import type { FleetCategoryId } from '../../lib/types';

export type OutriggerPreset = 'retracted' | 'half' | 'full';

export interface CraneRigState {
  telescope: number; // 0..1
  boomAngleDeg: number; // 12..78
  slewDeg: number; // -180..180
  outriggerSpan: number; // 0..1 (0 = retracted, 0.5 = half, 1 = full)
}

export interface CraneModelHandle {
  root: THREE.Group;
  updateRig: (state: CraneRigState) => {
    boomLengthM: number;
    workingRadiusM: number;
    tipHeightM: number;
    outriggerSpanM: number;
  };
  dispose: () => void;
}

// Reusable scratch vectors (zero per-frame GC allocations)
const _vStart = new THREE.Vector3();
const _vEnd = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vMid = new THREE.Vector3();
const _vUp = new THREE.Vector3(0, 1, 0);
const _vTipLocal = new THREE.Vector3();
const _vTipWorld = new THREE.Vector3();
const _vBaseWorld = new THREE.Vector3();

function createHazardTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#DCAC3F';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#181816';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 24, 64);
    ctx.lineTo(x + 48, 0);
    ctx.lineTo(x + 24, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

function createSteelPlateTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#2B2B28';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  for (let y = 12; y < 256; y += 24) {
    for (let x = 12; x < 256; x += 24) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(((x + y) / 24) % 2 === 0 ? Math.PI / 4 : -Math.PI / 4);
      ctx.fillRect(-5, -1.6, 10, 3.2);
      ctx.restore();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createGroundGridTexture(
  isLight: boolean,
  anisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = isLight ? '#E7E7DF' : '#11110F';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concrete/ yard speckles
  ctx.fillStyle = isLight ? 'rgba(20,20,16,0.025)' : 'rgba(255,255,255,0.025)';
  for (let i = 0; i < 650; i += 1) {
    const px = (i * 97) % 512;
    const py = (i * 193) % 512;
    ctx.fillRect(px, py, 2, 2);
  }

  // Minor grid lines
  ctx.strokeStyle = isLight ? 'rgba(20,20,16,0.07)' : 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let p = 0; p <= 512; p += 64) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  // Major border lines
  ctx.strokeStyle = isLight ? 'rgba(140,103,17,0.22)' : 'rgba(220,172,63,0.16)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 512, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 16, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.52, 'rgba(0,0,0,0.26)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addShadowFlags(obj: THREE.Object3D, cast = true, receive = true) {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

interface OutriggerAssembly {
  side: -1 | 1; // X axis (-1 left, +1 right)
  endZ: number;
  beamGroup: THREE.Group; // translates horizontally along X
  jackCylinder: THREE.Group; // vertical cylinder housing
  jackRod: THREE.Mesh; // chrome rod extending downward
  padGroup: THREE.Group; // steel pad + timber mat resting on ground
}

export function buildCraneModel(
  category: FleetCategoryId,
  anisotropy: number,
  isSoftwareGl: boolean
): CraneModelHandle {
  const isCrawlerStyle = category === 'crawler';
  const isLatticeAccent = category === 'lattice-boom' || category === 'crawler';

  const root = new THREE.Group();
  root.name = 'EgyptCranesModel';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const hazardTex = createHazardTexture(anisotropy);
  const deckTex = createSteelPlateTexture(anisotropy);
  textures.push(hazardTex, deckTex);

  // PBR Materials (varied roughness >= 0.25 & metalness between adjacent parts)
  const yellowPaintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdcac3f,
      metalness: 0.24,
      roughness: 0.34,
      clearcoat: 0.55,
      clearcoatRoughness: 0.22,
    })
  );

  const charcoalSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262624,
      metalness: 0.62,
      roughness: 0.48,
    })
  );

  const deckMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: deckTex,
      color: 0x3b3b38,
      metalness: 0.55,
      roughness: 0.68,
    })
  );

  const darkAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x171715,
      metalness: 0.42,
      roughness: 0.72,
    })
  );

  const rubberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x191918,
      metalness: 0.04,
      roughness: 0.9,
    })
  );

  const alloyRimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc8c8c0,
      metalness: 0.88,
      roughness: 0.24,
    })
  );

  const chromeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      metalness: 0.96,
      roughness: 0.14,
      clearcoat: 0.4,
    })
  );

  const hazardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: hazardTex,
      metalness: 0.15,
      roughness: 0.46,
    })
  );

  const brandRedMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x9a3034,
      metalness: 0.28,
      roughness: 0.36,
      clearcoat: 0.45,
    })
  );

  const cabGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      metalness: 0.08,
      roughness: 0.08,
      transmission: isSoftwareGl ? 0 : 0.72,
      transparent: true,
      opacity: isSoftwareGl ? 0.42 : 0.88,
      ior: 1.5,
      thickness: 0.2,
      depthWrite: false,
    })
  );

  const cableMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x52524e,
      metalness: 0.82,
      roughness: 0.38,
    })
  );

  const matTimberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6b4f2f,
      metalness: 0.02,
      roughness: 0.92,
    })
  );

  const cargoCrateMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9b7444,
      metalness: 0.05,
      roughness: 0.82,
    })
  );

  const beaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.8,
      metalness: 0.1,
      roughness: 0.25,
    })
  );

  // =========================================================================
  // 1. UNDERCARRIAGE / CARRIER (Bottom-center grounded at Y = 0)
  // =========================================================================
  const carrierGroup = new THREE.Group();
  root.add(carrierGroup);

  if (isCrawlerStyle) {
    // Heavy twin steel crawler track frames
    const trackLen = 7.4;
    const trackHeight = 1.05;
    const trackWidth = 1.05;
    const trackGeoBox = trackGeo(new THREE.BoxGeometry(trackWidth, trackHeight * 0.78, trackLen - 0.9));
    const rollerGeo = trackGeo(new THREE.CylinderGeometry(trackHeight * 0.46, trackHeight * 0.46, trackWidth * 1.02, 20));
    rollerGeo.rotateZ(Math.PI / 2);

    ([-1.95, 1.95] as const).forEach((tx) => {
      const sideTrack = new THREE.Group();
      sideTrack.position.set(tx, trackHeight * 0.48, 0);

      const core = new THREE.Mesh(trackGeoBox, charcoalSteelMat);
      sideTrack.add(core);

      const frontSprocket = new THREE.Mesh(rollerGeo, darkAccentMat);
      frontSprocket.position.z = (trackLen - 0.9) / 2;
      sideTrack.add(frontSprocket);

      const rearSprocket = new THREE.Mesh(rollerGeo, darkAccentMat);
      rearSprocket.position.z = -(trackLen - 0.9) / 2;
      sideTrack.add(rearSprocket);

      // Side armor yellow trim stripe
      const trim = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(trackWidth + 0.08, 0.22, trackLen - 1.6)),
        yellowPaintMat
      );
      trim.position.y = 0.08;
      sideTrack.add(trim);

      // Ground contact shoe plates (flush at y=0)
      const shoe = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(trackWidth * 1.12, 0.14, trackLen - 0.7)),
        darkAccentMat
      );
      shoe.position.y = -trackHeight * 0.41;
      sideTrack.add(shoe);

      carrierGroup.add(sideTrack);
    });

    // Cross carbody deck bridging the two crawlers
    const carbody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(3.2, 0.65, 3.6)),
      deckMat
    );
    carbody.position.set(0, 1.12, 0);
    carrierGroup.add(carbody);
  } else {
    // Heavy multi-axle all-terrain / truck carrier chassis
    const chassis = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.55, 0.56, 8.6)),
      charcoalSteelMat
    );
    chassis.position.set(0, 1.18, 0);
    carrierGroup.add(chassis);

    const deckPlate = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.68, 0.12, 6.2)),
      deckMat
    );
    deckPlate.position.set(0, 1.5, -0.6);
    carrierGroup.add(deckPlate);

    // Side fenders / brand accent strips
    const sideStripGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.22, 6.0));
    ([-1.34, 1.34] as const).forEach((sx) => {
      const strip = new THREE.Mesh(sideStripGeo, brandRedMat);
      strip.position.set(sx, 1.36, -0.6);
      carrierGroup.add(strip);
    });

    // Front driver cab
    const frontCabGroup = new THREE.Group();
    frontCabGroup.position.set(0, 1.85, 3.45);
    const cabBody = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.46, 1.12, 1.8)),
      yellowPaintMat
    );
    frontCabGroup.add(cabBody);

    const cabBumper = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.58, 0.34, 0.34)),
      hazardMat
    );
    cabBumper.position.set(0, -0.45, 0.92);
    frontCabGroup.add(cabBumper);

    const windshield = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.14, 0.62, 0.08)),
      cabGlassMat
    );
    windshield.position.set(0, 0.16, 0.9);
    frontCabGroup.add(windshield);

    const sideWinGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.56, 0.96));
    ([-1.23, 1.23] as const).forEach((wx) => {
      const sw = new THREE.Mesh(sideWinGeo, cabGlassMat);
      sw.position.set(wx, 0.16, 0.24);
      frontCabGroup.add(sw);
    });

    // Headlights
    const lampGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.14, 0.08));
    const lampMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xfff3c4,
        emissiveIntensity: 0.7,
        roughness: 0.2,
      })
    );
    ([-0.82, 0.82] as const).forEach((lx) => {
      const lamp = new THREE.Mesh(lampGeo, lampMat);
      lamp.position.set(lx, -0.26, 0.92);
      frontCabGroup.add(lamp);
    });

    carrierGroup.add(frontCabGroup);

    // 5 Rugged rubber axles with machined alloy rims (sitting flush at y = 0)
    const wheelRadius = 0.62;
    const tireGeo = trackGeo(new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.42, 24));
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.46, 16));
    rimGeo.rotateZ(Math.PI / 2);
    const hubGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.5, 12));
    hubGeo.rotateZ(Math.PI / 2);
    const axleZPositions = [2.65, 1.25, -0.55, -1.95, -3.35];

    axleZPositions.forEach((az) => {
      ([-1.28, 1.28] as const).forEach((wx) => {
        const tire = new THREE.Mesh(tireGeo, rubberMat);
        tire.position.set(wx, wheelRadius, az);
        carrierGroup.add(tire);

        const rim = new THREE.Mesh(rimGeo, alloyRimMat);
        rim.position.set(wx, wheelRadius, az);
        carrierGroup.add(rim);

        const hub = new THREE.Mesh(hubGeo, yellowPaintMat);
        hub.position.set(wx, wheelRadius, az);
        carrierGroup.add(hub);
      });
    });
  }

  // =========================================================================
  // 2. OUTRIGGER SYSTEM (4 Extendable Hydraulic Stabilizers + Pads)
  // =========================================================================
  const outriggers: OutriggerAssembly[] = [];
  const outriggerHousingZ = isCrawlerStyle ? [-1.55, 1.55] : [-2.65, 2.0];
  const housingWidth = isCrawlerStyle ? 2.6 : 2.75;

  const boxHousingGeo = trackGeo(new THREE.BoxGeometry(housingWidth, 0.46, 0.54));
  const beamGeo = trackGeo(new THREE.BoxGeometry(2.15, 0.32, 0.36));
  const jackCylGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.85, 14));
  const jackRodGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.92, 14));
  const steelPadGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.52, 0.14, 16));
  const spreaderMatGeo = trackGeo(new THREE.BoxGeometry(1.18, 0.14, 1.18));

  outriggerHousingZ.forEach((hz) => {
    const housing = new THREE.Mesh(boxHousingGeo, charcoalSteelMat);
    housing.position.set(0, isCrawlerStyle ? 1.0 : 1.02, hz);
    carrierGroup.add(housing);

    ([-1, 1] as const).forEach((side) => {
      const beamGroup = new THREE.Group();
      beamGroup.position.set(0, isCrawlerStyle ? 1.0 : 1.02, hz);

      const beam = new THREE.Mesh(beamGeo, yellowPaintMat);
      beam.position.x = side * 0.4;
      beamGroup.add(beam);

      const tipBand = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.28, 0.34, 0.38)),
        hazardMat
      );
      tipBand.position.x = side * 1.38;
      beamGroup.add(tipBand);

      const jackCylinder = new THREE.Group();
      jackCylinder.position.set(side * 1.44, -0.04, 0);
      const cylBody = new THREE.Mesh(jackCylGeo, charcoalSteelMat);
      jackCylinder.add(cylBody);
      beamGroup.add(jackCylinder);

      const jackRod = new THREE.Mesh(jackRodGeo, chromeMat);
      jackRod.position.set(0, -0.35, 0);
      jackCylinder.add(jackRod);

      const padGroup = new THREE.Group();
      padGroup.position.set(side * 1.44, -0.82, 0);

      const steelPad = new THREE.Mesh(steelPadGeo, yellowPaintMat);
      steelPad.position.y = 0.08;
      padGroup.add(steelPad);

      const timberMat = new THREE.Mesh(spreaderMatGeo, matTimberMat);
      timberMat.position.y = -0.06;
      padGroup.add(timberMat);

      beamGroup.add(padGroup);
      carrierGroup.add(beamGroup);

      outriggers.push({
        side,
        endZ: hz,
        beamGroup,
        jackCylinder,
        jackRod,
        padGroup,
      });
    });
  });

  // =========================================================================
  // 3. SLEWING SUPERSTRUCTURE (Rotates 360° around turntable pin)
  // =========================================================================
  const turntableY = isCrawlerStyle ? 1.56 : 1.62;
  const slewRing = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.12, 1.18, 0.28, 28)),
    darkAccentMat
  );
  slewRing.position.set(0, turntableY, -0.55);
  carrierGroup.add(slewRing);

  const superstructure = new THREE.Group();
  superstructure.position.set(0, turntableY + 0.14, -0.55);
  root.add(superstructure);

  // Main upper deck housing
  const upperDeck = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.38, 0.96, 4.45)),
    yellowPaintMat
  );
  upperDeck.position.set(0, 0.48, -0.35);
  superstructure.add(upperDeck);

  // Engine grille louvers & brand stripe
  const sideEngine = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.44, 0.48, 2.2)),
    charcoalSteelMat
  );
  sideEngine.position.set(0, 0.56, -0.75);
  superstructure.add(sideEngine);

  const upperRedStripe = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(2.46, 0.14, 4.1)),
    brandRedMat
  );
  upperRedStripe.position.set(0, 0.22, -0.35);
  superstructure.add(upperRedStripe);

  // Removable stacked Counterweights at rear
  for (let i = 0; i < 4; i += 1) {
    const slab = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(2.58, 0.28, 0.96)),
      i === 0 ? hazardMat : charcoalSteelMat
    );
    slab.position.set(0, 0.34 + i * 0.31, -2.85);
    superstructure.add(slab);
  }

  // Operator Cab (mounted beside the boom root)
  const opCab = new THREE.Group();
  opCab.position.set(1.26, 0.9, 1.05);
  const opCabShell = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.95, 1.48, 1.72)),
    yellowPaintMat
  );
  opCab.add(opCabShell);

  const opWindshield = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.76, 1.04, 0.08)),
    cabGlassMat
  );
  opWindshield.position.set(0, 0.12, 0.86);
  opCab.add(opWindshield);

  const opSideWin = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.08, 0.92, 1.15)),
    cabGlassMat
  );
  opSideWin.position.set(0.47, 0.12, 0.14);
  opCab.add(opSideWin);

  const opRoofBeacon = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.08, 0.09, 0.14, 12)),
    beaconMat
  );
  opRoofBeacon.position.set(0, 0.82, -0.32);
  opCab.add(opRoofBeacon);
  superstructure.add(opCab);

  // Winch drum housing on top deck
  const winchDrum = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.95, 18)),
    alloyRimMat
  );
  winchDrum.rotation.z = Math.PI / 2;
  winchDrum.position.set(0, 1.12, -0.95);
  superstructure.add(winchDrum);

  // Optional A-frame mast for crawler/lattice styles
  if (isLatticeAccent) {
    const mastGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 3.0, 10));
    ([-0.55, 0.55] as const).forEach((mx) => {
      const mast = new THREE.Mesh(mastGeo, charcoalSteelMat);
      mast.position.set(mx, 1.95, -0.6);
      mast.rotation.x = -0.32;
      superstructure.add(mast);
    });
    const mastBar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.36, 0.22, 0.26)),
      yellowPaintMat
    );
    mastBar.position.set(0, 3.3, -1.06);
    superstructure.add(mastBar);
  }

  // =========================================================================
  // 4. MULTI-STAGE TELESCOPING BOOM (5 Nested Articulated Sections)
  // =========================================================================
  const boomPivot = new THREE.Group();
  // Pivot pin sits slightly behind superstructure center
  boomPivot.position.set(0, 1.08, -1.32);
  superstructure.add(boomPivot);

  const stageDefs = [
    { len: 5.6, w: 0.96, h: 1.08, color: 'yellow' as const },
    { len: 5.2, w: 0.82, h: 0.92, color: 'charcoal' as const },
    { len: 4.9, w: 0.68, h: 0.78, color: 'yellow' as const },
    { len: 4.6, w: 0.55, h: 0.64, color: 'charcoal' as const },
    { len: 4.3, w: 0.43, h: 0.52, color: 'yellow' as const },
  ];

  const stages: THREE.Group[] = [];
  const stageBaseLen = stageDefs[0].len;

  stageDefs.forEach((def, idx) => {
    const stGroup = new THREE.Group();
    const mat = def.color === 'yellow' ? yellowPaintMat : charcoalSteelMat;

    const body = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(def.w, def.h, def.len)),
      mat
    );
    body.position.z = def.len / 2;
    stGroup.add(body);

    // Top/bottom flange wear ribs for mechanical realism
    const ribGeo = trackGeo(new THREE.BoxGeometry(def.w + 0.05, 0.08, 0.34));
    const frontCollar = new THREE.Mesh(ribGeo, idx % 2 === 0 ? charcoalSteelMat : hazardMat);
    frontCollar.position.set(0, 0, def.len - 0.14);
    stGroup.add(frontCollar);

    // Add lattice truss accent struts along stage sides for lattice/crawler styles
    if (isLatticeAccent && idx <= 2) {
      const strutGeo = trackGeo(new THREE.BoxGeometry(0.05, def.h * 0.92, 0.05));
      for (let z = 0.6; z < def.len - 0.4; z += 0.95) {
        ([-def.w * 0.51, def.w * 0.51] as const).forEach((sx) => {
          const strut = new THREE.Mesh(strutGeo, yellowPaintMat);
          strut.position.set(sx, 0, z);
          strut.rotation.x = z % 1.9 < 0.95 ? 0.52 : -0.52;
          stGroup.add(strut);
        });
      }
    }

    boomPivot.add(stGroup);
    stages.push(stGroup);
  });

  // Boom head sheave block mounted at end of final telescoping stage
  const finalStage = stages[stages.length - 1];
  const finalLen = stageDefs[stageDefs.length - 1].len;
  const headSheave = new THREE.Group();
  headSheave.position.set(0, 0.02, finalLen + 0.12);
  const headHousing = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.56, 0.72, 0.58)),
    hazardMat
  );
  headSheave.add(headHousing);

  const sheaveWheel = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.16, 16)),
    alloyRimMat
  );
  sheaveWheel.rotation.z = Math.PI / 2;
  sheaveWheel.position.set(0, -0.05, 0.25);
  headSheave.add(sheaveWheel);
  finalStage.add(headSheave);

  // Twin hydraulic luffing cylinders (exact vector-aligned every frame!)
  const luffCylGroup = new THREE.Group();
  const luffOuter = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 1, 14)),
    charcoalSteelMat
  );
  luffOuter.position.y = 0.5;
  luffCylGroup.add(luffOuter);
  const luffInner = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 1, 14)),
    chromeMat
  );
  luffInner.position.y = 0.5;
  luffCylGroup.add(luffInner);
  superstructure.add(luffCylGroup);

  // Anchor points in superstructure / boomPivot local spaces
  const luffBaseAnchor = new THREE.Vector3(0, 0.78, 0.92);
  const luffBoomPinLocal = new THREE.Vector3(0, -0.45, 2.75);

  // =========================================================================
  // 5. ALWAYS-VERTICAL HOIST CABLE, HOOK BLOCK & SUSPENDED CARGO CRATE
  // =========================================================================
  const hoistGroup = new THREE.Group();
  root.add(hoistGroup);

  const hoistCable = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 1, 8)),
    cableMat
  );
  hoistCable.position.y = -0.5;
  hoistGroup.add(hoistCable);

  const hookBlockGroup = new THREE.Group();
  const hookBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.46, 0.62, 0.34)),
    hazardMat
  );
  hookBlockGroup.add(hookBody);

  const hookShank = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.16, 0.05, 8, 16, Math.PI * 1.35)),
    darkAccentMat
  );
  hookShank.position.set(0, -0.44, 0);
  hookShank.rotation.z = Math.PI * 0.85;
  hookBlockGroup.add(hookShank);

  // Suspended cargo load hanging below hook
  const slingGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 1.05, 6));
  ([-0.38, 0.38] as const).forEach((sx) => {
    const sling = new THREE.Mesh(slingGeo, darkAccentMat);
    sling.position.set(sx * 0.55, -0.95, 0);
    sling.rotation.z = sx > 0 ? 0.38 : -0.38;
    hookBlockGroup.add(sling);
  });

  const cargoCrate = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.42, 0.88, 1.05)),
    cargoCrateMat
  );
  cargoCrate.position.set(0, -1.78, 0);
  hookBlockGroup.add(cargoCrate);

  const cargoStrapGeo = trackGeo(new THREE.BoxGeometry(0.12, 0.92, 1.08));
  ([-0.42, 0.42] as const).forEach((cx) => {
    const strap = new THREE.Mesh(cargoStrapGeo, brandRedMat);
    strap.position.set(cx, -1.78, 0);
    hookBlockGroup.add(strap);
  });

  hoistGroup.add(hookBlockGroup);

  // Apply shadow flags once across composite hierarchy
  addShadowFlags(root, true, true);

  const updateRig = (state: CraneRigState) => {
    const t = THREE.MathUtils.clamp(state.telescope, 0, 1);
    const angleRad = THREE.MathUtils.degToRad(
      THREE.MathUtils.clamp(state.boomAngleDeg, 12, 78)
    );
    const slewRad = THREE.MathUtils.degToRad(state.slewDeg);
    const span = THREE.MathUtils.clamp(state.outriggerSpan, 0, 1);

    // 1. Outrigger beams, hydraulic jack rods & pads grounded cleanly at Y = 0
    outriggers.forEach((o) => {
      const extendX = o.side * (span * 1.95);
      o.beamGroup.position.x = extendX;

      // When retracted, pads lift cleanly off ground; when half/full, pads press flush at Y = 0
      const beamWorldY = isCrawlerStyle ? 1.0 : 1.02;
      const deployedDrop = span > 0.05 ? 1 : 0;
      const padLocalY = deployedDrop
        ? -(beamWorldY - 0.13) // timber mat bottom flush at world Y = 0
        : -0.46;

      o.padGroup.position.y = THREE.MathUtils.lerp(
        -0.46,
        padLocalY,
        Math.min(1, span * 2.2)
      );

      const rodSpan = Math.max(0.18, Math.abs(o.padGroup.position.y) - 0.08);
      o.jackRod.scale.set(1, rodSpan / 0.92, 1);
      o.jackRod.position.y = -(rodSpan * 0.5);
    });

    // 2. Superstructure slewing
    superstructure.rotation.y = slewRad;

    // 3. Boom pitch (negative X rotation lifts +Z boom upward toward +Y!)
    boomPivot.rotation.x = -angleRad;

    // 4. Multi-stage sequential telescoping extension
    let cumulativeZ = 0;
    const perStageExtendMax = [0, 3.6, 3.4, 3.2, 3.0];
    stages.forEach((stGroup, idx) => {
      if (idx === 0) {
        stGroup.position.z = 0;
        cumulativeZ = stageBaseLen;
        return;
      }
      // Slight staggered rollout feel
      const stageStart = (idx - 1) * 0.08;
      const localT = THREE.MathUtils.clamp((t - stageStart) / (1 - stageStart), 0, 1);
      const extendDist = localT * perStageExtendMax[idx];
      const stageZ = (idx === 1 ? 0.55 : stages[idx - 1].position.z + 0.55) + extendDist;
      stGroup.position.z = stageZ;
      cumulativeZ = Math.max(cumulativeZ, stageZ + stageDefs[idx].len);
    });

    // 5. Align twin hydraulic luffing cylinder between superstructure base & boom lug
    _vStart.copy(luffBaseAnchor);
    _vEnd
      .copy(luffBoomPinLocal)
      .applyEuler(boomPivot.rotation)
      .add(boomPivot.position);
    _vDir.subVectors(_vEnd, _vStart);
    const cylDist = Math.max(0.5, _vDir.length());
    _vMid.copy(_vDir).normalize();
    luffCylGroup.position.copy(_vStart);
    luffCylGroup.quaternion.setFromUnitVectors(_vUp, _vMid);
    luffOuter.scale.set(1, cylDist * 0.58, 1);
    luffOuter.position.y = cylDist * 0.29;
    luffInner.scale.set(1, cylDist, 1);
    luffInner.position.y = cylDist * 0.5;

    // 6. World-space boom tip & always-vertical hoist cable + suspended cargo
    root.updateMatrixWorld(true);
    _vTipLocal.set(0, -0.22, finalLen + 0.34);
    _vTipWorld.copy(_vTipLocal);
    finalStage.localToWorld(_vTipWorld);
    _vBaseWorld.set(0, 0, 0);
    boomPivot.localToWorld(_vBaseWorld);

    hoistGroup.position.copy(_vTipWorld);
    const cableLen = THREE.MathUtils.clamp(_vTipWorld.y - 3.0, 1.4, 14.5);
    hoistCable.scale.set(1, cableLen, 1);
    hoistCable.position.y = -cableLen * 0.5;
    hookBlockGroup.position.set(0, -cableLen - 0.16, 0);

    // Physical display readouts (scaled realistically to crane dimensions)
    const boomLengthM = Number((14.5 + t * 47.5).toFixed(1));
    const workingRadiusM = Number(
      Math.max(3.5, Math.cos(angleRad) * boomLengthM).toFixed(1)
    );
    const tipHeightM = Number(
      (Math.sin(angleRad) * boomLengthM + 3.8).toFixed(1)
    );
    const outriggerSpanM = Number((2.8 + span * 5.8).toFixed(1));

    return {
      boomLengthM,
      workingRadiusM,
      tipHeightM,
      outriggerSpanM,
    };
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((tex) => tex.dispose());
  };

  return {
    root,
    updateRig,
    dispose,
  };
}
