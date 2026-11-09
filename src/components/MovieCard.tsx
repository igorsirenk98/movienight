import { useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { GENRES } from '../lib/genres';
import Comments from './Comments';
import type { Movie } from '../types';

type Props = {
  movie: Movie;
  onRefresh: () => void;
};

export default function MovieCard({ movie, onRefresh }: Props) {
  const { user } = useAuth();
  const [showComments, setShowComments] = useState(false);
  const [editing, setEditing] = useState(false);
  const [posterBroken, setPosterBroken] = useState(false);

  // Защита от невалидного movie — чтобы приложение не падало
  if (!movie || movie.id == null) {
    return (
      <div className='bg-red-900/40 border border-red-500/40 rounded-lg p-3 text-xs text-red-300'>
        Некорректные данные карточки
      </div>
    );
  }

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: String(movie.id),
    data: { type: 'movie', containerId: String(movie.category_id) },
  });

  const isOwner = !!user && user.id === movie.created_by;

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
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
    if (!isOwner) return;
    if (!confirm(`Удалить "${movie.title}"?`)) return;

    const { data, error } = await supabase
      .from('movies')
      .delete()
      .eq('id', movie.id)
      .select('id');

    if (error) {
      alert('Не удалось удалить: ' + error.message);
      return;
    }
    if (!data || data.length === 0) {
      alert('Удалить фильм может только его создатель.');
      return;
    }
    onRefresh();
  };

  const proxiedPoster = movie.poster_url
    ? `https://images.weserv.nl/?url=${encodeURIComponent(movie.poster_url)}`
    : null;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group bg-[#252525] hover:bg-[#2a2a2a] border border-border hover:border-border/80 rounded-lg p-3 transition-colors duration-150 ${
        isDragging ? 'shadow-2xl shadow-black/40 ring-1 ring-accent/30' : ''
      }`}
    >
      {editing ? (
        <EditForm
          movie={movie}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            onRefresh();
          }}
        />
      ) : (
        <>
          <div className='flex items-start justify-between gap-2'>
            <div
              {...listeners}
              {...attributes}
              className='cursor-grab active:cursor-grabbing flex-1 min-w-0'
            >
              <div className='font-medium text-sm text-text leading-snug break-words'>
                {movie.title}
                {movie.created_by_name && (
                  <span className='text-muted font-normal text-xs ml-1'>
                    ({movie.created_by_name})
                  </span>
                )}
              </div>

              {movie.genre && (
                <div className='mt-1.5'>
                  <span className='inline-block text-[10px] uppercase tracking-wide text-accent/80 bg-accent/10 border border-accent/20 rounded px-1.5 py-0.5'>
                    {movie.genre}
                  </span>
                </div>
              )}

              {proxiedPoster && !posterBroken && (
                <div className='mb-2.5 rounded-md overflow-hidden border border-border/60 bg-black flex items-center justify-center'>
                  <img
                    src={proxiedPoster}
                    alt={movie.title}
                    loading='lazy'
                    className='w-full max-h-52 object-contain'
                    onError={() => setPosterBroken(true)}
                  />
                </div>
              )}

              {movie.url && (
                <a
                  href={movie.url}
                  target='_blank'
                  rel='noreferrer'
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  className='text-xs text-accent/90 hover:text-accent hover:underline block truncate mt-1.5 transition-colors'
                >
                  {movie.url.replace(/^https?:\/\//, '')}
                </a>
              )}
            </div>

            {isOwner && (
              <div className='flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0'>
                <button
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setEditing(true);
                  }}
                  className='text-muted hover:text-accent text-xs leading-none mt-0.5'
                  title='Редактировать'
                >
                  ✏️
                </button>
                <button
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    remove();
                  }}
                  className='text-muted hover:text-red-400 text-xs leading-none mt-0.5'
                  title='Удалить'
                >
                  ✕
                </button>
              </div>
            )}
          </div>

          <div className='flex items-center gap-2 mt-3 pt-2.5 border-t border-border/60'>
            <button
              onPointerDown={(e) => e.stopPropagation()}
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

            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => setShowComments((s) => !s)}
              className={`flex items-center gap-1.5 text-xs font-medium px-2 py-1 rounded-md transition-all tabular-nums ${
                showComments
                  ? 'bg-panel-hover text-text border border-border'
                  : 'bg-transparent text-muted border border-border hover:border-muted/40 hover:text-text'
              }`}
              title='Комментарии'
            >
              <span className='text-[10px] leading-none'>💬</span>
              <span>{(movie.comments ?? []).length}</span>
            </button>
          </div>

          {showComments && (
            <Comments
              movieId={movie.id}
              comments={movie.comments ?? []}
              onRefresh={onRefresh}
            />
          )}
        </>
      )}
    </div>
  );
}

function EditForm({
  movie,
  onCancel,
  onSaved,
}: {
  movie: Movie;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [title, setTitle] = useState(movie.title);
  const [url, setUrl] = useState(movie.url ?? '');
  const [genre, setGenre] = useState(movie.genre ?? '');
  const [saving, setSaving] = useState(false);

  const datalistId = `genres-edit-${movie.id}`;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    setSaving(true);

    const trimmedUrl = url.trim();
    const urlChanged = trimmedUrl !== (movie.url ?? '');

    // 1) Сохраняем текстовые поля
    const { data, error } = await supabase
      .from('movies')
      .update({
        title: title.trim(),
        url: trimmedUrl || null,
        genre: genre.trim() || null,
      })
      .eq('id', movie.id)
      .select('id');

    if (error) {
      setSaving(false);
      alert('Не удалось сохранить: ' + error.message);
      return;
    }
    if (!data || data.length === 0) {
      setSaving(false);
      alert('Редактировать фильм может только его создатель.');
      return;
    }

    // 2) Обложка
    if (urlChanged) {
      if (!trimmedUrl) {
        // Ссылку убрали — стираем обложку
        await supabase
          .from('movies')
          .update({ poster_url: null })
          .eq('id', movie.id);
      } else {
        // Ссылку поставили или поменяли — пробуем получить новую обложку
        try {
          const { data: preview, error: previewError } =
            await supabase.functions.invoke('link-preview', {
              body: { url: trimmedUrl },
            });

          if (!previewError) {
            const posterUrl = preview?.posterUrl ?? null;
            await supabase
              .from('movies')
              .update({ poster_url: posterUrl })
              .eq('id', movie.id);
          } else {
            console.warn('link-preview error:', previewError);
          }
        } catch (err) {
          console.warn('Poster fetch failed:', err);
        }
      }
    }

    setSaving(false);
    onSaved();
  };

  return (
    <form onSubmit={save} className='space-y-2'>
      <input
        autoFocus
        placeholder='Название фильма'
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className='w-full bg-bg border border-border rounded-md px-2.5 py-1.5 text-sm text-text placeholder:text-muted/60 outline-none focus:border-accent/60 focus:ring-2 focus:ring-accent/15 transition-all'
        required
      />
      <input
        list={datalistId}
        placeholder='Жанр (необязательно)'
        value={genre}
        onChange={(e) => setGenre(e.target.value)}
        className='w-full bg-bg border border-border rounded-md px-2.5 py-1.5 text-sm text-text placeholder:text-muted/60 outline-none focus:border-accent/60 focus:ring-2 focus:ring-accent/15 transition-all'
      />
      <datalist id={datalistId}>
        {GENRES.map((g) => (
          <option key={g} value={g} />
        ))}
      </datalist>
      <input
        placeholder='Ссылка (необязательно)'
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        className='w-full bg-bg border border-border rounded-md px-2.5 py-1.5 text-sm text-text placeholder:text-muted/60 outline-none focus:border-accent/60 focus:ring-2 focus:ring-accent/15 transition-all'
      />
      <div className='flex items-center gap-2 pt-1'>
        <button
          type='submit'
          disabled={saving}
          className='bg-accent hover:bg-accent-hover text-[#0f0f0f] font-medium px-3 py-1.5 rounded-md text-xs disabled:opacity-50 transition-colors'
        >
          {saving ? 'Сохранение…' : 'Сохранить'}
        </button>
        <button
          type='button'
          onClick={onCancel}
          className='text-muted hover:text-text text-xs px-2 py-1.5 transition-colors'
        >
          Отмена
        </button>
      </div>
    </form>
  );
}
