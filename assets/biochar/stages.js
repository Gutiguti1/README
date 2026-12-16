/*
 * Content and camera framing for each stage.
 * focus: where the camera settles when the stage is opened
 * (azimuth is measured from +z toward +x, elevation up from the ground, both in degrees).
 */
export const STAGES = [
  {
    id: 'cropland',
    nav: '1 Cropland',
    step: 'Stage 1 of 4',
    title: 'Cropland',
    lead: 'Living crops pull CO₂ from the air and store it as biomass, the feedstock that starts the removal loop.',
    facts: [
      {
        label: 'Carbon moment',
        text: 'Photosynthesis converts atmospheric CO₂ into plant tissue during the growing season.',
      },
      {
        label: 'Why it matters',
        text: 'Residue and harvest leftovers become durable carbon only if they are processed, not left to fully decompose.',
      },
    ],
    focus: { target: [-9.6, 1.2, 10.4], distance: 46, azimuth: 30, elevation: 30 },
  },
  {
    id: 'processing',
    nav: '2 Processing',
    step: 'Stage 2 of 4',
    title: 'Processing',
    lead: 'Biomass is dried, chipped, and staged so the reactor receives consistent, low-moisture feedstock.',
    facts: [
      {
        label: 'What happens here',
        text: 'Crop residue and woody material are prepared into a uniform stream for pyrolysis.',
      },
      {
        label: 'Process note',
        text: 'Drier feedstock means cleaner heat control and higher char yield in the next stage.',
      },
    ],
    focus: { target: [-7.6, 2.2, -8.2], distance: 46, azimuth: 36, elevation: 28 },
  },
  {
    id: 'reactor',
    nav: '3 Reactor',
    step: 'Stage 3 of 4',
    title: 'Biochar reactor',
    lead: 'Pyrolysis heats biomass with little oxygen, turning it into stable biochar instead of letting carbon return as CO₂.',
    facts: [
      {
        label: 'Carbon moment',
        text: 'A large share of the plant carbon is locked into a charcoal-like solid that resists decay for centuries.',
      },
      {
        label: 'Outputs',
        text: 'Biochar, plus usable heat or syngas from the reactor’s energy balance.',
      },
    ],
    focus: { target: [10.8, 1.8, -8.2], distance: 42, azimuth: 48, elevation: 29 },
  },
  {
    id: 'soil',
    nav: '4 Soil return',
    step: 'Stage 4 of 4',
    title: 'Biochar returns to soil',
    lead: 'Char is worked back into fields, completing durable sequestration while improving soil structure and water holding.',
    facts: [
      {
        label: 'Sequestration',
        text: 'Once in soil, biochar keeps carbon out of the atmosphere far longer than untreated biomass would.',
      },
      {
        label: 'Field benefit',
        text: 'Porous char can boost nutrient retention and resilience in working cropland.',
      },
    ],
    focus: { target: [11.6, 0.8, 10.6], distance: 42, azimuth: 50, elevation: 33 },
  },
];

export const OVERVIEW = { target: [0, 0.6, 0], azimuth: 45, elevation: 34 };
