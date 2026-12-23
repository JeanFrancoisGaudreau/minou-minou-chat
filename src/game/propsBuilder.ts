import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import type { PropBlueprintMeta, PropRuntimeStatus, RoomId } from './rules';
import type { ProceduralTexturePack } from './textures';

export interface PhysicsPropInstance {
  meta: PropBlueprintMeta;
  status: PropRuntimeStatus;
  mesh: THREE.Group;
  body: CANNON.Body;
  spawnPos: CANNON.Vec3;
  spawnQuat: CANNON.Quaternion;
  shardColor: number;
  flashTimer: number;
  materials: THREE.MeshStandardMaterial[];
}

export interface ShardParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  angVel: THREE.Vector3;
  life: number;
  maxLife: number;
  active: boolean;
}

export interface SpillDecal {
  mesh: THREE.Mesh;
  targetScale: number;
  currentScale: number;
}

export interface PropSystem {
  props: PhysicsPropInstance[];
  roomTotals: Record<RoomId, number>;
  spawnShatterBurst: (pos: THREE.Vector3, colorHex: number, count: number, forceBias?: THREE.Vector3) => void;
  spawnSpillPuddle: (x: number, y: number, z: number, colorHex: number, radius?: number) => void;
  updateEffects: (dt: number) => void;
  resetAllProps: () => void;
  dispose: () => void;
}

type PropVisualType =
  | 'vase'
  | 'mug'
  | 'wineBottle'
  | 'wineGlass'
  | 'plate'
  | 'bowl'
  | 'lamp'
  | 'plant'
  | 'bookStack'
  | 'laptop'
  | 'tv'
  | 'milkCarton'
  | 'cerealBox'
  | 'paintCan'
  | 'fishbowl'
  | 'toaster'
  | 'trophy'
  | 'pictureFrame'
  | 'teapot';

interface PropPlacement {
  id: string;
  name: string;
  visual: PropVisualType;
  room: RoomId;
  x: number;
  y: number;
  z: number;
  color: number;
  accent?: number;
  points: number;
  breakSpeed: number;
  canShatter: boolean;
  canSpill: boolean;
  spillColor?: number;
}

const PROP_PLACEMENTS: PropPlacement[] = [
  // === LIVING ROOM (10 props — right in sightline at spawn!) ===
  {
    id: 'lr-vase',
    name: 'Ming Vase',
    visual: 'vase',
    room: 'living',
    x: -3.15,
    y: 0.48,
    z: 2.1,
    color: 0xffffff,
    accent: 0x2b5d94,
    points: 250,
    breakSpeed: 2.4,
    canShatter: true,
    canSpill: false,
  },
  {
    id: 'lr-mug',
    name: 'Latte Mug',
    visual: 'mug',
    room: 'living',
    x: -3.45,
    y: 0.48,
    z: 2.75,
    color: 0xe66b3c,
    points: 140,
    breakSpeed: 2.2,
    canShatter: true,
    canSpill: true,
    spillColor: 0x4c2b17,
  },
  {
    id: 'lr-bowl',
    name: 'Glass Bowl',
    visual: 'bowl',
    room: 'living',
    x: -2.95,
    y: 0.48,
    z: 2.95,
    color: 0xaad9e6,
    points: 160,
    breakSpeed: 2.2,
    canShatter: true,
    canSpill: false,
  },
  {
    id: 'lr-books',
    name: 'Art Books',
    visual: 'bookStack',
    room: 'living',
    x: -3.35,
    y: 0.48,
    z: 1.55,
    color: 0xc9523b,
    accent: 0x2e5e56,
    points: 120,
    breakSpeed: 3.1,
    canShatter: false,
    canSpill: false,
  },
  {
    id: 'lr-tv',
    name: 'Flat Screen TV',
    visual: 'tv',
    room: 'living',
    x: -3.1,
    y: 0.58,
    z: 5.82,
    color: 0x202329,
    points: 500,
    breakSpeed: 2.6,
    canShatter: true,
    canSpill: false,
  },
  {
    id: 'lr-trophy',
    name: 'Gold Trophy',
    visual: 'trophy',
    room: 'living',
    x: -1.9,
    y: 0.58,
    z: 5.8,
    color: 0xf0be43,
    points: 220,
    breakSpeed: 2.9,
    canShatter: false,
    canSpill: false,
  },
  {
    id: 'lr-frame',
    name: 'Family Photo',
    visual: 'pictureFrame',
    room: 'living',
    x: -4.25,
    y: 0.58,
    z: 5.82,
    color: 0x8b5a34,
    points: 160,
    breakSpeed: 2.4,
    canShatter: true,
    canSpill: false,
  },
  {
    id: 'lr-plant-floor',
    name: 'Potted Monstera',
    visual: 'plant',
    room: 'living',
    x: -5.3,
    y: 0.0,
    z: 5.45,
    color: 0xc96843,
    points: 200,
    breakSpeed: 2.5,
    canShatter: true,
    canSpill: true,
    spillColor: 0x453121,
  },
  {
    id: 'lr-lamp-floor',
    name: 'Table Lamp',
    visual: 'lamp',
    room: 'living',
    x: -6.2,
    y: 0.0,
    z: 0.55,
    color: 0xf4e4c1,
    accent: 0x3b655c,
    points: 210,
    breakSpeed: 2.5,
    canShatter: true,
    canSpill: false,
  },
  {
    id: 'lr-cattree-mug',
    name: 'Catnip Jar',
    visual: 'bowl',
    room: 'living',
    x: -6.65,
    y: 1.43,
    z: 5.4,
    color: 0x8bc98d,
    points: 240,
    breakSpeed: 2.1,
    canShatter: true,
    canSpill: true,
    spillColor: 0x4f7d40,
  },

  // === KITCHEN (12 props — plate towers, mugs, milk, cereal, wine, toaster, paint can) ===
  {
    id: 'kt-plate-1',
    name: 'Dinner Plate',
    visual: 'plate',
    room: 'kitchen',
    x: 3.7,
    y: 0.92,
    z: -2.95,
    color: 0xf8f4ec,
    points: 110,
    breakSpeed: 2.0,
    canShatter: true,
    canSpill: false,
  },
  {
    id: 'kt-plate-2',
    name: 'Porcelain Plate',
    visual: 'plate',
    room: 'kitchen',
    x: 3.7,
    y: 0.99,
    z: -2.95,
    color: 0x2e649c,
    points: 115,
    breakSpeed: 2.0,
    canShatter: true,
    canSpill: false,
  },
  {
    id: 'kt-plate-3',
    name: 'Salad Plate',
    visual: 'plate',
    room: 'kitchen',
    x: 3.7,
    y: 1.06,
    z: -2.95,
    color: 0xf8f4ec,
    points: 120,
    breakSpeed: 2.0,
    canShatter: true,
    canSpill: false,
  },
  {
    id: 'kt-milk',
    name: 'Milk Carton',
    visual: 'milkCarton',
    room: 'kitchen',
    x: 4.35,
    y: 0.92,
    z: -2.8,
    color: 0xf7f8fc,
    accent: 0x3b82c4,
    points: 160,
    breakSpeed: 2.9,
    canShatter: false,
    canSpill: true,
    spillColor: 0xf5f2ea,
  },
  {
    id: 'kt-cereal',
    name: 'Cereal Box',
    visual: 'cerealBox',
    room: 'kitchen',
    x: 4.95,
    y: 0.92,
    z: -3.05,
    color: 0xe69f2e,
    accent: 0xd1432c,
    points: 150,
    breakSpeed: 3.0,
    canShatter: false,
    canSpill: true,
    spillColor: 0xd9a148,
  },
  {
    id: 'kt-mug-1',
    name: 'Tea Mug',
    visual: 'mug',
    room: 'kitchen',
    x: 5.25,
    y: 0.92,
    z: -2.6,
    color: 0x3f8f82,
    points: 130,
    breakSpeed: 2.2,
    canShatter: true,
    canSpill: true,
    spillColor: 0x6b3a1e,
  },
  {
    id: 'kt-toaster',
    name: 'Chrome Toaster',
    visual: 'toaster',
    room: 'kitchen',
    x: 5.9,
    y: 0.92,
    z: -5.65,
    color: 0xd8dfe6,
    points: 260,
    breakSpeed: 3.1,
    canShatter: false,
    canSpill: false,
  },
  {
    id: 'kt-wine-1',
    name: 'Olive Oil Bottle',
    visual: 'wineBottle',
    room: 'kitchen',
    x: 3.5,
    y: 0.92,
    z: -5.65,
    color: 0x5c7c2c,
    points: 180,
    breakSpeed: 2.1,
    canShatter: true,
    canSpill: true,
    spillColor: 0x9fa326,
  },
  {
    id: 'kt-bowl-counter',
    name: 'Mixing Bowl',
    visual: 'bowl',
    room: 'kitchen',
    x: 7.2,
    y: 0.92,
    z: -4.2,
    color: 0xe6b84c,
    points: 150,
    breakSpeed: 2.3,
    canShatter: true,
    canSpill: false,
  },
  {
    id: 'kt-paint',
    name: 'Paint Can',
    visual: 'paintCan',
    room: 'kitchen',
    x: 7.2,
    y: 0.92,
    z: -2.1,
    color: 0x2f8fb5,
    points: 230,
    breakSpeed: 2.8,
    canShatter: false,
    canSpill: true,
    spillColor: 0x2994bd,
  },
  {
    id: 'kt-shelf-vase',
    name: 'Ceramic Pitcher',
    visual: 'vase',
    room: 'kitchen',
    x: 7.52,
    y: 1.76,
    z: -3.85,
    color: 0xd96b43,
    points: 280,
    breakSpeed: 2.1,
    canShatter: true,
    canSpill: false,
  },
  {
    id: 'kt-shelf-mug',
    name: 'Collector Mug',
    visual: 'mug',
    room: 'kitchen',
    x: 7.52,
    y: 1.76,
    z: -2.55,
    color: 0xefc04a,
    points: 220,
    breakSpeed: 2.0,
    canShatter: true,
    canSpill: true,
    spillColor: 0x3b2214,
  },

  // === DINING AREA (8 props — formal glassware, wine, teapot, fishbowl!) ===
  {
    id: 'dn-vase',
    name: 'Crystal Vase',
    visual: 'vase',
    room: 'dining',
    x: 4.35,
    y: 0.78,
    z: 3.05,
    color: 0xffffff,
    accent: 0xd15268,
    points: 240,
    breakSpeed: 2.2,
    canShatter: true,
    canSpill: true,
    spillColor: 0x7bc2d9,
  },
  {
    id: 'dn-wine',
    name: 'Merlot Bottle',
    visual: 'wineBottle',
    room: 'dining',
    x: 4.95,
    y: 0.78,
    z: 2.85,
    color: 0x36131c,
    points: 210,
    breakSpeed: 2.1,
    canShatter: true,
    canSpill: true,
    spillColor: 0x6e1026,
  },
  {
    id: 'dn-glass-1',
    name: 'Wine Glass',
    visual: 'wineGlass',
    room: 'dining',
    x: 3.7,
    y: 0.78,
    z: 2.75,
    color: 0xd9f2ff,
    points: 140,
    breakSpeed: 1.8,
    canShatter: true,
    canSpill: true,
    spillColor: 0x73122a,
  },
  {
    id: 'dn-glass-2',
    name: 'Crystal Goblet',
    visual: 'wineGlass',
    room: 'dining',
    x: 4.95,
    y: 0.78,
    z: 3.35,
    color: 0xd9f2ff,
    points: 140,
    breakSpeed: 1.8,
    canShatter: true,
    canSpill: true,
    spillColor: 0x73122a,
  },
  {
    id: 'dn-teapot',
    name: 'China Teapot',
    visual: 'teapot',
    room: 'dining',
    x: 3.65,
    y: 0.78,
    z: 3.35,
    color: 0xf7efe4,
    accent: 0x3b7a75,
    points: 230,
    breakSpeed: 2.2,
    canShatter: true,
    canSpill: true,
    spillColor: 0x8a5223,
  },
  {
    id: 'dn-fishbowl',
    name: 'Fishbowl',
    visual: 'fishbowl',
    room: 'dining',
    x: 7.3,
    y: 0.84,
    z: 3.05,
    color: 0x9ce0f5,
    points: 350,
    breakSpeed: 2.1,
    canShatter: true,
    canSpill: true,
    spillColor: 0x5ab8d9,
  },
  {
    id: 'dn-side-vase',
    name: 'Terracotta Urn',
    visual: 'vase',
    room: 'dining',
    x: 7.3,
    y: 0.84,
    z: 2.15,
    color: 0xc96843,
    points: 210,
    breakSpeed: 2.3,
    canShatter: true,
    canSpill: false,
  },
  {
    id: 'dn-side-lamp',
    name: 'Buffet Lamp',
    visual: 'lamp',
    room: 'dining',
    x: 7.3,
    y: 0.84,
    z: 3.95,
    color: 0xf5e5c0,
    accent: 0xd8a848,
    points: 220,
    breakSpeed: 2.4,
    canShatter: true,
    canSpill: false,
  },

  // === HOME STUDY (8 props — laptop, espresso, ink, bookshelves, succulents!) ===
  {
    id: 'st-laptop',
    name: 'Work Laptop',
    visual: 'laptop',
    room: 'study',
    x: -5.15,
    y: 0.78,
    z: -4.6,
    color: 0xb8c0cc,
    points: 420,
    breakSpeed: 2.5,
    canShatter: true,
    canSpill: false,
  },
  {
    id: 'st-espresso',
    name: 'Espresso Cup',
    visual: 'mug',
    room: 'study',
    x: -4.45,
    y: 0.78,
    z: -4.45,
    color: 0xd64e36,
    points: 150,
    breakSpeed: 2.1,
    canShatter: true,
    canSpill: true,
    spillColor: 0x2c170b,
  },
  {
    id: 'st-lamp',
    name: 'Banker Lamp',
    visual: 'lamp',
    room: 'study',
    x: -5.85,
    y: 0.78,
    z: -4.8,
    color: 0x3b8c5c,
    accent: 0xd8a848,
    points: 210,
    breakSpeed: 2.4,
    canShatter: true,
    canSpill: false,
  },
  {
    id: 'st-ink',
    name: 'Fountain Ink',
    visual: 'paintCan',
    room: 'study',
    x: -4.55,
    y: 0.78,
    z: -4.92,
    color: 0x26356b,
    points: 200,
    breakSpeed: 2.3,
    canShatter: true,
    canSpill: true,
    spillColor: 0x1d2859,
  },
  {
    id: 'st-shelf-books',
    name: 'Encyclopedias',
    visual: 'bookStack',
    room: 'study',
    x: -2.25,
    y: 0.56,
    z: -5.9,
    color: 0x3b5d8c,
    accent: 0xc97b38,
    points: 130,
    breakSpeed: 2.8,
    canShatter: false,
    canSpill: false,
  },
  {
    id: 'st-shelf-plant',
    name: 'Desk Succulent',
    visual: 'plant',
    room: 'study',
    x: -1.2,
    y: 0.56,
    z: -5.9,
    color: 0xd17c54,
    points: 180,
    breakSpeed: 2.2,
    canShatter: true,
    canSpill: true,
    spillColor: 0x453121,
  },
  {
    id: 'st-shelf-trophy',
    name: 'Design Award',
    visual: 'trophy',
    room: 'study',
    x: -1.9,
    y: 1.16,
    z: -5.9,
    color: 0xf0be43,
    points: 250,
    breakSpeed: 2.5,
    canShatter: false,
    canSpill: false,
  },
  {
    id: 'st-shelf-vase',
    name: 'Heirloom Vase',
    visual: 'vase',
    room: 'study',
    x: -1.15,
    y: 1.76,
    z: -5.9,
    color: 0xffffff,
    accent: 0x2c6e63,
    points: 340,
    breakSpeed: 2.0,
    canShatter: true,
    canSpill: false,
  },
];

function inferCategory(visual: PropVisualType): PropBlueprintMeta['category'] {
  switch (visual) {
    case 'vase':
    case 'plate':
    case 'teapot':
      return 'ceramic';
    case 'wineGlass':
    case 'wineBottle':
    case 'bowl':
    case 'fishbowl':
    case 'pictureFrame':
      return 'glass';
    case 'mug':
    case 'paintCan':
      return 'liquid';
    case 'laptop':
    case 'tv':
    case 'toaster':
      return 'electronics';
    case 'milkCarton':
    case 'cerealBox':
      return 'food';
    default:
      return 'decor';
  }
}

export function buildPhysicsProps(
  scene: THREE.Scene,
  world: CANNON.World,
  textures: ProceduralTexturePack,
  propPhysMat: CANNON.Material,
): PropSystem {
  const propGroup = new THREE.Group();
  const effectsGroup = new THREE.Group();
  scene.add(propGroup);
  scene.add(effectsGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const makeMat = (opts: THREE.MeshStandardMaterialParameters) =>
    trackMat(new THREE.MeshStandardMaterial(opts));

  const props: PhysicsPropInstance[] = [];
  const roomTotals: Record<RoomId, number> = { living: 0, kitchen: 0, dining: 0, study: 0 };

  // Build composite geometry + collider specs per prop visual type
  const buildPropAsset = (
    p: PropPlacement,
  ): {
    mesh: THREE.Group;
    halfExtents: CANNON.Vec3;
    mass: number;
    mats: THREE.MeshStandardMaterial[];
  } => {
    const g = new THREE.Group();
    const mats: THREE.MeshStandardMaterial[] = [];
    const registerMesh = (geo: THREE.BufferGeometry, mat: THREE.MeshStandardMaterial) => {
      mats.push(mat);
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      m.receiveShadow = true;
      g.add(m);
      return m;
    };

    switch (p.visual) {
      case 'vase': {
        const pts = [
          new THREE.Vector2(0.0, -0.22),
          new THREE.Vector2(0.085, -0.22),
          new THREE.Vector2(0.14, -0.05),
          new THREE.Vector2(0.115, 0.08),
          new THREE.Vector2(0.065, 0.15),
          new THREE.Vector2(0.085, 0.22),
          new THREE.Vector2(0.068, 0.22),
        ];
        const lathe = trackGeo(new THREE.LatheGeometry(pts, 14));
        const vaseMat = makeMat({
          color: p.color,
          ...(p.color === 0xffffff ? { map: textures.ceramicGlazeMap } : {}),
          roughness: 0.18,
          metalness: 0.05,
        });
        registerMesh(lathe, vaseMat);

        // Decorative foliage/stems peeking out top
        const stemMat = makeMat({ color: 0x3b7a48, roughness: 0.72 });
        const blossomMat = makeMat({ color: p.accent ?? 0xd86258, roughness: 0.65 });
        for (let i = 0; i < 3; i++) {
          const stem = registerMesh(trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.2, 5)), stemMat);
          stem.position.set((i - 1) * 0.03, 0.27, (i % 2 - 0.5) * 0.025);
          stem.rotation.z = (i - 1) * 0.24;
          const bud = registerMesh(trackGeo(new THREE.SphereGeometry(0.036, 7, 7)), blossomMat);
          bud.position.set((i - 1) * 0.055, 0.36, (i % 2 - 0.5) * 0.03);
        }
        return { mesh: g, halfExtents: new CANNON.Vec3(0.13, 0.22, 0.13), mass: 1.1, mats };
      }

      case 'mug': {
        const mugMat = makeMat({ color: p.color, roughness: 0.22, metalness: 0.05 });
        const coffeeMat = makeMat({ color: p.spillColor ?? 0x3b2214, roughness: 0.12 });
        registerMesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.068, 0.16, 12)), mugMat);
        const handle = registerMesh(
          trackGeo(new THREE.TorusGeometry(0.048, 0.013, 6, 12, Math.PI)),
          mugMat,
        );
        handle.position.set(0.072, 0, 0);
        handle.rotation.z = -Math.PI / 2;
        const liquid = registerMesh(trackGeo(new THREE.CylinderGeometry(0.064, 0.064, 0.012, 10)), coffeeMat);
        liquid.position.set(0, 0.072, 0);
        return { mesh: g, halfExtents: new CANNON.Vec3(0.085, 0.085, 0.085), mass: 0.55, mats };
      }

      case 'wineBottle': {
        const glassMat = makeMat({ color: p.color, roughness: 0.12, metalness: 0.12 });
        const labelMat = makeMat({ color: 0xf4ecd8, roughness: 0.78 });
        const foilMat = makeMat({ color: 0xd4a43f, roughness: 0.26, metalness: 0.8 });
        const bodyM = registerMesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.24, 12)), glassMat);
        bodyM.position.y = -0.08;
        const shoulder = registerMesh(trackGeo(new THREE.ConeGeometry(0.068, 0.09, 12)), glassMat);
        shoulder.position.y = 0.08;
        const neck = registerMesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.028, 0.12, 10)), glassMat);
        neck.position.y = 0.14;
        const cap = registerMesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.045, 10)), foilMat);
        cap.position.y = 0.19;
        const label = registerMesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 12)), labelMat);
        label.position.y = -0.07;
        return { mesh: g, halfExtents: new CANNON.Vec3(0.072, 0.21, 0.072), mass: 0.9, mats };
      }

      case 'wineGlass': {
        const crystalMat = makeMat({
          color: p.color,
          roughness: 0.08,
          metalness: 0.1,
          transparent: true,
          opacity: 0.72,
        });
        const wineMat = makeMat({ color: p.spillColor ?? 0x73122a, roughness: 0.15 });
        const foot = registerMesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.012, 10)), crystalMat);
        foot.position.y = -0.12;
        const stem = registerMesh(trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 8)), crystalMat);
        stem.position.y = -0.055;
        const cup = registerMesh(trackGeo(new THREE.CylinderGeometry(0.062, 0.036, 0.12, 12)), crystalMat);
        cup.position.y = 0.06;
        const wine = registerMesh(trackGeo(new THREE.CylinderGeometry(0.046, 0.032, 0.045, 10)), wineMat);
        wine.position.y = 0.035;
        return { mesh: g, halfExtents: new CANNON.Vec3(0.065, 0.125, 0.065), mass: 0.35, mats };
      }

      case 'plate': {
        const plateMat = makeMat({ color: p.color, roughness: 0.18, metalness: 0.04 });
        const rimMat = makeMat({ color: 0xd8a848, roughness: 0.25, metalness: 0.75 });
        registerMesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.14, 0.032, 16)), plateMat);
        const rim = registerMesh(trackGeo(new THREE.TorusGeometry(0.182, 0.008, 6, 18)), rimMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 0.015;
        return { mesh: g, halfExtents: new CANNON.Vec3(0.19, 0.028, 0.19), mass: 0.55, mats };
      }

      case 'bowl': {
        const bowlMat = makeMat({ color: p.color, roughness: 0.18, metalness: 0.06 });
        const pts = [
          new THREE.Vector2(0, -0.08),
          new THREE.Vector2(0.09, -0.08),
          new THREE.Vector2(0.16, 0.02),
          new THREE.Vector2(0.175, 0.08),
          new THREE.Vector2(0.155, 0.08),
          new THREE.Vector2(0.08, -0.055),
          new THREE.Vector2(0, -0.055),
        ];
        registerMesh(trackGeo(new THREE.LatheGeometry(pts, 14)), bowlMat);
        // Colorful fruit accents inside living room / kitchen bowls
        const fruitMat = makeMat({ color: 0xd94c38, roughness: 0.45 });
        const lemonMat = makeMat({ color: 0xebd146, roughness: 0.48 });
        const f1 = registerMesh(trackGeo(new THREE.SphereGeometry(0.048, 8, 8)), fruitMat);
        f1.position.set(-0.04, 0.02, 0.02);
        const f2 = registerMesh(trackGeo(new THREE.SphereGeometry(0.044, 8, 8)), lemonMat);
        f2.position.set(0.045, 0.025, -0.02);
        return { mesh: g, halfExtents: new CANNON.Vec3(0.17, 0.085, 0.17), mass: 0.75, mats };
      }

      case 'lamp': {
        const baseMat = makeMat({ color: p.accent ?? 0x3b655c, roughness: 0.25, metalness: 0.4 });
        const shadeMat = makeMat({
          color: p.color,
          emissive: 0xffe2a8,
          emissiveIntensity: 0.28,
          roughness: 0.82,
        });
        const brass = makeMat({ color: 0xd8a848, roughness: 0.25, metalness: 0.85 });
        const base = registerMesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 12)), baseMat);
        base.position.y = -0.19;
        const neck = registerMesh(trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 8)), brass);
        neck.position.y = -0.02;
        const shade = registerMesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.2, 0.24, 14)), shadeMat);
        shade.position.y = 0.16;
        return { mesh: g, halfExtents: new CANNON.Vec3(0.17, 0.28, 0.17), mass: 1.35, mats };
      }

      case 'plant': {
        const potMat = makeMat({ color: p.color, roughness: 0.78, metalness: 0.02 });
        const soilMat = makeMat({ color: 0x453121, roughness: 0.95 });
        const leafMat = makeMat({ color: 0x2f7545, roughness: 0.58 });
        const pot = registerMesh(trackGeo(new THREE.CylinderGeometry(0.16, 0.11, 0.24, 12)), potMat);
        pot.position.y = -0.12;
        const rim = registerMesh(trackGeo(new THREE.TorusGeometry(0.16, 0.02, 6, 14)), potMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.y = -0.01;
        const soil = registerMesh(trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.02, 10)), soilMat);
        soil.position.y = -0.015;
        for (let i = 0; i < 6; i++) {
          const angle = (i / 6) * Math.PI * 2;
          const leaf = registerMesh(trackGeo(new THREE.SphereGeometry(0.095, 7, 6)), leafMat);
          leaf.scale.set(1.2, 0.32, 0.75);
          leaf.position.set(Math.cos(angle) * 0.11, 0.11 + (i % 2) * 0.07, Math.sin(angle) * 0.11);
          leaf.rotation.y = -angle;
          leaf.rotation.z = 0.35;
        }
        return { mesh: g, halfExtents: new CANNON.Vec3(0.17, 0.24, 0.17), mass: 1.5, mats };
      }

      case 'bookStack': {
        const b1Mat = makeMat({ color: p.color, roughness: 0.75 });
        const b2Mat = makeMat({ color: p.accent ?? 0x2f5f57, roughness: 0.75 });
        const b3Mat = makeMat({ color: 0xdca144, roughness: 0.72 });
        const pageMat = makeMat({ color: 0xf7f1e3, roughness: 0.88 });
        const addBook = (yOff: number, rotY: number, mat: THREE.MeshStandardMaterial) => {
          const cover = registerMesh(trackGeo(new THREE.BoxGeometry(0.32, 0.055, 0.24)), mat);
          cover.position.y = yOff;
          cover.rotation.y = rotY;
          const pages = registerMesh(trackGeo(new THREE.BoxGeometry(0.295, 0.044, 0.22)), pageMat);
          pages.position.set(0.012, yOff, 0);
          pages.rotation.y = rotY;
        };
        addBook(-0.06, 0.05, b1Mat);
        addBook(0.0, -0.14, b2Mat);
        addBook(0.06, 0.22, b3Mat);
        return { mesh: g, halfExtents: new CANNON.Vec3(0.18, 0.095, 0.14), mass: 1.3, mats };
      }

      case 'laptop': {
        const aluMat = makeMat({ color: p.color, roughness: 0.28, metalness: 0.75 });
        const screenMat = makeMat({
          color: 0x1b2638,
          emissive: 0x3b78b8,
          emissiveIntensity: 0.5,
          roughness: 0.15,
        });
        const keysMat = makeMat({ color: 0x26282e, roughness: 0.6 });
        const base = registerMesh(trackGeo(new THREE.BoxGeometry(0.42, 0.025, 0.3)), aluMat);
        base.position.y = -0.11;
        const keys = registerMesh(trackGeo(new THREE.BoxGeometry(0.36, 0.01, 0.18)), keysMat);
        keys.position.set(0, -0.095, -0.02);
        const lid = registerMesh(trackGeo(new THREE.BoxGeometry(0.42, 0.27, 0.02)), aluMat);
        lid.position.set(0, 0.02, -0.15);
        lid.rotation.x = -0.18;
        const screen = registerMesh(trackGeo(new THREE.PlaneGeometry(0.38, 0.23)), screenMat);
        screen.position.set(0, 0.02, -0.137);
        screen.rotation.x = -0.18;
        return { mesh: g, halfExtents: new CANNON.Vec3(0.22, 0.13, 0.16), mass: 1.4, mats };
      }

      case 'tv': {
        const bezelMat = makeMat({ color: p.color, roughness: 0.3, metalness: 0.45 });
        const panelMat = makeMat({
          color: 0x182534,
          emissive: 0x2a547a,
          emissiveIntensity: 0.35,
          roughness: 0.1,
          metalness: 0.15,
        });
        const foot = registerMesh(trackGeo(new THREE.BoxGeometry(0.55, 0.04, 0.24)), bezelMat);
        foot.position.y = -0.34;
        const neck = registerMesh(trackGeo(new THREE.BoxGeometry(0.16, 0.14, 0.08)), bezelMat);
        neck.position.y = -0.25;
        const body = registerMesh(trackGeo(new THREE.BoxGeometry(1.18, 0.68, 0.07)), bezelMat);
        body.position.y = 0.04;
        const screen = registerMesh(trackGeo(new THREE.PlaneGeometry(1.1, 0.6)), panelMat);
        screen.position.set(0, 0.04, -0.038);
        screen.rotation.y = Math.PI;
        return { mesh: g, halfExtents: new CANNON.Vec3(0.58, 0.36, 0.13), mass: 2.4, mats };
      }

      case 'milkCarton': {
        const cartonMat = makeMat({ color: p.color, roughness: 0.62 });
        const stripeMat = makeMat({ color: p.accent ?? 0x3b82c4, roughness: 0.55 });
        const body = registerMesh(trackGeo(new THREE.BoxGeometry(0.13, 0.22, 0.13)), cartonMat);
        body.position.y = -0.03;
        const stripe = registerMesh(trackGeo(new THREE.BoxGeometry(0.134, 0.075, 0.134)), stripeMat);
        stripe.position.y = -0.02;
        const roof = registerMesh(trackGeo(new THREE.ConeGeometry(0.092, 0.09, 4)), cartonMat);
        roof.rotation.y = Math.PI / 4;
        roof.position.y = 0.125;
        return { mesh: g, halfExtents: new CANNON.Vec3(0.07, 0.15, 0.07), mass: 0.7, mats };
      }

      case 'cerealBox': {
        const boxMat = makeMat({ color: p.color, roughness: 0.72 });
        const badgeMat = makeMat({ color: p.accent ?? 0xd1432c, roughness: 0.6 });
        registerMesh(trackGeo(new THREE.BoxGeometry(0.24, 0.34, 0.09)), boxMat);
        const badge = registerMesh(trackGeo(new THREE.CircleGeometry(0.068, 14)), badgeMat);
        badge.position.set(0, 0.04, 0.048);
        const badgeBack = registerMesh(trackGeo(new THREE.CircleGeometry(0.068, 14)), badgeMat);
        badgeBack.position.set(0, 0.04, -0.048);
        badgeBack.rotation.y = Math.PI;
        return { mesh: g, halfExtents: new CANNON.Vec3(0.125, 0.17, 0.055), mass: 0.55, mats };
      }

      case 'paintCan': {
        const metalMat = makeMat({ color: 0xd0d6dc, roughness: 0.24, metalness: 0.8 });
        const labelMat = makeMat({ color: p.color, roughness: 0.45 });
        registerMesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 14)), metalMat);
        const band = registerMesh(trackGeo(new THREE.CylinderGeometry(0.113, 0.113, 0.14, 14)), labelMat);
        band.position.y = 0;
        const topPaint = registerMesh(trackGeo(new THREE.CylinderGeometry(0.098, 0.098, 0.015, 12)), labelMat);
        topPaint.position.y = 0.11;
        return { mesh: g, halfExtents: new CANNON.Vec3(0.115, 0.115, 0.115), mass: 1.25, mats };
      }

      case 'fishbowl': {
        const glassMat = makeMat({
          color: p.color,
          roughness: 0.08,
          metalness: 0.08,
          transparent: true,
          opacity: 0.65,
        });
        const gravelMat = makeMat({ color: 0xd6b782, roughness: 0.92 });
        const fishMat = makeMat({ color: 0xff7b29, roughness: 0.3 });
        registerMesh(trackGeo(new THREE.SphereGeometry(0.19, 14, 12)), glassMat);
        const gravel = registerMesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.1, 0.05, 12)), gravelMat);
        gravel.position.y = -0.14;
        const fish = registerMesh(trackGeo(new THREE.SphereGeometry(0.042, 8, 8)), fishMat);
        fish.scale.set(1.5, 0.85, 0.65);
        fish.position.set(0.03, 0.01, 0.02);
        return { mesh: g, halfExtents: new CANNON.Vec3(0.185, 0.185, 0.185), mass: 1.4, mats };
      }

      case 'toaster': {
        const chromeMat = makeMat({ color: p.color, roughness: 0.2, metalness: 0.86 });
        const slotMat = makeMat({ color: 0x1a1a1c, roughness: 0.7 });
        const toastMat = makeMat({ color: 0xc98b44, roughness: 0.88 });
        registerMesh(trackGeo(new THREE.BoxGeometry(0.3, 0.2, 0.19)), chromeMat);
        [-0.04, 0.04].forEach((sz) => {
          const slot = registerMesh(trackGeo(new THREE.BoxGeometry(0.22, 0.015, 0.025)), slotMat);
          slot.position.set(0, 0.102, sz);
          const toast = registerMesh(trackGeo(new THREE.BoxGeometry(0.16, 0.09, 0.018)), toastMat);
          toast.position.set(0, 0.125, sz);
        });
        return { mesh: g, halfExtents: new CANNON.Vec3(0.16, 0.11, 0.1), mass: 1.4, mats };
      }

      case 'trophy': {
        const goldMat = makeMat({ color: p.color, roughness: 0.18, metalness: 0.88 });
        const plinthMat = makeMat({ color: 0x3b2618, roughness: 0.55 });
        const plinth = registerMesh(trackGeo(new THREE.BoxGeometry(0.15, 0.08, 0.15)), plinthMat);
        plinth.position.y = -0.15;
        const stem = registerMesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.045, 0.1, 10)), goldMat);
        stem.position.y = -0.06;
        const cup = registerMesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.045, 0.17, 12)), goldMat);
        cup.position.y = 0.07;
        return { mesh: g, halfExtents: new CANNON.Vec3(0.11, 0.19, 0.11), mass: 1.0, mats };
      }

      case 'pictureFrame': {
        const woodMat = makeMat({ color: p.color, roughness: 0.5 });
        const photoMat = makeMat({ color: 0xf4e8d2, roughness: 0.78 });
        const accentMat = makeMat({ color: 0x3b7874, roughness: 0.72 });
        registerMesh(trackGeo(new THREE.BoxGeometry(0.26, 0.32, 0.04)), woodMat);
        const photo = registerMesh(trackGeo(new THREE.BoxGeometry(0.2, 0.25, 0.048)), photoMat);
        photo.position.z = 0.002;
        const dot = registerMesh(trackGeo(new THREE.CircleGeometry(0.055, 12)), accentMat);
        dot.position.set(0, 0.02, -0.028);
        dot.rotation.y = Math.PI;
        return { mesh: g, halfExtents: new CANNON.Vec3(0.13, 0.16, 0.045), mass: 0.6, mats };
      }

      case 'teapot': {
        const potMat = makeMat({ color: p.color, roughness: 0.2, metalness: 0.05 });
        const lidMat = makeMat({ color: p.accent ?? 0x3b7a75, roughness: 0.25 });
        registerMesh(trackGeo(new THREE.SphereGeometry(0.125, 12, 10)), potMat);
        const lid = registerMesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.075, 0.035, 10)), lidMat);
        lid.position.y = 0.12;
        const spout = registerMesh(trackGeo(new THREE.CylinderGeometry(0.016, 0.028, 0.13, 8)), potMat);
        spout.position.set(-0.13, 0.03, 0);
        spout.rotation.z = 0.85;
        const handle = registerMesh(
          trackGeo(new THREE.TorusGeometry(0.068, 0.015, 6, 12, Math.PI)),
          lidMat,
        );
        handle.position.set(0.11, 0.01, 0);
        handle.rotation.z = -Math.PI / 2;
        return { mesh: g, halfExtents: new CANNON.Vec3(0.15, 0.13, 0.13), mass: 0.9, mats };
      }
    }
  };

  for (const p of PROP_PLACEMENTS) {
    const asset = buildPropAsset(p);
    const spawnY = p.y + asset.halfExtents.y + 0.004;
    const spawnPos = new CANNON.Vec3(p.x, spawnY, p.z);
    const spawnQuat = new CANNON.Quaternion();

    const body = new CANNON.Body({
      mass: asset.mass,
      material: propPhysMat,
      shape: new CANNON.Box(asset.halfExtents),
      position: spawnPos.clone(),
      linearDamping: 0.14,
      angularDamping: 0.22,
      allowSleep: true,
      sleepSpeedLimit: 0.14,
      sleepTimeLimit: 0.45,
    });
    world.addBody(body);

    asset.mesh.position.set(spawnPos.x, spawnPos.y, spawnPos.z);
    propGroup.add(asset.mesh);

    const meta: PropBlueprintMeta = {
      id: p.id,
      name: p.name,
      room: p.room,
      category: inferCategory(p.visual),
      points: p.points,
      breakSpeed: p.breakSpeed,
      canShatter: p.canShatter,
      canSpill: p.canSpill,
      spillColor: p.spillColor,
      initialElevation: p.y,
    };

    roomTotals[p.room] += 1;

    props.push({
      meta,
      status: { broken: false, spilled: false, knocked: false },
      mesh: asset.mesh,
      body,
      spawnPos,
      spawnQuat,
      shardColor: p.color === 0xffffff ? (p.accent ?? 0x4574ab) : p.color,
      flashTimer: 0,
      materials: asset.mats,
    });
  }

  // === POOLED 3D SHARD RING BUFFER (Zero GC in render loop!) ===
  const SHARD_POOL_SIZE = 120;
  const shardGeo = trackGeo(new THREE.TetrahedronGeometry(0.068, 0));
  const shards: ShardParticle[] = [];
  let shardCursor = 0;

  for (let i = 0; i < SHARD_POOL_SIZE; i++) {
    const mat = makeMat({ color: 0xffffff, roughness: 0.3, metalness: 0.08 });
    const mesh = new THREE.Mesh(shardGeo, mat);
    mesh.visible = false;
    mesh.castShadow = false;
    effectsGroup.add(mesh);
    shards.push({
      mesh,
      vel: new THREE.Vector3(),
      angVel: new THREE.Vector3(),
      life: 0,
      maxLife: 2.2,
      active: false,
    });
  }

  const spawnShatterBurst: PropSystem['spawnShatterBurst'] = (pos, colorHex, count, forceBias) => {
    for (let i = 0; i < count; i++) {
      const s = shards[shardCursor];
      shardCursor = (shardCursor + 1) % SHARD_POOL_SIZE;
      s.active = true;
      s.life = 0;
      s.maxLife = 2.6 + Math.random() * 1.4;
      s.mesh.visible = true;
      s.mesh.position.set(
        pos.x + (Math.random() - 0.5) * 0.22,
        Math.max(0.08, pos.y + (Math.random() - 0.5) * 0.2),
        pos.z + (Math.random() - 0.5) * 0.22,
      );
      const sc = 0.65 + Math.random() * 0.85;
      s.mesh.scale.set(sc * 1.2, sc * 0.65, sc);
      (s.mesh.material as THREE.MeshStandardMaterial).color.setHex(colorHex);

      const angle = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 3.4;
      s.vel.set(
        Math.cos(angle) * spd + (forceBias?.x ?? 0) * 0.35,
        1.8 + Math.random() * 3.2,
        Math.sin(angle) * spd + (forceBias?.z ?? 0) * 0.35,
      );
      s.angVel.set(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 14,
      );
    }
  };

  // === SPILL PUDDLE DECALS (Offset Y to avoid Z-fighting) ===
  const puddleGeo = trackGeo(new THREE.PlaneGeometry(1, 1));
  puddleGeo.rotateX(-Math.PI / 2);
  const spills: SpillDecal[] = [];

  const spawnSpillPuddle: PropSystem['spawnSpillPuddle'] = (x, y, z, colorHex, radius = 0.72) => {
    const mat = makeMat({
      color: colorHex,
      map: textures.spillPuddleMap,
      transparent: true,
      opacity: 0.88,
      roughness: 0.14,
      metalness: 0.08,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const mesh = new THREE.Mesh(puddleGeo, mat);
    mesh.position.set(x, y + 0.026 + (spills.length % 7) * 0.001, z);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    mesh.scale.setScalar(0.15);
    mesh.renderOrder = 3;
    effectsGroup.add(mesh);
    spills.push({
      mesh,
      targetScale: radius * (1.7 + Math.random() * 0.45),
      currentScale: 0.15,
    });
  };

  const updateEffects: PropSystem['updateEffects'] = (dt) => {
    for (let i = 0; i < shards.length; i++) {
      const s = shards[i];
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        s.mesh.visible = false;
        continue;
      }
      s.vel.y -= 13.5 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.rotation.x += s.angVel.x * dt;
      s.mesh.rotation.y += s.angVel.y * dt;
      s.mesh.rotation.z += s.angVel.z * dt;
      if (s.mesh.position.y < 0.04) {
        s.mesh.position.y = 0.04;
        s.vel.y = Math.abs(s.vel.y) * 0.35;
        s.vel.x *= 0.72;
        s.vel.z *= 0.72;
        s.angVel.multiplyScalar(0.7);
      }
    }

    for (let i = 0; i < spills.length; i++) {
      const sp = spills[i];
      if (sp.currentScale < sp.targetScale) {
        sp.currentScale = THREE.MathUtils.damp(sp.currentScale, sp.targetScale, 6.5, dt);
        sp.mesh.scale.setScalar(sp.currentScale);
      }
    }
  };

  const resetAllProps = () => {
    for (const p of props) {
      p.status.broken = false;
      p.status.spilled = false;
      p.status.knocked = false;
      p.flashTimer = 0;
      p.mesh.visible = true;
      p.mesh.scale.setScalar(1);
      p.body.collisionResponse = true;
      p.body.type = CANNON.Body.DYNAMIC;
      p.body.mass = p.body.mass || 1;
      p.body.position.copy(p.spawnPos);
      p.body.quaternion.copy(p.spawnQuat);
      p.body.velocity.set(0, 0, 0);
      p.body.angularVelocity.set(0, 0, 0);
      p.body.sleep();
      p.mesh.position.set(p.spawnPos.x, p.spawnPos.y, p.spawnPos.z);
      p.mesh.quaternion.set(p.spawnQuat.x, p.spawnQuat.y, p.spawnQuat.z, p.spawnQuat.w);
      p.materials.forEach((m) => m.emissive.setHex(0x000000));
    }
    for (const s of shards) {
      s.active = false;
      s.mesh.visible = false;
    }
    for (const sp of spills) {
      effectsGroup.remove(sp.mesh);
    }
    spills.length = 0;
  };

  return {
    props,
    roomTotals,
    spawnShatterBurst,
    spawnSpillPuddle,
    updateEffects,
    resetAllProps,
    dispose: () => {
      scene.remove(propGroup);
      scene.remove(effectsGroup);
      props.forEach((p) => world.removeBody(p.body));
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
