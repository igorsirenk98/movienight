import { createClient } from '@supabase/supabase-js';

// ─────────────────────────────────────────────────────────────
// Telegram-бот для Movienight
// Принимает вебхук от Telegram, ищет фильм в TMDB и добавляет карточку в Supabase.
// ─────────────────────────────────────────────────────────────

type TgUser = { id: number; first_name?: string; username?: string };
type TgMessage = {
  message_id: number;
  chat: { id: number };
  from?: TgUser;
  text?: string;
};
type TgCallback = {
  id: string;
  from: TgUser;
  data?: string;
  message?: TgMessage;
};
type TgUpdate = { message?: TgMessage; callback_query?: TgCallback };

type MediaType = 'movie' | 'tv';
type TmdbResult = {
  id: number;
  media_type: string;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
};

const IMG_BASE = 'https://image.tmdb.org/t/p/w500';

// Жанры TMDB (ru-RU) → жанры, которые есть на вашем сайте (src/lib/genres.ts)
const GENRE_MAP: Record<string, string> = {
  Боевик: 'Боевик',
  Комедия: 'Комедия',
  Драма: 'Драма',
  Ужасы: 'Ужасы',
  Фантастика: 'Фантастика',
  Фэнтези: 'Фэнтези',
  Триллер: 'Триллер',
  Детектив: 'Детектив',
  Мультфильм: 'Мультфильм',
  Анимация: 'Мультфильм',
  Документальный: 'Документальный',
  Мелодрама: 'Романтика',
  'Фантастика и фэнтези': 'Фантастика',
  'Боевик и Приключения': 'Боевик',
};

// ── Telegram ────────────────────────────────────────────────

async function tg(method: string, body: Record<string, unknown>) {
  const res = await fetch(
    `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    },
  );
  return res.json();
}

const say = (
  chatId: number,
  text: string,
  extra: Record<string, unknown> = {},
) => tg('sendMessage', { chat_id: chatId, text, ...extra });

// ── TMDB ────────────────────────────────────────────────────

async function tmdb(path: string, params: Record<string, string> = {}) {
  const qs = new URLSearchParams({ language: 'ru-RU', ...params });
  const res = await fetch(`https://api.themoviedb.org/3${path}?${qs}`, {
    headers: {
      Authorization: `Bearer ${process.env.TMDB_READ_TOKEN}`,
      accept: 'application/json',
    },
  });
  if (!res.ok) throw new Error(`TMDB вернул ${res.status}`);
  return res.json();
}

const yearOf = (r: TmdbResult) =>
  (r.release_date ?? r.first_air_date ?? '').slice(0, 4);

// ── Разбор фразы пользователя ──────────────────────────────

function parseQuery(text: string): { title: string; year?: string } {
  let t = text.trim();
  t = t.replace(/^\/\w+(@\w+)?\s*/, ''); // /add, /start
  t = t.replace(
    /^(пожалуйста[,\s]+)?(мне\s+нужна\s+ссылка\s+на|добавь(?:те)?|добавить|найди|найти|нужен|нужна|хочу\s+посмотреть)\s+/i,
    '',
  );
  t = t.replace(/^(в\s+)?карточк\S*\s+/i, '');
  t = t.replace(/^(фильм\S*|кино|сериал\S*)\s+/i, '');
  t = t.replace(/\s+на\s+(мой\s+)?сайт\.?$/i, '');
  t = t.replace(/[«»"“”]/g, '').trim();

  const m = t.match(/^(.+?)[\s,(]+((?:19|20)\d{2})\)?$/);
  if (m) return { title: m[1].trim(), year: m[2] };
  return { title: t };
}

// ── Supabase ────────────────────────────────────────────────

function db() {
  const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key)
    throw new Error('Не заданы SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY');
  return createClient(url, key, { auth: { persistSession: false } });
}

async function addTitle(type: MediaType, id: number, addedBy: string) {
  const d = await tmdb(`/${type}/${id}`);
  const title: string = d.title ?? d.name;
  const year = (d.release_date ?? d.first_air_date ?? '').slice(0, 4);
  const url = `https://www.themoviedb.org/${type}/${id}`;
  const posterUrl: string | null = d.poster_path
    ? IMG_BASE + d.poster_path
    : null;

  const genre =
    ((d.genres ?? []) as { name: string }[])
      .map((g) => GENRE_MAP[g.name])
      .find(Boolean) ?? null;

  const supabase = db();

  // Не дублируем уже добавленное
  const { data: dup } = await supabase
    .from('movies')
    .select('id')
    .eq('url', url)
    .limit(1);
  if (dup && dup.length > 0) {
    return { duplicate: true as const, title, year };
  }

  // Колонка «Хотим посмотреть» (та же логика, что в Board.tsx), иначе первая
  const { data: cats, error: catErr } = await supabase
    .from('categories')
    .select('id, name, order')
    .order('order');
  if (catErr || !cats || cats.length === 0) {
    throw new Error(
      'Не нашёл колонки: ' + (catErr?.message ?? 'таблица categories пуста'),
    );
  }
  const category =
    cats.find((c) => {
      const n = c.name.toLowerCase();
      return n.includes('хотим') || n.includes('хочу') || n.includes('want');
    }) ?? cats[0];

  // Ставим карточку в конец колонки
  const { data: last } = await supabase
    .from('movies')
    .select('order')
    .eq('category_id', category.id)
    .order('order', { ascending: false })
    .limit(1);
  const nextOrder = ((last?.[0]?.order as number | undefined) ?? -1) + 1;

  const { error } = await supabase.from('movies').insert({
    title,
    url,
    genre,
    poster_url: posterUrl,
    category_id: category.id,
    order: nextOrder,
    created_by: null,
    created_by_name: addedBy,
  });
  if (error) throw new Error('Supabase: ' + error.message);

  return {
    duplicate: false as const,
    title,
    year,
    column: category.name as string,
  };
}

// ── Логика бота ─────────────────────────────────────────────

function isAllowed(user?: TgUser) {
  if (!user) return false;
  const allowed = (process.env.TELEGRAM_ALLOWED_USER_ID ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return allowed.includes(String(user.id));
}

const doneText = (r: Awaited<ReturnType<typeof addTitle>>) =>
  r.duplicate
    ? `Этот фильм уже есть на сайте: ${r.title}${r.year ? ` (${r.year})` : ''}`
    : `✅ Добавил: ${r.title}${r.year ? ` (${r.year})` : ''}\nКолонка: ${r.column}`;

async function handleText(msg: TgMessage) {
  const chatId = msg.chat.id;
  const text = msg.text?.trim();
  if (!text) return;

  if (/^\/start/.test(text)) {
    await say(
      chatId,
      'Напишите, какой фильм добавить, например:\n«добавь Начало» или «добавь Интерстеллар 2014»',
    );
    return;
  }

  const { title, year } = parseQuery(text);
  if (!title) {
    await say(
      chatId,
      'Не понял название. Напишите, например: «добавь Начало».',
    );
    return;
  }

  const data = await tmdb('/search/multi', {
    query: title,
    include_adult: 'false',
  });
  let results = ((data.results ?? []) as TmdbResult[]).filter(
    (r) => r.media_type === 'movie' || r.media_type === 'tv',
  );

  if (year) {
    const sameYear = results.filter((r) => yearOf(r) === year);
    if (sameYear.length > 0) results = sameYear;
  }
  results = results.slice(0, 5);

  if (results.length === 0) {
    await say(
      chatId,
      `Ничего не нашёл по запросу «${title}». Попробуйте написать название иначе.`,
    );
    return;
  }

  const addedBy = msg.from?.first_name ?? 'Telegram';

  if (results.length === 1) {
    const r = results[0];
    const res = await addTitle(r.media_type as MediaType, r.id, addedBy);
    await say(chatId, doneText(res));
    return;
  }

  await say(chatId, 'Нашлось несколько вариантов. Какой добавить?', {
    reply_markup: {
      inline_keyboard: results.map((r) => [
        {
          text: `${r.title ?? r.name}${yearOf(r) ? ` (${yearOf(r)})` : ''}${r.media_type === 'tv' ? ' — сериал' : ''}`,
          callback_data: `add:${r.media_type}:${r.id}`,
        },
      ]),
    },
  });
}

async function handleCallback(cb: TgCallback) {
  const chatId = cb.message?.chat.id;
  const messageId = cb.message?.message_id;
  const m = cb.data?.match(/^add:(movie|tv):(\d+)$/);
  if (!m || !chatId || !messageId) {
    await tg('answerCallbackQuery', { callback_query_id: cb.id });
    return;
  }

  await tg('answerCallbackQuery', {
    callback_query_id: cb.id,
    text: 'Добавляю…',
  });
  const res = await addTitle(
    m[1] as MediaType,
    Number(m[2]),
    cb.from.first_name ?? 'Telegram',
  );
  await tg('editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text: doneText(res),
  });
}

// ── Точка входа (Vercel Function) ───────────────────────────

export async function POST(request: Request) {
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (
    !secret ||
    request.headers.get('x-telegram-bot-api-secret-token') !== secret
  ) {
    return new Response('forbidden', { status: 403 });
  }

  let update: TgUpdate;
  try {
    update = await request.json();
  } catch {
    return new Response('ok');
  }

  const from = update.message?.from ?? update.callback_query?.from;
  if (!isAllowed(from)) return new Response('ok'); // чужим не отвечаем

  const chatId =
    update.message?.chat.id ?? update.callback_query?.message?.chat.id;

  try {
    if (update.callback_query) await handleCallback(update.callback_query);
    else if (update.message) await handleText(update.message);
  } catch (err) {
    console.error(err);
    if (chatId) {
      await say(
        chatId,
        '⚠️ Не получилось: ' +
          (err instanceof Error ? err.message : String(err)),
      );
    }
  }

  // Всегда отвечаем 200, иначе Telegram будет слать то же сообщение повторно
  return new Response('ok');
}
