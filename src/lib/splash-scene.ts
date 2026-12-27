import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/**
 * The 3D scene behind the splash screen: a stylised shopper sprinting along a
 * street behind a trolley full of gadgets. Everything is built from primitives,
 * so there are no model files to download.
 *
 * The shopper runs on the spot facing +X while the street scrolls past.
 */

const SPEED = 5.2; // street units per second
const STRIDE = 10.5; // radians per second of the run cycle
const STREET_LENGTH = 32;
const TEXT_HEIGHT = 210; // pixels taken by the wordmark in SplashScreen

const HIP_HEIGHT = 1.02;
const THIGH = 0.46;
const SHIN = 0.46;
const LEAN = 0.2; // how far the torso tips into the run
const SHOULDER_HEIGHT = 0.6;
const UPPER_ARM = 0.27;
const FOREARM = 0.31; // elbow to palm

const CART_X = 1.28;
const HANDLE = { x: -0.7, y: 1.36 }; // relative to the trolley

const COLORS = {
  skin: 0x8d5a3c,
  hair: 0x1f1512,
  shirt: 0x2563eb,
  trousers: 0x1e293b,
  shoe: 0xf97316,
  sole: 0xffffff,
  metal: 0x94a3b8,
  handle: 0x10b981,
  device: 0x111827,
};

export interface SplashScene {
  dispose: () => void;
}

/** Throws if WebGL is unavailable; the caller decides what to show instead. */
export function createSplashScene(
  container: HTMLElement,
  { still = false }: { still?: boolean } = {}
): SplashScene {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.domElement.style.display = "block";
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);

  scene.add(new THREE.HemisphereLight(0xffffff, 0xc7d2fe, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.position.set(3, 7, 5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -4;
  sun.shadow.camera.right = 4;
  sun.shadow.camera.top = 4;
  sun.shadow.camera.bottom = -3;
  sun.shadow.normalBias = 0.03;
  scene.add(sun);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 30),
    new THREE.ShadowMaterial({ opacity: 0.18 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const runner = buildRunner();
  scene.add(runner.root);
  const cart = buildCart();
  cart.root.position.x = CART_X;
  scene.add(cart.root);
  const street = buildStreet();
  scene.add(street);

  const resize = () => {
    const width = container.clientWidth || 1;
    const height = container.clientHeight || 1;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    // The wordmark covers the bottom of the screen; fit the scene above it.
    const textHeight = Math.min(TEXT_HEIGHT, height / 2);
    // Pull back on narrow or short screens to keep shopper and trolley in frame.
    const distance = Math.max(
      7.8,
      5.2 / camera.aspect,
      (4.9 * height) / (height - textHeight)
    );
    camera.position.set(0.7 + distance * 0.42, 1.5 + distance * 0.16, distance * 0.9);
    camera.lookAt(0.7, 1.0, 0);
    camera.setViewOffset(width, height, 0, textHeight / 2, width, height);
    camera.updateProjectionMatrix();
  };

  const pose = (time: number) => {
    runner.pose(time * STRIDE);
    cart.pose(time);
    street.position.x = -((time * SPEED) % STREET_LENGTH);
  };

  const render = () => renderer.render(scene, camera);

  const observer = new ResizeObserver(() => {
    resize();
    render();
  });
  observer.observe(container);
  resize();

  if (still) {
    pose(0.12);
    render();
  } else {
    const start = performance.now();
    renderer.setAnimationLoop(() => {
      pose((performance.now() - start) / 1000);
      render();
    });
  }

  return {
    dispose() {
      renderer.setAnimationLoop(null);
      observer.disconnect();
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return;
        object.geometry.dispose();
        (object.material as THREE.Material).dispose();
      });
      sun.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}

function mesh(geometry: THREE.BufferGeometry, color: number, roughness = 0.65) {
  const result = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({ color, roughness })
  );
  result.castShadow = true;
  return result;
}

/** A capsule hanging down from its joint at the group's origin. */
function limb(length: number, radius: number, color: number) {
  const joint = new THREE.Group();
  const segment = mesh(new THREE.CapsuleGeometry(radius, length, 6, 14), color);
  segment.position.y = -length / 2;
  joint.add(segment);
  return joint;
}

/** A thin rod between two points. */
function rod(from: THREE.Vector3, to: THREE.Vector3, radius: number, color: number) {
  const direction = to.clone().sub(from);
  const result = mesh(
    new THREE.CylinderGeometry(radius, radius, direction.length(), 8),
    color,
    0.35
  );
  result.position.copy(from).addScaledVector(direction, 0.5);
  result.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    direction.normalize()
  );
  return result;
}

function buildRunner() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const torso = new THREE.Group();
  torso.rotation.z = -LEAN;
  body.add(torso);

  const chest = mesh(new THREE.CapsuleGeometry(0.2, 0.36, 8, 20), COLORS.shirt);
  chest.position.y = 0.34;
  chest.scale.set(0.85, 1, 1.1);
  torso.add(chest);

  const hips = mesh(new THREE.SphereGeometry(0.19, 20, 16), COLORS.trousers);
  hips.scale.set(0.9, 0.8, 1.08);
  body.add(hips);

  const neck = mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.16, 14), COLORS.skin);
  neck.position.y = 0.75;
  torso.add(neck);

  const head = new THREE.Group();
  head.position.set(0.02, 0.98, 0);
  head.rotation.z = 0.16; // keep looking ahead despite the lean
  torso.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.2, 28, 22), COLORS.skin));

  const hair = mesh(
    new THREE.SphereGeometry(0.215, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52),
    COLORS.hair,
    0.95
  );
  hair.rotation.z = 0.42;
  head.add(hair);

  const nose = mesh(new THREE.SphereGeometry(0.03, 12, 10), COLORS.skin);
  nose.position.set(0.2, -0.02, 0);
  head.add(nose);

  for (const side of [-1, 1]) {
    const eye = mesh(new THREE.SphereGeometry(0.024, 12, 10), COLORS.hair, 0.2);
    eye.position.set(0.18, 0.035, side * 0.075);
    head.add(eye);
    const ear = mesh(new THREE.SphereGeometry(0.04, 12, 10), COLORS.skin);
    ear.position.set(0, 0, side * 0.2);
    head.add(ear);
  }

  const smile = mesh(
    new THREE.TorusGeometry(0.055, 0.009, 8, 16, Math.PI),
    0xffffff
  );
  smile.position.set(0.185, -0.06, 0);
  smile.rotation.set(0, Math.PI / 2, Math.PI);
  head.add(smile);

  const legs = [-1, 1].map((side) => {
    const thigh = limb(THIGH, 0.095, COLORS.trousers);
    thigh.position.z = side * 0.11;
    body.add(thigh);

    const shin = limb(SHIN, 0.072, COLORS.trousers);
    shin.position.y = -THIGH;
    thigh.add(shin);

    const foot = new THREE.Group();
    foot.position.y = -SHIN;
    shin.add(foot);
    const shoe = mesh(new RoundedBoxGeometry(0.29, 0.11, 0.14, 4, 0.045), COLORS.shoe);
    shoe.position.set(0.07, -0.03, 0);
    const sole = mesh(new RoundedBoxGeometry(0.3, 0.04, 0.145, 2, 0.015), COLORS.sole);
    sole.position.set(0.07, -0.085, 0);
    foot.add(shoe, sole);

    return { thigh, shin, foot, phase: side > 0 ? 0 : Math.PI };
  });

  const buildArm = (side: number) => {
    const upper = limb(UPPER_ARM, 0.066, COLORS.shirt);
    upper.position.set(0, SHOULDER_HEIGHT, side * 0.27);
    torso.add(upper);
    const fore = limb(0.27, 0.052, COLORS.skin);
    fore.position.y = -UPPER_ARM;
    upper.add(fore);
    const hand = mesh(new THREE.SphereGeometry(0.066, 14, 12), COLORS.skin);
    hand.position.y = -FOREARM;
    fore.add(hand);
    return { upper, fore };
  };
  const pushingArm = buildArm(-1);
  const swingingArm = buildArm(1);

  return {
    root,
    pose(phase: number) {
      for (const { thigh, shin, foot, phase: offset } of legs) {
        const p = phase + offset;
        const swing = Math.sin(p);
        // The knee folds while the leg travels forward, and is nearly
        // straight while the foot is pushing back along the ground.
        const knee = 0.22 + 1.45 * Math.max(0, Math.cos(p - 0.35));
        thigh.rotation.z = 0.18 + swing * 0.8;
        shin.rotation.z = -knee;
        foot.rotation.z = -0.1 + knee * 0.25 - swing * 0.15;
      }

      // Two bounces per stride, one for each footfall.
      root.position.y = HIP_HEIGHT + 0.05 + 0.05 * Math.cos(phase * 2);
      torso.rotation.y = Math.sin(phase) * 0.12;

      // Near arm pumps opposite the near leg; far arm holds the trolley.
      swingingArm.upper.rotation.z = 0.15 - Math.sin(phase) * 0.85;
      swingingArm.fore.rotation.z = 1.5;

      // Bend the far arm so its hand stays on the handle as the body bounces.
      const dx = CART_X + HANDLE.x - Math.sin(LEAN) * SHOULDER_HEIGHT;
      const dy = root.position.y + Math.cos(LEAN) * SHOULDER_HEIGHT - HANDLE.y;
      const reach = Math.min(Math.hypot(dx, dy), UPPER_ARM + FOREARM - 0.001);
      const shoulder = Math.acos(
        (UPPER_ARM ** 2 + reach ** 2 - FOREARM ** 2) / (2 * UPPER_ARM * reach)
      );
      const elbow = Math.acos(
        (UPPER_ARM ** 2 + FOREARM ** 2 - reach ** 2) / (2 * UPPER_ARM * FOREARM)
      );
      pushingArm.upper.rotation.z = Math.atan2(dx, dy) - shoulder + LEAN;
      pushingArm.fore.rotation.z = Math.PI - elbow;
    },
  };
}

function buildCart() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const add = (from: THREE.Vector3, to: THREE.Vector3, radius = 0.013, color = COLORS.metal) =>
    body.add(rod(from, to, radius, color));

  // Basket: a wire box that flares towards the top.
  const corner = (level: number, x: number, z: number) =>
    v(x * (0.4 + level * 0.1) + level * 0.04, 0.55 + level * 0.45, z * (0.24 + level * 0.06));
  for (const level of [0, 0.5, 1]) {
    const radius = level === 1 ? 0.022 : 0.012;
    add(corner(level, -1, -1), corner(level, 1, -1), radius);
    add(corner(level, 1, -1), corner(level, 1, 1), radius);
    add(corner(level, 1, 1), corner(level, -1, 1), radius);
    add(corner(level, -1, 1), corner(level, -1, -1), radius);
  }
  for (let i = 0; i <= 6; i++) {
    const x = -1 + i / 3;
    for (const z of [-1, 1]) add(corner(0, x, z), corner(1, x, z), 0.008);
    add(corner(0, x, -1), corner(0, x, 1), 0.008);
  }
  for (const z of [-0.5, 0, 0.5]) {
    for (const x of [-1, 1]) add(corner(0, x, z), corner(1, x, z), 0.008);
  }

  // Frame and handle.
  for (const z of [-0.24, 0.24]) {
    add(v(-0.4, 0.55, z), v(-0.36, 0.16, z), 0.02);
    add(v(-0.36, 0.16, z), v(0.42, 0.16, z), 0.02);
    add(v(0.42, 0.16, z), v(0.36, 0.55, z), 0.02);
    add(v(-0.46, 1.0, z * 1.25), v(HANDLE.x, HANDLE.y, z * 1.25), 0.02);
  }
  add(v(HANDLE.x, HANDLE.y, -0.36), v(HANDLE.x, HANDLE.y, 0.36), 0.032, COLORS.handle);

  const wheels = [-0.34, 0.4].flatMap((x) =>
    [-0.24, 0.24].map((z) => {
      const wheel = new THREE.Group();
      wheel.position.set(x, 0.09, z);
      const tyre = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 20), COLORS.trousers);
      tyre.rotation.x = Math.PI / 2;
      const spoke = mesh(new THREE.BoxGeometry(0.12, 0.03, 0.056), COLORS.metal);
      wheel.add(tyre, spoke);
      root.add(wheel);
      return wheel;
    })
  );

  const laptop = buildLaptop();
  laptop.position.set(0.16, 1.0, 0.02);
  const tablet = buildSlab(0.44, 0.6, 0x8b5cf6);
  tablet.position.set(-0.2, 1.02, -0.1);
  tablet.rotation.set(0, 0.35, 0.12);
  const phone = buildSlab(0.21, 0.43, 0x38bdf8);
  phone.position.set(-0.17, 1.06, 0.17);
  phone.rotation.set(0, 0.3, -0.14);
  const gadgets = [laptop, tablet, phone];
  const restingHeights = gadgets.map((gadget) => gadget.position.y);
  body.add(...gadgets);

  return {
    root,
    pose(time: number) {
      body.position.y = Math.abs(Math.sin(time * 13)) * 0.018;
      body.rotation.z = Math.sin(time * 9) * 0.012;
      for (const wheel of wheels) wheel.rotation.z = -(time * SPEED) / 0.09;
      gadgets.forEach((gadget, i) => {
        gadget.position.y =
          restingHeights[i] + Math.abs(Math.sin(time * STRIDE + i * 0.9)) * 0.07;
      });
    },
  };
}

/** A phone or tablet, with its lit screen facing the camera (+Z). */
function buildSlab(width: number, height: number, screenColor: number) {
  const slab = new THREE.Group();
  slab.add(mesh(new RoundedBoxGeometry(width, height, 0.035, 4, 0.016), COLORS.device, 0.3));
  const screen = mesh(new THREE.PlaneGeometry(width * 0.9, height * 0.92), screenColor, 0.3);
  screen.position.z = 0.019;
  slab.add(screen);
  return slab;
}

function buildLaptop() {
  const laptop = new THREE.Group();
  const base = mesh(new RoundedBoxGeometry(0.58, 0.03, 0.38, 3, 0.012), 0xcbd5e1, 0.3);
  const lid = new THREE.Group();
  lid.position.set(0, 0.01, -0.18);
  lid.rotation.x = -0.25;
  const panel = buildSlab(0.58, 0.38, 0x34d399);
  panel.position.y = 0.19;
  lid.add(panel);
  laptop.add(base, lid);
  laptop.rotation.y = 0.25;
  return laptop;
}

/** Three identical stretches of street, so the scroll can wrap unnoticed. */
function buildStreet() {
  const street = new THREE.Group();
  const palette = [0xbfdbfe, 0xddd6fe, 0xa7f3d0, 0xfde68a];
  const awnings = [0x2563eb, 0x7c3aed, 0x059669, 0xf97316];
  const shopCount = 8;
  const spacing = STREET_LENGTH / shopCount;

  for (const copy of [0, 1, 2]) {
    for (let i = 0; i < shopCount; i++) {
      const x = (copy - 1) * STREET_LENGTH + i * spacing;
      const height = 2.5 + ((i * 7) % 4) * 0.45;

      const shop = new THREE.Group();
      shop.position.set(x, 0, -4.5);
      const wall = mesh(
        new RoundedBoxGeometry(3.4, height, 1.2, 3, 0.08),
        palette[i % palette.length]
      );
      wall.position.y = height / 2;
      const glass = mesh(new THREE.BoxGeometry(1.7, 1.1, 0.05), 0xf8fafc, 0.2);
      glass.position.set(-0.5, 0.95, 0.61);
      const door = mesh(new THREE.BoxGeometry(0.65, 1.5, 0.05), 0x475569);
      door.position.set(1.0, 0.75, 0.61);
      const awning = mesh(
        new THREE.BoxGeometry(3.1, 0.07, 0.6),
        awnings[i % awnings.length]
      );
      awning.position.set(0, 1.75, 0.85);
      awning.rotation.x = 0.35;
      shop.add(wall, glass, door, awning);
      street.add(shop);

      const dash = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 0.08),
        new THREE.MeshBasicMaterial({ color: 0xcbd5e1 })
      );
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.004, 1.1);
      street.add(dash);
    }
  }
  return street;
}
