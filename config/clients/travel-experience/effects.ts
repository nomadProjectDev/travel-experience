/**
 * Curated Vidu S3 regional outfits for NO.MAD LAB Travel Experience
 * (`enhance: false`, hosted 6-section prompts).
 *
 * Each look pairs:
 * - `referenceImage`: the approved studio portrait card shown in the UI picker (`effects/<id>.png`)
 * - `garmentImagePath`: a clean garment plate sent to Vidu as Image1 (`garments/<id>.webp`)
 * - `prompt`: a hosted vidu-s3 6-section clothing prompt
 */

export const CLAY_EFFECT_GROUPS = ['restyle'] as const;

export type ClayEffectGroup = (typeof CLAY_EFFECT_GROUPS)[number];

export interface ClayEffect {
  id: string;
  group: ClayEffectGroup;
  /** Rail / badge label. */
  name: string;
  /** Short gallery-style kicker. */
  kicker: string;
  /** Preview accent color. */
  stud: string;
  /** Preview glyph contrast mode. */
  ink: 'dark' | 'light';
  /** Hosted vidu-s3 6-section prompt (`enhance: false`). */
  prompt: string;
  /** Deliberate visual medium used by this look. */
  style: string;
  /** UI picker portrait card (`public/brand/travel-experience/effects/*.png`). */
  referenceImage?: {
    src: string;
    alt: string;
  };
  /** Clean garment plate sent to Vidu as Image1 (`public/brand/travel-experience/garments/*.webp`). */
  garmentImagePath?: string;
}

export interface TravelClayEffect extends ClayEffect {
  referenceImage: {
    src: string;
    alt: string;
  };
  garmentImagePath: string;
}

export const DEFAULT_CLAY_EFFECT_ID = 'mexico-hombre';

const EFFECT_ROOT = '/brand/travel-experience/effects';
const GARMENT_ROOT = '/brand/travel-experience/garments';

const VIDU_HEADERS = [
  '# Multimodal Input Description',
  '# Style and Tone',
  '# Subject and Scene',
  '# Retention Analysis',
  '# Overlays',
  '# Summary',
] as const;

export function clothingLookPrompt(lock: string): string {
  return `# Multimodal Input Description
<Video1>: The reference source video for character replacement. Preserve source subject positions, poses, motion trajectories, interactions, camera movement, framing, action order and timing. Retain source content, scene structure and spatial relationships outside the declared edits.
<Image1>: Costume reference for ${lock}. Use it as the visual lock for the outfit design, fabric, colors, embroidery, headwear and accessories.

# Style and Tone
Preserve the source video's overall visual style outside the declared edits.
Apply photorealistic live-action lighting to <Subject1>. Coordinate the fabric texture, embroidery, headwear and accessories with natural scene lighting, contact shadows and edge blending.

# Subject and Scene
<Subject1>: a person wearing ${lock}, matching <Image1>. Keep the person's face from <Video1> visible.
<Scene1>: The original real-world environment and background in <Video1>.

# Retention Analysis
<Subject1>: Transfer the costume from <Image1> to the person in <Video1>. Replace only that source character clothing and gear in shots where they appear. Preserve their source position, pose, orientation, motion, trajectory, interactions, timing, face and identity.
<Scene1>: Preserve the source background and layout outside the declared edits.
<Video1>: fully_preserved for source subject positions, poses, motion trajectories, interactions, camera movement, framing, action order and timing. Retain original content outside the declared edit scopes.

# Overlays
Preserve existing screen overlays outside the declared edit scope.

# Summary
Dress the person in <Video1> in ${lock} from <Image1>, keeping their face visible. Outside the explicitly edited attributes, preserve original identities, other appearance, scene, motion, camera and timing.`;
}

export function maskedLookPrompt(lock: string): string {
  return `# Multimodal Input Description
<Video1>: The reference source video for character replacement. Preserve source subject positions, poses, motion trajectories, interactions, camera movement, framing, action order and timing. Retain source content, scene structure and spatial relationships outside the declared edits.
<Image1>: Costume reference for ${lock}. Use it as the visual lock for the full carnival costume and closed full-head costume mask.

# Style and Tone
Preserve the source video's overall visual style outside the declared edits.
Apply photorealistic live-action carnival lighting to <Subject1>. Coordinate the layered fabric, horns, painted mask details, contact shadows and edge blending with natural scene lighting.

# Subject and Scene
<Subject1>: a carnival character wearing ${lock}, matching <Image1>, with the costume mask covering the entire head.
<Scene1>: The original real-world environment and background in <Video1>.

# Retention Analysis
<Subject1>: Transfer the costume and full-head costume mask from <Image1> to the person in <Video1>. Replace that source character in shots where they appear. Preserve their source position, pose, orientation, motion, trajectory, interactions and timing.
<Scene1>: Preserve the source background and layout outside the declared edits.
<Video1>: fully_preserved for source subject positions, poses, motion trajectories, interactions, camera movement, framing, action order and timing. Retain original content outside the declared edit scopes.

# Overlays
Preserve existing screen overlays outside the declared edit scope.

# Summary
Dress the person in <Video1> in ${lock} from <Image1>, covering the head with the costume mask. Outside the explicitly edited attributes, preserve original scene, motion, camera and timing.`;
}

export function isHostedViduPrompt(prompt: string): boolean {
  return VIDU_HEADERS.every((header) => prompt.includes(header));
}

export const CLAY_EFFECTS: readonly TravelClayEffect[] = [
  {
    id: 'mexico-hombre',
    group: 'restyle',
    name: 'México · Hombre',
    kicker: 'Centro',
    stud: '#1A1A1A',
    ink: 'light',
    style: 'regional vton',
    prompt: clothingLookPrompt(
      'a traditional black Mexican charro suit with silver greca embroidery, a short jacket with silver botonadura buttons over a vest, crisp white shirt, red bow tie, silver-buckled belt, side-buttoned trousers, and an embroidered black sombrero',
    ),
    referenceImage: {
      src: `${EFFECT_ROOT}/mexico-hombre.png`,
      alt: 'México, vestuario de hombre',
    },
    garmentImagePath: `${GARMENT_ROOT}/mexico-hombre.webp`,
  },
  {
    id: 'mexico-mujer',
    group: 'restyle',
    name: 'México · Mujer',
    kicker: 'Centro',
    stud: '#C23B6E',
    ink: 'light',
    style: 'regional vton',
    prompt: clothingLookPrompt(
      'a traditional Mexican folkloric dress ensemble with a white lace-trimmed short-sleeve blouse with vibrant red and yellow floral chest embroidery, a fringed forest-green waist sash, a tiered burgundy floral-and-lace skirt, and a floral-embroidered tan sombrero',
    ),
    referenceImage: {
      src: `${EFFECT_ROOT}/mexico-mujer.png`,
      alt: 'México, vestuario de mujer',
    },
    garmentImagePath: `${GARMENT_ROOT}/mexico-mujer.webp`,
  },
  {
    id: 'peru-hombre',
    group: 'restyle',
    name: 'Perú · Hombre',
    kicker: 'Cusco',
    stud: '#8C2F2F',
    ink: 'light',
    style: 'regional vton',
    prompt: clothingLookPrompt(
      'a traditional Peruvian Andean ensemble with a deep burgundy woven poncho with white llama and geometric diamond motifs and colorful fringe over a white collared shirt, patterned chumpi sash, dark wool trousers, and a knit chullo hat',
    ),
    referenceImage: {
      src: `${EFFECT_ROOT}/peru-hombre.png`,
      alt: 'Perú, vestuario de hombre',
    },
    garmentImagePath: `${GARMENT_ROOT}/peru-hombre.webp`,
  },
  {
    id: 'peru-mujer',
    group: 'restyle',
    name: 'Perú · Mujer',
    kicker: 'Cusco',
    stud: '#C45A2A',
    ink: 'light',
    style: 'regional vton',
    prompt: clothingLookPrompt(
      'a traditional Peruvian Cusco ensemble with a floral-embroidered black long-sleeve bolero jacket beneath a striped red and pink woven lliclla shoulder shawl, a pleated black floral-embroidered pollera skirt with red lace-edged hem, and a red pom-pom montera hat',
    ),
    referenceImage: {
      src: `${EFFECT_ROOT}/peru-mujer.png`,
      alt: 'Perú, vestuario de mujer',
    },
    garmentImagePath: `${GARMENT_ROOT}/peru-mujer.webp`,
  },
  {
    id: 'colombia-arriero',
    group: 'restyle',
    name: 'Colombia · Arriero',
    kicker: 'Eje Cafetero',
    stud: '#C4A574',
    ink: 'dark',
    style: 'regional vton',
    prompt: clothingLookPrompt(
      'a traditional Colombian arriero ensemble with a crisp white rolled-sleeve button-down shirt, bright red knotted neckerchief, cream striped fringed shoulder ruana, leather crossbody carriel satchel with colorful woven flap, dark trousers, and a cream straw aguadeño hat',
    ),
    referenceImage: {
      src: `${EFFECT_ROOT}/colombia-arriero.png`,
      alt: 'Colombia, arriero',
    },
    garmentImagePath: `${GARMENT_ROOT}/colombia-arriero.webp`,
  },
  {
    id: 'colombia-chapolera',
    group: 'restyle',
    name: 'Colombia · Chapolera',
    kicker: 'Eje Cafetero',
    stud: '#6B2D5C',
    ink: 'light',
    style: 'regional vton',
    prompt: clothingLookPrompt(
      'a traditional Colombian chapolera ensemble with a white eyelet-lace ruffled blouse with yellow, blue, and red ribbon trim, woven geometric waist sash, white lace-trimmed front apron, tiered black floral skirt, and a flower-trimmed straw aguadeño hat',
    ),
    referenceImage: {
      src: `${EFFECT_ROOT}/colombia-chapolera.png`,
      alt: 'Colombia, chapolera',
    },
    garmentImagePath: `${GARMENT_ROOT}/colombia-chapolera.webp`,
  },
  {
    id: 'argentina-hombre',
    group: 'restyle',
    name: 'Argentina · Hombre',
    kicker: 'Pampeana',
    stud: '#6B3E2A',
    ink: 'light',
    style: 'regional vton',
    prompt: clothingLookPrompt(
      'a traditional Argentinian gaucho ensemble with an off-white rolled-sleeve button-down shirt, deep red knotted neckerchief, wide brown leather rastra belt with ornate silver medallions, baggy pleated black bombacha trousers, tall leather boots, and a flat-brimmed black felt hat',
    ),
    referenceImage: {
      src: `${EFFECT_ROOT}/argentina-hombre.png`,
      alt: 'Argentina, vestuario de hombre',
    },
    garmentImagePath: `${GARMENT_ROOT}/argentina-hombre.webp`,
  },
  {
    id: 'argentina-mujer',
    group: 'restyle',
    name: 'Argentina · Mujer',
    kicker: 'Pampeana',
    stud: '#2C4C7C',
    ink: 'light',
    style: 'regional vton',
    prompt: clothingLookPrompt(
      'a traditional Argentinian paisana ensemble with a cream cotton puff-sleeve blouse with eyelet lace ruffles, light sky-blue knotted silk neckerchief, wide dark brown leather belt with ornate silver buckle, and a full pleated dark indigo floral-tiered pollera skirt',
    ),
    referenceImage: {
      src: `${EFFECT_ROOT}/argentina-mujer.png`,
      alt: 'Argentina, vestuario de mujer',
    },
    garmentImagePath: `${GARMENT_ROOT}/argentina-mujer.webp`,
  },
  {
    id: 'chile-hombre',
    group: 'restyle',
    name: 'Chile · Hombre',
    kicker: 'Zona Central',
    stud: '#7A3030',
    ink: 'light',
    style: 'regional vton',
    prompt: clothingLookPrompt(
      'a traditional Chilean huaso ensemble with a burgundy and cream striped woven chamanto poncho with navy floral band and red fringe over a light collared shirt, silver-buckled leather belt, dark tailored trousers, spurred riding boots, and a black chupalla hat',
    ),
    referenceImage: {
      src: `${EFFECT_ROOT}/chile-hombre.png`,
      alt: 'Chile, vestuario de hombre',
    },
    garmentImagePath: `${GARMENT_ROOT}/chile-hombre.webp`,
  },
  {
    id: 'chile-mujer',
    group: 'restyle',
    name: 'Chile · Mujer',
    kicker: 'Zona Central',
    stud: '#A33B52',
    ink: 'light',
    style: 'regional vton',
    prompt: clothingLookPrompt(
      'a traditional Chilean cueca folk dress in white cotton printed with red roses and green leaves, with a red-and-lace ruffled square neckline, short puffed sleeves, a wide red side-bow waist sash, and a triple-tiered ruffled skirt',
    ),
    referenceImage: {
      src: `${EFFECT_ROOT}/chile-mujer.png`,
      alt: 'Chile, vestuario de mujer',
    },
    garmentImagePath: `${GARMENT_ROOT}/chile-mujer.webp`,
  },
  {
    id: 'puerto-rico-rojo-amarillo',
    group: 'restyle',
    name: 'Puerto Rico · Rojo / Amarillo',
    kicker: 'Loíza',
    stud: '#E23B2F',
    ink: 'light',
    style: 'regional vton',
    prompt: maskedLookPrompt(
      'a vibrant Puerto Rican carnival vejigante fustán bat-wing jumpsuit covered in layered jagged ruffles of bright red, orange, and golden yellow fabric, cinched with a tasseled rope waist belt, and a full-head closed vejigante mask with curved horns, dotted carnival paint, and carved fangs',
    ),
    referenceImage: {
      src: `${EFFECT_ROOT}/puerto-rico-rojo-amarillo.png`,
      alt: 'Puerto Rico, vejigante rojo y amarillo',
    },
    garmentImagePath: `${GARMENT_ROOT}/puerto-rico-rojo-amarillo.webp`,
  },
  {
    id: 'puerto-rico-azul-verde',
    group: 'restyle',
    name: 'Puerto Rico · Azul / Verde',
    kicker: 'Loíza',
    stud: '#1F6B4A',
    ink: 'light',
    style: 'regional vton',
    prompt: maskedLookPrompt(
      'a vibrant Puerto Rican carnival vejigante fustán bat-wing jumpsuit and ruffled shoulder cape in layered royal blue and bright lime green fabric with cowrie shell chest trim, and a full-head closed vejigante mask with curved horns, dotted blue-and-green carnival paint, and carved fangs',
    ),
    referenceImage: {
      src: `${EFFECT_ROOT}/puerto-rico-azul-verde.png`,
      alt: 'Puerto Rico, vejigante azul y verde',
    },
    garmentImagePath: `${GARMENT_ROOT}/puerto-rico-azul-verde.webp`,
  },
];

export function getClayEffect(id: string): TravelClayEffect {
  const found = CLAY_EFFECTS.find((effect) => effect.id === id);
  if (found) return found;
  const fallback = CLAY_EFFECTS[0];
  if (!fallback) {
    throw new Error('Travel effect catalog is empty');
  }
  return fallback;
}

export function requireClayEffect(id: string): TravelClayEffect {
  const found = CLAY_EFFECTS.find((effect) => effect.id === id);
  if (!found) {
    throw new Error(`Unknown travel look "${id}"`);
  }
  return found;
}

export function effectsInGroup(group: ClayEffectGroup): readonly TravelClayEffect[] {
  return CLAY_EFFECTS.filter((effect) => effect.group === group);
}
