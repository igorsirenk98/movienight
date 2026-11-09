import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { GENRES } from '../lib/genres';

type Props = {
  categoryId: number;
  onAdded: () => void;
};

export default function AddMovieForm({ categoryId, onAdded }: Props) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [genre, setGenre] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !user) return;

    setSaving(true);

    const displayName =
      (user.user_metadata.full_name as string | undefined) ??
      (user.user_metadata.name as string | undefined) ??
      (user.user_metadata.user_name as string | undefined) ??
      'Гость';

    const trimmedUrl = url.trim();

    // 1. Вставляем фильм
    const { data, error } = await supabase
      .from('movies')
      .insert({
        title: title.trim(),
        url: trimmedUrl || null,
        genre: genre.trim() || null,
        category_id: categoryId,
        created_by: user.id,
        created_by_name: displayName,
      })
      .select('id')
      .single();

    setSaving(false);

    if (error || !data) {
      alert('Ошибка: ' + (error?.message ?? 'неизвестно'));
      return;
    }

    // 2. Превью — через Edge Function (не блокирует UI)
    if (trimmedUrl) {
      supabase.functions
        .invoke('link-preview', { body: { url: trimmedUrl } })
        .then(async ({ data: preview, error: previewError }) => {
          if (previewError) {
            console.warn('link-preview error:', previewError);
            return;
          }
          const posterUrl = preview?.posterUrl ?? null;
          if (!posterUrl) return;

          const { error: updateError } = await supabase
            .from('movies')
            .update({ poster_url: posterUrl })
            .eq('id', data.id);

          if (!updateError) {
            // Обновим доску, чтобы обложка появилась без ручной перезагрузки
            onAdded();
          }
        })
        .catch((err) => console.warn('Poster fetch failed:', err));
    }

    // 3. Уведомление в Discord
    // supabase.functions
    //   .invoke('notify-discord', { body: { type: 'movie', movieId: data.id } })
    //   .catch((err) => console.error('Discord notify failed:', err));

    // 4. Очистка формы
    setTitle('');
    setUrl('');
    setGenre('');
    setOpen(false);
    onAdded();
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className='w-full flex items-center gap-2 text-left text-xs text-muted hover:text-text px-2.5 py-2 rounded-md hover:bg-panel-hover transition-colors'
      >
        <span className='text-base leading-none'>+</span>
        Добавить фильм
      </button>
    );
  }

  return (
    <form
      onSubmit={submit}
      className='bg-[#252525] border border-border rounded-lg p-3 space-y-2'
    >
      <input
        autoFocus
        placeholder='Название фильма'
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className='w-full bg-bg border border-border rounded-md px-2.5 py-1.5 text-sm text-text placeholder:text-muted/60 outline-none focus:border-accent/60 focus:ring-2 focus:ring-accent/15 transition-all'
        required
      />
      <input
        list='genres-add'
        placeholder='Жанр (необязательно)'
        value={genre}
        onChange={(e) => setGenre(e.target.value)}
        className='w-full bg-bg border border-border rounded-md px-2.5 py-1.5 text-sm text-text placeholder:text-muted/60 outline-none focus:border-accent/60 focus:ring-2 focus:ring-accent/15 transition-all'
      />
      <datalist id='genres-add'>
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
          {saving ? 'Сохранение…' : 'Добавить'}
        </button>
        <button
          type='button'
          onClick={() => setOpen(false)}
          className='text-muted hover:text-text text-xs px-2 py-1.5 transition-colors'
        >
          Отмена
        </button>
      </div>
    </form>
  );
}
