import { useEffect, useState } from 'react';
import { DndContext, closestCorners } from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import Column from './Column';
import type { Category, Movie } from '../types';

export default function Board() {
  const { user } = useAuth();
  const [categories, setCategories] = useState<Category[]>([]);
  const [movies, setMovies] = useState<Movie[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    const [catsRes, moviesRes] = await Promise.all([
      supabase.from('categories').select('*').order('order'),
      supabase.from('movies').select('*, votes(user_id)').order('created_at'),
    ]);
    if (catsRes.data) setCategories(catsRes.data);
    if (moviesRes.data) {
      setMovies(
        moviesRes.data.map((m: any) => ({
          ...m,
          votes_count: m.votes?.length ?? 0,
          has_voted: m.votes?.some((v: any) => v.user_id === user?.id) ?? false,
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

    // Оптимистичное обновление — карточка сразу переезжает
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
      // Откат при ошибке
      setMovies((prev) =>
        prev.map((m) =>
          m.id === movieId ? { ...m, category_id: movie.category_id } : m,
        ),
      );
      alert('Не удалось переместить: ' + error.message);
    }
  };

  if (loading) return <div className='p-6'>Загрузка…</div>;

  return (
    <DndContext collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
      <div className='flex gap-4 overflow-x-auto p-6 items-start'>
        {categories.map((cat) => (
          <Column
            key={cat.id}
            category={cat}
            movies={movies
              .filter((m) => m.category_id === cat.id)
              .sort(
                (a, b) =>
                  b.votes_count - a.votes_count || b.priority - a.priority,
              )}
            onRefresh={load}
          />
        ))}
      </div>
    </DndContext>
  );
}
