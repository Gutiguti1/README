import * as THREE from 'three';
import { createTextures } from './textures.js';
import { addWind } from './util.js';

const std = (o) => new THREE.MeshStandardMaterial(o);

/**
 * `environment` is the reflection map. Only the metal, paint and glass materials get it: looking it
 * up for every pixel of grass and soil took roughly a sixth of the frame time for little visible
 * gain, so matte surfaces are lit by the sun and sky light alone.
 */
export function createMaterials(environment) {
  const tex = createTextures();

  const soilCharMap = tex.soil.clone();
  soilCharMap.needsUpdate = true;

  const shiny = (o) => std({ envMap: environment, envMapIntensity: 0.5, ...o });

  return {
    tex,

    // ground
    grass: std({ map: tex.grass, roughness: 0.95 }),
    grassBlade: std({ vertexColors: true, roughness: 0.9 }),
    strata: std({ map: tex.strata, roughness: 1 }),
    soil: std({ map: tex.soil, roughness: 1 }),
    soilChar: std({ map: soilCharMap, color: '#77706b', roughness: 1 }),
    concrete: std({ map: tex.concrete, roughness: 0.92 }),

    // plants
    foliage: addWind(std({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide }), 0.008),
    sprout: std({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide }),
    matte: std({ vertexColors: true, roughness: 0.85 }),

    // metal + paint
    barn: shiny({ color: '#2a6ee6', metalness: 0.45, roughness: 0.4, side: THREE.DoubleSide }),
    barnFlat: shiny({ color: '#2a6ee6', metalness: 0.35, roughness: 0.48 }),
    trim: shiny({ color: '#eef2f5', metalness: 0.25, roughness: 0.45 }),
    stainless: shiny({ color: '#d7dce0', metalness: 1, roughness: 0.22 }),
    steel: shiny({ color: '#a3acb4', metalness: 0.85, roughness: 0.4, side: THREE.DoubleSide }),
    steelDark: shiny({ color: '#3b424a', metalness: 0.7, roughness: 0.5 }),
    frame: shiny({ color: '#2f5f78', metalness: 0.4, roughness: 0.5 }),
    copper: shiny({ color: '#d0803a', metalness: 1, roughness: 0.3 }),
    machine: shiny({ color: '#2f9a5f', metalness: 0.3, roughness: 0.5 }),
    yellow: shiny({ color: '#f2b91d', metalness: 0.2, roughness: 0.5 }),
    orange: shiny({ color: '#f26a17', metalness: 0.25, roughness: 0.38 }),
    orangeShell: shiny({ color: '#f26a17', metalness: 0.25, roughness: 0.38, side: THREE.DoubleSide }),
    trailer: shiny({ color: '#c94a16', metalness: 0.3, roughness: 0.5 }),
    cream: shiny({ color: '#f3ead6', metalness: 0.1, roughness: 0.5 }),
    cabinet: shiny({ color: '#dfe3e6', metalness: 0.3, roughness: 0.5 }),

    // misc
    rubber: std({ color: '#1c1d1f', roughness: 0.92, side: THREE.DoubleSide }),
    dark: std({ color: '#15171a', roughness: 0.8 }),
    strawSide: std({ map: tex.straw, roughness: 1 }),
    strawEnd: std({ map: tex.strawEnd, roughness: 1 }),
    fabric: std({ map: tex.fabric, bumpMap: tex.fabric, bumpScale: 0.6, roughness: 0.95 }),
    char: std({ color: '#161514', roughness: 0.8 }),
    biomass: std({ color: '#a8732c', roughness: 1 }),
    harvest: std({ color: '#c79a35', roughness: 1 }),
    pieces: std({ color: '#ffffff', roughness: 0.9 }),
    glass: shiny({
      color: '#9fd0ea',
      metalness: 0.1,
      roughness: 0.06,
      transparent: true,
      opacity: 0.38,
    }),
    troughWater: shiny({ color: '#2f8fd8', metalness: 0.1, roughness: 0.06 }),
    lamp: std({ color: '#fff4c8', emissive: '#ffd27a', emissiveIntensity: 1.6 }),
    cloud: std({ color: '#ffffff', roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.18 }),
  };
}
