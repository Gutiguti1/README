import * as THREE from 'three';
import { createTextures } from './textures.js?v=20261216b';
import { addWind } from './util.js?v=20261216b';

/**
 * Tactile polymer-clay materials:
 * - Matte clay: MeshPhysicalMaterial with soft matte roughness (~0.76-0.88), gentle clay micro-grain
 *   bump + roughness map, and subtle velvet sheen so curved surfaces feel hand-sculpted.
 * - Satin silver clay (barn & reactor): MeshPhysicalMaterial with moderate metallic-mica sheen
 *   (metalness ~0.42, roughness ~0.38-0.46) and subtle clay bump so it reads as sculpted silver clay,
 *   never harsh chrome or flat plastic.
 */
export function createMaterials(environment) {
  const tex = createTextures();

  const clayMatte = (opts = {}) =>
    new THREE.MeshPhysicalMaterial({
      bumpMap: tex.clayBump,
      bumpScale: 0.035,
      roughnessMap: tex.clayRoughMatte,
      roughness: 1.0,
      metalness: 0.0,
      sheen: 0.14,
      sheenRoughness: 0.85,
      sheenColor: new THREE.Color('#eef0f4'),
      envMap: environment,
      envMapIntensity: 0.14,
      ...opts,
    });

  const claySatin = (opts = {}) =>
    new THREE.MeshPhysicalMaterial({
      bumpMap: tex.clayBump,
      bumpScale: 0.02,
      roughnessMap: tex.clayRoughSatin,
      roughness: 1.05,
      metalness: 0.36,
      clearcoat: 0.1,
      clearcoatRoughness: 0.52,
      envMap: environment,
      envMapIntensity: 0.46,
      ...opts,
    });

  return {
    tex,

    // terrain & diorama slab
    grass: clayMatte({
      map: tex.grass,
      bumpScale: 0.045,
      sheen: 0.16,
      sheenColor: new THREE.Color('#a4bf72'),
    }),
    terracotta: clayMatte({
      map: tex.terracotta,
      bumpScale: 0.06,
      sheen: 0.08,
      sheenColor: new THREE.Color('#b58b6c'),
    }),
    soil: clayMatte({
      map: tex.soil,
      bumpScale: 0.065,
      sheen: 0.06,
    }),
    soilDark: clayMatte({
      map: tex.soilDark,
      bumpScale: 0.075,
      sheen: 0.05,
    }),
    path: clayMatte({
      map: tex.path,
      bumpScale: 0.035,
      sheen: 0.1,
      sheenColor: new THREE.Color('#e6d2b8'),
    }),
    pad: clayMatte({
      color: '#808690',
      bumpScale: 0.028,
      roughness: 0.94,
      sheen: 0.1,
      envMapIntensity: 0.18,
    }),

    // foliage & crops
    treeClay: clayMatte({
      vertexColors: true,
      bumpScale: 0.055,
      sheen: 0.18,
      sheenColor: new THREE.Color('#92b862'),
    }),
    cropClay: addWind(
      clayMatte({
        vertexColors: true,
        bumpScale: 0.04,
        sheen: 0.16,
        sheenColor: new THREE.Color('#9ec46a'),
        side: THREE.DoubleSide,
      }),
      0.0038
    ),
    cropStatic: clayMatte({
      vertexColors: true,
      bumpScale: 0.04,
      sheen: 0.16,
      sheenColor: new THREE.Color('#9ec46a'),
    }),

    // sculpted props: CO2 cloud & letters
    cloudOrange: clayMatte({
      color: '#f28916',
      bumpScale: 0.028,
      roughness: 0.92,
      sheen: 0.22,
      sheenRoughness: 0.78,
      sheenColor: new THREE.Color('#ffc47a'),
      envMapIntensity: 0.16,
    }),
    cloudWhite: clayMatte({
      color: '#f5f3ee',
      bumpScale: 0.018,
      roughness: 0.84,
      sheen: 0.16,
      envMapIntensity: 0.2,
    }),

    // sculpted silver-gray clay machinery (barn & reactor)
    silverClay: claySatin({
      map: tex.satinSilver,
      color: '#c0c6d0',
      side: THREE.DoubleSide,
    }),
    silverClayDark: claySatin({
      color: '#7f8691',
      metalness: 0.36,
      roughness: 1.08,
      envMapIntensity: 0.42,
    }),
    chuteDark: clayMatte({
      color: '#535963',
      bumpScale: 0.03,
      roughness: 0.94,
      metalness: 0.2,
      envMapIntensity: 0.3,
    }),
    interiorDark: new THREE.MeshStandardMaterial({
      color: '#151415',
      roughness: 0.95,
      metalness: 0.0,
    }),

    // straw, wood, twigs, charcoal
    strawSide: clayMatte({
      map: tex.strawSide,
      bumpMap: tex.strawSide,
      bumpScale: 0.11,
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
    twine: clayMatte({
      color: '#8f6934',
      bumpScale: 0.03,
    }),
    wood: clayMatte({
      color: '#7d5638',
      bumpScale: 0.05,
    }),
    twigPieces: clayMatte({
      color: '#ffffff',
      bumpScale: 0.045,
      sheen: 0.08,
    }),
    charcoal: clayMatte({
      color: '#292827',
      bumpScale: 0.07,
      roughness: 0.92,
      sheen: 0.15,
      sheenRoughness: 0.76,
      sheenColor: new THREE.Color('#615f5c'),
      envMapIntensity: 0.14,
    }),
    charPieces: clayMatte({
      color: '#ffffff',
      bumpScale: 0.065,
      roughness: 0.92,
      sheen: 0.15,
      sheenRoughness: 0.76,
      sheenColor: new THREE.Color('#656360'),
      envMapIntensity: 0.14,
    }),

    // reactor glowing ember window
    emberWindow: new THREE.MeshStandardMaterial({
      map: tex.ember,
      emissiveMap: tex.ember,
      emissive: new THREE.Color('#ff9624'),
      emissiveIntensity: 1.45,
      roughness: 0.5,
    }),
  };
}
