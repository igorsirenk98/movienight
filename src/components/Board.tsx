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
    <DndContext collisionDetection={closestCorners} onDragEnd={handleDragEnd}>
      <div className='max-w-[1600px] mx-auto px-6 py-8'>
        <div className='flex gap-5 overflow-x-auto pb-4 items-start'>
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
      </div>
    </DndContext>
  );
}
