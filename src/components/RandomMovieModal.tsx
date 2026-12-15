import { useEffect, useRef, useState } from 'react';
import { playDiceRoll } from '../lib/diceSound';
import type { Movie } from '../types';

const ROLL_DURATION = 7000;

type Props = {
  movie: Movie;
  movies: Movie[];
  categoryName: string;
  rollTrigger: number;
  onClose: () => void;
  onReroll: () => void;
  onConfirm: () => void;
};

export default function RandomMovieModal({
  movie,
  movies,
  categoryName,
  rollTrigger,
  onClose,
  onReroll,
  onConfirm,
}: Props) {
  const [rolling, setRolling] = useState(true);
  const [posterBroken, setPosterBroken] = useState(false);
  const [wheelAngle, setWheelAngle] = useState(0);
  const wheelRef = useRef<SVGSVGElement>(null);
  const winnerIndex = Math.max(0, movies.findIndex((item) => item.id === movie.id));

  // Сбрасываем состояние битой картинки при смене фильма
  useEffect(() => {
    setPosterBroken(false);
  }, [movie.id]);

  // Каждый раз, когда rollTrigger меняется — запускаем анимацию + звук
  useEffect(() => {
    setRolling(true);
    setWheelAngle(0);
    const timer = setTimeout(() => setRolling(false), ROLL_DURATION + 100);
    return () => clearTimeout(timer);
  }, [rollTrigger, winnerIndex, movies.length]);

  useEffect(() => {
    if (!rolling) return;
    const wheelElement = wheelRef.current;
    if (!wheelElement) return;

    const slice = 360 / Math.max(movies.length, 1);
    const targetAngle = 360 * 3 + ((360 - ((winnerIndex * slice + slice / 2) % 360)) % 360);
    const animation = wheelElement.animate(
      [{ transform: 'rotate(0deg)' }, { transform: `rotate(${targetAngle}deg)` }],
      { duration: ROLL_DURATION, easing: 'cubic-bezier(.12,.72,.12,1)', fill: 'forwards' },
    );
    animation.onfinish = () => setWheelAngle(targetAngle);
    return () => animation.cancel();
  }, [rolling, rollTrigger, winnerIndex, movies.length]);

  useEffect(() => {
    if (rolling) playDiceRoll();
  }, [rolling, rollTrigger]);

  // Escape закрывает только после остановки колеса.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !rolling) onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose, rolling]);

  const wheel = (
    <div className='wheel-frame' aria-label='Колесо случайного выбора фильма'>
      <div className='wheel-pointer' />
      <svg ref={wheelRef} className='movie-wheel' viewBox='0 0 400 400' style={{ transform: `rotate(${wheelAngle}deg)` }}>
        {movies.map((item, index) => {
          const count = Math.max(movies.length, 1);
          const step = 360 / count;
          const start = index * step - 90;
          const end = start + step;
          const point = (angle: number, radius: number) => {
            const radians = (angle * Math.PI) / 180;
            return { x: 200 + Math.cos(radians) * radius, y: 200 + Math.sin(radians) * radius };
          };
          const large = step > 180 ? 1 : 0;
          const center = index * step + step / 2;
          const label = point(center - 90, 128);
          const clipId = `movie-slice-${item.id}`;
          const maxChars = Math.max(5, Math.min(20, Math.floor(step / 4.8)));
          const words = item.title.split(/\s+/);
          const lines: string[] = [];
          let line = '';
          for (const word of words) {
            const next = line ? `${line} ${word}` : word;
            if (next.length > maxChars && line) {
              lines.push(line);
              line = word;
            } else line = next;
          }
          if (line) lines.push(line);
          const compactLines = lines.slice(0, 3);
          if (lines.length > 3) compactLines[2] = `${compactLines[2].slice(0, Math.max(1, maxChars - 1))}…`;
          const fontSize = Math.max(7, Math.min(12, 360 / count * 0.13));
          const aInner = point(start, 190);
          const bInner = point(end, 190);
          const sectorPath = `M 200 200 L ${aInner.x} ${aInner.y} A 190 190 0 ${large} 1 ${bInner.x} ${bInner.y} Z`;
          const proxiedImage = item.poster_url
            ? `https://images.weserv.nl/?url=${encodeURIComponent(item.poster_url)}`
            : null;
          return (
            <g key={item.id}>
              <defs><clipPath id={clipId}><path d={sectorPath} /></clipPath></defs>
              <path d={sectorPath} fill={['#f5a623', '#ec6b56', '#a178df', '#3ecf8e', '#38a8c8', '#e65d88'][index % 6]} />
              {proxiedImage && <image href={proxiedImage} x='8' y='8' width='384' height='384' preserveAspectRatio='xMidYMid slice' clipPath={`url(#${clipId})`} />}
              <path d={sectorPath} fill='#080808' fillOpacity={proxiedImage ? 0.53 : 0.16} stroke='#171717' strokeWidth='2' />
              <text x={label.x} y={label.y} textAnchor='middle' dominantBaseline='middle' transform={`rotate(${center}, ${label.x}, ${label.y})`} className='wheel-label' style={{ fontSize }}>
                {compactLines.map((part, lineIndex) => <tspan key={lineIndex} x={label.x} dy={lineIndex === 0 ? `${-(compactLines.length - 1) * 0.55}em` : '1.1em'}>{part}</tspan>)}
              </text>
            </g>
          );
        })}
        <circle cx='200' cy='200' r='19' fill='#171717' stroke='#f5d487' strokeWidth='5' />
      </svg>
    </div>
  );

  if (rolling) {
    return (
      <div
        key='wheel-overlay'
        className='fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 modal-overlay'
      >
        <div
          key='wheel-content'
          className='bg-panel border border-border rounded-2xl p-6 sm:p-8 max-w-lg w-full text-center modal-content shadow-2xl shadow-black/50'
        >
          {wheel}
          <p className='text-muted text-sm mt-4'>Колесо выбирает фильм…</p>
        </div>
      </div>
    );
  }

  const proxiedPoster = movie.poster_url
    ? `https://images.weserv.nl/?url=${encodeURIComponent(movie.poster_url)}`
    : null;

  return (
    <div
      key='result-overlay'
      className='fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 modal-overlay'
      onClick={onClose}
    >
      <div
        key='result-content'
        className='bg-panel border border-border rounded-2xl p-5 sm:p-6 max-w-md w-full max-h-[calc(100dvh-2rem)] overflow-y-auto modal-content shadow-2xl shadow-black/50 result-modal'
        onClick={(e) => e.stopPropagation()}
      >
        {/* Обложка */}
        {proxiedPoster && !posterBroken && (
          <div className='mb-5 rounded-lg overflow-hidden border border-border/60 bg-black flex items-center justify-center max-h-72'>
            <img
              src={proxiedPoster}
              alt={movie.title}
              className='w-full max-h-72 object-contain'
              onError={() => setPosterBroken(true)}
            />
          </div>
        )}

        <div className='text-center'>
          {!proxiedPoster || posterBroken ? (
            <div className='text-5xl mb-4 select-none'>🎬</div>
          ) : null}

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
        </div>

        <div className='flex items-center justify-center gap-2 mt-7'>
          <button
            onClick={onReroll}
            className='flex items-center gap-1.5 text-sm text-muted hover:text-text px-3 py-2 rounded-lg hover:bg-panel-hover transition-colors'
            title='Выбрать другой фильм'
          >
            🎲 Ещё раз
          </button>

          {movie.url ? (
            <a
              href={movie.url}
              target='_blank'
              rel='noopener noreferrer'
              onClick={onConfirm}
              className='bg-accent hover:bg-accent-hover text-[#0f0f0f] font-medium px-4 py-2 rounded-lg text-sm transition-colors'
              title='Открыть ссылку и переместить в «Смотрим»'
            >
              Отлично, смотрим!
            </a>
          ) : (
            <button
              onClick={onConfirm}
              className='bg-accent hover:bg-accent-hover text-[#0f0f0f] font-medium px-4 py-2 rounded-lg text-sm transition-colors'
              title='Переместить в колонку «Смотрим»'
            >
              Отлично, смотрим!
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
