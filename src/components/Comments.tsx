import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import type { Comment } from '../types';

const EMOJI_SET = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

type Props = {
  movieId: number;
  comments: Comment[];
  onRefresh: () => void;
};

export default function Comments({ movieId, comments, onRefresh }: Props) {
  const { user } = useAuth();
  const [content, setContent] = useState('');
  const [sending, setSending] = useState(false);

  const displayName =
    (user?.user_metadata.full_name as string | undefined) ??
    (user?.user_metadata.name as string | undefined) ??
    (user?.user_metadata.user_name as string | undefined) ??
    'Гость';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !user) return;

    setSending(true);
    const { data, error } = await supabase
      .from('comments')
      .insert({
        movie_id: movieId,
        user_id: user.id,
        user_name: displayName,
        content: content.trim(),
      })
      .select('id')
      .single();
    setSending(false);

    if (error || !data) {
      alert('Ошибка: ' + (error?.message ?? 'неизвестно'));
      return;
    }

    // supabase.functions
    //   .invoke('notify-discord', {
    //     body: { type: 'comment', commentId: data.id },
    //   })
    //   .catch((err) => console.error('Discord notify failed:', err));

    setContent('');
    onRefresh();
  };

  const removeComment = async (commentId: number) => {
    if (!confirm('Удалить комментарий?')) return;
    await supabase.from('comments').delete().eq('id', commentId);
    onRefresh();
  };

  return (
    <div className='border-t border-border/60 mt-2.5 pt-2.5 space-y-3'>
      {comments.length === 0 ? (
        <p className='text-xs text-muted/60 italic'>Комментариев пока нет</p>
      ) : (
        comments.map((c) => (
          <CommentItem
            key={c.id}
            comment={c}
            currentUserId={user?.id}
            onDelete={() => removeComment(c.id)}
            onRefresh={onRefresh}
          />
        ))
      )}

      <form onSubmit={submit} className='flex gap-1.5 pt-1'>
        <input
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder='Написать комментарий…'
          className='flex-1 min-w-0 bg-bg border border-border rounded-md px-2 py-1 text-xs text-text placeholder:text-muted/50 outline-none focus:border-accent/60 focus:ring-1 focus:ring-accent/20 transition-all'
        />
        <button
          type='submit'
          disabled={sending || !content.trim()}
          className='bg-accent hover:bg-accent-hover text-[#0f0f0f] font-medium px-2 py-1 rounded-md text-xs disabled:opacity-40 transition-colors flex-shrink-0'
          title='Отправить'
        >
          {sending ? '…' : '→'}
        </button>
      </form>
    </div>
  );
}

function CommentItem({
  comment,
  currentUserId,
  onDelete,
  onRefresh,
}: {
  comment: Comment;
  currentUserId: string | undefined;
  onDelete: () => void;
  onRefresh: () => void;
}) {
  return (
    <div className='text-xs'>
      <div className='flex items-baseline justify-between gap-2'>
        <span className='font-medium text-text/90 truncate'>
          {comment.user_name ?? 'Гость'}
        </span>
        <div className='flex items-center gap-1.5 flex-shrink-0'>
          <span className='text-muted/60 text-[10px]'>
            {new Date(comment.created_at).toLocaleDateString('ru', {
              day: 'numeric',
              month: 'short',
            })}
          </span>
          {currentUserId === comment.user_id && (
            <button
              onClick={onDelete}
              className='text-muted hover:text-red-400 leading-none text-[10px]'
              title='Удалить'
            >
              ✕
            </button>
          )}
        </div>
      </div>
      <p className='text-muted mt-0.5 break-words whitespace-pre-wrap leading-relaxed'>
        {comment.content}
      </p>
      <ReactionBar
        comment={comment}
        currentUserId={currentUserId}
        onRefresh={onRefresh}
      />
    </div>
  );
}

function ReactionBar({
  comment,
  currentUserId,
  onRefresh,
}: {
  comment: Comment;
  currentUserId: string | undefined;
  onRefresh: () => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);

  const grouped = useMemo(() => {
    const map: Record<string, { count: number; mine: boolean }> = {};
    for (const r of comment.reactions) {
      if (!map[r.emoji]) map[r.emoji] = { count: 0, mine: false };
      map[r.emoji].count++;
      if (r.user_id === currentUserId) map[r.emoji].mine = true;
    }
    return map;
  }, [comment.reactions, currentUserId]);

  const toggle = async (emoji: string) => {
    if (!currentUserId) return;
    const existing = comment.reactions.find(
      (r) => r.emoji === emoji && r.user_id === currentUserId,
    );

    if (existing) {
      await supabase.from('comment_reactions').delete().eq('id', existing.id);
    } else {
      await supabase.from('comment_reactions').insert({
        comment_id: comment.id,
        user_id: currentUserId,
        emoji,
      });
    }
    setPickerOpen(false);
    onRefresh();
  };

  return (
    <div className='flex flex-wrap items-center gap-1 mt-1.5'>
      {Object.entries(grouped).map(([emoji, { count, mine }]) => (
        <button
          key={emoji}
          onClick={() => toggle(emoji)}
          className={`text-[11px] px-1.5 py-0.5 rounded-md border transition-colors tabular-nums ${
            mine
              ? 'bg-accent/15 text-accent border-accent/30'
              : 'bg-transparent text-muted border-border hover:border-muted/40 hover:text-text'
          }`}
        >
          {emoji} {count}
        </button>
      ))}

      {pickerOpen ? (
        <div className='flex gap-0.5 bg-panel border border-border rounded-md px-1 py-0.5'>
          {EMOJI_SET.map((e) => (
            <button
              key={e}
              onClick={() => toggle(e)}
              className='text-sm hover:scale-125 transition-transform px-0.5'
            >
              {e}
            </button>
          ))}
        </div>
      ) : (
        <button
          onClick={() => setPickerOpen(true)}
          className='text-[11px] text-muted hover:text-text px-1 py-0.5 rounded-md border border-transparent hover:border-border transition-colors'
          title='Добавить реакцию'
        >
          + 😊
        </button>
      )}
    </div>
  );
}
