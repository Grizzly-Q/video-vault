export type Platform = 'YouTube' | 'Instagram';
export type Quality = '720' | '1080' | 'best';

export function validateVideoURL(input: unknown): { url: string; platform: Platform } {
  if (typeof input !== 'string' || input.length > 2048) throw new Error('Introduce un enlace válido.');
  let url: URL;
  try { url = new URL(input.trim()); } catch { throw new Error('Introduce un enlace completo (https://).'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) throw new Error('Solo enlaces HTTPS públicos de YouTube o Instagram.');
  const host = url.hostname.toLowerCase();
  let id: string | undefined;
  if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'].includes(host)) {
    if (host === 'youtu.be') id = /^\/([\w-]{11})\/?$/.exec(url.pathname)?.[1];
    else if (url.pathname === '/watch') id = url.searchParams.get('v') ?? undefined;
    else id = /^\/shorts\/([\w-]{11})\/?$/.exec(url.pathname)?.[1];
    if (!id || !/^[\w-]{11}$/.test(id)) throw new Error('Elige un video individual de YouTube.');
    return { url: 'https://www.youtube.com/watch?v=' + id, platform: 'YouTube' };
  }
  if (['instagram.com', 'www.instagram.com'].includes(host)) {
    const m = /^\/(reel|p|tv)\/([\w-]+)\/?$/.exec(url.pathname);
    if (!m) throw new Error('Elige un Reel o una publicación individual de Instagram.');
    return { url: 'https://www.instagram.com/' + m[1] + '/' + m[2] + '/', platform: 'Instagram' };
  }
  throw new Error('Solo se admiten enlaces de YouTube e Instagram.');
}

export function validateQuality(input: unknown): Quality {
  if (input === '720' || input === '1080' || input === 'best') return input;
  throw new Error('Calidad no válida.');
}
