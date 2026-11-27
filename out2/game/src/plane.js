// "Kancil One": a low-poly bush plane built from primitives, in sunset orange
// and cream. No external model, no copied design — an original airframe.

import * as THREE from 'three';

export function buildPlane() {
  const plane = new THREE.Group();
  const orange = new THREE.MeshLambertMaterial({ color: 0xe8641b });
  const cream = new THREE.MeshLambertMaterial({ color: 0xf3ead2 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x2c313a });
  const glass = new THREE.MeshPhongMaterial({ color: 0x9fd4ef, shininess: 140 });

  // Fuselage: a tapered cylinder lying along -z (nose points -z).
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 0.55, 7.2, 10), orange);
  body.rotation.x = Math.PI / 2;
  body.position.z = 0.4;
  plane.add(body);

  // Nose cone + spinner.
  const nose = new THREE.Mesh(new THREE.ConeGeometry(1.15, 1.8, 10), cream);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -3.9;
  plane.add(nose);
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.0, 8), dark);
  spinner.rotation.x = -Math.PI / 2;
  spinner.position.z = -4.9;
  plane.add(spinner);

  // Propeller (spins around z).
  const prop = new THREE.Group();
  const bladeGeo = new THREE.BoxGeometry(0.34, 4.6, 0.1);
  const blade1 = new THREE.Mesh(bladeGeo, dark);
  const blade2 = new THREE.Mesh(bladeGeo, dark);
  blade2.rotation.z = Math.PI / 2;
  prop.add(blade1, blade2);
  prop.position.z = -5.0;
  plane.add(prop);

  // Cockpit canopy.
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.95, 12, 8), glass);
  canopy.scale.set(1, 0.72, 1.7);
  canopy.position.set(0, 0.85, -0.9);
  plane.add(canopy);

  // Main wing (low wing) and tailplane.
  const wing = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.22, 2.6), cream);
  wing.position.set(0, -0.25, -0.4);
  plane.add(wing);
  const tailplane = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.16, 1.5), cream);
  tailplane.position.set(0, 0.35, 3.6);
  plane.add(tailplane);

  // Vertical fin with a sun-roundel stripe.
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.4, 2.0), orange);
  fin.position.set(0, 1.15, 3.6);
  plane.add(fin);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 2.02), cream);
  stripe.position.set(0, 1.5, 3.6);
  plane.add(stripe);

  // Wingtip navigation lights.
  const navL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2a2a }));
  navL.position.set(-6.75, -0.2, -0.4);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0x2aff5a }));
  navR.position.set(6.75, -0.2, -0.4);
  plane.add(navL, navR);

  // Fixed landing gear.
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.6, 6), dark);
    leg.position.set(side * 1.1, -1.0, -1.2);
    leg.rotation.z = side * 0.35;
    plane.add(leg);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.3, 10), dark);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 1.35, -1.75, -1.2);
    plane.add(wheel);
  }

  plane.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group: plane, prop };
}
