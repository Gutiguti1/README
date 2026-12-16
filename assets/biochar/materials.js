import * as THREE from 'three';
import { createTextures } from './textures.js?v=20261216c';
import { addWind } from './util.js';

/**
 * Tactile matte-to-satin polymer-clay skins for all original Biochar 3D assets.
 * Preserves every material slot expected by the unmodified world modules while giving
 * every surface high roughness (~0.76-0.90), procedural clay micro-grain bump/roughness maps,
 * subtle velvet sheen, and a warm handcrafted clay palette inspired by the clay reference.
 */
export function createMaterials(environment) {
  const tex = createTextures();

  const soilCharMap = tex.soil.clone();
  soilCharMap.needsUpdate = true;

  const clayMatte = (opts = {}) =>
    new THREE.MeshPhysicalMaterial({
      bumpMap: tex.clayBump,
      bumpScale: 0.038,
      roughnessMap: tex.clayRoughMatte,
      roughness: 1.0,
      metalness: 0.0,
      sheen: 0.15,
      sheenRoughness: 0.85,
      sheenColor: new THREE.Color('#eef0f4'),
      envMap: environment,
      envMapIntensity: 0.14,
      ...opts,
    });

  const claySatin = (opts = {}) =>
    new THREE.MeshPhysicalMaterial({
      bumpMap: tex.clayBump,
      bumpScale: 0.032,
      roughnessMap: tex.clayRoughSatin,
      roughness: 1.0,
      metalness: 0.2,
      clearcoat: 0.04,
      clearcoatRoughness: 0.72,
      sheen: 0.12,
      sheenRoughness: 0.82,
      envMap: environment,
      envMapIntensity: 0.34,
      ...opts,
    });

  return {
    tex,

    // ground & island slab
    grass: clayMatte({
      map: tex.grass,
      bumpScale: 0.048,
      sheen: 0.16,
      sheenColor: new THREE.Color('#9cb86a'),
    }),
    grassBlade: new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: '#9aa87d',
      roughness: 0.88,
      metalness: 0.0,
    }),
    strata: clayMatte({
      map: tex.strata,
      bumpScale: 0.062,
      sheen: 0.08,
      sheenColor: new THREE.Color('#b68b6c'),
    }),
    soil: clayMatte({
      map: tex.soil,
      bumpScale: 0.068,
      sheen: 0.06,
    }),
    soilChar: clayMatte({
      map: soilCharMap,
      color: '#736860',
      bumpScale: 0.072,
      sheen: 0.06,
    }),
    concrete: clayMatte({
      map: tex.concrete,
      bumpScale: 0.032,
      sheen: 0.1,
      envMapIntensity: 0.18,
    }),

    // plants & foliage (soft warm clay tint harmonizes vertex-colored assets with the clay palette)
    foliage: addWind(
      clayMatte({
        vertexColors: true,
        color: '#d4dbbe',
        bumpScale: 0.042,
        sheen: 0.16,
        sheenColor: new THREE.Color('#9ec46a'),
        side: THREE.DoubleSide,
      }),
      0.007
    ),
    sprout: clayMatte({
      vertexColors: true,
      color: '#d4dbbe',
      bumpScale: 0.042,
      sheen: 0.16,
      sheenColor: new THREE.Color('#9ec46a'),
      side: THREE.DoubleSide,
    }),
    matte: clayMatte({
      vertexColors: true,
      color: '#bfc9a6',
      bumpScale: 0.075,
      sheen: 0.2,
      sheenColor: new THREE.Color('#92b862'),
    }),

    // barn, reactor, conveyors & vehicles — sculpted matte-to-satin polymer clay skins
    barn: claySatin({
      map: tex.satinSilver,
      color: '#bfc5cf',
      side: THREE.DoubleSide,
    }),
    barnFlat: claySatin({
      map: tex.satinSilver,
      color: '#b7bdc8',
    }),
    trim: clayMatte({
      color: '#ebe6dc',
      bumpScale: 0.025,
      envMapIntensity: 0.2,
    }),
    stainless: claySatin({
      map: tex.satinSilver,
      color: '#c2c8d2',
      metalness: 0.22,
      envMapIntensity: 0.36,
    }),
    steel: claySatin({
      color: '#9ca3ae',
      metalness: 0.26,
      side: THREE.DoubleSide,
    }),
    steelDark: clayMatte({
      color: '#464b54',
      metalness: 0.16,
      roughness: 0.92,
      envMapIntensity: 0.24,
    }),
    frame: clayMatte({
      color: '#636b76',
      metalness: 0.14,
      roughness: 0.9,
      envMapIntensity: 0.22,
    }),
    copper: claySatin({
      color: '#c77f46',
      metalness: 0.32,
      envMapIntensity: 0.42,
    }),
    machine: clayMatte({
      color: '#4e8053',
      bumpScale: 0.032,
      sheen: 0.14,
      envMapIntensity: 0.18,
    }),
    yellow: clayMatte({
      color: '#dfa738',
      bumpScale: 0.03,
      sheen: 0.16,
      sheenColor: new THREE.Color('#f7d88a'),
      envMapIntensity: 0.18,
    }),
    orange: clayMatte({
      color: '#eb831f',
      bumpScale: 0.03,
      sheen: 0.2,
      sheenColor: new THREE.Color('#ffc47a'),
      envMapIntensity: 0.18,
    }),
    orangeShell: clayMatte({
      color: '#eb831f',
      bumpScale: 0.03,
      sheen: 0.2,
      sheenColor: new THREE.Color('#ffc47a'),
      envMapIntensity: 0.18,
      side: THREE.DoubleSide,
    }),
    trailer: clayMatte({
      color: '#bd572e',
      bumpScale: 0.035,
      sheen: 0.14,
      sheenColor: new THREE.Color('#e29a7c'),
      envMapIntensity: 0.16,
    }),
    cream: clayMatte({
      color: '#ece4d3',
      bumpScale: 0.028,
      sheen: 0.14,
      envMapIntensity: 0.18,
    }),
    cabinet: claySatin({
      color: '#c2c7cf',
      metalness: 0.18,
    }),

    // props & organic matter
    rubber: clayMatte({
      color: '#2c2c2e',
      bumpScale: 0.05,
      sheen: 0.12,
      sheenColor: new THREE.Color('#5a5b5e'),
      side: THREE.DoubleSide,
    }),
    dark: new THREE.MeshStandardMaterial({
      color: '#171719',
      roughness: 0.94,
      metalness: 0.0,
    }),
    strawSide: clayMatte({
      map: tex.straw,
      bumpMap: tex.straw,
      bumpScale: 0.12,
      sheen: 0.14,
      sheenColor: new THREE.Color('#f0d494'),
    }),
    strawEnd: clayMatte({
      map: tex.strawEnd,
      bumpMap: tex.strawEnd,
      bumpScale: 0.12,
      sheen: 0.14,
      sheenColor: new THREE.Color('#f0d494'),
    }),
    fabric: clayMatte({
      map: tex.fabric,
      bumpMap: tex.fabric,
      bumpScale: 0.16,
      sheen: 0.18,
      sheenColor: new THREE.Color('#f8f4ea'),
    }),
    char: clayMatte({
      color: '#282726',
      bumpScale: 0.068,
      roughness: 0.94,
      sheen: 0.16,
      sheenRoughness: 0.76,
      sheenColor: new THREE.Color('#615f5c'),
      envMapIntensity: 0.14,
    }),
    biomass: clayMatte({
      color: '#9b6c34',
      bumpScale: 0.06,
      sheen: 0.1,
    }),
    harvest: clayMatte({
      color: '#c5993e',
      bumpScale: 0.06,
      sheen: 0.12,
    }),
    pieces: clayMatte({
      color: '#ffffff',
      bumpScale: 0.055,
      roughness: 0.92,
      sheen: 0.14,
      sheenRoughness: 0.78,
      sheenColor: new THREE.Color('#656360'),
      envMapIntensity: 0.14,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: '#a9c4d4',
      metalness: 0.0,
      roughness: 0.24,
      transparent: true,
      opacity: 0.44,
      envMap: environment,
      envMapIntensity: 0.35,
    }),
    troughWater: new THREE.MeshPhysicalMaterial({
      color: '#4b86a8',
      metalness: 0.05,
      roughness: 0.22,
      clearcoat: 0.45,
      clearcoatRoughness: 0.18,
      envMap: environment,
      envMapIntensity: 0.45,
    }),
    lamp: new THREE.MeshStandardMaterial({
      color: '#fff1c2',
      emissive: '#ffb84d',
      emissiveIntensity: 1.4,
      roughness: 0.55,
    }),
    cloud: clayMatte({
      color: '#f2eee6',
      bumpScale: 0.032,
      roughness: 0.92,
      sheen: 0.2,
      sheenRoughness: 0.82,
      sheenColor: new THREE.Color('#ffffff'),
      envMapIntensity: 0.18,
    }),
  };
}
