export default defineNuxtRouteMiddleware(async (to) => {
  // Player pages are public: a TV uses its high-entropy device token, not a user login.
  if (to.path.startsWith('/player/')) return
  if (!import.meta.client) return

  const supabase = useNuxtApp().$supabase
  // Without environment credentials, keep the prototype usable in local-only mode.
  if (!supabase) return

  const { data: { session }, error } = await supabase.auth.getSession()
  if (error) console.warn('Session Supabase indisponible', error.message)
  if (to.path === '/login' && session) return navigateTo('/')
  if (to.path !== '/login' && !session) return navigateTo('/login')
})
