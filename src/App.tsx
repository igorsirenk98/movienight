import { useAuth } from './context/AuthContext';
import Login from './components/Login';
import Board from './components/Board';

export default function App() {
  const { user, loading, signOut } = useAuth();

  if (loading) {
    return (
      <div className='min-h-screen flex items-center justify-center'>
        Загрузка…
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <div className='min-h-screen'>
      <header className='flex items-center justify-between px-6 py-4 border-b border-slate-800'>
        <h1 className='text-xl font-bold'>🎬 Movie Night</h1>
        <div className='flex items-center gap-3'>
          <span className='text-sm text-slate-400'>
            {user.user_metadata.full_name ??
              user.user_metadata.name ??
              user.email}
          </span>
          <button
            onClick={signOut}
            className='text-sm text-slate-400 hover:text-white'
          >
            Выйти
          </button>
        </div>
      </header>
      <Board />
    </div>
  );
}
