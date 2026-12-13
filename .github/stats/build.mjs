// Collects player statistics from the Pterodactyl panel and writes one JSON file for stats/index.html.
// Runs in GitHub Actions (.github/workflows/stats.yml); the key comes from the PTERO_API_KEY secret.
// Usage: node .github/stats/build.mjs <output file> [cache folder]
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { loadRussian } from './lib/lang.mjs';
import { PanelClient } from './lib/panel.mjs';
import { snapshot, StatsCollector } from './lib/stats.mjs';

const env = name => process.env[name]?.trim() || '';
const [output = 'out/stats.json', cache = '.stats-cache'] = process.argv.slice(2);
const key = env('PTERO_API_KEY');
const server = env('PTERO_SERVER');
if (!key || !server) {
  console.error('Нет PTERO_API_KEY или PTERO_SERVER: добавь секрет PTERO_API_KEY в настройках репозитория.');
  process.exit(1);
}

const client = new PanelClient(env('PTERO_URL') || 'https://mgr.hosting-minecraft.pro', key, server);
const lang = await loadRussian(join(cache, 'ru_ru.json'));
const collector = new StatsCollector(client, join(cache, 'stats-cache.json'));
await collector.sync();
if (collector.error) {
  // Keep the last published file instead of replacing it with an empty one.
  console.error('Статистика не обновлена:', collector.error);
  process.exit(1);
}
const state = await client.resources().catch(() => null);

const data = snapshot(collector.list(), lang, { updated: collector.lastSync, error: null, refreshSeconds: 60, server: state });
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, JSON.stringify(data));
console.log(`Игроков: ${data.players.length}, файл: ${output}`);
