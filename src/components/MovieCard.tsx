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
    opacity: isDragging ? 0.5 : 1,
    zIndex: isDragging ? 50 : undefined,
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
      className={`group bg-[#252525] hover:bg-[#2a2a2a] border border-border hover:border-border/80 rounded-lg p-3 transition-all duration-150 ${
        isDragging ? 'shadow-2xl shadow-black/40 ring-1 ring-accent/30' : ''
      }`}
    >
      <div
        {...listeners}
        {...attributes}
        className='cursor-grab active:cursor-grabbing'
      >
        <div className='flex items-start justify-between gap-2'>
          <div className='font-medium text-sm text-text leading-snug break-words'>
            {movie.title}
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              remove();
            }}
            className='opacity-0 group-hover:opacity-100 text-muted hover:text-red-400 text-xs leading-none mt-0.5 transition-opacity'
            title='Удалить'
            aria-label='Удалить фильм'
          >
            ✕
          </button>
        </div>

        {movie.url && (
          <a
            href={movie.url}
            target='_blank'
            rel='noreferrer'
            onClick={(e) => e.stopPropagation()}
            className='text-xs text-accent/90 hover:text-accent hover:underline block truncate mt-1.5 transition-colors'
          >
            {movie.url.replace(/^https?:\/\//, '')}
          </a>
        )}
      </div>

      <div className='flex items-center gap-2 mt-3 pt-2.5 border-t border-border/60'>
        <button
          onClick={toggleVote}
          className={`flex items-center gap-1.5 text-xs font-medium px-2 py-1 rounded-md transition-all tabular-nums ${
            movie.has_voted
              ? 'bg-accent/15 text-accent border border-accent/30'
              : 'bg-transparent text-muted border border-border hover:border-muted/40 hover:text-text'
          }`}
          title={movie.has_voted ? 'Убрать голос' : 'Хочу посмотреть'}
        >
          <span className='text-[10px] leading-none'>
            {movie.has_voted ? '▲' : '△'}
          </span>
          <span>{movie.votes_count}</span>
        </button>
        {movie.priority > 0 && (
          <span
            className='text-xs text-muted flex items-center gap-1 tabular-nums'
            title='Приоритет'
          >
            <span className='text-amber-400'>★</span>
            {movie.priority}
          </span>
        )}
      </div>
    </div>
  );
}
