import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return json({ error: 'Unauthorized' }, 401);

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return json({ error: 'Unauthorized' }, 401);

    const body = await req.json();
    const { type, movieId, commentId } = body;

    if (!type || (!movieId && !commentId)) {
      return json({ error: 'type and id required' }, 400);
    }

    const webhookUrl = Deno.env.get('DISCORD_WEBHOOK_URL');
    if (!webhookUrl) return json({ error: 'Webhook not configured' }, 500);

    const userName =
      user.user_metadata.full_name ??
      user.user_metadata.name ??
      user.user_metadata.user_name ??
      'Кто-то';

    let embed: Record<string, unknown>;

    if (type === 'movie') {
      const { data: movie, error } = await supabase
        .from('movies')
        .select('title, url, genre')
        .eq('id', movieId)
        .single();

      if (error || !movie) return json({ error: 'Movie not found' }, 404);

      const fields: { name: string; value: string; inline?: boolean }[] = [];
      if (movie.genre) {
        fields.push({ name: 'Жанр', value: movie.genre, inline: true });
      }

      embed = {
        title: `🎬 ${movie.title}`,
        url: movie.url ?? undefined,
        description: `**${userName}** предлагает посмотреть`,
        color: 0x3ecf8e,
        fields,
        timestamp: new Date().toISOString(),
      };
    } else if (type === 'comment') {
      const { data: comment, error } = await supabase
        .from('comments')
        .select('content, user_name, movie_id, movies(title, url)')
        .eq('id', commentId)
        .single();

      if (error || !comment) return json({ error: 'Comment not found' }, 404);

      const movie = (comment as any).movies;
      const commentUserName = comment.user_name ?? userName;
      const movieTitle = movie?.title ?? '…';

      const description = `**${commentUserName}** оставил комментарий к фильму **${movieTitle}**\n\n> ${comment.content}`;

      embed = {
        title: `💬 Новый комментарий`,
        url: movie?.url ?? undefined,
        description: description.slice(0, 4000),
        color: 0x3ecf8e,
        timestamp: new Date().toISOString(),
      };
    } else {
      return json({ error: 'Unknown type' }, 400);
    }

    const discordRes = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ embeds: [embed] }),
    });

    if (!discordRes.ok) {
      const text = await discordRes.text();
      throw new Error(`Discord error ${discordRes.status}: ${text}`);
    }

    return json({ ok: true });
  } catch (err) {
    return json(
      { error: err instanceof Error ? err.message : String(err) },
      500,
    );
  }
});
