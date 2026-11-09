import { useAuth } from './context/AuthContext';
import Login from './components/Login';
import Board from './components/Board';

export default function App() {
  const { user, loading, signOut } = useAuth();

  if (loading) {
    return (
      <div className='min-h-screen flex items-center justify-center'>
        <div className='flex items-center gap-3 text-muted text-sm'>
          <div className='w-4 h-4 border-2 border-muted/40 border-t-accent rounded-full animate-spin' />
          Загрузка…
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  const displayName =
    user.user_metadata.full_name ??
    user.user_metadata.name ??
    user.user_metadata.user_name ??
    user.email;

  return (
    <div className='min-h-screen'>
      <header className='sticky top-0 z-30 border-b border-border bg-bg/70 backdrop-blur-xl'>
        <div className='max-w-[1600px] mx-auto px-6 h-14 flex items-center justify-between'>
          <div className='flex items-center gap-2.5'>
            <div className='w-7 h-7 rounded-md bg-accent/10 border border-accent/20 flex items-center justify-center'>
              <span className='text-sm'>🎬</span>
            </div>
            <h1 className='text-sm font-semibold text-text'>Movie Night</h1>
          </div>
          <div className='flex items-center gap-1'>
            <span className='text-xs text-muted hidden sm:inline mr-2'>
              {displayName}
            </span>
            <button
              onClick={signOut}
              className='text-xs text-muted hover:text-text px-2.5 py-1.5 rounded-md hover:bg-panel-hover transition-colors'
            >
              Выйти
            </button>
          </div>
        </div>
      </header>
      <Board />
    </div>
  );
}
