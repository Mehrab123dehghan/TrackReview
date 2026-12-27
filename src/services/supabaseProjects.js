import { supabase } from './supabase.js'

export async function loadOwnProjects(userId, role) {
  if (!supabase || !['artist', 'expert'].includes(role)) throw new Error('حساب معتبر در دسترس نیست.')
  const { data, error, status } = await supabase.from('projects')
    .select('id,title,description,artist,selected_expert,service_type,genre,budget,status,created,updated')
    .eq(role === 'artist' ? 'artist' : 'selected_expert', userId)
    .order('updated', { ascending: false })
  if (status === 0) throw new Error('ارتباط با Supabase برقرار نشد.')
  if (error) throw new Error('دریافت پروژه‌ها انجام نشد. مجوز خواندن پروژه‌ها را بررسی کن.')
  return data ?? []
}
