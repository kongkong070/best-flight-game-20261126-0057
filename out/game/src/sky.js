// Sky, sun and drifting clouds over Merapi Ridge.

import * as THREE from 'three';
import { hash2 } from './noise.js';

export function buildSky(scene) {
  // Gradient dome: a big sphere whose inside is shaded top-to-horizon.
  const skyGeo = new THREE.SphereGeometry(3200, 24, 14);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(0x2f6fb4) },
      mid: { value: new THREE.Color(0x8ec3e8) },
      low: { value: new THREE.Color(0xdfeef7) },
    },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vP;
      uniform vec3 top; uniform vec3 mid; uniform vec3 low;
      void main(){
        float h = normalize(vP).y;
        vec3 c = h > 0.25 ? mix(mid, top, smoothstep(0.25, 0.9, h))
                          : mix(low, mid, smoothstep(-0.05, 0.25, h));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  scene.add(sky);

  // Sun disc + glow.
  const sun = new THREE.Mesh(
    new THREE.CircleGeometry(70, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false }),
  );
  sun.position.set(1500, 900, -2400);
  sun.lookAt(0, 0, 0);
  scene.add(sun);

  // Lighting.
  const hemi = new THREE.HemisphereLight(0xbfd9ff, 0x3d5a3a, 0.85);
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(0xfff1d0, 1.6);
  sunLight.position.set(900, 1100, -600);
  scene.add(sunLight);

  scene.fog = new THREE.Fog(0xcfe4f2, 900, 3400);

  // Puffy clouds: clusters of white spheres, drifting slowly east.
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 });
  const clouds = [];
  for (let i = 0; i < 16; i++) {
    const group = new THREE.Group();
    const puffs = 3 + Math.floor(hash2(i, 1, 41) * 3);
    for (let j = 0; j < puffs; j++) {
      const r = 22 + hash2(i, j, 43) * 26;
      const puff = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
      puff.position.set((hash2(i, j, 47) - 0.5) * 90, (hash2(i, j, 53) - 0.5) * 12, (hash2(i, j, 59) - 0.5) * 40);
      puff.scale.y = 0.45;
      group.add(puff);
    }
    group.position.set(
      (hash2(i, 5, 61) - 0.5) * 2600,
      260 + hash2(i, 6, 67) * 160,
      (hash2(i, 7, 71) - 0.5) * 2600,
    );
    scene.add(group);
    clouds.push(group);
  }
  return { clouds, sunLight };
}

export function driftClouds(clouds, dt, t) {
  for (const c of clouds) {
    c.position.x += dt * 3.2;
    if (c.position.x > 1500) c.position.x = -1500;
    c.position.y += Math.sin(t * 0.1 + c.position.z) * dt * 0.4;
  }
}
