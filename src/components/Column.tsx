import { useDroppable } from '@dnd-kit/core';
import MovieCard from './MovieCard';
import AddMovieForm from './AddMovieForm';
import type { Category, Movie } from '../types';

type Props = {
  category: Category;
  movies: Movie[];
  onRefresh: () => void;
};

export default function Column({ category, movies, onRefresh }: Props) {
  const { setNodeRef, isOver } = useDroppable({ id: String(category.id) });

  return (
    <div className='w-80 flex-shrink-0'>
      <h2 className='font-semibold text-lg mb-2 flex items-center gap-2'>
        {category.name}
        <span className='text-xs text-slate-500 font-normal'>
          {movies.length}
        </span>
      </h2>
      <div
        ref={setNodeRef}
        className={`bg-slate-800 rounded-xl p-3 min-h-[200px] space-y-2 transition-all ${
          isOver ? 'ring-2 ring-indigo-500' : ''
        }`}
      >
        {movies.map((m) => (
          <MovieCard key={m.id} movie={m} onRefresh={onRefresh} />
        ))}
        <AddMovieForm categoryId={category.id} onAdded={onRefresh} />
      </div>
    </div>
  );
}
