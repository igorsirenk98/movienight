import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import MovieCard from './MovieCard';
import AddMovieForm from './AddMovieForm';
import type { Category, Movie } from '../types';

type Props = {
  category: Category;
  movies: Movie[];
  onRefresh: () => void;
};

export default function Column({ category, movies, onRefresh }: Props) {
  const { setNodeRef, isOver } = useDroppable({
    id: String(category.id),
    data: { type: 'category', containerId: String(category.id) },
  });

  return (
    <div className='w-[320px] flex-shrink-0'>
      {/* Заголовок */}
      <div className='flex items-center justify-between mb-2 px-1'>
        <h2 className='text-sm font-medium text-text'>{category.name}</h2>
        <span className='text-xs text-muted bg-panel border border-border rounded-md px-2 py-0.5 tabular-nums'>
          {movies.length}
        </span>
      </div>

      {/* Кнопка "Добавить фильм" — над панелью, вне droppable */}
      <div className='mb-2'>
        <AddMovieForm categoryId={category.id} onAdded={onRefresh} />
      </div>

      {/* Панель с карточками */}
      <div
        ref={setNodeRef}
        className={`rounded-xl p-2.5 min-h-[220px] space-y-2 border transition-all duration-150 ${
          isOver
            ? 'bg-panel-hover border-accent/40 shadow-[0_0_0_3px_rgba(62,207,142,0.08)]'
            : 'bg-panel border-border'
        }`}
      >
        <SortableContext
          id={String(category.id)}
          items={movies.map((m) => String(m.id))}
          strategy={verticalListSortingStrategy}
        >
          {movies.map((m) => (
            <MovieCard key={m.id} movie={m} onRefresh={onRefresh} />
          ))}
        </SortableContext>

        {movies.length === 0 && !isOver && (
          <div className='text-xs text-muted/40 text-center py-8 select-none border border-dashed border-border/60 rounded-lg'>
            Перетащите фильм сюда
          </div>
        )}
      </div>
    </div>
  );
}
