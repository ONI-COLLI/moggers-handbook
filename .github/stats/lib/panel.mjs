/**
 * Reads files and live state of one server through the Pterodactyl client API.
 * The key is a client API key from the panel (Account → API Credentials).
 */
export class PanelClient {
  constructor(url, key, server) {
    this.base = `${url.replace(/\/$/, '')}/api/client/servers/${server}`;
    this.key = key;
  }

  async request(path) {
    const response = await fetch(`${this.base}${path}`, {
      headers: { Authorization: `Bearer ${this.key}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(20_000),
    });
    if (response.status === 401 || response.status === 403) throw new Error('Панель отклонила ключ API: проверь PTERO_API_KEY и доступ к серверу');
    if (response.status === 404) throw new Error(`Не найдено на сервере: ${decodeURIComponent(path)}`);
    if (response.status === 429) throw new Error('Панель просит подождать: слишком много запросов');
    if (!response.ok) throw new Error(`Панель ответила HTTP ${response.status}`);
    return response;
  }

  /** Directory listing: [{ name, is_file, modified_at }]. */
  async list(directory) {
    const body = await (await this.request(`/files/list?directory=${encodeURIComponent(directory)}`)).json();
    return body.data.map(item => item.attributes);
  }

  async read(file) {
    return (await this.request(`/files/contents?file=${encodeURIComponent(file)}`)).text();
  }

  /** Whether the server is running, with CPU, memory and uptime. */
  async resources() {
    const { attributes } = await (await this.request('/resources')).json();
    return {
      state: attributes.current_state,
      cpu: attributes.resources?.cpu_absolute ?? 0,
      memory: attributes.resources?.memory_bytes ?? 0,
      uptime: attributes.resources?.uptime ?? 0,
    };
  }
}
