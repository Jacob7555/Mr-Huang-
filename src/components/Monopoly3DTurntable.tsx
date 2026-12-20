import {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import type {
  CharacterId,
  JumpStyle,
  MonopolyCharacter,
  MonopolyStage,
  MonopolyTileDef,
  TileKind,
} from '../data/monopolyData';
import {CHARACTER_PORTRAIT_URLS} from './CharacterAvatar';

import driveDioramaImg from '../assets/images/nb_chancheng_shunde_drive_1797746472696.jpg';
import panoramaDioramaImg from '../assets/images/shunde_lingnan_board_banner_1797744668652.jpg';
import diceDioramaImg from '../assets/images/kawaii_monopoly_dice_hero_1797744670126.jpg';
import dragonDioramaImg from '../assets/images/kawaii_foshan_dragon_lion_1797744670472.jpg';

const DIORAMA_URLS: Record<MonopolyStage['bannerVariant'], string> = {
  drive: driveDioramaImg,
  panorama: panoramaDioramaImg,
  dice: diceDioramaImg,
  dragon: dragonDioramaImg,
};

const TILE_RADIUS = 4.35;
const TILE_TOP_Y = 0.24;
const TILE_COUNT = 16;

// Module-scoped reusable vectors to prevent GC allocations inside render loop
const _tmpPosA = new THREE.Vector3();
const _tmpPosB = new THREE.Vector3();
const _tmpVec = new THREE.Vector3();
const _dummyObj = new THREE.Object3D();
const _tmpColor = new THREE.Color();

interface Monopoly3DTurntableProps {
  stage: MonopolyStage;
  character: MonopolyCharacter;
  tileIndex: number;
  hopPath: number[] | null;
  hopRunId: number;
  rolledDiceValue: number;
  isRolling: boolean;
  onHopStep?: (tileIdx: number) => void;
  onHopComplete?: (finalTileIdx: number) => void;
  onTileClick?: (tileIdx: number) => void;
}

function getTileBadge(kind: TileKind): {label: string; bg: string; border: string; text: string} {
  switch (kind) {
    case 'start':
      return {label: '起点', bg: '#FFE8EE', border: '#D94B6C', text: '#A81C3E'};
    case 'spell':
      return {label: '默写', bg: '#E7F9F1', border: '#149B74', text: '#0B634B'};
    case 'dictation':
      return {label: '听写', bg: '#EBF4FF', border: '#2D72C8', text: '#164B8F'};
    case 'quiz':
      return {label: '单题', bg: '#FFF4E0', border: '#E0831F', text: '#9A4C00'};
    case 'speak':
      return {label: '口语', bg: '#F3EBFF', border: '#8145C9', text: '#562196'};
    case 'chance':
      return {label: '奇遇', bg: '#FFF7D6', border: '#D99B06', text: '#8C5B00'};
    case 'rest':
      return {label: '驿站', bg: '#E6FAEE', border: '#1E9C66', text: '#0F6240'};
    case 'boss_gate':
      return {label: '5题大考', bg: '#FFE2E8', border: '#C92544', text: '#8F122A'};
    default:
      return {label: '格子', bg: '#FFF7F2', border: '#E5B299', text: '#5A3D35'};
  }
}

function getTileLocalPosition(index: number, target: THREE.Vector3): THREE.Vector3 {
  const angle = (index / TILE_COUNT) * Math.PI * 2;
  target.set(Math.sin(angle) * TILE_RADIUS, TILE_TOP_Y, Math.cos(angle) * TILE_RADIUS);
  return target;
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 22, 128, 128, 124);
    grad.addColorStop(0, 'rgba(92, 52, 42, 0.34)');
    grad.addColorStop(0.58, 'rgba(92, 52, 42, 0.16)');
    grad.addColorStop(1, 'rgba(92, 52, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTileTexture(tile: MonopolyTileDef, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const style = getTileBadge(tile.kind);
    ctx.fillStyle = style.bg;
    ctx.fillRect(0, 0, 256, 256);

    // Soft inner decorative frame
    ctx.strokeStyle = style.border;
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, 236, 236);

    // Top badge bar
    ctx.fillStyle = style.border;
    ctx.fillRect(18, 18, 220, 62);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 34px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(style.label, 128, 50);

    // Tile number
    ctx.font = 'bold 28px "PingFang SC", sans-serif';
    ctx.fillStyle = style.text;
    ctx.fillText(`#${tile.index + 1}`, 128, 110);

    // Landmark short name (auto-wrap max 2 lines, high-contrast dark espresso ink)
    ctx.fillStyle = '#2B1814';
    ctx.font = '900 34px "PingFang SC", "Microsoft YaHei", sans-serif';
    const name = tile.name;
    if (name.length <= 5) {
      ctx.fillText(name, 128, 174);
    } else {
      const splitAt = Math.ceil(name.length / 2);
      ctx.fillText(name.slice(0, splitAt), 128, 156);
      ctx.fillText(name.slice(splitAt), 128, 200);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

function makeDiceFaceTexture(value: number, maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#FFFDF9';
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = '#F2C6B6';
    ctx.lineWidth = 16;
    ctx.strokeRect(8, 8, 240, 240);

    const pipColor = value === 1 || value === 4 ? '#E03B5A' : '#3B2823';
    ctx.fillStyle = pipColor;
    const coords: Record<number, Array<[number, number]>> = {
      1: [[128, 128]],
      2: [
        [72, 72],
        [184, 184],
      ],
      3: [
        [68, 68],
        [128, 128],
        [188, 188],
      ],
      4: [
        [74, 74],
        [182, 74],
        [74, 182],
        [182, 182],
      ],
      5: [
        [70, 70],
        [186, 70],
        [128, 128],
        [70, 186],
        [186, 186],
      ],
      6: [
        [74, 62],
        [182, 62],
        [74, 128],
        [182, 128],
        [74, 194],
        [182, 194],
      ],
    };
    const r = value === 1 ? 34 : 21;
    for (const [x, y] of coords[value] || coords[1]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Draws the Nano Banana portrait cleanly onto a circular golden-rimmed medallion texture
 * so the 3D figurine has razor-sharp silhouette edges with transparent corners.
 */
function makeCharacterMedallionTexture(
  imgUrl: string,
  accentHex: string,
  charName: string,
  maxAniso: number,
  onReady: () => void,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;

  const drawFallback = () => {
    if (!ctx) return;
    ctx.clearRect(0, 0, 512, 512);
    ctx.save();
    ctx.beginPath();
    ctx.arc(256, 256, 232, 0, Math.PI * 2);
    ctx.fillStyle = '#FFF4E8';
    ctx.fill();
    ctx.lineWidth = 22;
    ctx.strokeStyle = accentHex;
    ctx.stroke();
    ctx.fillStyle = '#3B2823';
    ctx.font = 'bold 64px "PingFang SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(charName, 256, 256);
    ctx.restore();
    tex.needsUpdate = true;
  };

  drawFallback();

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    if (!ctx) return;
    ctx.clearRect(0, 0, 512, 512);

    // Outer white-gold sticker border
    ctx.save();
    ctx.beginPath();
    ctx.arc(256, 256, 244, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    // Circular clipped Nano Banana portrait
    ctx.save();
    ctx.beginPath();
    ctx.arc(256, 256, 224, 0, Math.PI * 2);
    ctx.clip();
    const minSide = Math.min(img.width, img.height);
    const sx = (img.width - minSide) / 2;
    const sy = (img.height - minSide) / 2;
    ctx.drawImage(img, sx, sy, minSide, minSide, 32, 32, 448, 448);
    ctx.restore();

    // Glossy accent ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(256, 256, 226, 0, Math.PI * 2);
    ctx.lineWidth = 18;
    ctx.strokeStyle = accentHex;
    ctx.stroke();

    // Crisp inner gold highlight
    ctx.beginPath();
    ctx.arc(256, 256, 214, 0, Math.PI * 2);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#FFF6D6';
    ctx.stroke();
    ctx.restore();

    tex.needsUpdate = true;
    onReady();
  };
  img.src = imgUrl;
  return tex;
}

function makeCenterDioramaTexture(
  imgUrl: string,
  stageName: string,
  kmLabel: string,
  accentHex: string,
  maxAniso: number,
  onReady: () => void,
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;

  const paintBase = (img?: HTMLImageElement) => {
    if (!ctx) return;
    ctx.clearRect(0, 0, 512, 512);
    ctx.save();
    ctx.beginPath();
    ctx.arc(256, 256, 248, 0, Math.PI * 2);
    ctx.clip();

    if (img) {
      const scale = Math.max(512 / img.width, 512 / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (512 - dw) / 2, (512 - dh) / 2, dw, dh);
    } else {
      ctx.fillStyle = '#FFEFE2';
      ctx.fillRect(0, 0, 512, 512);
    }

    // Bottom cream ribbon with station name & driving mileage
    ctx.fillStyle = 'rgba(255, 250, 245, 0.92)';
    ctx.fillRect(0, 368, 512, 144);
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 368, 512, 8);

    ctx.fillStyle = '#3B2823';
    ctx.font = 'bold 34px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(stageName, 256, 412);

    ctx.fillStyle = accentHex;
    ctx.font = 'bold 24px "PingFang SC", sans-serif';
    ctx.fillText(kmLabel, 256, 456);
    ctx.restore();

    // Gold circular rim
    ctx.beginPath();
    ctx.arc(256, 256, 244, 0, Math.PI * 2);
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#F2C15A';
    ctx.stroke();

    tex.needsUpdate = true;
  };

  paintBase();
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    paintBase(img);
    onReady();
  };
  img.src = imgUrl;
  return tex;
}

/**
 * Builds character-specific 3D accessories attached to the pawn plinth (3-10 parts).
 */
function buildCharacterAccessories(
  charId: CharacterId,
  accentHex: string,
): {group: THREE.Group; spinParts: THREE.Object3D[]} {
  const group = new THREE.Group();
  const spinParts: THREE.Object3D[] = [];
  const accentColor = new THREE.Color(accentHex);

  if (charId === 'nezha') {
    // Dual glowing Wind-Fire Wheels flanking the plinth + red Huntianling sash ring
    const wheelMat = new THREE.MeshStandardMaterial({
      color: 0xff6b2b,
      emissive: 0xff4500,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.6,
    });
    const wheelGeo = new THREE.TorusGeometry(0.28, 0.065, 12, 24);
    const leftWheel = new THREE.Mesh(wheelGeo, wheelMat);
    leftWheel.position.set(-0.46, 0.26, 0);
    leftWheel.rotation.y = Math.PI / 2;
    const rightWheel = new THREE.Mesh(wheelGeo, wheelMat);
    rightWheel.position.set(0.46, 0.26, 0);
    rightWheel.rotation.y = Math.PI / 2;
    group.add(leftWheel, rightWheel);
    spinParts.push(leftWheel, rightWheel);

    const sashMat = new THREE.MeshStandardMaterial({
      color: 0xd92638,
      roughness: 0.4,
      metalness: 0.15,
    });
    const sashRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.04, 10, 28), sashMat);
    sashRing.position.set(0, 0.92, 0);
    sashRing.rotation.x = Math.PI / 2.4;
    group.add(sashRing);
    spinParts.push(sashRing);
  } else if (charId === 'baxian') {
    // Floating puffy cloud cushion under plinth
    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff3d1,
      emissiveIntensity: 0.2,
      roughness: 0.65,
      metalness: 0.05,
    });
    const cloudRing = new THREE.Group();
    const puffGeo = new THREE.SphereGeometry(0.18, 12, 10);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      puff.position.set(Math.cos(a) * 0.44, 0.12 + (i % 2) * 0.04, Math.sin(a) * 0.44);
      puff.scale.set(1.15, 0.72, 1.15);
      cloudRing.add(puff);
    }
    group.add(cloudRing);
    spinParts.push(cloudRing);
  } else if (charId === 'panda') {
    // Twin miniature emerald bamboo stalks beside plinth
    const bambooMat = new THREE.MeshStandardMaterial({
      color: 0x2ca56f,
      roughness: 0.42,
      metalness: 0.05,
    });
    const stalkGeo = new THREE.CylinderGeometry(0.045, 0.052, 0.78, 10);
    const leftStalk = new THREE.Mesh(stalkGeo, bambooMat);
    leftStalk.position.set(-0.48, 0.42, -0.08);
    leftStalk.rotation.z = 0.14;
    const rightStalk = new THREE.Mesh(stalkGeo, bambooMat);
    rightStalk.position.set(0.48, 0.36, -0.08);
    rightStalk.rotation.z = -0.16;
    group.add(leftStalk, rightStalk);
  } else if (charId === 'nailong') {
    // Sunny bouncy golden-yellow jelly halo
    const jellyMat = new THREE.MeshStandardMaterial({
      color: 0xffd335,
      emissive: 0xffb300,
      emissiveIntensity: 0.35,
      roughness: 0.18,
      metalness: 0.25,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.06, 12, 28), jellyMat);
    ring.position.set(0, 0.16, 0);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    spinParts.push(ring);
  } else if (charId === 'ggbond') {
    // Superhero crimson-gold shield ring + star crown
    const heroMat = new THREE.MeshStandardMaterial({
      color: 0xe6354d,
      emissive: 0xc91e38,
      emissiveIntensity: 0.25,
      roughness: 0.28,
      metalness: 0.55,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.05, 10, 28), heroMat);
    ring.position.set(0, 0.22, 0);
    ring.rotation.x = Math.PI / 2;
    group.add(ring);
    spinParts.push(ring);
  } else {
    // Bunny / Bears / Niulai: gleaming tailored aura halo with floating pearls
    const haloMat = new THREE.MeshStandardMaterial({
      color: accentColor,
      emissive: accentColor,
      emissiveIntensity: 0.22,
      roughness: 0.25,
      metalness: 0.65,
    });
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.042, 10, 28), haloMat);
    halo.position.set(0, 0.16, 0);
    halo.rotation.x = Math.PI / 2;
    group.add(halo);
    spinParts.push(halo);
  }

  return {group, spinParts};
}

/**
 * Computes exact 3D position, rotation, and squash-stretch for each character's unique jump style!
 */
function applyCharacterJumpKinematics(
  style: JumpStyle,
  t: number, // 0..1 across one tile hop
  fromPos: THREE.Vector3,
  toPos: THREE.Vector3,
  pawnRoot: THREE.Group,
  medallionPivot: THREE.Group,
) {
  const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const x = THREE.MathUtils.lerp(fromPos.x, toPos.x, ease);
  const z = THREE.MathUtils.lerp(fromPos.z, toPos.z, ease);
  const sinArc = Math.sin(t * Math.PI);

  let yOffset = sinArc * 1.65;
  let sx = 1;
  let sy = 1;
  let sz = 1;
  let rotX = 0;
  let rotY = 0;
  let rotZ = 0;

  switch (style) {
    case 'nailong_jelly_bounce': {
      // Exaggerated elastic jelly squash-and-stretch + chubby high bounce
      yOffset = Math.pow(sinArc, 0.85) * 2.15;
      if (t < 0.18) {
        const k = t / 0.18;
        sy = 1 - 0.26 * Math.sin(k * Math.PI);
        sx = 1 + 0.2 * Math.sin(k * Math.PI);
        sz = sx;
      } else if (t > 0.82) {
        const k = (t - 0.82) / 0.18;
        sy = 1 - 0.28 * Math.sin(k * Math.PI);
        sx = 1 + 0.22 * Math.sin(k * Math.PI);
        sz = sx;
      } else {
        sy = 1 + 0.26 * sinArc;
        sx = 1 - 0.14 * sinArc;
        sz = sx;
      }
      break;
    }
    case 'panda_somersault': {
      // Cute 360° forward roly-poly flip
      yOffset = sinArc * 1.92;
      rotX = t * Math.PI * 2;
      sy = 1 - 0.1 * Math.sin(t * Math.PI * 2);
      sx = 1 + 0.08 * Math.sin(t * Math.PI * 2);
      sz = sx;
      break;
    }
    case 'ggbond_super_dash': {
      // Superhero forward lean + speedy dash arc
      yOffset = Math.pow(sinArc, 0.72) * 2.08;
      rotZ = -0.36 * sinArc;
      sy = 1 + 0.16 * sinArc;
      sx = 1 - 0.08 * sinArc;
      sz = sx;
      break;
    }
    case 'niulai_bull_stomp': {
      // Powerful golden-ox stomp with sturdy landing punch
      yOffset = sinArc * 1.72;
      rotX = -0.18 * sinArc;
      if (t > 0.8) {
        const k = (t - 0.8) / 0.2;
        sy = 1 - 0.24 * Math.sin(k * Math.PI);
        sx = 1 + 0.2 * Math.sin(k * Math.PI);
        sz = sx;
      }
      break;
    }
    case 'bears_waddle': {
      // Playful twin-bear waddle sway mid-air
      yOffset = sinArc * 1.6;
      rotZ = Math.sin(t * Math.PI * 3) * 0.26;
      sy = 1 + 0.08 * sinArc;
      break;
    }
    case 'nezha_firewheel_spin': {
      // Blazing 720° tornado spin + highest Wind-Fire Wheel soar!
      yOffset = Math.pow(sinArc, 0.78) * 2.52;
      rotY = t * Math.PI * 4;
      sy = 1 + 0.14 * sinArc;
      break;
    }
    case 'baxian_cloud_glide': {
      // Smooth levitating cloud float plateau
      yOffset = Math.pow(sinArc, 0.5) * 2.25;
      rotZ = Math.sin(t * Math.PI * 2) * 0.12;
      break;
    }
    case 'bunny_double_hop':
    default: {
      // Snappy double-bounce bunny hop
      const twin = Math.abs(Math.sin(t * Math.PI * 2));
      yOffset = twin * 1.48;
      sy = 1 + 0.15 * twin;
      sx = 1 - 0.08 * twin;
      sz = sx;
      break;
    }
  }

  pawnRoot.position.set(x, TILE_TOP_Y + yOffset, z);
  pawnRoot.scale.set(sx, sy, sz);
  medallionPivot.rotation.set(rotX, rotY, rotZ);
}

/**
 * Returns the Euler orientation so the requested dice face (1..6) faces straight UP (+Y).
 * BoxGeometry material order: [+X=2, -X=5, +Y=1, -Y=6, +Z=3, -Z=4]
 */
function getDiceTargetRotation(value: number): [number, number, number] {
  switch (value) {
    case 1:
      return [0, 0, 0];
    case 2:
      return [0, 0, Math.PI / 2];
    case 3:
      return [-Math.PI / 2, 0, 0];
    case 4:
      return [Math.PI / 2, 0, 0];
    case 5:
      return [0, 0, -Math.PI / 2];
    case 6:
      return [Math.PI, 0, 0];
    default:
      return [0, 0, 0];
  }
}

export function Monopoly3DTurntable({
  stage,
  character,
  tileIndex,
  hopPath,
  hopRunId,
  rolledDiceValue,
  isRolling,
  onHopStep,
  onHopComplete,
  onTileClick,
}: Monopoly3DTurntableProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglReady, setWebglReady] = useState<boolean>(true);
  const [hoveredTileName, setHoveredTileName] = useState<string | null>(null);

  // Latest callbacks & reactive props bridged via ref so the WebGL context never tears down
  const propsRef = useRef({
    stage,
    character,
    tileIndex,
    rolledDiceValue,
    isRolling,
    onHopStep,
    onHopComplete,
    onTileClick,
  });
  propsRef.current = {
    stage,
    character,
    tileIndex,
    rolledDiceValue,
    isRolling,
    onHopStep,
    onHopComplete,
    onTileClick,
  };

  // Imperative scene hooks populated once on WebGL mount
  const sceneHooksRef = useRef<{
    updateStageVisuals: (nextStage: MonopolyStage) => void;
    updateCharacterVisuals: (nextChar: MonopolyCharacter) => void;
    startHopAnimation: (fromTile: number, path: number[], diceVal: number) => void;
    snapToTile: (idx: number) => void;
    resetCamera: () => void;
  } | null>(null);

  const lastHandledRunIdRef = useRef<number>(hopRunId);
  const restingTileRef = useRef<number>(tileIndex);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Detect software WebGL strictly from renderer string
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglReady(false);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const initW = Math.max(320, container.clientWidth || 720);
    const initH = Math.max(320, container.clientHeight || 420);
    renderer.setSize(initW, initH, false);
    renderer.domElement.className = 'block w-full h-full touch-pan-y cursor-grab active:cursor-grabbing';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const disposables: Array<{dispose: () => void}> = [];

    // 2. Scene, Environment, Sky Fog & Warm/Cool Studio Lighting
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xfff5ec);
    scene.fog = new THREE.Fog(0xfff5ec, 17, 36);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();
    disposables.push(envRT);

    const camera = new THREE.PerspectiveCamera(40, initW / initH, 0.1, 80);
    camera.position.set(0, 7.2, 9.8);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.minDistance = 7.4;
    controls.maxDistance = 15.5;
    controls.minPolarAngle = 0.42;
    controls.maxPolarAngle = 1.24;
    controls.target.set(0, 0.65, 0.3);
    controls.update();

    // Warm key + cool sky/ground HemisphereLight + cozy rim light (balanced to avoid blowing out pastel decals)
    const hemiLight = new THREE.HemisphereLight(0xdcebff, 0xf2c5aa, 0.65);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff0d8, 1.42);
    keyLight.position.set(6.5, 12.0, 7.5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -7.5;
    keyLight.shadow.camera.right = 7.5;
    keyLight.shadow.camera.top = 7.5;
    keyLight.shadow.camera.bottom = -7.5;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 26;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffcad9, 0.45);
    rimLight.position.set(-7.5, 6.0, -6.5);
    scene.add(rimLight);

    // 3. Natural Pastel Ground + Soft Contact Shadow Plane
    const meadowGeo = new THREE.CircleGeometry(28, 48);
    const meadowMat = new THREE.MeshStandardMaterial({
      color: 0xfdebd9,
      roughness: 0.92,
      metalness: 0.0,
    });
    const meadow = new THREE.Mesh(meadowGeo, meadowMat);
    meadow.rotation.x = -Math.PI / 2;
    meadow.position.y = -0.56;
    meadow.receiveShadow = true;
    scene.add(meadow);
    disposables.push(meadowGeo, meadowMat);

    const contactTex = makeContactShadowTexture();
    const contactGeo = new THREE.PlaneGeometry(13.2, 13.2);
    const contactMat = new THREE.MeshBasicMaterial({
      map: contactTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    });
    const contactPlane = new THREE.Mesh(contactGeo, contactMat);
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = -0.52;
    scene.add(contactPlane);
    disposables.push(contactTex, contactGeo, contactMat);

    // 4. Composite 3D Rotating Turntable Group
    const turntableGroup = new THREE.Group();
    scene.add(turntableGroup);

    // Multi-tiered circular turntable deck (cream lacquer + warm oak + brushed brass rim)
    const baseWoodGeo = new THREE.CylinderGeometry(5.55, 5.82, 0.36, 48);
    const baseWoodMat = new THREE.MeshStandardMaterial({
      color: 0xd99262,
      roughness: 0.68,
      metalness: 0.05,
    });
    const baseWood = new THREE.Mesh(baseWoodGeo, baseWoodMat);
    baseWood.position.y = -0.32;
    baseWood.receiveShadow = true;
    turntableGroup.add(baseWood);
    disposables.push(baseWoodGeo, baseWoodMat);

    const topDeckGeo = new THREE.CylinderGeometry(5.32, 5.42, 0.24, 48);
    const topDeckMat = new THREE.MeshStandardMaterial({
      color: 0xfff8f0,
      roughness: 0.32,
      metalness: 0.04,
    });
    const topDeck = new THREE.Mesh(topDeckGeo, topDeckMat);
    topDeck.position.y = -0.04;
    topDeck.receiveShadow = true;
    turntableGroup.add(topDeck);
    disposables.push(topDeckGeo, topDeckMat);

    const brassTrimGeo = new THREE.TorusGeometry(5.38, 0.09, 14, 64);
    const brassTrimMat = new THREE.MeshStandardMaterial({
      color: 0xf0be54,
      roughness: 0.22,
      metalness: 0.86,
    });
    const brassTrim = new THREE.Mesh(brassTrimGeo, brassTrimMat);
    brassTrim.rotation.x = Math.PI / 2;
    brassTrim.position.y = 0.06;
    turntableGroup.add(brassTrim);
    disposables.push(brassTrimGeo, brassTrimMat);

    // Subtle circular track groove connecting all 16 tiles
    const trackRingGeo = new THREE.RingGeometry(3.72, 4.98, 64);
    const trackRingMat = new THREE.MeshStandardMaterial({
      color: 0xffede0,
      roughness: 0.72,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const trackRing = new THREE.Mesh(trackRingGeo, trackRingMat);
    trackRing.rotation.x = -Math.PI / 2;
    trackRing.position.y = 0.095;
    turntableGroup.add(trackRing);
    disposables.push(trackRingGeo, trackRingMat);

    // 16 Instanced golden lantern pegs around outer turntable rim
    const pegGeo = new THREE.SphereGeometry(0.11, 10, 10);
    const pegMat = new THREE.MeshStandardMaterial({
      color: 0xffd76b,
      emissive: 0xff9f2e,
      emissiveIntensity: 0.32,
      roughness: 0.24,
      metalness: 0.72,
    });
    const pegInst = new THREE.InstancedMesh(pegGeo, pegMat, TILE_COUNT);
    for (let i = 0; i < TILE_COUNT; i++) {
      const a = ((i + 0.5) / TILE_COUNT) * Math.PI * 2;
      _dummyObj.position.set(Math.sin(a) * 5.2, 0.16, Math.cos(a) * 5.2);
      _dummyObj.scale.setScalar(1);
      _dummyObj.rotation.set(0, 0, 0);
      _dummyObj.updateMatrix();
      pegInst.setMatrixAt(i, _dummyObj.matrix);
    }
    pegInst.computeBoundingSphere();
    turntableGroup.add(pegInst);
    disposables.push(pegGeo, pegMat);

    // 5. 16 Raised 3D Tile Platforms + Clickable Raycast Targets
    const tileMeshes: THREE.Mesh[] = [];
    const tileTopMaterials: THREE.MeshStandardMaterial[] = [];
    const tileBaseGeo = new THREE.BoxGeometry(1.18, 0.18, 1.18);
    const tileTopGeo = new THREE.PlaneGeometry(1.06, 1.06);
    const tileBaseMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.35,
      metalness: 0.08,
    });
    disposables.push(tileBaseGeo, tileTopGeo, tileBaseMat);

    const tileDecalTextures: THREE.CanvasTexture[] = [];
    for (let i = 0; i < TILE_COUNT; i++) {
      const tileGroup = new THREE.Group();
      const angle = (i / TILE_COUNT) * Math.PI * 2;
      tileGroup.position.set(Math.sin(angle) * TILE_RADIUS, 0.14, Math.cos(angle) * TILE_RADIUS);
      tileGroup.rotation.y = angle;

      const baseMesh = new THREE.Mesh(tileBaseGeo, tileBaseMat);
      baseMesh.castShadow = !isSoftwareGl;
      baseMesh.receiveShadow = true;
      baseMesh.userData = {tileIndex: i};
      tileGroup.add(baseMesh);
      tileMeshes.push(baseMesh);

      const decalTex = makeTileTexture(propsRef.current.stage.tiles[i], maxAniso);
      tileDecalTextures.push(decalTex);
      const topMat = new THREE.MeshStandardMaterial({
        map: decalTex,
        roughness: 0.38,
        metalness: 0.02,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      tileTopMaterials.push(topMat);
      disposables.push(topMat);

      const topMesh = new THREE.Mesh(tileTopGeo, topMat);
      topMesh.rotation.x = -Math.PI / 2;
      topMesh.position.y = 0.096;
      topMesh.userData = {tileIndex: i};
      tileGroup.add(topMesh);
      tileMeshes.push(topMesh);

      turntableGroup.add(tileGroup);
    }

    // Active tile golden glow collar
    const activeTileRingGeo = new THREE.TorusGeometry(0.76, 0.055, 10, 32);
    const activeTileRingMat = new THREE.MeshStandardMaterial({
      color: 0xffb703,
      emissive: 0xff9800,
      emissiveIntensity: 0.65,
      roughness: 0.2,
      metalness: 0.8,
    });
    const activeTileRing = new THREE.Mesh(activeTileRingGeo, activeTileRingMat);
    activeTileRing.rotation.x = Math.PI / 2;
    turntableGroup.add(activeTileRing);
    disposables.push(activeTileRingGeo, activeTileRingMat);

    // Landing shockwave ring
    const shockGeo = new THREE.RingGeometry(0.45, 0.64, 32);
    const shockMat = new THREE.MeshBasicMaterial({
      color: 0xff7b93,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const shockRing = new THREE.Mesh(shockGeo, shockMat);
    shockRing.rotation.x = -Math.PI / 2;
    shockRing.position.y = TILE_TOP_Y + 0.03;
    turntableGroup.add(shockRing);
    disposables.push(shockGeo, shockMat);

    // 6. Central Scenic 3D Lingnan Diorama Island (Composite Pavilion + Instanced Tangerine Trees + Nano Banana Panorama)
    const dioramaGroup = new THREE.Group();
    turntableGroup.add(dioramaGroup);

    const islandBaseGeo = new THREE.CylinderGeometry(2.72, 2.9, 0.24, 40);
    const islandBaseMat = new THREE.MeshStandardMaterial({
      color: 0x7bc98d,
      roughness: 0.78,
      metalness: 0.02,
    });
    const islandBase = new THREE.Mesh(islandBaseGeo, islandBaseMat);
    islandBase.position.y = 0.14;
    islandBase.receiveShadow = true;
    dioramaGroup.add(islandBase);
    disposables.push(islandBaseGeo, islandBaseMat);

    // Nano Banana scenic circular artwork disc right on the center island
    let centerScenicTex = makeCenterDioramaTexture(
      DIORAMA_URLS[propsRef.current.stage.bannerVariant],
      propsRef.current.stage.shortName,
      `自北向南 · ${propsRef.current.stage.kmFromStart} km`,
      propsRef.current.stage.themeColorHex,
      maxAniso,
      () => {
        /* texture updates automatically on next tick */
      },
    );
    const scenicDiscGeo = new THREE.CircleGeometry(2.26, 48);
    const scenicDiscMat = new THREE.MeshStandardMaterial({
      map: centerScenicTex,
      roughness: 0.35,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const scenicDisc = new THREE.Mesh(scenicDiscGeo, scenicDiscMat);
    scenicDisc.rotation.x = -Math.PI / 2;
    scenicDisc.position.y = 0.275;
    dioramaGroup.add(scenicDisc);
    disposables.push(scenicDiscGeo, scenicDiscMat);

    // Composite 3D Lingnan Pavilion Archway at the northern edge of the center island (9 parts)
    const pavilionGroup = new THREE.Group();
    pavilionGroup.position.set(0, 0.26, -1.96);
    dioramaGroup.add(pavilionGroup);

    const stoneMat = new THREE.MeshStandardMaterial({color: 0xf4ece4, roughness: 0.82, metalness: 0.04});
    const pillarMat = new THREE.MeshStandardMaterial({color: 0xc93545, roughness: 0.38, metalness: 0.12});
    const roofJadeMat = new THREE.MeshStandardMaterial({color: 0x16806a, roughness: 0.32, metalness: 0.28});
    const finialGoldMat = new THREE.MeshStandardMaterial({color: 0xf5c242, roughness: 0.18, metalness: 0.88});
    disposables.push(stoneMat, pillarMat, roofJadeMat, finialGoldMat);

    const pavTerraceGeo = new THREE.BoxGeometry(1.75, 0.14, 0.86);
    const pavTerrace = new THREE.Mesh(pavTerraceGeo, stoneMat);
    pavTerrace.position.y = 0.07;
    pavilionGroup.add(pavTerrace);

    const pillarGeo = new THREE.CylinderGeometry(0.06, 0.068, 0.86, 10);
    const pillarOffsets: Array<[number, number]> = [
      [-0.64, -0.22],
      [0.64, -0.22],
      [-0.64, 0.22],
      [0.64, 0.22],
    ];
    for (const [px, pz] of pillarOffsets) {
      const p = new THREE.Mesh(pillarGeo, pillarMat);
      p.position.set(px, 0.54, pz);
      p.castShadow = !isSoftwareGl;
      pavilionGroup.add(p);
    }

    const roofLowerGeo = new THREE.ConeGeometry(1.18, 0.38, 4);
    const roofLower = new THREE.Mesh(roofLowerGeo, roofJadeMat);
    roofLower.rotation.y = Math.PI / 4;
    roofLower.scale.set(1.22, 1, 0.72);
    roofLower.position.y = 1.12;
    roofLower.castShadow = !isSoftwareGl;
    pavilionGroup.add(roofLower);

    const roofUpperGeo = new THREE.ConeGeometry(0.68, 0.34, 4);
    const roofUpper = new THREE.Mesh(roofUpperGeo, roofJadeMat);
    roofUpper.rotation.y = Math.PI / 4;
    roofUpper.scale.set(1.18, 1, 0.72);
    roofUpper.position.y = 1.4;
    pavilionGroup.add(roofUpper);

    const finialGeo = new THREE.SphereGeometry(0.11, 12, 12);
    const finial = new THREE.Mesh(finialGeo, finialGoldMat);
    finial.position.y = 1.62;
    pavilionGroup.add(finial);
    disposables.push(pavTerraceGeo, pillarGeo, roofLowerGeo, roofUpperGeo, finialGeo);

    // 8 Instanced Lingnan Tangerine Trees around the island perimeter
    const treeCount = 8;
    const trunkGeo = new THREE.CylinderGeometry(0.055, 0.08, 0.48, 8);
    const trunkMat = new THREE.MeshStandardMaterial({color: 0x8d5b3c, roughness: 0.86});
    const crownGeo = new THREE.IcosahedronGeometry(0.32, 1);
    const crownMat = new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.72});
    const fruitGeo = new THREE.SphereGeometry(0.068, 8, 8);
    const fruitMat = new THREE.MeshStandardMaterial({
      color: 0xff9f1c,
      emissive: 0xe86a0c,
      emissiveIntensity: 0.22,
      roughness: 0.3,
    });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);
    const fruitInst = new THREE.InstancedMesh(fruitGeo, fruitMat, treeCount * 2);

    const treeAngles = [-2.25, -1.78, -1.22, -0.62, 0.62, 1.22, 1.78, 2.25];
    const leafPalette = [0x3ca367, 0x4bb574, 0x2e8e5c, 0x56be7a];
    for (let i = 0; i < treeCount; i++) {
      const a = treeAngles[i];
      const r = 2.48;
      const scale = 0.88 + (i % 3) * 0.13;
      const tx = Math.sin(a) * r;
      const tz = Math.cos(a) * r;

      _dummyObj.position.set(tx, 0.44, tz);
      _dummyObj.scale.setScalar(scale);
      _dummyObj.rotation.set(0, a, 0);
      _dummyObj.updateMatrix();
      trunkInst.setMatrixAt(i, _dummyObj.matrix);

      _dummyObj.position.set(tx, 0.78 * scale + 0.1, tz);
      _dummyObj.scale.set(scale, scale * 0.92, scale);
      _dummyObj.updateMatrix();
      crownInst.setMatrixAt(i, _dummyObj.matrix);
      _tmpColor.setHex(leafPalette[i % leafPalette.length]);
      crownInst.setColorAt(i, _tmpColor);

      // 2 golden tangerines per tree
      for (let f = 0; f < 2; f++) {
        const fa = a + (f === 0 ? 0.5 : -0.5);
        _dummyObj.position.set(
          tx + Math.sin(fa) * 0.24 * scale,
          0.74 * scale + 0.08 + f * 0.08,
          tz + Math.cos(fa) * 0.24 * scale,
        );
        _dummyObj.scale.setScalar(scale);
        _dummyObj.updateMatrix();
        fruitInst.setMatrixAt(i * 2 + f, _dummyObj.matrix);
      }
    }
    trunkInst.computeBoundingSphere();
    crownInst.computeBoundingSphere();
    fruitInst.computeBoundingSphere();
    dioramaGroup.add(trunkInst, crownInst, fruitInst);
    disposables.push(trunkGeo, trunkMat, crownGeo, crownMat, fruitGeo, fruitMat);

    // 7. Animated 3D Tumbling Dice hovering gently over the center diorama
    const diceFaceValues = [2, 5, 1, 6, 3, 4]; // matches BoxGeometry [+X, -X, +Y, -Y, +Z, -Z]
    const diceMats = diceFaceValues.map((v) => {
      const t = makeDiceFaceTexture(v, maxAniso);
      disposables.push(t);
      const m = new THREE.MeshStandardMaterial({
        map: t,
        roughness: 0.24,
        metalness: 0.08,
      });
      disposables.push(m);
      return m;
    });
    const diceGeo = new THREE.BoxGeometry(0.76, 0.76, 0.76);
    const diceMesh = new THREE.Mesh(diceGeo, diceMats);
    diceMesh.position.set(0, 1.52, 0.52);
    diceMesh.castShadow = !isSoftwareGl;
    scene.add(diceMesh);
    disposables.push(diceGeo);

    // 8. Composite 3D Character Figurine Pawn (Plinth + Nano Banana Circular Standee + Character 3D Accessories)
    const pawnRoot = new THREE.Group();
    turntableGroup.add(pawnRoot);

    const pawnPlinthGeo = new THREE.CylinderGeometry(0.42, 0.48, 0.18, 24);
    const pawnPlinthMat = new THREE.MeshStandardMaterial({
      color: 0xf5c344,
      roughness: 0.22,
      metalness: 0.78,
    });
    const pawnPlinth = new THREE.Mesh(pawnPlinthGeo, pawnPlinthMat);
    pawnPlinth.position.y = 0.09;
    pawnPlinth.castShadow = !isSoftwareGl;
    pawnRoot.add(pawnPlinth);
    disposables.push(pawnPlinthGeo, pawnPlinthMat);

    const medallionPivot = new THREE.Group();
    medallionPivot.position.y = 0.18;
    pawnRoot.add(medallionPivot);

    // Double-sided glossy acrylic-style standee disc holding the authentic Nano Banana portrait
    const standeeRimGeo = new THREE.CylinderGeometry(0.64, 0.64, 0.075, 32);
    const standeeRimMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(propsRef.current.character.accentHex),
      roughness: 0.22,
      metalness: 0.55,
    });
    const standeeRim = new THREE.Mesh(standeeRimGeo, standeeRimMat);
    standeeRim.rotation.x = Math.PI / 2;
    standeeRim.position.y = 0.72;
    standeeRim.castShadow = !isSoftwareGl;
    medallionPivot.add(standeeRim);
    disposables.push(standeeRimGeo, standeeRimMat);

    let charMedallionTex = makeCharacterMedallionTexture(
      CHARACTER_PORTRAIT_URLS[propsRef.current.character.id],
      propsRef.current.character.accentHex,
      propsRef.current.character.name,
      maxAniso,
      () => {},
    );
    const portraitPlaneGeo = new THREE.CircleGeometry(0.61, 32);
    const portraitMat = new THREE.MeshStandardMaterial({
      map: charMedallionTex,
      transparent: true,
      alphaTest: 0.15,
      roughness: 0.22,
      metalness: 0.04,
    });
    const frontFace = new THREE.Mesh(portraitPlaneGeo, portraitMat);
    frontFace.position.set(0, 0.72, 0.045);
    const backFace = new THREE.Mesh(portraitPlaneGeo, portraitMat);
    backFace.position.set(0, 0.72, -0.045);
    backFace.rotation.y = Math.PI;
    medallionPivot.add(frontFace, backFace);
    disposables.push(portraitPlaneGeo, portraitMat);

    let activeAccessory = buildCharacterAccessories(
      propsRef.current.character.id,
      propsRef.current.character.accentHex,
    );
    pawnRoot.add(activeAccessory.group);

    // Animation state inside closure (zero React re-renders per frame)
    let displayTileIdx = propsRef.current.tileIndex;
    let activeHop: {
      queue: number[];
      stepIdx: number;
      fromTile: number;
      toTile: number;
      elapsed: number;
      duration: number;
    } | null = null;
    let shockTime = -1;
    let diceTumbleTime = 0;
    let targetTurntableAngle = -((displayTileIdx / TILE_COUNT) * Math.PI * 2);
    let userDragging = false;

    const placePawnAtTile = (idx: number) => {
      getTileLocalPosition(idx, _tmpPosA);
      pawnRoot.position.copy(_tmpPosA);
      pawnRoot.scale.set(1, 1, 1);
      medallionPivot.rotation.set(0, 0, 0);
      activeTileRing.position.set(_tmpPosA.x, TILE_TOP_Y + 0.02, _tmpPosA.z);
      targetTurntableAngle = -((idx / TILE_COUNT) * Math.PI * 2);
    };

    placePawnAtTile(displayTileIdx);
    turntableGroup.rotation.y = targetTurntableAngle;

    const onControlsStart = () => {
      userDragging = true;
    };
    const onControlsEnd = () => {
      userDragging = false;
    };
    controls.addEventListener('start', onControlsStart);
    controls.addEventListener('end', onControlsEnd);

    // Raycasting for tile click & subtle hover feedback (throttled)
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    let pointerDownPos = {x: 0, y: 0};
    let lastHoverTs = 0;

    const handlePointerDown = (ev: PointerEvent) => {
      pointerDownPos = {x: ev.clientX, y: ev.clientY};
    };

    const handlePointerUp = (ev: PointerEvent) => {
      const dist = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (dist > 8) return; // drag orbit, not click
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(tileMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData?.tileIndex;
        if (typeof idx === 'number') {
          propsRef.current.onTileClick?.(idx);
        }
      }
    };

    const handlePointerMove = (ev: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTs < 90) return;
      lastHoverTs = now;
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(tileMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData?.tileIndex;
        if (typeof idx === 'number') {
          const tile = propsRef.current.stage.tiles[idx];
          if (tile) {
            setHoveredTileName(`#${idx + 1} ${tile.name}`);
            return;
          }
        }
      }
      setHoveredTileName(null);
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);

    // Hook methods exposed to React prop effects
    const disposeObjectGroup = (grp: THREE.Group) => {
      grp.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material?.dispose();
          }
        }
      });
    };

    sceneHooksRef.current = {
      updateStageVisuals: (nextStage: MonopolyStage) => {
        for (let i = 0; i < TILE_COUNT; i++) {
          const oldTex = tileDecalTextures[i];
          const freshTex = makeTileTexture(nextStage.tiles[i], maxAniso);
          tileDecalTextures[i] = freshTex;
          tileTopMaterials[i].map = freshTex;
          tileTopMaterials[i].needsUpdate = true;
          oldTex?.dispose();
        }
        const prevCenter = centerScenicTex;
        centerScenicTex = makeCenterDioramaTexture(
          DIORAMA_URLS[nextStage.bannerVariant],
          nextStage.shortName,
          `自北向南 · ${nextStage.kmFromStart} km`,
          nextStage.themeColorHex,
          maxAniso,
          () => {},
        );
        scenicDiscMat.map = centerScenicTex;
        scenicDiscMat.needsUpdate = true;
        prevCenter?.dispose();
      },

      updateCharacterVisuals: (nextChar: MonopolyCharacter) => {
        const prevTex = charMedallionTex;
        charMedallionTex = makeCharacterMedallionTexture(
          CHARACTER_PORTRAIT_URLS[nextChar.id],
          nextChar.accentHex,
          nextChar.name,
          maxAniso,
          () => {},
        );
        portraitMat.map = charMedallionTex;
        portraitMat.needsUpdate = true;
        prevTex?.dispose();

        standeeRimMat.color.set(nextChar.accentHex);

        pawnRoot.remove(activeAccessory.group);
        disposeObjectGroup(activeAccessory.group);
        activeAccessory = buildCharacterAccessories(nextChar.id, nextChar.accentHex);
        pawnRoot.add(activeAccessory.group);
      },

      startHopAnimation: (fromTile: number, path: number[], _diceVal: number) => {
        if (!path || path.length === 0) return;
        diceTumbleTime = 0.72;
        activeHop = {
          queue: [...path],
          stepIdx: 0,
          fromTile,
          toTile: path[0],
          elapsed: 0,
          duration: isSoftwareGl ? 0.24 : 0.36,
        };
      },

      snapToTile: (idx: number) => {
        activeHop = null;
        displayTileIdx = idx;
        placePawnAtTile(idx);
      },

      resetCamera: () => {
        camera.position.set(0, 7.2, 9.8);
        controls.target.set(0, 0.65, 0.3);
        controls.update();
      },
    };

    // Pre-warm shaders on real GPUs
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // ResizeObserver for crisp responsive layout
    const resizeObs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(280, Math.floor(entry.contentRect.width));
        const h = Math.max(280, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      }
    });
    resizeObs.observe(container);

    // 9. Frame Loop with Mandatory Software WebGL `afterDraw` Pacing
    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let totalTime = 0;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function shortestAngleDelta(from: number, to: number): number {
      let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
      if (diff < -Math.PI) diff += Math.PI * 2;
      return diff;
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.08, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;
      totalTime += dt;

      // Spin character 3D accessories (e.g., Nezha Wind-Fire Wheels, Baxian cloud ring)
      const spinSpeed = activeHop ? 7.5 : 1.8;
      for (const part of activeAccessory.spinParts) {
        part.rotation.z += dt * spinSpeed;
      }

      // Character Jump Physics vs Idle Breathing
      if (activeHop) {
        activeHop.elapsed += dt;
        const t = Math.min(1, activeHop.elapsed / activeHop.duration);
        getTileLocalPosition(activeHop.fromTile, _tmpPosA);
        getTileLocalPosition(activeHop.toTile, _tmpPosB);

        applyCharacterJumpKinematics(
          propsRef.current.character.jumpStyle,
          t,
          _tmpPosA,
          _tmpPosB,
          pawnRoot,
          medallionPivot,
        );

        // Smoothly track turntable rotation toward destination tile
        const nextTargetAngle = -((activeHop.toTile / TILE_COUNT) * Math.PI * 2);
        targetTurntableAngle = nextTargetAngle;

        if (t >= 1) {
          displayTileIdx = activeHop.toTile;
          restingTileRef.current = displayTileIdx;
          getTileLocalPosition(displayTileIdx, _tmpPosA);
          activeTileRing.position.set(_tmpPosA.x, TILE_TOP_Y + 0.02, _tmpPosA.z);
          shockRing.position.set(_tmpPosA.x, TILE_TOP_Y + 0.03, _tmpPosA.z);
          shockTime = 0;

          propsRef.current.onHopStep?.(displayTileIdx);

          if (activeHop.stepIdx + 1 < activeHop.queue.length) {
            const nextIdx = activeHop.stepIdx + 1;
            activeHop = {
              queue: activeHop.queue,
              stepIdx: nextIdx,
              fromTile: activeHop.toTile,
              toTile: activeHop.queue[nextIdx],
              elapsed: 0,
              duration: activeHop.duration,
            };
          } else {
            const finalIdx = activeHop.toTile;
            activeHop = null;
            pawnRoot.scale.set(1, 1, 1);
            medallionPivot.rotation.set(0, 0, 0);
            propsRef.current.onHopComplete?.(finalIdx);
          }
        }
      } else {
        // Gentle idle bob on resting tile
        getTileLocalPosition(displayTileIdx, _tmpPosA);
        const bob = Math.sin(totalTime * 2.8) * 0.075;
        pawnRoot.position.set(_tmpPosA.x, TILE_TOP_Y + bob, _tmpPosA.z);
        const breath = 1 + Math.sin(totalTime * 2.8) * 0.025;
        pawnRoot.scale.set(1 / Math.sqrt(breath), breath, 1 / Math.sqrt(breath));
        medallionPivot.rotation.set(0, 0, Math.sin(totalTime * 1.9) * 0.04);
      }

      // Keep pawn facing camera cleanly around Y axis (unless Nezha is tornado-spinning mid-air)
      if (!activeHop || propsRef.current.character.jumpStyle !== 'nezha_firewheel_spin') {
        pawnRoot.getWorldPosition(_tmpVec);
        const worldAngleToCam = Math.atan2(
          camera.position.x - _tmpVec.x,
          camera.position.z - _tmpVec.z,
        );
        pawnRoot.rotation.y = worldAngleToCam - turntableGroup.rotation.y;
      }

      // Smoothly damp turntable rotation so active character stays near the front showcase angle
      if (!userDragging) {
        const diff = shortestAngleDelta(turntableGroup.rotation.y, targetTurntableAngle);
        turntableGroup.rotation.y += diff * (1 - Math.exp(-4.2 * dt));
      }

      // Active tile subtle breathing highlight
      const ringScale = 1 + Math.sin(totalTime * 3.4) * 0.05;
      activeTileRing.scale.set(ringScale, ringScale, 1);

      // Landing shockwave expansion
      if (shockTime >= 0) {
        shockTime += dt;
        const p = shockTime / 0.42;
        if (p >= 1) {
          shockTime = -1;
          shockMat.opacity = 0;
        } else {
          const s = 0.8 + p * 1.65;
          shockRing.scale.set(s, s, 1);
          shockMat.opacity = (1 - p) * 0.72;
        }
      }

      // 3D Dice tumble or settled hover
      const [tx, ty, tz] = getDiceTargetRotation(propsRef.current.rolledDiceValue);
      if (diceTumbleTime > 0 || propsRef.current.isRolling) {
        diceTumbleTime = Math.max(0, diceTumbleTime - dt);
        diceMesh.rotation.x += dt * 11.5;
        diceMesh.rotation.y += dt * 13.0;
        diceMesh.rotation.z += dt * 7.5;
        diceMesh.position.y = 1.92 + Math.abs(Math.sin(totalTime * 12)) * 0.42;
      } else {
        diceMesh.rotation.x = THREE.MathUtils.damp(diceMesh.rotation.x, tx, 6.5, dt);
        diceMesh.rotation.y = THREE.MathUtils.damp(diceMesh.rotation.y, ty + totalTime * 0.35, 3.5, dt);
        diceMesh.rotation.z = THREE.MathUtils.damp(diceMesh.rotation.z, tz, 6.5, dt);
        diceMesh.position.y = 1.52 + Math.sin(totalTime * 2.4) * 0.1;
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObs.disconnect();
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('end', onControlsEnd);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      controls.dispose();
      tileDecalTextures.forEach((t) => t.dispose());
      centerScenicTex?.dispose();
      charMedallionTex?.dispose();
      disposeObjectGroup(activeAccessory.group);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      sceneHooksRef.current = null;
    };
  }, []);

  // React prop bridges (never rebuild WebGL context)
  useEffect(() => {
    sceneHooksRef.current?.updateStageVisuals(stage);
  }, [stage]);

  useEffect(() => {
    sceneHooksRef.current?.updateCharacterVisuals(character);
  }, [character]);

  useEffect(() => {
    if (hopRunId !== lastHandledRunIdRef.current && hopPath && hopPath.length > 0) {
      lastHandledRunIdRef.current = hopRunId;
      sceneHooksRef.current?.startHopAnimation(restingTileRef.current, hopPath, rolledDiceValue);
    }
  }, [hopRunId, hopPath, rolledDiceValue]);

  useEffect(() => {
    if (!isRolling && (!hopPath || hopPath.length === 0)) {
      restingTileRef.current = tileIndex;
      sceneHooksRef.current?.snapToTile(tileIndex);
    }
  }, [tileIndex, stage.id, isRolling, hopPath]);

  if (!webglReady) {
    return (
      <div className="w-full h-[320px] rounded-3xl border-2 border-[#F4D8CE] bg-[#FFF4EC] flex flex-col items-center justify-center p-6 text-center">
        <p className="font-bold text-[#3B2823] text-base">当前设备暂未开启 WebGL 3D 加速</p>
        <p className="text-xs text-[#7D635B] mt-1">
          您仍可直接点击下方「掷骰子」和「5题套题通关」正常畅玩 17 站禅城顺德大富翁！
        </p>
      </div>
    );
  }

  return (
    <div className="relative w-full rounded-3xl border-2 border-[#F4D8CE] bg-[#FFF5EC] overflow-hidden shadow-xs">
      {/* Dedicated isolated WebGL canvas mount — sibling HUD stays outside this div */}
      <div
        ref={mountRef}
        className="w-full h-[350px] sm:h-[430px]"
        aria-label={`3D 旋转大富翁转盘：${stage.name}`}
      />

      {/* Top-Left minimal solid badge (no backdrop-blur over WebGL!) */}
      <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
        <span className="px-2.5 py-1 rounded-xl bg-white/95 border border-[#F2D5CB] text-xs font-extrabold text-[#3B2823] shadow-xs">
          3D 转盘 · {stage.shortName} ({stage.kmFromStart} km)
        </span>
        {hoveredTileName && (
          <span className="px-2.5 py-1 rounded-xl bg-[#3B2823] text-white text-xs font-bold shadow-xs">
            {hoveredTileName}
          </span>
        )}
      </div>

      {/* Bottom-Right tiny camera reset button (solid surface, no backdrop-blur) */}
      <button
        type="button"
        onClick={() => sceneHooksRef.current?.resetCamera()}
        className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-xl bg-white/95 hover:bg-[#FFF0EA] border border-[#F2D5CB] text-[11px] font-bold text-[#6E544C] shadow-xs transition-colors"
      >
        重置 3D 视角
      </button>
    </div>
  );
}
