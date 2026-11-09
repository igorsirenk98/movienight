const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

// Представляемся краулером Telegram, чтобы сайт отдал полную версию с OG-тегами
const TELEGRAM_UA = 'TelegramBot (like TwitterBot)';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: cors });
  }

  try {
    const { url } = await req.json();
    if (!url) {
      return new Response(JSON.stringify({ error: 'URL required' }), {
        status: 400,
        headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const res = await fetch(url, {
      headers: {
        'User-Agent': TELEGRAM_UA,
        Accept: 'text/html',
      },
      redirect: 'follow',
    });

    if (!res.ok) {
      return new Response(
        JSON.stringify({ error: `Fetch failed: ${res.status}` }),
        {
          status: 502,
          headers: { ...cors, 'Content-Type': 'application/json' },
        },
      );
    }

    const html = await res.text();

    const ogImage =
      html.match(
        /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
      )?.[1] ||
      html.match(
        /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
      )?.[1];

    let posterUrl = ogImage ?? null;
    if (posterUrl && !/^https?:\/\//i.test(posterUrl)) {
      posterUrl = new URL(posterUrl, url).href;
    }

    return new Response(JSON.stringify({ posterUrl }), {
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});
