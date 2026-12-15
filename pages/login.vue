<script setup lang="ts">
definePageMeta({ layout: false })
const supabase = import.meta.client ? useNuxtApp().$supabase : null
const mode = ref<'login' | 'signup'>('login')
const email = ref('')
const password = ref('')
const workspaceName = ref('')
const pending = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const configured = ref(false)
onMounted(() => { configured.value = Boolean(useNuxtApp().$supabase) })

async function submit() {
  errorMessage.value = ''
  successMessage.value = ''
  if (!supabase) { errorMessage.value = 'Supabase n’est pas configuré. Vérifie les variables NUXT_PUBLIC_SUPABASE_URL et NUXT_PUBLIC_SUPABASE_ANON_KEY dans .env.'; return }
  if (password.value.length < 8) { errorMessage.value = 'Le mot de passe doit contenir au moins 8 caractères.'; return }
  pending.value = true
  try {
    if (mode.value === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email: email.value.trim(),
        password: password.value,
        options: {
          data: { organization_name: workspaceName.value.trim() || email.value.split('@')[0] || 'Mon espace' },
          emailRedirectTo: `${window.location.origin}/login`
        }
      })
      if (error) throw error
      if (data.session) await navigateTo('/')
      else successMessage.value = 'Compte créé. Vérifie ta boîte e-mail pour confirmer ton adresse, puis connecte-toi.'
    } else {
      const { error } = await supabase.auth.signInWithPassword({ email: email.value.trim(), password: password.value })
      if (error) throw error
      await navigateTo('/')
    }
  } catch (error: any) {
    errorMessage.value = error?.message || 'Une erreur est survenue. Réessaie.'
  } finally { pending.value = false }
}
</script>
<template>
  <main class="auth-page"><section class="auth-visual"><div class="auth-brand"><span class="brand-mark">A</span><strong>admanager</strong></div><div class="auth-pitch"><span class="auth-kicker">DIGITAL SIGNAGE · SÉNÉGAL</span><h1>Votre réseau.<br><em>Votre espace.</em></h1><p>Créez, programmez et pilotez vos contenus d’affichage depuis une seule plateforme.</p><div class="auth-orbit"><span>▣</span><i></i><b>✦</b></div></div><small class="auth-foot">ADMANAGER · ESPACE OPÉRATEUR</small></section><section class="auth-form-side"><form class="auth-card" @submit.prevent="submit"><p class="eyebrow">{{ mode === 'login' ? 'BON RETOUR' : 'BIENVENUE' }}</p><h2>{{ mode === 'login' ? 'Connexion' : 'Créer un compte' }}</h2><p class="auth-intro">{{ mode === 'login' ? 'Connecte-toi pour gérer tes écrans.' : 'Crée ton compte et ton espace de travail.' }}</p><div v-if="!configured" class="auth-notice">Le client Supabase est installé, mais les variables `.env` ne sont pas encore détectées. Tu peux tout de même préparer le formulaire.</div><label v-if="mode === 'signup'">Nom de l’espace<input v-model="workspaceName" autocomplete="organization" placeholder="Ex. Boutique Laye Boypoulo"></label><label>Adresse e-mail<input v-model="email" type="email" required autocomplete="email" placeholder="nom@entreprise.com"></label><label>Mot de passe<input v-model="password" type="password" required minlength="8" autocomplete="current-password" placeholder="8 caractères minimum"></label><p v-if="errorMessage" class="auth-message error">{{ errorMessage }}</p><p v-if="successMessage" class="auth-message success">{{ successMessage }}</p><button class="button button-primary auth-submit" :disabled="pending">{{ pending ? 'Patiente…' : mode === 'login' ? 'Se connecter' : 'Créer mon compte' }}</button><p class="auth-switch">{{ mode === 'login' ? 'Pas encore de compte ?' : 'Tu as déjà un compte ?' }} <button type="button" @click="mode = mode === 'login' ? 'signup' : 'login'; errorMessage = ''; successMessage = ''">{{ mode === 'login' ? 'Créer un compte' : 'Se connecter' }}</button></p><p class="auth-security">Connexion sécurisée par Supabase Auth · mot de passe jamais stocké par AdManager.</p></form></section></main>
</template>
