<script setup lang="ts">
definePageMeta({layout:false})
interface PlaybackItem { id:string; title:string; type:string; color:string; backgroundHex?:string; assetUrl?:string|null; durationSeconds:number }
interface Manifest { screen:{name:string;location:string}; playlist:Array<{id:string;title:string;type:string;asset_url:string|null;background_color:string;duration_seconds:number}> }
const route=useRoute(), store=useAdManager(), time=ref(''), remoteManifest=ref<Manifest|null>(null), currentIndex=ref(0), cloudStatus=ref('En attente de la lecture cloud…')
const localScreen=computed(()=>store.screens.value.find(s=>s.token===route.params.token))
const screen=computed(()=>localScreen.value || (remoteManifest.value?.screen?{name:remoteManifest.value.screen.name,location:remoteManifest.value.screen.location}:undefined))
const playlist=computed<PlaybackItem[]>(()=>remoteManifest.value
  ? remoteManifest.value.playlist.map(i=>({id:i.id,title:i.title,type:i.type,color:'blue',backgroundHex:i.background_color,assetUrl:i.asset_url,durationSeconds:i.duration_seconds||8}))
  : (()=>{const s=localScreen.value;const ids=s?.creativeIds?.length?s.creativeIds:(s?.creativeId?[s.creativeId]:[]);return ids.map(id=>store.creatives.value.find(c=>c.id===id)).filter((c):c is NonNullable<typeof c>=>Boolean(c)).map(c=>({id:c.id,title:c.title,type:c.type,color:c.color,assetUrl:c.assetUrl,durationSeconds:8}))})())
const creative=computed(()=>playlist.value.length?playlist.value[currentIndex.value%playlist.value.length]:undefined)
const videoElement=ref<HTMLVideoElement|null>(null)
const supabase=import.meta.client?useNuxtApp().$supabase:null
let clockTimer:ReturnType<typeof setInterval>|undefined, refreshTimer:ReturnType<typeof setInterval>|undefined, heartbeatTimer:ReturnType<typeof setInterval>|undefined, slideTimer:ReturnType<typeof setTimeout>|undefined
function updateTime(){time.value=new Intl.DateTimeFormat('fr-FR',{hour:'2-digit',minute:'2-digit'}).format(new Date())}
async function refreshManifest(){
  if(!supabase){cloudStatus.value='Client Supabase absent dans cette page.';return}
  try {
    const {data,error}=await supabase.rpc('get_screen_playlist',{p_device_token:String(route.params.token)})
    if(error){cloudStatus.value=`RPC en erreur : ${error.message}`;return}
    let result:any=data
    if(typeof result==='string'){try{result=JSON.parse(result)}catch{}}
    if(result?.screen){remoteManifest.value=result as Manifest;cloudStatus.value=`Manifeste reçu : ${Array.isArray(result.playlist)?result.playlist.length:0} contenu(s).`;currentIndex.value=playlist.value.length?currentIndex.value%playlist.value.length:0}
    else cloudStatus.value='RPC accessible, mais aucun écran cloud ne correspond au jeton de cette URL.'
  } catch(e:any){cloudStatus.value=`Échec de l’appel cloud : ${e?.message||'erreur inconnue'}`}
}
async function heartbeat(){if(!supabase)return;try{const {error}=await supabase.rpc('heartbeat_screen',{p_device_token:String(route.params.token)});if(error&&remoteManifest.value)cloudStatus.value=`Heartbeat : ${error.message}`}catch{}}
async function recordPlayback(creativeId:string){
  if(!import.meta.client||!supabase||!remoteManifest.value)return
  try {
    const {error}=await supabase.rpc('record_screen_playback',{p_device_token:String(route.params.token),p_creative_id:creativeId})
    if(error) console.warn('AdManager playback report:',error.message)
  } catch(error) { console.warn('AdManager playback report indisponible:',error) }
}
watch(()=>`${currentIndex.value}:${remoteManifest.value?.playlist.map(item=>item.id).join('|')||''}`,()=>{
  const item=playlist.value[currentIndex.value%Math.max(playlist.value.length,1)]
  if(item&&remoteManifest.value) void recordPlayback(item.id)
})
function advanceSlide(){
  if(playlist.value.length<2){
    const current=creative.value
    if(current?.assetUrl && current.type==='Vidéo' && videoElement.value){
      videoElement.value.currentTime=0
      void videoElement.value.play().catch(()=>{})
      void recordPlayback(current.id)
    }
    return
  }
  currentIndex.value=(currentIndex.value+1)%playlist.value.length
}
function scheduleSlide(){
  if(slideTimer)clearTimeout(slideTimer)
  if(!import.meta.client||playlist.value.length<2)return
  const item=playlist.value[currentIndex.value%playlist.value.length]
  if(item?.assetUrl && item.type==='Vidéo')return
  const seconds=item?.durationSeconds||8
  slideTimer=setTimeout(advanceSlide,seconds*1000)
}
watch(()=>playlist.value.map(x=>x.id).join('|'),()=>{currentIndex.value=0;scheduleSlide()})
watch(currentIndex,scheduleSlide)
onMounted(async()=>{await store.hydrate();updateTime();await refreshManifest();await heartbeat();scheduleSlide();clockTimer=setInterval(updateTime,15000);refreshTimer=setInterval(refreshManifest,15000);heartbeatTimer=setInterval(heartbeat,30000)})
onBeforeUnmount(()=>{if(clockTimer)clearInterval(clockTimer);if(refreshTimer)clearInterval(refreshTimer);if(heartbeatTimer)clearInterval(heartbeatTimer);if(slideTimer)clearTimeout(slideTimer)})
</script>
<template><main class="player-page"><div v-if="screen" class="player-content"><div class="player-top"><span class="player-brand"><span class="brand-mark">A</span> admanager</span><span class="player-live"><i></i>{{remoteManifest?'LECTEUR CLOUD':'APERÇU LOCAL'}}</span></div><p v-if="!remoteManifest" class="player-cloud-status">Diagnostic lecteur : {{cloudStatus}}</p><div v-if="creative" class="player-hero" :key="creative.id"><div class="player-copy"><span class="player-kicker">{{screen.location}} · {{screen.name}}</span><h1>{{creative.title}}</h1><p>{{creative.type}}<br>Diapositive {{currentIndex+1}} sur {{playlist.length}} · Passage automatique</p><div class="player-clock">{{time}} <span>·</span> DAKAR, SÉNÉGAL</div><div class="player-dots"><span v-for="(_,i) in playlist" :key="i" :class="{current:i===currentIndex}"></span></div></div><div class="player-art" :class="creative.color" :style="creative.backgroundHex?{background:creative.backgroundHex}:undefined"><img v-if="creative.assetUrl && creative.type === 'Image'" class="player-media" :src="creative.assetUrl" :alt="creative.title"><video v-else-if="creative.assetUrl" ref="videoElement" class="player-media" :src="creative.assetUrl" autoplay muted playsinline preload="auto" @ended="advanceSlide"></video><template v-else><div class="player-shape shape-one"></div><div class="player-shape shape-two"></div><div class="player-art-caption">{{creative.title}}<br><b>À L’AFFICHE</b></div><div class="player-spark">✦</div></template></div></div><div v-else class="player-empty"><div class="empty-screen-icon">▣</div><h1>Aucun contenu actif à cette heure</h1><p>Ajoute un média à la playlist ou vérifie ses horaires de programmation.</p><div class="player-clock">{{time}} <span>·</span> DAKAR, SÉNÉGAL</div></div><div class="player-bottom"><span>ÉCRAN · {{screen.name.toUpperCase()}}</span><span>{{remoteManifest?'LECTURE CLOUD':cloudStatus}}</span></div></div><div v-else class="player-error"><span class="brand-mark">A</span><h1>Écran non associé</h1><p>Ce lien ne correspond à aucun écran disponible.</p><p class="player-cloud-status">{{cloudStatus}}</p></div></main></template>
<style>.player-cloud-status{font:500 10px/1.5 'DM Sans',sans-serif;color:#f4c08b;margin:8px 0;padding:8px 10px;border:1px solid #ffffff24;border-radius:6px;overflow-wrap:anywhere}.player-content>.player-cloud-status{align-self:flex-start}.player-media{width:100%;height:100%;object-fit:contain;position:absolute;inset:0}
</style>
