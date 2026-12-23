import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import type { ProceduralTexturePack } from './textures';

export interface HouseBuildResult {
  group: THREE.Group;
  wallMeshes: THREE.Object3D[];
  staticBodies: CANNON.Body[];
  surfaceHeights: Array<{
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    y: number;
  }>;
  dispose: () => void;
}

export const HOUSE_HALF_W = 8.0;
export const HOUSE_HALF_D = 6.5;
export const WALL_HEIGHT = 3.6;

export function buildHouseEnvironment(
  scene: THREE.Scene,
  world: CANNON.World,
  textures: ProceduralTexturePack,
  staticPhysMat: CANNON.Material,
): HouseBuildResult {
  const group = new THREE.Group();
  const wallMeshes: THREE.Object3D[] = [];
  const staticBodies: CANNON.Body[] = [];
  const surfaceHeights: HouseBuildResult['surfaceHeights'] = [];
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

  // Shared materials with distinct roughness / metalness
  const woodFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.woodFloorMap,
      bumpMap: textures.woodFloorBump,
      bumpScale: 0.015,
      roughness: 0.56,
      metalness: 0.04,
    }),
  );
  const kitchenTileMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.kitchenTileMap,
      bumpMap: textures.kitchenTileBump,
      bumpScale: 0.02,
      roughness: 0.42,
      metalness: 0.06,
    }),
  );
  const rugMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.rugMap,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4ece0,
      bumpMap: textures.plasterBump,
      bumpScale: 0.008,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );
  const accentWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbe5df,
      bumpMap: textures.plasterBump,
      bumpScale: 0.008,
      roughness: 0.86,
      metalness: 0.0,
    }),
  );
  const trimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfaf7f2, roughness: 0.55, metalness: 0.02 }),
  );
  const walnutMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.furnitureWoodMap,
      roughness: 0.44,
      metalness: 0.05,
    }),
  );
  const oakLightMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd9b382, roughness: 0.52, metalness: 0.03 }),
  );
  const cabinetMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x3b5e58, roughness: 0.48, metalness: 0.08 }),
  );
  const counterTopMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf2ece1, roughness: 0.25, metalness: 0.06 }),
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xcfd6dc, roughness: 0.24, metalness: 0.82 }),
  );
  const sofaMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x4b7468, roughness: 0.9, metalness: 0.0 }),
  );
  const pillowRustMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd1683e, roughness: 0.88, metalness: 0.0 }),
  );
  const pillowOchreMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdfa244, roughness: 0.88, metalness: 0.0 }),
  );
  const catTreeCarpetMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd9cbb6, roughness: 0.95, metalness: 0.0 }),
  );
  const sisalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc29e67, roughness: 0.92, metalness: 0.0 }),
  );
  const brassMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd8a848, roughness: 0.24, metalness: 0.86 }),
  );
  const darkMetalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2b2928, roughness: 0.38, metalness: 0.62 }),
  );
  const windowGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9f0ff,
      emissive: 0xffe8c2,
      emissiveIntensity: 0.65,
      roughness: 0.12,
      metalness: 0.05,
    }),
  );

  const addStaticBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material | null,
    opts?: {
      isWall?: boolean;
      recordSurface?: boolean;
      castShadow?: boolean;
      receiveShadow?: boolean;
    },
  ): THREE.Mesh | null => {
    const body = new CANNON.Body({
      mass: 0,
      material: staticPhysMat,
      shape: new CANNON.Box(new CANNON.Vec3(w / 2, h / 2, d / 2)),
      position: new CANNON.Vec3(x, y, z),
    });
    world.addBody(body);
    staticBodies.push(body);

    if (opts?.recordSurface) {
      surfaceHeights.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        y: y + h / 2,
      });
    }

    if (!mat) return null;
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = opts?.castShadow ?? true;
    mesh.receiveShadow = opts?.receiveShadow ?? true;
    group.add(mesh);
    if (opts?.isWall) wallMeshes.push(mesh);
    return mesh;
  };

  // === FLOORS ===
  // Main physics ground plane (solid box beneath y=0 so nothing tunnels)
  addStaticBox(HOUSE_HALF_W * 2 + 1, 0.5, HOUSE_HALF_D * 2 + 1, 0, -0.25, 0, null);

  // Visual hardwood floor across entire house
  const mainFloor = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(HOUSE_HALF_W * 2, HOUSE_HALF_D * 2)),
    woodFloorMat,
  );
  mainFloor.rotation.x = -Math.PI / 2;
  mainFloor.position.set(0, 0, 0);
  mainFloor.receiveShadow = true;
  group.add(mainFloor);

  // Kitchen tile zone (offset Y = 0.012 to prevent Z-fighting)
  const kitchenTile = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(6.8, 6.6)), kitchenTileMat);
  kitchenTile.rotation.x = -Math.PI / 2;
  kitchenTile.position.set(4.6, 0.012, -3.2);
  kitchenTile.receiveShadow = true;
  group.add(kitchenTile);

  // Living Room woven rug (offset Y = 0.022)
  const rug = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 0.018, 3.6)), rugMat);
  rug.position.set(-3.3, 0.018, 2.5);
  rug.receiveShadow = true;
  group.add(rug);

  // === PERIMETER WALLS (with sunlit windows & baseboards) ===
  const wallT = 0.3;
  // North wall (Z = -6.5)
  addStaticBox(HOUSE_HALF_W * 2 + wallT, WALL_HEIGHT, wallT, 0, WALL_HEIGHT / 2, -HOUSE_HALF_D, wallMat, {
    isWall: true,
    castShadow: false,
  });
  // South wall (Z = +6.5)
  addStaticBox(HOUSE_HALF_W * 2 + wallT, WALL_HEIGHT, wallT, 0, WALL_HEIGHT / 2, HOUSE_HALF_D, wallMat, {
    isWall: true,
    castShadow: false,
  });
  // West wall (X = -8.0)
  addStaticBox(wallT, WALL_HEIGHT, HOUSE_HALF_D * 2, -HOUSE_HALF_W, WALL_HEIGHT / 2, 0, accentWallMat, {
    isWall: true,
    castShadow: false,
  });
  // East wall (X = +8.0)
  addStaticBox(wallT, WALL_HEIGHT, HOUSE_HALF_D * 2, HOUSE_HALF_W, WALL_HEIGHT / 2, 0, wallMat, {
    isWall: true,
    castShadow: false,
  });
  // Invisible ceiling confinement cap so even wild physics stays inside the house
  addStaticBox(HOUSE_HALF_W * 2, 0.3, HOUSE_HALF_D * 2, 0, 5.2, 0, null);

  // Baseboards along perimeter
  const addBaseboard = (w: number, d: number, x: number, z: number) => {
    const bb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.14, d)), trimMat);
    bb.position.set(x, 0.07, z);
    bb.receiveShadow = true;
    group.add(bb);
  };
  addBaseboard(HOUSE_HALF_W * 2 - 0.3, 0.05, 0, -HOUSE_HALF_D + 0.17);
  addBaseboard(HOUSE_HALF_W * 2 - 0.3, 0.05, 0, HOUSE_HALF_D - 0.17);
  addBaseboard(0.05, HOUSE_HALF_D * 2 - 0.3, -HOUSE_HALF_W + 0.17, 0);
  addBaseboard(0.05, HOUSE_HALF_D * 2 - 0.3, HOUSE_HALF_W - 0.17, 0);

  // Sunlit architectural picture windows (West & North walls)
  const addWindow = (x: number, y: number, z: number, rotY: number, w: number, h: number) => {
    const winGroup = new THREE.Group();
    winGroup.position.set(x, y, z);
    winGroup.rotation.y = rotY;

    const frameOuter = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.18, h + 0.18, 0.08)), trimMat);
    winGroup.add(frameOuter);

    const glass = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), windowGlowMat);
    glass.position.z = 0.045;
    winGroup.add(glass);

    // Mullion bars
    const mullionV = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, h, 0.09)), trimMat);
    const mullionH = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.06, 0.09)), trimMat);
    winGroup.add(mullionV, mullionH);

    // Sill
    const sill = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w + 0.28, 0.07, 0.22)), trimMat);
    sill.position.set(0, -h / 2 - 0.07, 0.07);
    winGroup.add(sill);

    group.add(winGroup);
  };
  addWindow(-7.83, 2.0, 2.2, Math.PI / 2, 2.8, 1.8);
  addWindow(-7.83, 2.0, -3.4, Math.PI / 2, 2.4, 1.7);
  addWindow(-2.8, 2.0, -6.33, 0, 2.8, 1.7);
  addWindow(4.6, 2.0, -6.33, 0, 2.6, 1.5);

  // Interior architectural partition between Study & Living Room (wide 3.8m archway)
  addStaticBox(2.6, 2.8, 0.24, -6.55, 1.4, -0.9, wallMat, { isWall: true });
  // Low divider peninsula between Kitchen & Living/Dining
  addStaticBox(0.24, 2.8, 2.2, 1.2, 1.4, -5.25, wallMat, { isWall: true });

  // Framed wall art for cozy character
  const addWallArt = (x: number, y: number, z: number, rotY: number, bgHex: number, accentHex: number) => {
    const art = new THREE.Group();
    art.position.set(x, y, z);
    art.rotation.y = rotY;
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 0.85, 0.05)), walnutMat);
    const canvas = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(1.0, 0.7, 0.06)),
      trackMat(new THREE.MeshStandardMaterial({ color: bgHex, roughness: 0.78 })),
    );
    const motif = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(0.22, 18)),
      trackMat(new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.72 })),
    );
    motif.position.set(-0.12, 0.02, 0.036);
    art.add(frame, canvas, motif);
    group.add(art);
  };
  addWallArt(7.82, 2.05, 3.2, -Math.PI / 2, 0xf6eedf, 0xd1683e);
  addWallArt(-2.8, 2.05, 6.32, Math.PI, 0xebece6, 0x3b655c);
  addWallArt(-6.5, 2.0, -0.74, 0, 0xf4e8d2, 0xd8a23f);

  // =========================================================================
  // ROOM 1: LIVING ROOM FURNITURE (Jumpable, composite multi-part builds)
  // =========================================================================

  // Mid-Century Sofa (against west-south side facing coffee table)
  const buildSofa = (x: number, z: number) => {
    // Physics seat & backrest
    addStaticBox(1.05, 0.44, 2.9, x, 0.22, z, null, { recordSurface: true });
    addStaticBox(0.28, 0.82, 2.9, x - 0.42, 0.41, z, null, { recordSurface: true });
    addStaticBox(1.05, 0.62, 0.24, x, 0.31, z - 1.35, null, { recordSurface: true });
    addStaticBox(1.05, 0.62, 0.24, x, 0.31, z + 1.35, null, { recordSurface: true });

    const s = new THREE.Group();
    s.position.set(x, 0, z);
    // Tapered walnut legs
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.02, 0.16, 8));
    [
      [-0.4, -1.25],
      [0.4, -1.25],
      [-0.4, 1.25],
      [0.4, 1.25],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, walnutMat);
      leg.position.set(lx, 0.08, lz);
      leg.castShadow = true;
      s.add(leg);
    });
    // Base frame
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.02, 0.16, 2.86)), walnutMat);
    base.position.set(0, 0.2, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    s.add(base);
    // 3 plush seat cushions
    for (let i = -1; i <= 1; i++) {
      const cush = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.17, 0.82)), sofaMat);
      cush.position.set(0.07, 0.365, i * 0.86);
      cush.castShadow = true;
      cush.receiveShadow = true;
      s.add(cush);
    }
    // Backrest & arms
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.62, 2.86)), sofaMat);
    back.position.set(-0.39, 0.52, 0);
    back.castShadow = true;
    s.add(back);
    [-1.33, 1.33].forEach((az) => {
      const arm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.02, 0.44, 0.22)), sofaMat);
      arm.position.set(0, 0.42, az);
      arm.castShadow = true;
      s.add(arm);
    });
    // Decorative throw pillows
    const p1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.34, 0.38)), pillowRustMat);
    p1.position.set(-0.18, 0.56, -0.95);
    p1.rotation.z = -0.25;
    p1.rotation.y = 0.2;
    const p2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.34, 0.38)), pillowOchreMat);
    p2.position.set(-0.18, 0.56, 0.92);
    p2.rotation.z = -0.22;
    p2.rotation.y = -0.25;
    s.add(p1, p2);
    group.add(s);
  };
  buildSofa(-6.15, 2.5);

  // Walnut Coffee Table (centered on rug, right in front of cat spawn!)
  const buildTable = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    topMat: THREE.Material,
    legMat: THREE.Material,
  ) => {
    const topT = 0.08;
    addStaticBox(w, topT, d, x, h - topT / 2, z, topMat, { recordSurface: true });
    const legH = h - topT;
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.026, legH, 8));
    [
      [-w / 2 + 0.14, -d / 2 + 0.14],
      [w / 2 - 0.14, -d / 2 + 0.14],
      [-w / 2 + 0.14, d / 2 - 0.14],
      [w / 2 - 0.14, d / 2 - 0.14],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, legMat);
      leg.position.set(x + lx, legH / 2, z + lz);
      leg.castShadow = true;
      group.add(leg);
    });
  };
  buildTable(-3.2, 2.35, 1.35, 2.05, 0.48, walnutMat, walnutMat);

  // Low Media Console (South Living Room Wall)
  addStaticBox(3.4, 0.58, 0.72, -3.1, 0.29, 5.82, walnutMat, { recordSurface: true });
  // Brass cabinet handles on console
  [-1.0, 0, 1.0].forEach((hx) => {
    const handle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.025, 0.04)), brassMat);
    handle.position.set(-3.1 + hx, 0.36, 5.44);
    group.add(handle);
  });

  // Multi-Tier Cat Tree / Parkour Tower (West Living Room corner near window!)
  const buildCatTree = (x: number, z: number) => {
    // Tier 1 base
    addStaticBox(1.1, 0.1, 1.1, x, 0.05, z, catTreeCarpetMat, { recordSurface: true });
    // Sisal scratching post 1 -> Tier 2 (y=0.72)
    const post1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 0.64, 10)), sisalMat);
    post1.position.set(x - 0.25, 0.4, z - 0.2);
    post1.castShadow = true;
    group.add(post1);
    addStaticBox(0.75, 0.08, 0.75, x - 0.22, 0.72, z - 0.18, catTreeCarpetMat, { recordSurface: true });
    // Sisal post 2 -> Tier 3 perch (y=1.38)
    const post2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.075, 0.075, 1.3, 10)), sisalMat);
    post2.position.set(x + 0.22, 0.72, z + 0.2);
    post2.castShadow = true;
    group.add(post2);
    addStaticBox(0.68, 0.09, 0.68, x + 0.22, 1.38, z + 0.2, catTreeCarpetMat, { recordSurface: true });
  };
  buildCatTree(-6.85, 5.2);

  // =========================================================================
  // ROOM 2: KITCHEN (Countertops, Island, Barstools, Upper Shelves)
  // =========================================================================

  // Back Kitchen Counter (North Wall)
  addStaticBox(5.8, 0.84, 0.9, 4.7, 0.42, -5.75, cabinetMat);
  addStaticBox(5.9, 0.08, 0.98, 4.7, 0.88, -5.75, counterTopMat, { recordSurface: true });

  // East Kitchen Counter (East Wall)
  addStaticBox(0.9, 0.84, 4.2, 7.25, 0.42, -3.2, cabinetMat);
  addStaticBox(0.98, 0.08, 4.3, 7.25, 0.88, -3.2, counterTopMat, { recordSurface: true });

  // Stainless Steel Refrigerator (North-East corner)
  addStaticBox(1.15, 2.15, 1.0, 2.25, 1.075, -5.65, steelMat, { recordSurface: true });
  const fridgeSeam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.16, 0.025, 0.02)), darkMetalMat);
  fridgeSeam.position.set(2.25, 1.38, -5.14);
  const fridgeHandle1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.035, 0.48, 0.05)), darkMetalMat);
  fridgeHandle1.position.set(2.68, 1.68, -5.12);
  const fridgeHandle2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.035, 0.42, 0.05)), darkMetalMat);
  fridgeHandle2.position.set(2.68, 1.05, -5.12);
  group.add(fridgeSeam, fridgeHandle1, fridgeHandle2);

  // Stove burner detail on north counter
  const stoveTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.0, 0.02, 0.72)), darkMetalMat);
  stoveTop.position.set(4.5, 0.93, -5.75);
  group.add(stoveTop);

  // Upper floating oak shelf above east counter (high cat challenge!)
  addStaticBox(0.42, 0.07, 2.8, 7.55, 1.72, -3.2, oakLightMat, { recordSurface: true });

  // Central Kitchen Island (y = 0.92)
  addStaticBox(2.55, 0.84, 1.25, 4.35, 0.42, -2.95, cabinetMat);
  addStaticBox(2.75, 0.08, 1.42, 4.35, 0.88, -2.95, oakLightMat, { recordSurface: true });

  // Two Barstools tucked near island (easy jump steps onto the island!)
  const buildStool = (x: number, z: number, h = 0.56) => {
    addStaticBox(0.46, 0.07, 0.46, x, h - 0.035, z, oakLightMat, { recordSurface: true });
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.018, h - 0.06, 6));
    [
      [-0.16, -0.16],
      [0.16, -0.16],
      [-0.16, 0.16],
      [0.16, 0.16],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, darkMetalMat);
      leg.position.set(x + lx, (h - 0.06) / 2, z + lz);
      leg.castShadow = true;
      group.add(leg);
    });
  };
  buildStool(3.75, -1.88, 0.54);
  buildStool(4.95, -1.88, 0.54);

  // =========================================================================
  // ROOM 3: DINING AREA (Dining Table, 4 Chairs, East Sideboard)
  // =========================================================================
  buildTable(4.35, 3.05, 2.55, 1.45, 0.78, walnutMat, walnutMat);

  // 4 Dining Chairs (perfect stepping stones for the cat to leap onto the dining table)
  const buildChair = (x: number, z: number, rotY: number) => {
    addStaticBox(0.54, 0.07, 0.54, x, 0.46, z, oakLightMat, { recordSurface: true });
    const chairGroup = new THREE.Group();
    chairGroup.position.set(x, 0, z);
    chairGroup.rotation.y = rotY;
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.018, 0.44, 6));
    [
      [-0.2, -0.2],
      [0.2, -0.2],
      [-0.2, 0.2],
      [0.2, 0.2],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, walnutMat);
      leg.position.set(lx, 0.22, lz);
      leg.castShadow = true;
      chairGroup.add(leg);
    });
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 0.42, 0.06)), walnutMat);
    back.position.set(0, 0.68, -0.24);
    back.castShadow = true;
    chairGroup.add(back);
    group.add(chairGroup);
  };
  buildChair(3.7, 2.02, 0);
  buildChair(5.0, 2.02, 0);
  buildChair(3.7, 4.08, Math.PI);
  buildChair(5.0, 4.08, Math.PI);

  // East Sideboard Credenza (holds Fishbowl & Ceramic Vase)
  addStaticBox(0.76, 0.84, 2.6, 7.32, 0.42, 3.1, walnutMat, { recordSurface: true });

  // =========================================================================
  // ROOM 4: HOME STUDY / OFFICE (Writing Desk, Office Chair, Tiered Bookshelf)
  // =========================================================================
  buildTable(-5.15, -4.6, 2.15, 1.05, 0.78, oakLightMat, darkMetalMat);
  buildStool(-5.15, -3.55, 0.48);

  // Stepped Bookshelf along North Wall of Study (jumpable tiers!)
  addStaticBox(2.4, 0.08, 0.56, -1.65, 0.52, -5.92, walnutMat, { recordSurface: true });
  addStaticBox(2.4, 0.08, 0.56, -1.65, 1.12, -5.92, walnutMat, { recordSurface: true });
  addStaticBox(2.4, 0.08, 0.56, -1.65, 1.72, -5.92, walnutMat, { recordSurface: true });
  // Bookshelf side uprights & back
  addStaticBox(0.08, 1.85, 0.56, -2.85, 0.925, -5.92, walnutMat);
  addStaticBox(0.08, 1.85, 0.56, -0.45, 0.925, -5.92, walnutMat);
  const shelfBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.42, 1.84, 0.04)), walnutMat);
  shelfBack.position.set(-1.65, 0.92, -6.18);
  group.add(shelfBack);

  // Small ottoman step stool next to bookshelf so cat can scale all tiers
  addStaticBox(0.65, 0.34, 0.55, -2.9, 0.17, -5.1, pillowRustMat, { recordSurface: true });

  scene.add(group);

  return {
    group,
    wallMeshes,
    staticBodies,
    surfaceHeights,
    dispose: () => {
      scene.remove(group);
      staticBodies.forEach((b) => world.removeBody(b));
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
