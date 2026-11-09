import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Не найдены переменные окружения Supabase. Проверьте файл .env.local в корне проекта.',
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
