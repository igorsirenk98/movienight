import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import type { Movie } from '../types';

type Props = {
  movie: Movie;
  onRefresh: () => void;
};

export default function MovieCard({ movie, onRefresh }: Props) {
  const { user } = useAuth();
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: String(movie.id) });

  const style = {
    transform: CSS.Translate.toString(transform),
    opacity: isDragging ? 0.4 : 1,
    zIndex: isDragging ? 10 : undefined,
  };

  const toggleVote = async () => {
    if (!user) return;
    if (movie.has_voted) {
      await supabase
        .from('votes')
        .delete()
        .eq('movie_id', movie.id)
        .eq('user_id', user.id);
    } else {
      await supabase
        .from('votes')
        .insert({ movie_id: movie.id, user_id: user.id });
    }
    onRefresh();
  };

  const remove = async () => {
    if (!confirm(`Удалить "${movie.title}"?`)) return;
    await supabase.from('movies').delete().eq('id', movie.id);
    onRefresh();
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className='bg-slate-700 rounded-lg p-3 shadow'
    >
      <div
        {...listeners}
        {...attributes}
        className='cursor-grab active:cursor-grabbing'
      >
        <div className='font-medium break-words'>{movie.title}</div>
        {movie.url && (
          <a
            href={movie.url}
            target='_blank'
            rel='noreferrer'
            onClick={(e) => e.stopPropagation()}
            className='text-xs text-indigo-400 hover:underline block truncate mt-0.5'
          >
            {movie.url}
          </a>
        )}
      </div>
      <div className='flex items-center gap-2 mt-3'>
        <button
          onClick={toggleVote}
          className={`text-sm px-2 py-1 rounded transition-colors ${
            movie.has_voted
              ? 'bg-indigo-600 text-white hover:bg-indigo-500'
              : 'bg-slate-600 hover:bg-slate-500'
          }`}
        >
          👍 {movie.votes_count}
        </button>
        {movie.priority > 0 && (
          <span className='text-xs text-amber-400'>★ {movie.priority}</span>
        )}
        <button
          onClick={remove}
          className='ml-auto text-xs text-red-400 hover:text-red-300 px-1'
          title='Удалить'
        >
          ✕
        </button>
      </div>
    </div>
  );
}
