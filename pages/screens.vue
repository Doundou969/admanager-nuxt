<script setup lang="ts">
const { screens, creatives, hydrate, addScreen, assignPlaylist, setPlaylistSchedule, cloudConnected } = useAdManager()
onMounted(hydrate)
const showModal = ref(false)
const name = ref('')
const location = ref('')
function submit() { if (!name.value.trim()) return; addScreen(name.value.trim(), location.value.trim()); name.value = ''; location.value = ''; showModal.value = false }
function selectedIds(screen: { creativeIds?: string[]; creativeId?: string | null }) {
  if (Array.isArray(screen.creativeIds)) return screen.creativeIds
  return screen.creativeId ? [screen.creativeId] : []
}
function toggleCreative(screenId: string, creativeId: string, event: Event) {
  const checked = (event.target as HTMLInputElement).checked
  const screen = screens.value.find(item => item.id === screenId)
  if (!screen) return
  const current = selectedIds(screen)
  const next = checked ? [...new Set([...current, creativeId])] : current.filter(id => id !== creativeId)
  assignPlaylist(screenId, next)
}
type ScheduleDraft = { startsAt:string; endsAt:string; message:string; error:boolean }
const scheduleDrafts=ref<Record<string,ScheduleDraft>>({})
function scheduleKey(screenId:string,creativeId:string){return screenId+'::'+creativeId}
function toLocalDateTime(value:string|null|undefined){
  if(!value)return ''
  const date=new Date(value)
  return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16)
}
function scheduleDraft(screen:any,creativeId:string):ScheduleDraft {
  const key=scheduleKey(screen.id,creativeId)
  if(!scheduleDrafts.value[key]) {
    const current=screen.playlistSchedules?.[creativeId]
    scheduleDrafts.value[key]={startsAt:toLocalDateTime(current?.startsAt),endsAt:toLocalDateTime(current?.endsAt),message:'',error:false}
  }
  return scheduleDrafts.value[key]!
}
function updateScheduleDraft(screenId:string,creativeId:string,field:'startsAt'|'endsAt',event:Event){
  const draft=scheduleDrafts.value[scheduleKey(screenId,creativeId)]
  if(!draft)return
  draft[field]=(event.target as HTMLInputElement).value
  draft.message=''
}
async function saveSchedule(screenId:string,creativeId:string){
  const draft=scheduleDrafts.value[scheduleKey(screenId,creativeId)]
  if(!draft)return
  const startsAt=draft.startsAt?new Date(draft.startsAt).toISOString():null
  const endsAt=draft.endsAt?new Date(draft.endsAt).toISOString():null
  draft.message=''
  draft.error=false
  try {
    await setPlaylistSchedule(screenId,creativeId,startsAt,endsAt)
    draft.message='Horaires enregistrés.'
  } catch(error:any) {
    draft.message=error?.message||'Impossible d’enregistrer les horaires.'
    draft.error=true
  }
}
</script>
<template>
  <div><div class="page-heading-row"><div><p class="eyebrow">VOTRE RÉSEAU</p><h1>Mes écrans</h1><p class="subheading">Associez des contenus et prévisualisez la diffusion.</p></div><button class="button button-primary" @click="showModal = true"><span>＋</span> Ajouter un écran</button></div>
    <div class="filter-row"><div class="search-box">⌕ <input placeholder="Rechercher un écran…"></div><button class="filter-button">Tous les statuts <span>⌄</span></button><span class="results-count">{{ screens.length }} écrans</span></div>
    <div class="screen-cards"><article v-for="screen in screens" :key="screen.id" class="panel screen-card"><div class="screen-card-top"><div class="screen-art"><div class="screen-art-inner"><span class="art-sun"></span><span class="art-line"></span><small>YOUR CONTENT<br>ON DISPLAY</small></div></div><button class="more-button">•••</button></div><div class="screen-card-body"><div class="screen-title-line"><h3>{{ screen.name }}</h3><span class="device-status" :class="screen.status === 'En ligne' ? 'online' : 'offline'"><i></i>{{ screen.status }}</span></div><p class="location-line">⌖ {{ screen.location }}</p>
      <div class="assign-label">PLAYLIST · {{ selectedIds(screen).length }} contenu(s)</div><details class="playlist-picker"><summary>{{ selectedIds(screen).length ? 'Modifier la playlist' : 'Choisir des contenus' }}</summary><div class="playlist-options"><div v-for="creative in creatives" :key="creative.id" class="playlist-option-row"><label><input type="checkbox" :checked="selectedIds(screen).includes(creative.id)" @change="toggleCreative(screen.id, creative.id, $event)"><span>{{ creative.title }}</span><small>{{ creative.type }}</small></label><details v-if="selectedIds(screen).includes(creative.id)" class="playlist-schedule"><summary>Programmer ce média</summary><div class="schedule-fields"><label>Début<input type="datetime-local" :value="scheduleDraft(screen,creative.id).startsAt" @input="updateScheduleDraft(screen.id,creative.id,'startsAt',$event)"></label><label>Fin<input type="datetime-local" :value="scheduleDraft(screen,creative.id).endsAt" @input="updateScheduleDraft(screen.id,creative.id,'endsAt',$event)"></label></div><small>Heure locale du téléphone. Laissez les deux champs vides pour diffuser en continu.</small><button type="button" class="button button-light schedule-save" :disabled="!cloudConnected" @click="saveSchedule(screen.id,creative.id)">Enregistrer les horaires</button><p v-if="scheduleDraft(screen,creative.id).message" class="schedule-feedback" :class="{ error:scheduleDraft(screen,creative.id).error }">{{ scheduleDraft(screen,creative.id).message }}</p><p v-if="!cloudConnected" class="schedule-feedback error">Connecte-toi à Supabase pour programmer ce média.</p></details></div><p v-if="!creatives.length" class="playlist-empty">Crée d’abord un contenu dans le Studio.</p></div></details>
      <div class="screen-meta"><span>Dernière activité</span><strong>{{ screen.lastSeen }}</strong></div><div class="screen-card-actions"><NuxtLink class="button button-light" :to="`/player/${screen.token}`">Prévisualiser ↗</NuxtLink><button class="icon-button small">⚙</button></div></div></article><button class="add-screen-card" @click="showModal = true"><span class="add-circle">＋</span><strong>Connecter un nouvel écran</strong><small>Smart TV, Android TV ou navigateur</small></button></div>
    <div v-if="showModal" class="modal-backdrop" @click.self="showModal = false"><form class="modal" @submit.prevent="submit"><button type="button" class="modal-close" @click="showModal = false">×</button><div class="modal-icon">▣</div><h2>Ajouter un écran</h2><p>Créez un écran, puis ouvrez son lien de lecture sur votre téléviseur.</p><label>Nom de l’écran<input v-model="name" required placeholder="Ex. Menu board — comptoir"></label><label>Emplacement<input v-model="location" placeholder="Ex. Dakar · Plateau"></label><div class="modal-actions"><button type="button" class="button button-light" @click="showModal = false">Annuler</button><button class="button button-primary">Créer l’écran</button></div></form></div>
  </div>
</template>
