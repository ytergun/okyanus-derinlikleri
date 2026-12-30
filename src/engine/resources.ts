import * as THREE from 'three';

type Resource = THREE.InstancedMesh | THREE.BufferGeometry | THREE.Material | THREE.Texture;
const owners = new WeakMap<Resource, number>();

// A model and its preview can share cached textures across WebGL contexts.
export function retainResources(root: THREE.Object3D) {
  const resources = new Set<Resource>();
  function addTexture(value: unknown) {
    if (value instanceof THREE.Texture && !value.isRenderTargetTexture) resources.add(value);
  }
  root.traverse(node => {
    if (node instanceof THREE.InstancedMesh) resources.add(node);
    const drawable = node as THREE.Mesh;
    // Sprite geometry is a Three.js singleton.
    if (drawable.geometry && !(node instanceof THREE.Sprite)) resources.add(drawable.geometry);
    if (!drawable.material) return;
    const materials = Array.isArray(drawable.material) ? drawable.material : [drawable.material];
    for (const material of materials) {
      if (resources.has(material)) continue;
      resources.add(material);
      Object.values(material).forEach(addTexture);
      if (material instanceof THREE.ShaderMaterial) {
        for (const uniform of Object.values(material.uniforms)) addTexture(uniform.value);
      }
    }
  });
  for (const resource of resources) owners.set(resource, (owners.get(resource) ?? 0) + 1);
  return () => {
    for (const resource of resources) {
      const remaining = owners.get(resource)! - 1;
      if (remaining) owners.set(resource, remaining);
      else {
        owners.delete(resource);
        resource.dispose();
      }
    }
    resources.clear();
  };
}
