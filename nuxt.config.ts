export default defineNuxtConfig({
  compatibilityDate: '2025-01-15',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css', '~/assets/css/admanager-player-patch.css', '~/assets/css/admanager-auth-patch.css'],
  runtimeConfig: {
    public: { supabaseUrl: '', supabaseAnonKey: '' }
  },
  app: { head: { title: 'AdManager — Digital Signage', meta: [{ name: 'viewport', content: 'width=device-width, initial-scale=1' }] } }
})
