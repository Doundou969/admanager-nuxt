<script setup lang="ts">
const { screens, creatives, hydrate, refreshScreenStatuses, loadPlaybackReport, addScreen, assignPlaylist, setPlaylistSchedule, setWeeklyPlaylistSchedule, cloudConnected } = useAdManager()
const statusRefreshing=ref(false),statusRefreshError=ref(''),statusUpdatedAt=ref(''),statusNotice=ref(''),statusNoticeTone=ref<'offline'|'online'>('offline')
const reportDays=ref(7),playbackStats=ref<{total_plays:number;by_screen:Array<{screen_id:string;plays:number}>}|null>(null),reportLoading=ref(false),reportError=ref('')
const playsByScreen=computed(()=>Object.fromEntries((playbackStats.value?.by_screen||[]).map(row=>[row.screen_id,row.plays])))
let statusTimer:ReturnType<typeof setInterval>|undefined,playbackTimer:ReturnType<typeof setInterval>|undefined,reportRequestId=0
let statusSnapshotReady=false
async function refreshPlaybackStats(){
  const request=++reportRequestId
  if(!cloudConnected.value){playbackStats.value=null;reportError.value='';reportLoading.value=false;return}
  reportLoading.value=true
  try{const result=await loadPlaybackReport(reportDays.value);if(request===reportRequestId){playbackStats.value=result;reportError.value=''}}
  catch(e:any){if(request===reportRequestId)reportError.value=e?.message||'Impossible de charger les statistiques de lecture.'}
  finally{if(request===reportRequestId)reportLoading.value=false}
}
watch(reportDays,()=>{void refreshPlaybackStats()})
async function refreshStatuses(){
  if(statusRefreshing.value)return
  statusRefreshing.value=true
  try{
    const previous=new Map<string,string>(screens.value.map(screen=>[screen.id,screen.status] as [string,string]))
    await refreshScreenStatuses()
    statusRefreshError.value=''
    if(cloudConnected.value){
      statusUpdatedAt.value=new Intl.DateTimeFormat('fr-FR',{hour:'2-digit',minute:'2-digit',second:'2-digit'}).format(new Date())
      if(statusSnapshotReady){
        const wentOffline=screens.value.filter(screen=>previous.get(screen.id)==='En ligne'&&screen.status==='Hors ligne')
        const cameOnline=screens.value.filter(screen=>previous.get(screen.id)==='Hors ligne'&&screen.status==='En ligne')
        const parts:string[]=[]
        if(wentOffline.length)parts.push(`Hors ligne : ${wentOffline.map(screen=>screen.name).join(', ')}`)
        if(cameOnline.length)parts.push(`De nouveau en ligne : ${cameOnline.map(screen=>screen.name).join(', ')}`)
        if(parts.length){statusNotice.value=parts.join(' · ');statusNoticeTone.value=wentOffline.length?'offline':'online'}
      }
      statusSnapshotReady=true
    }
  }catch(e:any){statusRefreshError.value=e?.message||'Actualisation des statuts impossible.'}
  finally{statusRefreshing.value=false}
}
onMounted(async()=>{await hydrate();await refreshStatuses();await refreshPlaybackStats();statusTimer=setInterval(()=>{void refreshStatuses()},30000);playbackTimer=setInterval(()=>{void refreshPlaybackStats()},120000)})
onBeforeUnmount(()=>{if(statusTimer)clearInterval(statusTimer);if(playbackTimer)clearInterval(playbackTimer)})
const screenSearch=ref(''),statusFilter=ref<'all'|'online'|'offline'>('all')
function normalizeScreenText(value:string){return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()}
const filteredScreens=computed(()=>{
  const query=normalizeScreenText(screenSearch.value)
  return screens.value.filter(screen=>{
    const matchesText=!query||normalizeScreenText(`${screen.name} ${screen.location}`).includes(query)
    const matchesStatus=statusFilter.value==='all'||(statusFilter.value==='online'?screen.status==='En ligne':screen.status!=='En ligne')
    return matchesText&&matchesStatus
  })
})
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
type ScheduleDraft = { mode:'once'|'weekly'; startsAt:string; endsAt:string; repeatDays:number[]; dailyStart:string; dailyEnd:string; timezone:string; message:string; error:boolean }
const weekDays=[{id:1,label:'Lun'},{id:2,label:'Mar'},{id:3,label:'Mer'},{id:4,label:'Jeu'},{id:5,label:'Ven'},{id:6,label:'Sam'},{id:7,label:'Dim'}]
const timezones=[
  {id:'Africa/Dakar',label:'Dakar (GMT)'},{id:'Africa/Abidjan',label:'Abidjan (GMT)'},{id:'Africa/Bamako',label:'Bamako (GMT)'},
  {id:'Africa/Conakry',label:'Conakry (GMT)'},{id:'Africa/Lome',label:'Lomé (GMT)'},{id:'Africa/Ouagadougou',label:'Ouagadougou (GMT)'},
  {id:'Africa/Nouakchott',label:'Nouakchott (GMT)'},{id:'Africa/Banjul',label:'Banjul (GMT)'},{id:'Africa/Freetown',label:'Freetown (GMT)'},
  {id:'Africa/Lagos',label:'Lagos (WAT)'}
]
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
    scheduleDrafts.value[key]={mode:current?.repeatDays?.length?'weekly':'once',startsAt:toLocalDateTime(current?.startsAt),endsAt:toLocalDateTime(current?.endsAt),repeatDays:current?.repeatDays||[],dailyStart:current?.dailyStart?.slice(0,5)||'09:00',dailyEnd:current?.dailyEnd?.slice(0,5)||'18:00',timezone:current?.timezone||'Africa/Dakar',message:'',error:false}
  }
  return scheduleDrafts.value[key]!
}
function updateScheduleDraft(screenId:string,creativeId:string,field:'startsAt'|'endsAt'|'dailyStart'|'dailyEnd'|'timezone',event:Event){
  const draft=scheduleDrafts.value[scheduleKey(screenId,creativeId)]
  if(!draft)return
  draft[field]=(event.target as HTMLInputElement).value as never
  draft.message=''
}
function updateScheduleMode(screenId:string,creativeId:string,event:Event){
  const draft=scheduleDrafts.value[scheduleKey(screenId,creativeId)]
  if(!draft)return
  draft.mode=(event.target as HTMLSelectElement).value as 'once'|'weekly'
  draft.message=''
}
function toggleRepeatDay(screenId:string,creativeId:string,day:number,event:Event){
  const draft=scheduleDrafts.value[scheduleKey(screenId,creativeId)]
  if(!draft)return
  const checked=(event.target as HTMLInputElement).checked
  draft.repeatDays=checked?[...new Set([...draft.repeatDays,day])].sort((a,b)=>a-b):draft.repeatDays.filter(value=>value!==day)
  draft.message=''
}
async function saveSchedule(screenId:string,creativeId:string){
  const draft=scheduleDrafts.value[scheduleKey(screenId,creativeId)]
  if(!draft)return
  draft.message=''
  draft.error=false
  try {
    if(draft.mode==='weekly') {
      await setWeeklyPlaylistSchedule(screenId,creativeId,draft.repeatDays,draft.dailyStart,draft.dailyEnd,draft.timezone)
      draft.message='Récurrence hebdomadaire enregistrée.'
    } else {
      const startsAt=draft.startsAt?new Date(draft.startsAt).toISOString():null
      const endsAt=draft.endsAt?new Date(draft.endsAt).toISOString():null
      await setPlaylistSchedule(screenId,creativeId,startsAt,endsAt)
      draft.message='Horaires enregistrés.'
    }
  } catch(error:any) {
    draft.message=error?.message||'Impossible d’enregistrer les horaires.'
    draft.error=true
  }
}
</script>
<template>
  <div><div class="page-heading-row"><div><p class="eyebrow">VOTRE RÉSEAU</p><h1>Mes écrans</h1><p class="subheading">Associez des contenus et prévisualisez la diffusion.</p></div><button class="button button-primary" @click="showModal = true"><span>＋</span> Ajouter un écran</button></div>
    <div class="filter-row"><label class="search-box">⌕ <input v-model="screenSearch" aria-label="Rechercher un écran ou un emplacement" placeholder="Rechercher un écran…"></label><select v-model="statusFilter" class="screen-status-filter" aria-label="Filtrer les écrans par statut"><option value="all">Tous les statuts</option><option value="online">En ligne</option><option value="offline">Hors ligne</option></select><span class="results-count">{{ filteredScreens.length }} / {{ screens.length }} écran(s)</span></div>
    <div class="screen-status-toolbar"><span v-if="cloudConnected">Statuts actualisés automatiquement · toutes les 30 s<span v-if="statusUpdatedAt"> · {{ statusUpdatedAt }}</span></span><span v-else>Mode local : statuts de démonstration</span><button type="button" :disabled="statusRefreshing" @click="refreshStatuses">{{ statusRefreshing ? 'Actualisation…' : 'Actualiser les statuts' }}</button></div><p v-if="statusRefreshError" class="screen-status-error" role="status">{{ statusRefreshError }}</p><div v-if="statusNotice" class="screen-status-notice" :class="statusNoticeTone" role="status"><span>{{ statusNotice }}</span><button type="button" aria-label="Fermer l’alerte" @click="statusNotice=''">×</button></div><div class="screen-playback-toolbar"><div><strong>{{ playbackStats?.total_plays ?? '—' }}</strong> démarrages signalés sur {{ reportDays }} jours <small>· ce ne sont pas des impressions certifiées</small></div><div class="screen-playback-actions"><select v-model.number="reportDays" aria-label="Période des statistiques"><option :value="7">7 jours</option><option :value="30">30 jours</option></select><button type="button" :disabled="reportLoading" @click="refreshPlaybackStats">{{ reportLoading ? 'Chargement…' : 'Actualiser' }}</button></div></div><p v-if="reportError" class="screen-status-error" role="status">{{ reportError }}</p>
    <div class="screen-cards"><article v-for="screen in filteredScreens" :key="screen.id" class="panel screen-card"><div class="screen-card-top"><div class="screen-art"><div class="screen-art-inner"><span class="art-sun"></span><span class="art-line"></span><small>YOUR CONTENT<br>ON DISPLAY</small></div></div><button class="more-button">•••</button></div><div class="screen-card-body"><div class="screen-title-line"><h3>{{ screen.name }}</h3><span class="device-status" :class="screen.status === 'En ligne' ? 'online' : 'offline'"><i></i>{{ screen.status }}</span></div><p class="location-line">⌖ {{ screen.location }}</p><p class="screen-last-seen">Dernier signal : {{ screen.lastSeen || 'Jamais connectée' }}</p><p v-if="cloudConnected" class="screen-playback-count">Démarrages · {{ reportDays }} j : {{ playbackStats ? (playsByScreen[screen.id] ?? 0) : '—' }}</p>
      <div class="assign-label">PLAYLIST · {{ selectedIds(screen).length }} contenu(s)</div><details class="playlist-picker"><summary>{{ selectedIds(screen).length ? 'Modifier la playlist' : 'Choisir des contenus' }}</summary><div class="playlist-options"><div v-for="creative in creatives" :key="creative.id" class="playlist-option-row"><label><input type="checkbox" :checked="selectedIds(screen).includes(creative.id)" @change="toggleCreative(screen.id, creative.id, $event)"><span>{{ creative.title }}</span><small>{{ creative.type }}</small></label><details v-if="selectedIds(screen).includes(creative.id)" class="playlist-schedule"><summary>Programmer ce média</summary><label class="schedule-mode-label">Type de programmation<select :value="scheduleDraft(screen,creative.id).mode" @change="updateScheduleMode(screen.id,creative.id,$event)"><option value="once">Dates ponctuelles (ou continu)</option><option value="weekly">Récurrence hebdomadaire</option></select></label><template v-if="scheduleDraft(screen,creative.id).mode==='once'"><div class="schedule-fields"><label>Début<input type="datetime-local" :value="scheduleDraft(screen,creative.id).startsAt" @input="updateScheduleDraft(screen.id,creative.id,'startsAt',$event)"></label><label>Fin<input type="datetime-local" :value="scheduleDraft(screen,creative.id).endsAt" @input="updateScheduleDraft(screen.id,creative.id,'endsAt',$event)"></label></div><small>Heure locale du téléphone. Laissez les deux champs vides pour diffuser en continu.</small></template><template v-else><div class="weekly-days"><span>Jours de diffusion</span><label v-for="day in weekDays" :key="day.id"><input type="checkbox" :checked="scheduleDraft(screen,creative.id).repeatDays.includes(day.id)" @change="toggleRepeatDay(screen.id,creative.id,day.id,$event)">{{ day.label }}</label></div><div class="schedule-fields"><label>Début<input type="time" :value="scheduleDraft(screen,creative.id).dailyStart" @input="updateScheduleDraft(screen.id,creative.id,'dailyStart',$event)"></label><label>Fin<input type="time" :value="scheduleDraft(screen,creative.id).dailyEnd" @input="updateScheduleDraft(screen.id,creative.id,'dailyEnd',$event)"></label></div><label class="schedule-mode-label">Fuseau horaire<select :value="scheduleDraft(screen,creative.id).timezone" @change="updateScheduleDraft(screen.id,creative.id,'timezone',$event)"><option v-for="zone in timezones" :key="zone.id" :value="zone.id">{{ zone.label }}</option></select></label><small>Le contenu sera diffusé les jours choisis, à ces heures, dans le fuseau sélectionné. Les heures de fin après minuit ne sont pas prises en charge.</small></template><button type="button" class="button button-light schedule-save" :disabled="!cloudConnected" @click="saveSchedule(screen.id,creative.id)">Enregistrer la programmation</button><p v-if="scheduleDraft(screen,creative.id).message" class="schedule-feedback" :class="{ error:scheduleDraft(screen,creative.id).error }">{{ scheduleDraft(screen,creative.id).message }}</p><p v-if="!cloudConnected" class="schedule-feedback error">Connecte-toi à Supabase pour programmer ce média.</p></details></div><p v-if="!creatives.length" class="playlist-empty">Crée d’abord un contenu dans le Studio.</p></div></details>
      <div class="screen-meta"><span>Dernière activité</span><strong>{{ screen.lastSeen }}</strong></div><div class="screen-card-actions"><NuxtLink class="button button-light screen-preview-button" :aria-label="`Ouvrir l’aperçu plein écran de ${screen.name}`" :to="`/player/${screen.token}`"><span aria-hidden="true">⛶</span> Prévisualiser</NuxtLink><button class="icon-button small">⚙</button></div></div></article><button class="add-screen-card" @click="showModal = true"><span class="add-circle">＋</span><strong>Connecter un nouvel écran</strong><small>Smart TV, Android TV ou navigateur</small></button></div><div v-if="!filteredScreens.length" class="screen-empty-results"><p>{{ screens.length ? 'Aucun écran ne correspond à ces filtres.' : 'Aucun écran enregistré pour le moment.' }}</p><button v-if="screens.length" type="button" @click="screenSearch='';statusFilter='all'">Effacer les filtres</button></div>
    <div v-if="showModal" class="modal-backdrop" @click.self="showModal = false"><form class="modal" @submit.prevent="submit"><button type="button" class="modal-close" @click="showModal = false">×</button><div class="modal-icon">▣</div><h2>Ajouter un écran</h2><p>Créez un écran, puis ouvrez son lien de lecture sur votre téléviseur.</p><label>Nom de l’écran<input v-model="name" required placeholder="Ex. Menu board — comptoir"></label><label>Emplacement<input v-model="location" placeholder="Ex. Dakar · Plateau"></label><div class="modal-actions"><button type="button" class="button button-light" @click="showModal = false">Annuler</button><button class="button button-primary">Créer l’écran</button></div></form></div>
  </div>
</template>

<style scoped>
.schedule-mode-label{display:flex;flex-direction:column;gap:6px;margin:10px 0;font-size:12px}.schedule-mode-label select{padding:9px;border:1px solid #ddd;border-radius:8px;background:#fff}.weekly-days{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0}.weekly-days>span{width:100%;font-size:12px}.weekly-days label{display:flex;align-items:center;gap:4px;padding:5px 8px;border:1px solid #ddd;border-radius:16px;font-size:12px}.weekly-days input{margin:0}
.screen-card-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.screen-preview-button{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;touch-action:manipulation}@media(max-width:640px){.screen-card-actions .screen-preview-button{flex:1;min-width:0;padding:10px 8px;font-size:12px}}
.screen-status-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 14px;padding:9px 12px;border:1px solid #e7e9ef;border-radius:10px;background:#fff;color:#606878;font-size:12px}.screen-status-toolbar button{flex:none;padding:7px 10px;border:1px solid #d9dce5;border-radius:8px;background:#f8f9fc;color:#394054;font-family:inherit;font-size:12px;font-weight:600;cursor:pointer}.screen-status-toolbar button:disabled{opacity:.55;cursor:wait}.screen-status-error{margin:0 0 10px;color:#b54738;font-size:12px}.screen-last-seen{margin:2px 0 8px;color:#7a8190;font-size:11px;overflow-wrap:anywhere}@media(max-width:640px){.screen-status-toolbar{align-items:flex-start;flex-direction:column;font-size:11px}.screen-status-toolbar button{min-height:42px;width:100%}}
.screen-status-notice{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 12px;padding:11px 13px;border:1px solid;border-radius:10px;font-size:13px;line-height:1.4}.screen-status-notice.offline{border-color:#efc1b8;background:#fff4f1;color:#8d3328}.screen-status-notice.online{border-color:#b6dfc7;background:#effaf3;color:#246644}.screen-status-notice button{flex:none;width:36px;height:36px;border:0;border-radius:8px;background:transparent;color:inherit;font-size:22px;cursor:pointer}.screen-status-notice button:focus-visible{outline:2px solid currentColor;outline-offset:1px}@media(max-width:640px){.screen-status-notice{align-items:flex-start;font-size:12px}}
.screen-status-filter{min-height:44px;min-width:160px;padding:9px 12px;border:1px solid #e5e7ee;border-radius:10px;background:#fff;color:#42495a;font:inherit}.screen-status-filter:focus-visible,.search-box input:focus-visible{outline:2px solid #7160e8;outline-offset:2px}.screen-empty-results{grid-column:1/-1;padding:28px 18px;border:1px dashed #d7dbe5;border-radius:12px;background:#fff;color:#626a79;text-align:center}.screen-empty-results p{margin:0 0 12px}.screen-empty-results button{min-height:42px;padding:8px 12px;border:1px solid #d9dce5;border-radius:8px;background:#f8f9fc;color:#394054;font:inherit;cursor:pointer}@media(max-width:640px){.screen-status-filter{width:100%;min-width:0}.filter-row{align-items:stretch}.results-count{align-self:center}}
.screen-playback-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 14px;padding:11px 13px;border:1px solid #e7e9ef;border-radius:10px;background:#fff;color:#50596a;font-size:12px}.screen-playback-toolbar strong{color:#252b3a;font-size:18px}.screen-playback-toolbar small{color:#7b8290}.screen-playback-actions{display:flex;align-items:center;gap:8px;flex:none}.screen-playback-actions select,.screen-playback-actions button{min-height:40px;padding:8px 10px;border:1px solid #d9dce5;border-radius:8px;background:#f8f9fc;color:#394054;font:inherit}.screen-playback-actions button{font-weight:600;cursor:pointer}.screen-playback-actions button:disabled{opacity:.55;cursor:wait}.screen-playback-count{margin:0 0 8px;color:#4f5c79;font-size:11px;font-weight:600}@media(max-width:640px){.screen-playback-toolbar{align-items:flex-start;flex-direction:column;font-size:11px}.screen-playback-actions{width:100%}.screen-playback-actions select{flex:1}.screen-playback-actions button{min-width:105px}}
</style>
