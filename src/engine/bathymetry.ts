import * as THREE from 'three';
import { createSeabedTexture } from './textures';
import { depthToWorldY } from '../data/oceanData';

export const chimneys = [[5.8, -5.8, 6.3], [7.4, -6.8, 4.1], [4.2, -5, 3.7]] as const;
const bedY = -423.6;

// Continuous world-space detail keeps strata coherent across adjoining ridges.
function relief(x: number, z: number) {
  let sum = 0;
  for (let i = 0; i < 6; i++) {
    sum += (Math.sin(x + Math.sin(z)) * Math.cos(z - x * .31) +
      .42 * Math.sin(2.1 * z + x)) / (1 << i);
    [x, z] = [1.73 * x + 1.18 * z + 4, 1.73 * z - 1.18 * x];
  }
  return sum;
}

function sculpt(w: number, h: number, u: number, v: number,
  sample: (x: number, y: number, point: THREE.Vector3) => number) {
  const g = new THREE.PlaneGeometry(w, h, u, v);
  const pos = g.attributes.position;
  const shades = new Float32Array(pos.count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const shade = sample(x, y, p);
    pos.setXYZ(i, p.x, p.y, p.z);
    shades.set([shade * .68, shade * .87, shade], i * 3);
    g.attributes.uv.setXY(i, x / 6, y / 6);
  }
  g.setAttribute('color', new THREE.BufferAttribute(shades, 3));
  g.computeVertexNormals();
  return g;
}

export function buildBathymetry() {
  const group = new THREE.Group();
  const {map, bumpMap} = createSeabedTexture();
  for (const t of [map, bumpMap]) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const rock = new THREE.MeshStandardMaterial({
    map, bumpMap, bumpScale: .34, roughnessMap: bumpMap, roughness: 1,
    vertexColors: true, side: THREE.DoubleSide, color: '#9cb6bc'
  });
  // Staggered buttresses with a central passage for the camera.
  for (let j = 0; j < 8; j++) {
    const y0 = -60 - j * 48;
    const wall = sculpt(106, 62, 148, 82, (x, y, p) => {
      const r = relief(x * .12, (y + y0) * .09);
      const ledge = Math.sin(y * 2.5 + r * 3 + x * .5);
      const reach = Math.min(1, Math.abs(x) / 41);
      const z = -53 + reach * 55 + r * 4 + ledge * .31 + 6 * Math.cos(j);
      p.set(x * .64, y + y0 + r * 2, z - Math.max(0, Math.abs(y) - 21) ** 2 * .88);
      return THREE.MathUtils.clamp(.52 + .19 * r + ledge * .08, .12, .96);
    });
    group.add(new THREE.Mesh(wall, rock));
  }
  const floor = sculpt(120, 94, 200, 160, (x, y, p) => {
    const r = relief(x * .22, y * .24);
    p.set(x, bedY + r * (.42 + Math.abs(x) * .14) + .017 * x*x, -y - 19);
    return .74 + r * .12;
  });
  group.add(new THREE.Mesh(floor, rock));
  // Basalt spur directly under the Riftia colony.
  const spur = sculpt(10, 9, 60, 50, (x,v,p) => {
    const r = relief(x*.94,v*.77);
    p.set(x+1.8, -423.9 + 5.68*Math.exp(-.19*(x*x+v*v)) + r*.28,-v-3.3);
    return .5 + r*.21;
  });
  group.add(new THREE.Mesh(spur,rock));
  const mineral = new THREE.MeshStandardMaterial({ map, bumpMap, bumpScale: .5,
    vertexColors: true, roughness: .84, metalness: .13, side: THREE.DoubleSide });
  for (const [x,z,h] of chimneys) {
    for (let k = 0; k < 7; k++) {
      const a = k * 2.39996;
      const chimney = sculpt(2*Math.PI, 1, 40, 42, (angle, y, p) => {
        const t = y + .5;
        const r = relief(Math.cos(angle)*3 + k, Math.sin(angle)*3 + t*5);
        const radius = (.25 + 1.3*(1-t)**2 + .09*Math.sin(t*13) + .07*r) * (k ? .48 : 1);
        p.set(x + Math.cos(angle)*radius + (k ? Math.cos(a)*(.5+t) : 0),
          bedY - .6 + (h+.6)*t*(k ? .37 + k*.06 : 1) + r*.1,
          z + Math.sin(angle)*radius + (k ? Math.sin(a)*(.5+t) : 0));
        return .2 + .1*r + .55 * t**8;
      });
      group.add(new THREE.Mesh(chimney, mineral));
    }
  }
  // Talus and silt shelves support each wreck without blocking the next dive.
  const debris = new THREE.IcosahedronGeometry(1, 2);
  const attr = debris.attributes.position;
  for (let i = 0; i < attr.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(attr, i);
    v.multiplyScalar(1 + relief(v.x * 2 + v.z, v.y * 2) * .17);
    attr.setXYZ(i,v.x,v.y,v.z);
  }
  debris.computeVertexNormals();
  const gravel = new THREE.MeshStandardMaterial({map, bumpMap, bumpScale:.4, roughness:.94});
  let seed = 2135;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const [x,y,z] of [[0,bedY,-5],[3.4,depthToWorldY(3800)-2.7,-2],[-4,depthToWorldY(6895)-2,-3]]) {
    const bottom = y === bedY;
    const rubble = new THREE.InstancedMesh(debris, gravel, bottom ? 660 : 220);
    const dummy = new THREE.Object3D();
    for (let i=0; i<rubble.count; i++) {
      const dx=(rand()-.5)*(bottom?48:22), dz=(rand()-.5)*(bottom?40:11);
      const size=.035 + rand()**5*(bottom?1.85:.48);
      dummy.position.set(x+dx,y + (bottom ? .017*dx*dx : -.022*dx*dx-.016*dz*dz),z+dz);
      dummy.rotation.set(rand(),rand()*6,rand());
      dummy.scale.set(size,size*.52,size*.8);
      dummy.updateMatrix();
      rubble.setMatrixAt(i,dummy.matrix);
      rubble.setColorAt(i,new THREE.Color('#708991').multiplyScalar(.26+rand()*.74));
    }
    group.add(rubble);
    if (!bottom) {
      const shelf = sculpt(30,16,72,48,(u,v,p)=>{
        const r=relief(u*.38,v*.45);
        p.set(x+u,y+.23*r-.022*u*u-.016*v*v,z-v);
        return .45+.14*r;
      });
      group.add(new THREE.Mesh(shelf,rock));
    }
  }
  return group;
}
