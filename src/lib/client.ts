export type Media = { id: number; url: string; type: 'image' | 'video'; filename: string };

export type Story = {
  id: number;
  source_key?: string | null;
  author: string;
  relationship: string;
  title: string;
  body: string;
  email?: string;
  video_url?: string;
  status?: 'pending' | 'approved' | 'rejected';
  display_order?: number;
  is_original?: number;
  created_at?: string;
  published_at?: string;
  media?: Media[];
};

export type SiteConfig = {
  playlistUrl: string;
  turnstileSiteKey: string;
  submissionsEnabled: boolean;
  mediaEnabled: boolean;
  localMode: boolean;
  adminConfigured: boolean;
};

export const DEFAULT_SPOTIFY_URL = 'https://open.spotify.com/playlist/7vcavs6zf0eYz9CjHrnKei';

export function spotifyEmbed(url: string) {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname.replace(/^\/intl-[a-z]{2}\//, '/');
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'open.spotify.com' || !/^\/(track|playlist|album|artist)\/[A-Za-z0-9]+\/?$/.test(path)) return null;
    return `https://open.spotify.com/embed${path.replace(/\/$/, '')}?theme=0`;
  } catch { return null; }
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(path, { ...options, credentials: 'same-origin', cache: 'no-store', signal: controller.signal });
    const type = response.headers.get('content-type') || '';
    if (!type.includes('application/json')) throw new Error('Não foi possível acessar o serviço. Tente novamente em instantes.');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Não foi possível concluir. Tente novamente.');
    return data as T;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw new Error('A conexão demorou a responder. Tente novamente.');
    if (error instanceof TypeError) throw new Error('Sem conexão com o memorial. Confira sua internet e tente novamente.');
    throw error;
  } finally { clearTimeout(timeout); }
}

export function jsonRequest(body: unknown, method = 'POST'): RequestInit {
  return { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
}

export function messageFrom(error: unknown) {
  return error instanceof Error ? error.message : 'Não foi possível concluir. Tente novamente.';
}
