<script setup lang="ts">
const route = useRoute()
const nav = [
  { label: 'Vue d’ensemble', to: '/', icon: '▦' },
  { label: 'Écrans', to: '/screens', icon: '▣' },
  { label: 'Studio', to: '/studio', icon: '✦' },
  { label: 'Campagnes', to: '/campaigns', icon: '◉' },
  { label: 'Planification', to: '/campaigns?tab=schedule', icon: '◷' },
  { label: 'Rapports campagne', to: '/campaigns?tab=reports', icon: '▤' },
  { label: 'Suivi diffusion', to: '/campaigns?tab=monitor', icon: '◎' },
  { label: 'Rapports', to: '/reports', icon: '▤' }
]
const pageTitle = computed(() => ({ '/': 'Vue d’ensemble', '/screens': 'Mes écrans', '/studio': 'Studio de création', '/campaigns': 'Campagnes', '/reports': 'Rapports de diffusion' }[route.path] || 'AdManager Player'))
const hasSupabase = ref(false)
const nuxtApp = useNuxtApp()
onMounted(() => { hasSupabase.value = Boolean(nuxtApp.$supabase) })
async function logout() { if (!nuxtApp.$supabase) return; await nuxtApp.$supabase.auth.signOut(); await navigateTo('/login') }
</script>
<template>
  <div class="app-shell"><aside class="sidebar"><NuxtLink to="/" class="brand"><span class="brand-mark">A</span><span>admanager<span class="brand-dot">.</span><small>DIGITAL SIGNAGE</small></span></NuxtLink><div class="workspace"><div class="workspace-avatar">S</div><div><strong>Seetu Demo</strong><small>Espace de travail</small></div><span class="chevron">⌄</span></div><div class="nav-caption">MENU PRINCIPAL</div><nav class="main-nav"><NuxtLink v-for="item in nav" :key="item.to" :to="item.to" class="nav-link" :aria-label="item.label" :title="item.label" :class="{ active: route.path === item.to.split('?')[0] && (!item.to.includes('?') || route.query.tab === item.to.split('=')[1]) }"><span class="nav-icon">{{ item.icon }}</span>{{ item.label }}<span v-if="item.to === '/screens'" class="nav-count">3</span></NuxtLink></nav><div class="sidebar-bottom"><div class="plan-card"><div class="plan-top"><span class="plan-icon">✦</span><span class="plan-label">ESPACE ADMANAGER</span></div><strong>Votre réseau grandit ?</strong><p>Gérez vos écrans et contenus depuis cet espace.</p></div><div class="profile"><div class="profile-avatar">MD</div><div><strong>Mamadou Diallo</strong><small>{{ hasSupabase ? 'Connecté' : 'Administrateur local' }}</small></div><button v-if="hasSupabase" class="logout-mini" @click="logout">↪</button></div></div></aside><main class="main-area"><header class="topbar"><div class="mobile-brand"><span class="brand-mark">A</span> admanager</div><div class="breadcrumb">Espace de travail <span>/</span> <strong>{{ pageTitle }}</strong></div><div class="top-actions"><button class="icon-button" aria-label="Aide">?</button><button class="icon-button notification" aria-label="Notifications">♧<i></i></button><button v-if="hasSupabase" class="icon-button logout-button" aria-label="Déconnexion" title="Déconnexion" @click="logout">↪</button><div class="top-avatar">MD</div></div></header><div class="page-content"><slot /></div></main></div>
</template>
