import * as THREE from 'three';

export interface CatVisualRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  legs: {
    fl: THREE.Group;
    fr: THREE.Group;
    bl: THREE.Group;
    br: THREE.Group;
  };
  tailSegments: THREE.Group[];
  shadowMesh: THREE.Mesh;
  updateAnimation: (params: {
    dt: number;
    time: number;
    speed: number;
    grounded: boolean;
    verticalVel: number;
    swipeProgress: number;
    dashActive: boolean;
    ragdoll: boolean;
    squashX: number;
    squashY: number;
    floorY: number;
  }) => void;
  dispose: () => void;
}

export function createCatVisualRig(contactShadowMap: THREE.Texture): CatVisualRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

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

  // Ginger tabby palette with varied roughness/metalness across parts
  const gingerMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe38236, roughness: 0.78, metalness: 0.02 }),
  );
  const darkStripeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb0531c, roughness: 0.82, metalness: 0.02 }),
  );
  const creamMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf7e7cf, roughness: 0.84, metalness: 0.0 }),
  );
  const pinkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe88e96, roughness: 0.52, metalness: 0.0 }),
  );
  const eyeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x5ab84c, roughness: 0.14, metalness: 0.1 }),
  );
  const pupilMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.12, metalness: 0.05 }),
  );
  const collarMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1d7874, roughness: 0.42, metalness: 0.12 }),
  );
  const bellMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf0be43, roughness: 0.2, metalness: 0.88 }),
  );
  const whiskerMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfbf5eb, roughness: 0.5, metalness: 0.0 }),
  );

  const makeMesh = (geo: THREE.BufferGeometry, mat: THREE.Material, castShadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = castShadow;
    m.receiveShadow = true;
    return m;
  };

  // 1. Primary Silhouette: Sculpted Torso (capsule-like rounded body)
  const torsoGeo = trackGeo(new THREE.CapsuleGeometry(0.165, 0.34, 8, 14));
  torsoGeo.rotateX(Math.PI / 2);
  const torso = makeMesh(torsoGeo, gingerMat);
  torso.position.set(0, 0.27, 0);
  bodyPivot.add(torso);

  // Cream belly & fluffy chest ruff
  const chestGeo = trackGeo(new THREE.SphereGeometry(0.145, 12, 10));
  const chest = makeMesh(chestGeo, creamMat);
  chest.scale.set(0.95, 0.95, 1.05);
  chest.position.set(0, 0.25, 0.19);
  bodyPivot.add(chest);

  // Tabby dorsal saddle stripes
  const stripeGeo = trackGeo(new THREE.TorusGeometry(0.158, 0.022, 6, 14, Math.PI * 0.9));
  for (let i = -1; i <= 1; i++) {
    const stripe = makeMesh(stripeGeo, darkStripeMat, false);
    stripe.position.set(0, 0.285, i * 0.11);
    stripe.rotation.z = Math.PI * 0.05;
    bodyPivot.add(stripe);
  }

  // Collar + Golden Bell
  const collarGeo = trackGeo(new THREE.TorusGeometry(0.125, 0.022, 8, 16));
  const collar = makeMesh(collarGeo, collarMat);
  collar.position.set(0, 0.34, 0.24);
  collar.rotation.x = Math.PI * 0.38;
  bodyPivot.add(collar);

  const bellGeo = trackGeo(new THREE.SphereGeometry(0.032, 10, 10));
  const bell = makeMesh(bellGeo, bellMat);
  bell.position.set(0, 0.255, 0.335);
  bodyPivot.add(bell);

  // 2. Secondary Read: Expressive Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.42, 0.29);
  bodyPivot.add(headGroup);

  const craniumGeo = trackGeo(new THREE.SphereGeometry(0.155, 14, 12));
  const cranium = makeMesh(craniumGeo, gingerMat);
  cranium.scale.set(1.06, 0.96, 1.0);
  headGroup.add(cranium);

  // Forehead tabby M-stripes
  const browGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.02, 0.08));
  [-0.04, 0, 0.04].forEach((bx) => {
    const brow = makeMesh(browGeo, darkStripeMat, false);
    brow.position.set(bx, 0.135, 0.06);
    headGroup.add(brow);
  });

  // Cream muzzle cheeks
  const cheekGeo = trackGeo(new THREE.SphereGeometry(0.052, 10, 8));
  const leftCheek = makeMesh(cheekGeo, creamMat, false);
  leftCheek.position.set(-0.042, -0.04, 0.125);
  const rightCheek = makeMesh(cheekGeo, creamMat, false);
  rightCheek.position.set(0.042, -0.04, 0.125);
  headGroup.add(leftCheek, rightCheek);

  // Pink nose
  const noseGeo = trackGeo(new THREE.ConeGeometry(0.024, 0.026, 4));
  noseGeo.rotateX(Math.PI);
  const nose = makeMesh(noseGeo, pinkMat, false);
  nose.position.set(0, -0.015, 0.162);
  headGroup.add(nose);

  // Alert eyes + vertical slit pupils
  const eyeGeo = trackGeo(new THREE.SphereGeometry(0.032, 10, 8));
  const pupilGeo = trackGeo(new THREE.BoxGeometry(0.012, 0.042, 0.015));
  [-0.062, 0.062].forEach((ex) => {
    const eye = makeMesh(eyeGeo, eyeMat, false);
    eye.position.set(ex, 0.03, 0.128);
    headGroup.add(eye);

    const pupil = makeMesh(pupilGeo, pupilMat, false);
    pupil.position.set(ex, 0.03, 0.154);
    headGroup.add(pupil);
  });

  // Triangular cat ears + pink inner ear
  const outerEarGeo = trackGeo(new THREE.ConeGeometry(0.062, 0.125, 4));
  const innerEarGeo = trackGeo(new THREE.ConeGeometry(0.036, 0.08, 4));
  [-1, 1].forEach((side) => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.09, 0.14, 0.01);
    ear.rotation.z = -side * 0.24;
    ear.rotation.y = side * 0.2;

    const outer = makeMesh(outerEarGeo, gingerMat);
    outer.rotation.y = Math.PI * 0.25;
    const inner = makeMesh(innerEarGeo, pinkMat, false);
    inner.position.set(0, -0.008, 0.022);
    inner.rotation.y = Math.PI * 0.25;

    ear.add(outer, inner);
    headGroup.add(ear);
  });

  // 3. Accent Detail: Whiskers
  const whiskerGeo = trackGeo(new THREE.CylinderGeometry(0.003, 0.002, 0.14, 4));
  whiskerGeo.rotateZ(Math.PI / 2);
  [-1, 1].forEach((side) => {
    [-0.025, 0, 0.025].forEach((wy, idx) => {
      const w = makeMesh(whiskerGeo, whiskerMat, false);
      w.position.set(side * 0.11, -0.035 + wy, 0.13);
      w.rotation.z = side * (idx - 1) * 0.14;
      w.rotation.y = -side * 0.22;
      headGroup.add(w);
    });
  });

  // 4. Four Articulated Legs with Cream Sock Paws
  const upperLegGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.034, 0.2, 8));
  const pawGeo = trackGeo(new THREE.SphereGeometry(0.045, 8, 8));

  const buildLeg = (x: number, z: number): THREE.Group => {
    const legGroup = new THREE.Group();
    legGroup.position.set(x, 0.21, z);

    const upper = makeMesh(upperLegGeo, gingerMat);
    upper.position.set(0, -0.09, 0);
    legGroup.add(upper);

    const paw = makeMesh(pawGeo, creamMat);
    paw.scale.set(1.0, 0.72, 1.25);
    paw.position.set(0, -0.185, 0.022);
    legGroup.add(paw);

    bodyPivot.add(legGroup);
    return legGroup;
  };

  const legs = {
    fl: buildLeg(-0.095, 0.17),
    fr: buildLeg(0.095, 0.17),
    bl: buildLeg(-0.095, -0.18),
    br: buildLeg(0.095, -0.18),
  };

  // 5. Articulated 4-Segment Tail
  const tailSegments: THREE.Group[] = [];
  const tailSegGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.033, 0.14, 7));
  let parentObj: THREE.Object3D = bodyPivot;
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Group();
    if (i === 0) {
      seg.position.set(0, 0.33, -0.27);
      seg.rotation.x = -0.55;
    } else {
      seg.position.set(0, 0.125, 0);
    }
    const mesh = makeMesh(tailSegGeo, i % 2 === 0 ? gingerMat : darkStripeMat);
    mesh.position.set(0, 0.065, 0);
    mesh.scale.setScalar(1 - i * 0.12);
    seg.add(mesh);
    parentObj.add(seg);
    tailSegments.push(seg);
    parentObj = seg;
  }

  // Contact shadow disc beneath the cat (detached in world Y updates)
  const shadowGeo = trackGeo(new THREE.CircleGeometry(0.42, 18));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.renderOrder = 2;

  let walkPhase = 0;

  const updateAnimation: CatVisualRig['updateAnimation'] = ({
    dt,
    time,
    speed,
    grounded,
    verticalVel,
    swipeProgress,
    dashActive,
    ragdoll,
    squashX,
    squashY,
    floorY,
  }) => {
    bodyPivot.scale.set(squashX, squashY, squashX);

    if (ragdoll) {
      // Floppy splay limbs during Goat-Simulator ragdoll mode, centered around torso
      bodyPivot.position.y = -0.24;
      legs.fl.rotation.x = -0.6 + Math.sin(time * 16) * 0.35;
      legs.fr.rotation.x = 0.5 + Math.cos(time * 16) * 0.35;
      legs.bl.rotation.x = 0.7 - Math.sin(time * 14) * 0.3;
      legs.br.rotation.x = -0.5 + Math.cos(time * 14) * 0.3;
      headGroup.rotation.z = Math.sin(time * 12) * 0.28;
      headGroup.rotation.x = 0.2;
    } else {
      // Distance-synced stride cycle
      if (grounded && speed > 0.18) {
        walkPhase += speed * dt * 4.4;
        const swing = Math.min(0.85, speed * 0.15);
        legs.fl.rotation.x = Math.sin(walkPhase) * swing;
        legs.br.rotation.x = Math.sin(walkPhase) * swing;
        legs.fr.rotation.x = Math.sin(walkPhase + Math.PI) * swing;
        legs.bl.rotation.x = Math.sin(walkPhase + Math.PI) * swing;
        bodyPivot.position.y = Math.abs(Math.sin(walkPhase)) * 0.032;
      } else if (!grounded) {
        // Mid-air cat pounce posture
        const pitch = THREE.MathUtils.clamp(-verticalVel * 0.075, -0.45, 0.45);
        bodyPivot.position.y = 0;
        legs.fl.rotation.x = -0.65 + pitch;
        legs.fr.rotation.x = -0.65 + pitch;
        legs.bl.rotation.x = 0.72 + pitch;
        legs.br.rotation.x = 0.72 + pitch;
      } else {
        // Idle breathing
        const settle = 1 - Math.exp(-12 * dt);
        legs.fl.rotation.x *= 1 - settle;
        legs.fr.rotation.x *= 1 - settle;
        legs.bl.rotation.x *= 1 - settle;
        legs.br.rotation.x *= 1 - settle;
        bodyPivot.position.y = Math.sin(time * 3.2) * 0.008;
      }

      // Expressive paw swipe smack!
      if (swipeProgress > 0) {
        const arc = Math.sin(swipeProgress * Math.PI);
        legs.fr.rotation.x = -1.65 * arc;
        legs.fr.rotation.z = -0.75 * Math.sin(swipeProgress * Math.PI * 1.4);
      } else {
        legs.fr.rotation.z = 0;
      }

      // Head alertness & zoomie lean
      headGroup.rotation.z = Math.sin(time * 2.1) * 0.05;
      headGroup.rotation.x = dashActive ? 0.25 : !grounded ? -0.14 : Math.sin(time * 1.7) * 0.04;
    }

    // Articulated swishing tail
    const tailFreq = dashActive ? 14 : speed > 0.5 ? 7.5 : 3.2;
    const tailAmp = dashActive ? 0.25 : 0.18;
    tailSegments.forEach((seg, idx) => {
      seg.rotation.z = Math.sin(time * tailFreq - idx * 0.75) * tailAmp * (1 + idx * 0.22);
      seg.rotation.x = idx === 0 ? (dashActive ? -1.1 : -0.52) : -0.12 - idx * 0.05;
    });

    // Position contact shadow smoothly on surface beneath cat
    const heightAbove = Math.max(0, root.position.y - floorY);
    shadowMesh.position.set(root.position.x, floorY + 0.02, root.position.z);
    const scale = THREE.MathUtils.clamp(1 - heightAbove * 0.16, 0.35, 1.05);
    shadowMesh.scale.setScalar(scale);
    shadowMat.opacity = THREE.MathUtils.clamp(0.44 - heightAbove * 0.1, 0.12, 0.44);
  };

  return {
    root,
    bodyPivot,
    headGroup,
    legs,
    tailSegments,
    shadowMesh,
    updateAnimation,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
