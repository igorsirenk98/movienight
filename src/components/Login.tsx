import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { signInWithDiscord } = useAuth();

  return (
    <div className='min-h-screen flex items-center justify-center p-4'>
      <div className='w-full max-w-md'>
        {/* Логотип и заголовок */}
        <div className='text-center mb-10'>
          <div className='inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-accent/10 border border-accent/20 mb-5 shadow-[0_0_40px_-12px_rgba(62,207,142,0.4)]'>
            <span className='text-2xl'>🎬</span>
          </div>
          <h1 className='text-3xl font-semibold tracking-tight text-text mb-2'>
            Movie Night
          </h1>
          <p className='text-muted text-sm leading-relaxed'>
            Что смотрим сегодня? Войдите, чтобы предлагать фильмы и голосовать.
          </p>
        </div>

        {/* Карточка входа */}
        <div className='bg-panel/80 backdrop-blur-sm border border-border rounded-xl p-6'>
          <button
            onClick={signInWithDiscord}
            className='w-full flex items-center justify-center gap-2.5 bg-accent hover:bg-accent-hover text-[#0f0f0f] font-medium py-2.5 px-4 rounded-lg transition-all text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-bg active:scale-[0.99]'
          >
            <svg
              width='18'
              height='18'
              viewBox='0 0 24 24'
              fill='currentColor'
              aria-hidden='true'
            >
              <path d='M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.74 19.74 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.1 13.1 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.3 12.3 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z' />
            </svg>
            Продолжить через Discord
          </button>
          <p className='text-xs text-muted text-center mt-4'>
            Для доступа нужен аккаунт Discord
          </p>
        </div>

        <p className='text-xs text-muted/60 text-center mt-8'>
          Movie Night · для друзей
        </p>
      </div>
    </div>
  );
}
