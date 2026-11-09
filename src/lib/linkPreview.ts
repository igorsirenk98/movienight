// Список прокси в порядке приоритета. Если первый не ответил — идём ко второму.
const PROXIES = [
  (url: string) => `https://proxy.cors.dev/${url}`,
  (url: string) => `https://corsproxy.io/?url=${encodeURIComponent(url)}`,
  (url: string) =>
    `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
];

async function fetchHtml(url: string): Promise<string | null> {
  for (const makeProxyUrl of PROXIES) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);

      const res = await fetch(makeProxyUrl(url), {
        credentials: 'omit',
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!res.ok) continue;
      const html = await res.text();
      if (html && html.length > 200) return html;
    } catch {
      // пробуем следующий прокси
    }
  }
  return null;
}

/**
 * Достаёт URL картинки-обложки из HTML страницы.
 * Ищет og:image, og:image:secure_url, twitter:image, twitter:image:src.
 * Возвращает null, если ничего не нашёл.
 */
export async function fetchPosterFromUrl(
  pageUrl: string,
): Promise<string | null> {
  try {
    const html = await fetchHtml(pageUrl);
    if (!html) return null;

    const doc = new DOMParser().parseFromString(html, 'text/html');
    const pick = (selector: string) =>
      doc.querySelector(selector)?.getAttribute('content')?.trim() || null;

    const raw =
      pick('meta[property="og:image:secure_url"]') ||
      pick('meta[property="og:image"]') ||
      pick('meta[name="twitter:image"]') ||
      pick('meta[name="twitter:image:src"]');

    if (!raw) return null;

    // Относительный URL → абсолютный
    return new URL(raw, pageUrl).href;
  } catch {
    return null;
  }
}
