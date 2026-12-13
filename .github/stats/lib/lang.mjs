import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

/**
 * Russian names of blocks, items, mobs and statistics from the game's own ru_ru translation,
 * downloaded through Mojang's public asset index. Cached on disk and refreshed weekly.
 */
const manifestUrl = 'https://piston-meta.mojang.com/mc/game/version_manifest_v2.json';
const week = 7 * 86_400_000;

async function json(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
  return response.json();
}

async function download() {
  const manifest = await json(manifestUrl);
  const version = manifest.versions.find(item => item.id === manifest.latest.release);
  if (!version) throw new Error('Версия Minecraft не найдена');
  const details = await json(version.url);
  const index = await json(details.assetIndex.url);
  const hash = index.objects['minecraft/lang/ru_ru.json']?.hash;
  if (!hash) throw new Error('Русский перевод не найден');
  return json(`https://resources.download.minecraft.net/${hash.slice(0, 2)}/${hash}`);
}

export async function loadRussian(cacheFile) {
  const cached = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, 'utf8')) : undefined;
  if (cached && Date.now() - statSync(cacheFile).mtimeMs < week) return cached;
  try {
    const lang = await download();
    mkdirSync(dirname(cacheFile), { recursive: true });
    writeFileSync(cacheFile, JSON.stringify(lang));
    return lang;
  } catch (error) {
    console.warn('Русские названия Minecraft не загружены:', error.message);
    return cached ?? {};
  }
}

const categoryNames = {
  custom: 'Общее', mined: 'Добыто', used: 'Использовано', crafted: 'Создано', broken: 'Сломано',
  picked_up: 'Подобрано', dropped: 'Выброшено', killed: 'Убито', killed_by: 'Убит',
};

/** "minecraft:water_bucket" → "water_bucket"; other namespaces keep their prefix. */
export const shortKey = key => key.replace(/^minecraft:/, '');
const pretty = key => key.replace(/^[a-z0-9_]+:/, '').replace(/_/g, ' ').replace(/^\w/, letter => letter.toUpperCase());

export const categoryLabel = (lang, category) => categoryNames[category] ?? lang[`stat_type.minecraft.${category}`] ?? pretty(category);

export function statLabel(lang, category, key) {
  if (category === 'custom') return lang[`stat.minecraft.${key}`] ?? pretty(key);
  if (category === 'killed' || category === 'killed_by') return lang[`entity.minecraft.${key}`] ?? pretty(key);
  return lang[`block.minecraft.${key}`] ?? lang[`item.minecraft.${key}`] ?? pretty(key);
}
