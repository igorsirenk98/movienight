import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { signInWithDiscord } = useAuth();

  return (
    <div className='min-h-screen flex items-center justify-center bg-slate-900 p-4'>
      <div className='bg-slate-800 p-8 rounded-2xl shadow-xl w-full max-w-md text-center'>
        <h1 className='text-3xl font-bold mb-2'>🎬 Movie Night</h1>
        <p className='text-slate-400 mb-8'>Что смотрим сегодня?</p>
        <button
          onClick={signInWithDiscord}
          className='w-full bg-indigo-600 hover:bg-indigo-500 transition-colors text-white font-semibold py-3 px-6 rounded-lg'
        >
          Войти через Discord
        </button>
        <p className='text-xs text-slate-500 mt-6'>
          Для доступа нужен аккаунт Discord
        </p>
      </div>
    </div>
  );
}
