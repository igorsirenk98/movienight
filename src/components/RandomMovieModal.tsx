import { useEffect, useState } from 'react';
import { playDiceRoll } from '../lib/diceSound';
import type { Movie } from '../types';

const ROLL_DURATION = 2500;

type Props = {
  movie: Movie;
  categoryName: string;
  rollTrigger: number;
  onClose: () => void;
  onReroll: () => void;
  onConfirm: () => void;
};

export default function RandomMovieModal({
  movie,
  categoryName,
  rollTrigger,
  onClose,
  onReroll,
  onConfirm,
}: Props) {
  const [rolling, setRolling] = useState(true);

  // Каждый раз, когда rollTrigger меняется — запускаем анимацию + звук
  useEffect(() => {
    setRolling(true);
    playDiceRoll();
    const timer = setTimeout(() => setRolling(false), ROLL_DURATION);
    return () => clearTimeout(timer);
  }, [rollTrigger]);

  // Escape закрывает (только после того как кости остановились)
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !rolling) onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose, rolling]);

  if (rolling) {
    return (
      <div
        key='dice-overlay'
        className='fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 modal-overlay'
      >
        <div
          key='dice-content'
          className='bg-panel border border-border rounded-2xl p-10 max-w-md w-full text-center modal-content shadow-2xl shadow-black/50'
        >
          <div className='flex justify-center gap-4 mb-6'>
            <span className='text-6xl dice-rolling select-none'>🎲</span>
            <span className='text-6xl dice-rolling select-none'>🎲</span>
            <span className='text-6xl dice-rolling select-none'>🎲</span>
          </div>
          <p className='text-muted text-sm'>Бросаем кости…</p>
        </div>
      </div>
    );
  }

  return (
    <div
      key='result-overlay'
      className='fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 modal-overlay'
      onClick={onClose}
    >
      <div
        key='result-content'
        className='bg-panel border border-border rounded-2xl p-8 max-w-md w-full text-center modal-content shadow-2xl shadow-black/50'
        onClick={(e) => e.stopPropagation()}
      >
        <div className='text-5xl mb-4 select-none'>🎬</div>

        <p className='text-[10px] uppercase tracking-[0.15em] text-muted/70 mb-3'>
          Из колонки «{categoryName}»
        </p>

        <h2 className='text-2xl font-semibold text-text leading-tight break-words'>
          {movie.title}
        </h2>

        {movie.genre && (
          <div className='mt-3'>
            <span className='inline-block text-[10px] uppercase tracking-wide text-accent/80 bg-accent/10 border border-accent/20 rounded px-2 py-1'>
              {movie.genre}
            </span>
          </div>
        )}

        {movie.url && (
          <a
            href={movie.url}
            target='_blank'
            rel='noreferrer'
            className='block text-sm text-accent hover:underline mt-4 truncate'
          >
            Открыть ссылку →
          </a>
        )}

        <div className='flex items-center justify-center gap-2 mt-7'>
          <button
            onClick={onReroll}
            className='flex items-center gap-1.5 text-sm text-muted hover:text-text px-3 py-2 rounded-lg hover:bg-panel-hover transition-colors'
            title='Выбрать другой фильм'
          >
            🎲 Ещё раз
          </button>
          <button
            onClick={onConfirm}
            className='bg-accent hover:bg-accent-hover text-[#0f0f0f] font-medium px-4 py-2 rounded-lg text-sm transition-colors'
            title='Переместить в колонку «Смотрим»'
          >
            Отлично, смотрим!
          </button>
        </div>
      </div>
    </div>
  );
}
