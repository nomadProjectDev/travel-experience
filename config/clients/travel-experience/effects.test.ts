import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  CLAY_EFFECTS,
  DEFAULT_CLAY_EFFECT_ID,
  effectsInGroup,
  getClayEffect,
  isHostedViduPrompt,
} from './effects';
import { promptByteLength } from '../../../src/services/vidu/protocol';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, '../../..');

describe('travel experience Vidu catalog', () => {
  it('keeps México hombre as the catalog fallback, in the approved poster order', () => {
    expect(DEFAULT_CLAY_EFFECT_ID).toBe('mexico-hombre');
    expect(CLAY_EFFECTS.map((effect) => effect.id)).toEqual([
      'mexico-hombre',
      'mexico-mujer',
      'peru-hombre',
      'peru-mujer',
      'colombia-arriero',
      'colombia-chapolera',
      'argentina-hombre',
      'argentina-mujer',
      'chile-hombre',
      'chile-mujer',
      'puerto-rico-rojo-amarillo',
      'puerto-rico-azul-verde',
    ]);
    expect(CLAY_EFFECTS.map((effect) => effect.name)).toEqual([
      'México · Hombre',
      'México · Mujer',
      'Perú · Hombre',
      'Perú · Mujer',
      'Colombia · Arriero',
      'Colombia · Chapolera',
      'Argentina · Hombre',
      'Argentina · Mujer',
      'Chile · Hombre',
      'Chile · Mujer',
      'Puerto Rico · Rojo / Amarillo',
      'Puerto Rico · Azul / Verde',
    ]);
  });

  it('pairs every look with an existing UI card PNG and a verified <400 KB clean garment WebP plate', () => {
    const ids = new Set<string>();
    for (const effect of CLAY_EFFECTS) {
      expect(ids.has(effect.id)).toBe(false);
      ids.add(effect.id);
      expect(effect.group).toBe('restyle');
      expect('omitReferenceImage' in effect).toBe(false);

      expect(effect.referenceImage.src).toBe(
        `/brand/travel-experience/effects/${effect.id}.png`,
      );
      expect(effect.garmentImagePath).toBe(
        `/brand/travel-experience/garments/${effect.id}.webp`,
      );

      const cardDiskPath = path.join(projectRoot, 'public', effect.referenceImage.src);
      const garmentDiskPath = path.join(projectRoot, 'public', effect.garmentImagePath);
      expect(existsSync(cardDiskPath)).toBe(true);
      expect(existsSync(garmentDiskPath)).toBe(true);

      const cardStat = statSync(cardDiskPath);
      const garmentStat = statSync(garmentDiskPath);
      expect(cardStat.size).toBeGreaterThan(0);
      expect(garmentStat.size).toBeGreaterThan(10 * 1024);
      expect(garmentStat.size).toBeLessThan(400 * 1024);
    }

    expect(effectsInGroup('restyle')).toHaveLength(12);
    expect(getClayEffect('nope').id).toBe('mexico-hombre');
  });

  it('uses hosted vidu-s3 6-section prompts and keeps clothing faces visible', () => {
    for (const effect of CLAY_EFFECTS) {
      const prompt = effect.prompt.trim();
      expect(isHostedViduPrompt(prompt)).toBe(true);
      expect(promptByteLength(prompt)).toBeLessThanOrEqual(8192);
      expect(prompt).toContain('<Image1>');
      expect(prompt).toContain('<Video1>');
    }

    expect(getClayEffect('mexico-hombre').prompt).toMatch(/keeping their face visible/i);
    expect(getClayEffect('chile-mujer').prompt).toMatch(/keeping their face visible/i);
    expect(getClayEffect('puerto-rico-rojo-amarillo').prompt).toMatch(/vejigante/i);
    expect(getClayEffect('puerto-rico-rojo-amarillo').prompt).toMatch(/costume mask/i);
    expect(getClayEffect('puerto-rico-azul-verde').prompt).toMatch(/costume mask/i);
  });
});
