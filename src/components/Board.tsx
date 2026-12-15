import { useEffect, useRef, useState } from 'react';
import {
  DndContext,
  DragOverlay,
  pointerWithin,
  rectIntersection,
  closestCenter,
} from '@dnd-kit/core';
import type {
  CollisionDetection,
  DragEndEvent,
  DragStartEvent,
  DragOverEvent,
} from '@dnd-kit/core';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import Column from './Column';
import RandomMovieModal from './RandomMovieModal';
import type { Category, Comment, Movie } from '../types';

// ─────────────────────────────────────────────────────────────
// Кастомный детектор коллизий: сначала колонка по курсору,
// затем ближайшая карточка внутри неё.
// ─────────────────────────────────────────────────────────────
const customCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  const containerCollisions = pointerCollisions.length
    ? pointerCollisions
    : rectIntersection(args);

  const columnCollisions = containerCollisions.filter(
    (c) => c.data?.droppableContainer?.data?.current?.type === 'category',
  );

  if (columnCollisions.length === 0) {
    return closestCenter(args);
  }

  const activeColumnId =
    columnCollisions[0].data?.droppableContainer?.data?.current?.containerId;

  const cardCollisions = closestCenter({
    ...args,
    droppableContainers: args.droppableContainers.filter(
      (c) =>
        c.data.current?.type === 'movie' &&
        c.data.current?.containerId === activeColumnId,
    ),
  });

  return cardCollisions.length > 0 ? cardCollisions : columnCollisions;
};

export default function Board() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);
  const [randomMovie, setRandomMovie] = useState<Movie | null>(null);
  const [rollTrigger, setRollTrigger] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);

  // ── Защита от перезагрузки от собственных изменений ──
  const isLocalAction = useRef(false);
  const reloadTimer = useRef<number | null>(null);
  // Запоминаем исходную категорию карточки до onDragOver
  const originalCategoryIdRef = useRef<number | null>(null);

  // ─────────────────────────────────────────────────────────────
  // Загрузка данных
  // ─────────────────────────────────────────────────────────────
  const load = async () => {
    const [catsRes, moviesRes] = await Promise.all([
      supabase.from('categories').select('*').order('order'),
      supabase
        .from('movies')
        .select('*, votes(user_id), comments(*, comment_reactions(*))')
        .order('order'),
    ]);

    if (catsRes.data) setCategories(catsRes.data);

    if (moviesRes.data) {
      setMovies(
        moviesRes.data.map((m: any) => ({
          id: m.id,
          category_id: m.category_id,
          title: m.title,
          url: m.url,
          genre: m.genre,
          order: m.order ?? 0,
          created_by: m.created_by,
          created_by_name: m.created_by_name ?? null,
          poster_url: m.poster_url ?? null,
          created_at: m.created_at,
          votes_count: m.votes?.length ?? 0,
          has_voted: m.votes?.some((v: any) => v.user_id === user?.id) ?? false,
          comments: ((m.comments ?? []) as any[])
            .map(
              (c) =>
                ({
                  id: c.id,
                  movie_id: c.movie_id,
                  user_id: c.user_id,
                  user_name: c.user_name,
                  content: c.content,
                  created_at: c.created_at,
                  reactions: c.comment_reactions ?? [],
                }) as Comment,
            )
            .sort(
              (a, b) =>
                new Date(a.created_at).getTime() -
                new Date(b.created_at).getTime(),
            ),
        })),
      );
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─────────────────────────────────────────────────────────────
  // Realtime-подписка
  // ─────────────────────────────────────────────────────────────
  useEffect(() => {
    const scheduleReload = () => {
      if (isLocalAction.current) return;
      if (reloadTimer.current) window.clearTimeout(reloadTimer.current);
      reloadTimer.current = window.setTimeout(() => {
        load();
        reloadTimer.current = null;
      }, 300);
    };

    const channel = supabase
      .channel('board-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'movies' },
        scheduleReload,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'votes' },
        scheduleReload,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'comments' },
        scheduleReload,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'comment_reactions' },
        scheduleReload,
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
      if (reloadTimer.current) window.clearTimeout(reloadTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ─────────────────────────────────────────────────────────────
  // Хелперы
  // ─────────────────────────────────────────────────────────────
  const getColumnMovies = (categoryId: number) =>
    movies
      .filter((m) => m.category_id === categoryId)
      .sort((a, b) => a.order - b.order);

  // ─────────────────────────────────────────────────────────────
  // Drag & drop
  // ─────────────────────────────────────────────────────────────
  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(String(event.active.id));
    const movie = movies.find((m) => String(m.id) === event.active.id);
    originalCategoryIdRef.current = movie?.category_id ?? null;
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeMovie = movies.find((m) => String(m.id) === active.id);
    if (!activeMovie) return;

    const overIsMovie = over.data.current?.type === 'movie';
    const overMovie = overIsMovie
      ? movies.find((m) => String(m.id) === over.id)
      : undefined;

    const targetCategoryId = overMovie
      ? overMovie.category_id
      : Number(over.id);

    if (activeMovie.category_id === targetCategoryId) return;

    // Локально переносим в новую колонку — только UI, без БД
    setMovies((prev) =>
      prev.map((m) =>
        m.id === activeMovie.id ? { ...m, category_id: targetCategoryId } : m,
      ),
    );
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);

    if (!over) {
      originalCategoryIdRef.current = null;
      load();
      return;
    }

    const activeMovie = movies.find((m) => String(m.id) === active.id);
    if (!activeMovie) {
      originalCategoryIdRef.current = null;
      return;
    }

    const overIsMovie = over.data.current?.type === 'movie';
    const overMovie = overIsMovie
      ? movies.find((m) => String(m.id) === over.id)
      : undefined;

    // Если бросили не на карточку — over это колонка
    const targetCategoryId = overMovie
      ? overMovie.category_id
      : Number(over.id);

    // 1) Целевая колонка БЕЗ перетаскиваемой карточки
    const siblings = movies
      .filter(
        (m) => m.category_id === targetCategoryId && m.id !== activeMovie.id,
      )
      .sort((a, b) => a.order - b.order);

    // 2) Индекс вставки
    let insertIndex: number;
    if (!overMovie) {
      insertIndex = siblings.length;
    } else {
      const idx = siblings.findIndex((m) => m.id === overMovie.id);
      insertIndex = idx === -1 ? siblings.length : idx;
    }

    // 3) Новый порядок целевой колонки
    const newOrder: Movie[] = [
      ...siblings.slice(0, insertIndex),
      { ...activeMovie, category_id: targetCategoryId },
      ...siblings.slice(insertIndex),
    ];

    // Была ли карточка в другой колонке до начала перетаскивания
    const originalCategoryId = originalCategoryIdRef.current;
    originalCategoryIdRef.current = null;
    const categoryChanged =
      originalCategoryId !== null && originalCategoryId !== targetCategoryId;

    const currentOrder = movies
      .filter((m) => m.category_id === targetCategoryId)
      .sort((a, b) => a.order - b.order);
    const sameOrder =
      currentOrder.length === newOrder.length &&
      currentOrder.every((m, i) => m.id === newOrder[i].id);

    // Между колонками сохраняем всегда, внутри — только при смене порядка
    if (!categoryChanged && sameOrder) return;

    // 4) Оптимистично обновляем UI
    isLocalAction.current = true;
    setMovies((prev) =>
      prev.map((m) => {
        const idx = newOrder.findIndex((r) => r.id === m.id);
        return idx !== -1
          ? { ...m, order: idx, category_id: targetCategoryId }
          : m;
      }),
    );

    // 5) Сохраняем в БД
    await Promise.all(
      newOrder.map((m, idx) =>
        supabase
          .from('movies')
          .update({ category_id: targetCategoryId, order: idx })
          .eq('id', m.id),
      ),
    );
    isLocalAction.current = false;
  };

  // ─────────────────────────────────────────────────────────────
  // Рандом
  // ─────────────────────────────────────────────────────────────
  const getPool = () => {
    const target =
      categories.find((c) => {
        const n = c.name.toLowerCase();
        return n.includes('хотим') || n.includes('хочу') || n.includes('want');
      }) ?? categories[0];

    if (!target) return { pool: [] as Movie[], categoryName: '' };

    return {
      pool: movies
        .filter((m) => m.category_id === target.id)
        .sort((a, b) => a.order - b.order),
      categoryName: target.name,
    };
  };

  const getWatchingCategory = (): Category | undefined => {
    const exact = categories.find(
      (c) => c.name.toLowerCase().trim() === 'смотрим',
    );
    if (exact) return exact;
    const sorted = [...categories].sort((a, b) => a.order - b.order);
    return sorted[1] ?? sorted[0];
  };

  const pickRandom = () => {
    const { pool, categoryName } = getPool();
    if (pool.length === 0) {
      alert(
        categoryName
          ? `В колонке «${categoryName}» пока нет фильмов`
          : 'Сначала создайте хотя бы одну категорию',
      );
      return;
    }
    setRandomMovie(pool[Math.floor(Math.random() * pool.length)]);
    setRollTrigger((t) => t + 1);
  };

  const reroll = () => {
    const { pool } = getPool();
    if (pool.length === 0) return;
    const candidates = pool.filter((m) => m.id !== randomMovie?.id);
    const pickFrom = candidates.length > 0 ? candidates : pool;
    setRandomMovie(pickFrom[Math.floor(Math.random() * pickFrom.length)]);
    setRollTrigger((t) => t + 1);
  };

  const handleConfirm = async () => {
    if (!randomMovie) return;
    const watching = getWatchingCategory();
    if (!watching || randomMovie.category_id === watching.id) {
      setRandomMovie(null);
      return;
    }

    const targetColumnMovies = getColumnMovies(watching.id);
    const insertIndex = targetColumnMovies.length;

    isLocalAction.current = true;
    const { error } = await supabase
      .from('movies')
      .update({ category_id: watching.id, order: insertIndex })
      .eq('id', randomMovie.id);
    isLocalAction.current = false;

    if (error) {
      alert('Не удалось переместить: ' + error.message);
      return;
    }
    setRandomMovie(null);
    load();
  };

  const activeMovie = activeId
    ? movies.find((m) => String(m.id) === activeId)
    : null;

  // ─────────────────────────────────────────────────────────────
  // Рендер
  // ─────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className='max-w-[1600px] mx-auto px-6 py-8'>
        <div className='flex gap-5 overflow-x-auto pb-4'>
          {[1, 2, 3].map((i) => (
            <div key={i} className='w-[320px] flex-shrink-0'>
              <div className='h-4 w-24 bg-panel rounded mb-3 animate-pulse' />
              <div className='bg-panel border border-border rounded-xl p-2.5 min-h-[220px] animate-pulse' />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <DndContext
        collisionDetection={customCollisionDetection}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragEnd={handleDragEnd}
        onDragCancel={() => {
          setActiveId(null);
          originalCategoryIdRef.current = null;
          load();
        }}
      >
        <div className='max-w-[1600px] mx-auto px-6 py-8'>
          <div className='flex items-center justify-between mb-6'>
            <div>
              <h2 className='text-lg font-semibold text-text'>Доска фильмов</h2>
              <p className='text-xs text-muted mt-0.5'>
                Перетаскивайте карточки между колонками и внутри них
              </p>
            </div>
            <button
              onClick={pickRandom}
              className='flex items-center gap-2 bg-panel hover:bg-panel-hover border border-border hover:border-accent/40 rounded-lg px-4 py-2 text-sm text-text transition-all active:scale-[0.98]'
              title='Выбрать случайный фильм из «Хотим посмотреть»'
            >
              <span className='text-base leading-none'>🎲</span>
              <span className='hidden sm:inline'>Зарандомить фильм</span>
              <span className='sm:hidden'>Рандом</span>
            </button>
          </div>

          <div className='flex gap-5 overflow-x-auto pb-4 items-start'>
            {categories.map((cat) => (
              <Column
                key={cat.id}
                category={cat}
                movies={movies
                  .filter((m) => m.category_id === cat.id)
                  .sort((a, b) => a.order - b.order)}
                onRefresh={load}
              />
            ))}
          </div>
        </div>

        <DragOverlay dropAnimation={null}>
          {activeMovie ? (
            <div className='bg-[#2a2a2a] border border-accent/40 rounded-lg p-3 shadow-2xl shadow-black/60 w-[300px] rotate-2 cursor-grabbing'>
              <div className='font-medium text-sm text-text leading-snug break-words'>
                {activeMovie.title}
              </div>
              {activeMovie.genre && (
                <div className='mt-1.5'>
                  <span className='inline-block text-[10px] uppercase tracking-wide text-accent/80 bg-accent/10 border border-accent/20 rounded px-1.5 py-0.5'>
                    {activeMovie.genre}
                  </span>
                </div>
              )}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {randomMovie && (
        <RandomMovieModal
          movie={randomMovie}
          movies={getPool().pool}
          categoryName={getPool().categoryName}
          rollTrigger={rollTrigger}
          onClose={() => setRandomMovie(null)}
          onReroll={reroll}
          onConfirm={handleConfirm}
        />
      )}
    </>
  );
}
