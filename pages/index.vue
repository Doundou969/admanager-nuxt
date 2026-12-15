<script setup lang="ts">
const { screens, campaigns, creatives, hydrate } = useAdManager()
onMounted(hydrate)
const activeCampaigns = computed(() => campaigns.value.filter(c => c.status === 'Active').length)
const onlineScreens = computed(() => screens.value.filter(s => s.status === 'En ligne').length)
</script>
<template>
  <div>
    <div class="welcome-row"><div><p class="eyebrow">MARDI 16 JUIN 2026</p><h1>Bonjour, Mamadou <span class="wave">✦</span></h1><p class="subheading">Voici ce qui se passe sur votre réseau d’écrans aujourd’hui.</p></div><NuxtLink to="/studio" class="button button-primary"><span>＋</span> Créer un contenu</NuxtLink></div>
    <section class="stat-grid">
      <article class="stat-card"><div class="stat-head"><span>Écrans connectés</span><span class="stat-icon purple">▣</span></div><div class="stat-value">{{ onlineScreens }}<small> / {{ screens.length }}</small></div><div class="stat-foot"><span class="status-dot"></span> Réseau opérationnel</div></article>
      <article class="stat-card"><div class="stat-head"><span>Campagnes actives</span><span class="stat-icon orange">◉</span></div><div class="stat-value">{{ activeCampaigns }}<small> campagne{{ activeCampaigns > 1 ? 's' : '' }}</small></div><div class="stat-foot positive">↗ Diffusion en cours</div></article>
      <article class="stat-card"><div class="stat-head"><span>Contenus créés</span><span class="stat-icon blue">▤</span></div><div class="stat-value">{{ creatives.length }}<small> visuels</small></div><div class="stat-foot">Dans votre bibliothèque</div></article>
      <article class="stat-card"><div class="stat-head"><span>Diffusions aujourd’hui</span><span class="stat-icon green">◷</span></div><div class="stat-value">1 284<small> lectures</small></div><div class="stat-foot positive">↑ 12,8 % <span class="muted">vs. hier</span></div></article>
    </section>
    <div class="dashboard-grid">
      <section class="panel screens-panel"><div class="panel-heading"><div><h2>Vos écrans</h2><p>État de connexion de vos appareils</p></div><NuxtLink class="text-link" to="/screens">Tout voir <span>→</span></NuxtLink></div>
        <div class="screen-list"><div v-for="screen in screens.slice(0, 3)" :key="screen.id" class="screen-row"><div class="screen-thumb"><span>▣</span></div><div class="screen-info"><strong>{{ screen.name }}</strong><small>{{ screen.location }}</small></div><span class="device-status" :class="screen.status === 'En ligne' ? 'online' : 'offline'"><i></i>{{ screen.status }}</span><span class="last-seen">{{ screen.lastSeen }}</span><NuxtLink :to="`/player/${screen.token}`" class="row-menu" title="Ouvrir le lecteur">↗</NuxtLink></div></div>
        <NuxtLink to="/screens" class="add-screen-inline"><span>＋</span> Ajouter un écran</NuxtLink>
      </section>
      <section class="panel activity-panel"><div class="panel-heading"><div><h2>Activité récente</h2><p>Les dernières actions sur votre espace</p></div><button class="more-button">•••</button></div><div class="activity-list"><div class="activity-item"><div class="activity-icon green">✓</div><div><strong>Campagne diffusée</strong><p>« Offre déjeuner » a été mise à jour</p><small>Il y a 12 minutes</small></div></div><div class="activity-item"><div class="activity-icon purple">▤</div><div><strong>Nouveau contenu créé</strong><p>Menu déjeuner · Menu board</p><small>Il y a 1 heure</small></div></div><div class="activity-item"><div class="activity-icon orange">▣</div><div><strong>Écran reconnecté</strong><p>Écran comptoir · Dakar Plateau</p><small>Il y a 3 heures</small></div></div></div><button class="activity-footer">Voir toute l’activité <span>→</span></button></section>
    </div>
    <section class="panel campaign-panel"><div class="panel-heading"><div><h2>Campagnes récentes</h2><p>Suivez vos campagnes en un coup d’œil</p></div><NuxtLink to="/campaigns" class="text-link">Voir les campagnes <span>→</span></NuxtLink></div><div class="table-wrap"><table><thead><tr><th>NOM DE LA CAMPAGNE</th><th>ANNONCEUR</th><th>ÉCRANS</th><th>PÉRIODE</th><th>STATUT</th></tr></thead><tbody><tr v-for="campaign in campaigns.slice(0, 3)" :key="campaign.id"><td><strong>{{ campaign.name }}</strong></td><td>{{ campaign.advertiser }}</td><td>{{ campaign.screens }} écrans</td><td>{{ campaign.start }} <span v-if="campaign.end">— {{ campaign.end }}</span></td><td><span class="campaign-status" :class="campaign.status.toLowerCase()">{{ campaign.status }}</span></td></tr></tbody></table></div></section>
  </div>
</template>
