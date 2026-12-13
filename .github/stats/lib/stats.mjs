import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { categoryLabel, shortKey, statLabel } from './lang.mjs';

/**
 * Parses a world/stats/<uuid>.json file (Minecraft 1.13+). Returns category → stat key → value,
 * without the "minecraft:" prefix and without zero values.
 */
export function parseStats(text) {
  const raw = JSON.parse(text).stats ?? {};
  const stats = {};
  for (const [category, values] of Object.entries(raw)) {
    const entries = Object.entries(values).filter(([, value]) => typeof value === 'number' && value !== 0);
    if (entries.length) stats[shortKey(category)] = Object.fromEntries(entries.map(([key, value]) => [shortKey(key), value]));
  }
  return stats;
}

/** Ore blocks counted together: normal, deepslate and nether variants of the same resource. */
export const ores = {
  netherite: ['ancient_debris'],
  diamond: ['diamond_ore', 'deepslate_diamond_ore'],
  emerald: ['emerald_ore', 'deepslate_emerald_ore'],
  gold: ['gold_ore', 'deepslate_gold_ore', 'nether_gold_ore'],
  iron: ['iron_ore', 'deepslate_iron_ore'],
  copper: ['copper_ore', 'deepslate_copper_ore'],
  coal: ['coal_ore', 'deepslate_coal_ore'],
  lapis: ['lapis_ore', 'deepslate_lapis_ore'],
  redstone: ['redstone_ore', 'deepslate_redstone_ore'],
  quartz: ['nether_quartz_ore'],
};

const sum = (values = {}, match = () => true) => Object.entries(values).reduce((total, [key, value]) => total + (match(key) ? value : 0), 0);

/** Headline numbers. Distances are in centimetres, times in ticks, damage in tenths of a health point. */
export function summarize(stats) {
  const custom = stats.custom ?? {};
  return {
    playTime: custom.play_time ?? custom.play_one_minute ?? 0,
    walked: (custom.walk_one_cm ?? 0) + (custom.sprint_one_cm ?? 0) + (custom.crouch_one_cm ?? 0),
    travelled: sum(custom, key => key.endsWith('_one_cm')),
    mobKills: custom.mob_kills ?? 0,
    playerKills: custom.player_kills ?? 0,
    deaths: custom.deaths ?? 0,
    mined: sum(stats.mined),
    used: sum(stats.used),
    crafted: sum(stats.crafted),
    jumps: custom.jump ?? 0,
    damageDealt: custom.damage_dealt ?? 0,
    ores: Object.fromEntries(Object.entries(ores).map(([ore, blocks]) => [ore, blocks.reduce((total, block) => total + (stats.mined?.[block] ?? 0), 0)])),
  };
}

/** Keeps every player's statistics in sync with the server, downloading only files that changed. */
export class StatsCollector {
  constructor(source, cacheFile) {
    this.source = source;
    this.cacheFile = cacheFile;
    this.players = new Map();
    this.level = undefined;
    this.lastSync = 0;
    this.error = null;
    if (cacheFile && existsSync(cacheFile)) {
      try { for (const player of JSON.parse(readFileSync(cacheFile, 'utf8'))) this.players.set(player.uuid, player); }
      catch { /* A broken cache is rebuilt on the next sync. */ }
    }
  }

  /** World folder from server.properties (level-name), read again every hour. */
  async world(now) {
    if (this.level && now - this.level.at < 3_600_000) return this.level.name;
    const properties = await this.source.read('/server.properties').catch(() => '');
    const name = /^level-name=(.+)$/m.exec(properties)?.[1]?.trim() || 'world';
    this.level = { name, at: now };
    return name;
  }

  /**
   * Minecraft 26.x keeps statistics in <world>/players/stats, older versions in <world>/stats.
   * The folder that answers is remembered until it stops answering.
   */
  async statsFiles(world) {
    const candidates = [this.statsDir, `/${world}/players/stats`, `/${world}/stats`].filter(Boolean);
    let lastError;
    for (const directory of new Set(candidates)) {
      try {
        const files = await this.source.list(directory);
        this.statsDir = directory;
        return { directory, files };
      } catch (error) {
        // Only a missing folder means "try the other layout"; a rejected key or an outage is reported as is.
        if (!/Не найдено/.test(error.message)) throw error;
        lastError = error;
      }
    }
    this.statsDir = undefined;
    throw new Error(`Папка статистики не найдена (${world}/players/stats или ${world}/stats): ${lastError?.message ?? ''}`.trim());
  }

  async sync(now = Date.now()) {
    try {
      const world = await this.world(now);
      const { directory, files: listed } = await this.statsFiles(world);
      const files = listed.filter(file => file.is_file && file.name.endsWith('.json'));
      const names = new Map();
      try { for (const entry of JSON.parse(await this.source.read('/usercache.json'))) names.set(entry.uuid, entry.name); }
      catch { /* Old names are kept. */ }
      const seen = new Set();
      for (const file of files) {
        const uuid = file.name.slice(0, -5);
        seen.add(uuid);
        const known = this.players.get(uuid);
        const name = names.get(uuid) ?? known?.name ?? uuid.slice(0, 8);
        if (known && known.modified === file.modified_at) { known.name = name; continue; }
        try {
          this.players.set(uuid, { uuid, name, modified: file.modified_at, stats: parseStats(await this.source.read(`${directory}/${file.name}`)) });
        } catch (error) { console.warn('Файл статистики не прочитан:', file.name, error.message); }
      }
      for (const uuid of this.players.keys()) if (!seen.has(uuid)) this.players.delete(uuid);
      this.lastSync = now;
      this.error = null;
      if (this.cacheFile) {
        mkdirSync(dirname(this.cacheFile), { recursive: true });
        writeFileSync(this.cacheFile, JSON.stringify([...this.players.values()]));
      }
    } catch (error) {
      this.error = error.message ?? String(error);
    }
  }

  list() { return [...this.players.values()]; }
}

/** Everything the page needs, with Russian labels for every key that occurs. */
export function snapshot(players, lang, extra) {
  const labels = {};
  const categories = {};
  for (const player of players) {
    for (const [category, values] of Object.entries(player.stats)) {
      categories[category] ??= categoryLabel(lang, category);
      for (const key of Object.keys(values)) labels[`${category}/${key}`] ??= statLabel(lang, category, key);
    }
  }
  return {
    ...extra, categories, labels,
    players: players.map(player => ({ uuid: player.uuid, name: player.name, summary: summarize(player.stats), stats: player.stats })),
  };
}
