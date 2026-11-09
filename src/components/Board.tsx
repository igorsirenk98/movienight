import { useEffect, useState } from 'react';
import { DndContext, closestCorners } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import Column from './Column';
import RandomMovieModal from './RandomMovieModal';
import type { Category, Comment, Movie } from '../types';

export default function Board() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);
  const [randomMovie, setRandomMovie] = useState<Movie | null>(null);
  const [rollTrigger, setRollTrigger] = useState(0);

  const load = async () => {
    const [catsRes, moviesRes] = await Promise.all([
      supabase.from('categories').select('*').order('order'),
      supabase
        .from('movies')
        .select('*, votes(user_id), comments(*, comment_reactions(*))')
        .order('created_at'),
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
          created_by: m.created_by,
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
  }, []);

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;

    const movieId = Number(active.id);
    const newCategoryId = Number(over.id);

    const movie = movies.find((m) => m.id === movieId);
    if (!movie || movie.category_id === newCategoryId) return;

    setMovies((prev) =>
      prev.map((m) =>
        m.id === movieId ? { ...m, category_id: newCategoryId } : m,
      ),
    );

    const { error } = await supabase
      .from('movies')
      .update({ category_id: newCategoryId })
      .eq('id', movieId);

    if (error) {
      setMovies((prev) =>
        prev.map((m) =>
          m.id === movieId ? { ...m, category_id: movie.category_id } : m,
        ),
      );
      alert('Не удалось переместить: ' + error.message);
    }
  };

  // ── Колонка-источник для рандома ──
  const getPool = () => {
    const target =
      categories.find((c) => {
        const n = c.name.toLowerCase();
        return n.includes('хотим') || n.includes('хочу') || n.includes('want');
      }) ?? categories[0];

    if (!target) return { pool: [] as Movie[], categoryName: '' };

    return {
      pool: movies.filter((m) => m.category_id === target.id),
      categoryName: target.name,
    };
  };

  // ── Колонка-цель для «Смотрим» ──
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

    // Уже в «Смотрим» или колонка не найдена — просто закрываем
    if (!watching || randomMovie.category_id === watching.id) {
      setRandomMovie(null);
      return;
    }

    const { error } = await supabase
      .from('movies')
      .update({ category_id: watching.id })
      .eq('id', randomMovie.id);

    if (error) {
      alert('Не удалось переместить: ' + error.message);
      return;
    }

    setRandomMovie(null);
    load();
  };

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
      <DndContext collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
        <div className='max-w-[1600px] mx-auto px-6 py-8'>
          <div className='flex items-center justify-between mb-6'>
            <div>
              <h2 className='text-lg font-semibold text-text'>Доска фильмов</h2>
              <p className='text-xs text-muted mt-0.5'>
                Перетаскивайте карточки между колонками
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
                  .sort((a, b) => b.votes_count - a.votes_count)}
                onRefresh={load}
              />
            ))}
          </div>
        </div>
      </DndContext>

      {randomMovie && (
        <RandomMovieModal
          movie={randomMovie}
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
