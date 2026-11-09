import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

type Props = {
  categoryId: number;
  onAdded: () => void;
};

export default function AddMovieForm({ categoryId, onAdded }: Props) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [priority, setPriority] = useState(0);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !user) return;

    setSaving(true);

    const { data, error } = await supabase
      .from('movies')
      .insert({
        title: title.trim(),
        url: url.trim() || null,
        priority,
        category_id: categoryId,
        created_by: user.id,
      })
      .select('id')
      .single();

    setSaving(false);

    if (error || !data) {
      alert('Ошибка: ' + (error?.message ?? 'неизвестно'));
      return;
    }

    // Уведомляем Discord (не блокируем UI, если не получится)
    supabase.functions
      .invoke('notify-discord', { body: { movieId: data.id } })
      .catch((err) => console.error('Discord notify failed:', err));

    setTitle('');
    setUrl('');
    setPriority(0);
    setOpen(false);
    onAdded();
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className='w-full text-left text-sm text-slate-400 hover:text-white p-2 rounded hover:bg-slate-700 transition-colors'
      >
        + Добавить фильм
      </button>
    );
  }

  return (
    <form onSubmit={submit} className='bg-slate-700 rounded-lg p-3 space-y-2'>
      <input
        autoFocus
        placeholder='Название'
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className='w-full bg-slate-800 rounded px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-indigo-500'
        required
      />
      <input
        placeholder='Ссылка (необязательно)'
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        className='w-full bg-slate-800 rounded px-2 py-1 text-sm outline-none focus:ring-1 focus:ring-indigo-500'
      />
      <div className='flex items-center gap-2'>
        <label className='text-xs text-slate-400'>Приоритет</label>
        <input
          type='number'
          min={0}
          max={10}
          value={priority}
          onChange={(e) => setPriority(Number(e.target.value))}
          className='w-16 bg-slate-800 rounded px-2 py-1 text-sm'
        />
      </div>
      <div className='flex gap-2 pt-1'>
        <button
          type='submit'
          disabled={saving}
          className='bg-indigo-600 hover:bg-indigo-500 px-3 py-1 rounded text-sm disabled:opacity-50'
        >
          {saving ? '…' : 'Добавить'}
        </button>
        <button
          type='button'
          onClick={() => setOpen(false)}
          className='text-slate-400 hover:text-white text-sm'
        >
          Отмена
        </button>
      </div>
    </form>
  );
}
