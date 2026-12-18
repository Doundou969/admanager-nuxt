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
function normalizedMediaType(type:string){return String(type||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()}
function isImage(item:PlaybackItem){const type=normalizedMediaType(item.type),url=item.assetUrl||'';return type.includes('image')||/\.(?:jpe?g|png|webp|gif|avif|bmp)(?:$|[?#])/i.test(url)}
function isVideo(item:PlaybackItem){const type=normalizedMediaType(item.type),url=item.assetUrl||'';return type.includes('video')||/\.(?:mp4|m4v|webm|ogv|mov)(?:$|[?#])/i.test(url)}
watch(()=>creative.value?.id,()=>{mediaError.value=''})
const videoElement=ref<HTMLVideoElement|null>(null), playerRoot=ref<HTMLElement|null>(null), isFullscreen=ref(false), fullscreenError=ref(''), mediaError=ref(''), mediaFit=ref<'contain'|'cover'>('cover'), controlsVisible=ref(true)
const supabase=import.meta.client?useNuxtApp().$supabase:null
let clockTimer:ReturnType<typeof setInterval>|undefined, refreshTimer:ReturnType<typeof setInterval>|undefined, heartbeatTimer:ReturnType<typeof setInterval>|undefined, slideTimer:ReturnType<typeof setTimeout>|undefined, controlsTimer:ReturnType<typeof setTimeout>|undefined
function toggleMediaFit(){mediaFit.value=mediaFit.value==='contain'?'cover':'contain'}
function showControls(){
  controlsVisible.value=true
  if(controlsTimer)clearTimeout(controlsTimer)
  if(isFullscreen.value)controlsTimer=setTimeout(()=>{controlsVisible.value=false},3500)
}
// En plein écran, privilégie le remplissage du viewport; l’utilisateur peut choisir Ajuster s’il veut garder toute l’image.
function syncFullscreen(){
  if(!import.meta.client)return
  const doc=document as Document&{webkitFullscreenElement?:Element|null}
  isFullscreen.value=Boolean(doc.fullscreenElement||doc.webkitFullscreenElement)
  if(isFullscreen.value){mediaFit.value='cover';showControls()}
  else{if(controlsTimer)clearTimeout(controlsTimer);controlsVisible.value=true}
}
async function toggleFullscreen(){
  if(!import.meta.client)return
  fullscreenError.value=''
  const doc=document as Document&{webkitFullscreenElement?:Element|null;webkitExitFullscreen?:()=>void|Promise<void>}
  const active=doc.fullscreenElement||doc.webkitFullscreenElement
  try{
    if(active){if(doc.exitFullscreen)await doc.exitFullscreen();else await doc.webkitExitFullscreen?.();return}
    const node=playerRoot.value as (HTMLElement&{webkitRequestFullscreen?:()=>void|Promise<void>})|null
    if(node?.requestFullscreen)await node.requestFullscreen()
    else if(node?.webkitRequestFullscreen)await node.webkitRequestFullscreen()
    else fullscreenError.value='Le plein écran natif n’est pas disponible dans ce navigateur.'
  }catch{fullscreenError.value='Le navigateur a refusé le plein écran. Le lecteur reste adapté à la fenêtre.'}
}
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
    if(current?.assetUrl && isVideo(current) && videoElement.value){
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
  if(item?.assetUrl && isVideo(item))return
  const seconds=item?.durationSeconds||8
  slideTimer=setTimeout(advanceSlide,seconds*1000)
}
watch(()=>playlist.value.map(x=>x.id).join('|'),()=>{currentIndex.value=0;scheduleSlide()})
watch(currentIndex,scheduleSlide)
onMounted(async()=>{document.addEventListener('fullscreenchange',syncFullscreen);document.addEventListener('webkitfullscreenchange',syncFullscreen as EventListener);await store.hydrate();updateTime();await refreshManifest();await heartbeat();scheduleSlide();clockTimer=setInterval(updateTime,15000);refreshTimer=setInterval(refreshManifest,15000);heartbeatTimer=setInterval(heartbeat,30000)})
onBeforeUnmount(()=>{document.removeEventListener('fullscreenchange',syncFullscreen);document.removeEventListener('webkitfullscreenchange',syncFullscreen as EventListener);if(clockTimer)clearInterval(clockTimer);if(refreshTimer)clearInterval(refreshTimer);if(heartbeatTimer)clearInterval(heartbeatTimer);if(slideTimer)clearTimeout(slideTimer);if(controlsTimer)clearTimeout(controlsTimer)})
</script>
<template><main ref="playerRoot" class="player-page" :class="{'player-controls-hidden':isFullscreen&&!controlsVisible}" tabindex="0" @pointermove="showControls" @pointerdown="showControls" @keydown="showControls"><div v-if="screen" class="player-content"><div class="player-top"><span class="player-brand"><span class="brand-mark">A</span> admanager</span><span class="player-live"><i></i>{{remoteManifest?'LECTEUR CLOUD':'APERÇU LOCAL'}}</span><button type="button" class="player-fit-button" :aria-label="mediaFit==='contain'?'Remplir le cadre, avec recadrage possible':'Afficher le média entier'" @click="toggleMediaFit">{{mediaFit==='contain'?'Remplir':'Ajuster'}}</button><button type="button" class="player-fullscreen-button" :aria-label="isFullscreen?'Quitter le plein écran':'Passer en plein écran'" :aria-pressed="isFullscreen" @click="toggleFullscreen"><span aria-hidden="true">⛶</span><span class="player-fullscreen-label">{{isFullscreen?' Quitter le plein écran':' Plein écran'}}</span></button></div><p v-if="fullscreenError" class="player-fullscreen-error" role="status">{{fullscreenError}}</p><p v-if="!remoteManifest" class="player-cloud-status">Diagnostic lecteur : {{cloudStatus}}</p><div v-if="creative" class="player-hero" :key="creative.id"><div class="player-copy"><span class="player-kicker">{{screen.location}} · {{screen.name}}</span><div class="player-title" role="heading" aria-level="1" :title="creative.title">{{creative.title}}</div><p>{{creative.type}}<br>Diapositive {{currentIndex+1}} sur {{playlist.length}} · Passage automatique</p><div class="player-clock">{{time}} <span>·</span> DAKAR, SÉNÉGAL</div><div class="player-dots"><span v-for="(_,i) in playlist" :key="i" :class="{current:i===currentIndex}"></span></div></div><div class="player-art" :class="creative.color" :style="creative.backgroundHex?{background:creative.backgroundHex}:undefined"><img v-if="creative.assetUrl && isImage(creative)" class="player-media" :src="creative.assetUrl" :alt="creative.title" :style="{objectFit:mediaFit}" @error="mediaError='Image introuvable : vérifie l’URL publique du fichier dans Supabase Storage.'"><video v-else-if="creative.assetUrl && isVideo(creative)" ref="videoElement" class="player-media" :src="creative.assetUrl" :style="{objectFit:mediaFit}" autoplay muted playsinline preload="auto" @ended="advanceSlide" @error="mediaError='Vidéo illisible : vérifie le fichier et son codec.'"></video><div v-else-if="creative.assetUrl" class="player-media-error" role="status">Format non pris en charge par le lecteur : {{ creative.type }}.</div><div v-else-if="isImage(creative)||isVideo(creative)" class="player-media-error" role="status">Aucune URL de fichier n’est enregistrée pour ce média. Réimporte le fichier dans le Studio.</div><template v-else><div class="player-shape shape-one"></div><div class="player-shape shape-two"></div><div class="player-art-caption">{{creative.title}}<br><b>À L’AFFICHE</b></div><div class="player-spark">✦</div></template><div v-if="mediaError" class="player-media-error" role="alert">{{ mediaError }}</div></div></div><div v-else class="player-empty"><div class="empty-screen-icon">▣</div><h1>Aucun contenu actif à cette heure</h1><p>Ajoute un média à la playlist ou vérifie ses horaires de programmation.</p><div class="player-clock">{{time}} <span>·</span> DAKAR, SÉNÉGAL</div></div><div class="player-bottom"><span>ÉCRAN · {{screen.name.toUpperCase()}}</span><span>{{remoteManifest?'LECTURE CLOUD':cloudStatus}}</span></div></div><div v-else class="player-error"><span class="brand-mark">A</span><h1>Écran non associé</h1><p>Ce lien ne correspond à aucun écran disponible.</p><p class="player-cloud-status">{{cloudStatus}}</p></div></main></template>
<style>
.player-page{position:fixed;inset:0;z-index:10;box-sizing:border-box;width:100vw;height:100vh;height:100dvh;overflow:hidden;background:#090c14;color:#fff}
.player-content{box-sizing:border-box;display:flex;flex-direction:column;gap:clamp(8px,1.8vh,20px);width:100%;height:100%;min-height:0;padding:clamp(12px,2.5vw,32px);overflow:hidden}
.player-top{display:flex;align-items:center;gap:10px;min-width:0;flex:none}
.player-brand{flex:none}.player-live{margin-left:auto;min-width:0;white-space:nowrap}
.player-fullscreen-button{flex:none;min-height:44px;padding:9px 13px;border:1px solid #ffffff55;border-radius:10px;background:#ffffff12;color:#fff;font-family:inherit;font-size:13px;font-weight:600;line-height:1.1;cursor:pointer;white-space:nowrap;touch-action:manipulation}
.player-fullscreen-button:focus-visible{outline:2px solid #fff;outline-offset:2px}
.player-fullscreen-error{flex:none;margin:0;padding:7px 10px;border-radius:8px;background:#7a3434;color:#fff;font:12px/1.4 sans-serif}
.player-hero{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:clamp(12px,3vw,40px);flex:1;min-height:0;align-items:stretch}
.player-copy{display:flex;flex-direction:column;justify-content:center;min-width:0;min-height:0;overflow:hidden}
.player-art{position:relative;display:flex;align-items:center;justify-content:center;min-width:0;min-height:0;overflow:hidden;border-radius:clamp(10px,2vw,24px)}
.player-media{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:contain;background:#050608}
.player-media-error{position:absolute;inset:0;z-index:2;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;background:#141722;color:#f4d9a8;text-align:center;font:500 14px/1.5 sans-serif;overflow-wrap:anywhere}
.player-bottom{display:flex;justify-content:space-between;align-items:center;gap:8px;flex:none;min-width:0;overflow:hidden;font-size:clamp(9px,.9vw,12px)}
.player-empty{display:flex;flex:1;flex-direction:column;align-items:center;justify-content:center;min-height:0;text-align:center;padding:12px}
.player-error{box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;width:100%;height:100%;padding:20px;text-align:center}
.player-cloud-status{font:500 10px/1.5 'DM Sans',sans-serif;color:#f4c08b;margin:8px 0;padding:8px 10px;border:1px solid #ffffff24;border-radius:6px;overflow-wrap:anywhere}
.player-content>.player-cloud-status{align-self:flex-start}
.player-top,.player-bottom{transition:opacity .25s ease}
.player-controls-hidden .player-top,.player-controls-hidden .player-bottom{opacity:0;pointer-events:none}
.player-copy .player-title{all:initial;box-sizing:border-box;position:relative;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;flex:0 1 auto;width:100%;max-width:100%;max-height:2.3em;margin:6px 0;overflow:hidden;overflow-wrap:anywhere;word-break:normal;white-space:normal;text-align:left;color:#fff;font-family:inherit;font-size:clamp(18px,3vw,36px);font-weight:750;line-height:1.12;letter-spacing:0;word-spacing:normal;text-shadow:none;text-transform:none;transform:none;animation:none}
.player-fit-button{flex:none;min-height:44px;padding:9px 11px;border:1px solid #ffffff55;border-radius:10px;background:#ffffff12;color:#fff;font-family:inherit;font-size:12px;font-weight:600;line-height:1.1;cursor:pointer;white-space:nowrap;touch-action:manipulation}
/* Immersive playback: once the fullscreen controls fade, devote the viewport to the creative. */
.player-controls-hidden .player-content{gap:0;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}
.player-controls-hidden .player-hero{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr);gap:0}
.player-controls-hidden .player-copy{display:none}
.player-controls-hidden .player-art{width:100%;height:100%;border-radius:0}
@media(max-width:760px) and (orientation:portrait){
  .player-content{gap:8px;padding: max(10px,env(safe-area-inset-top)) 12px max(10px,env(safe-area-inset-bottom))}
  .player-top{min-height:44px;gap:7px}.player-brand{font-size:13px}.player-live{display:none}
  .player-fit-button,.player-fullscreen-button{width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center;font-size:11px}
  .player-fullscreen-button{font-size:20px}.player-fullscreen-label{display:none}
  .player-hero{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);gap:8px}
  .player-copy{max-height:25dvh;padding:0 2px}.player-kicker{font-size:10px!important}
  .player-copy .player-title{max-height:2.3em;margin:4px 0;font-size:clamp(17px,4.5vw,24px);line-height:1.12}
  .player-copy p{margin:4px 0;font-size:11px;line-height:1.35}
  .player-copy .player-clock,.player-copy .player-dots{display:none}
  .player-art{width:100%;height:100%;border-radius:12px}
  .player-bottom{flex-wrap:wrap;font-size:9px}
}
@media(max-width:900px) and (orientation:landscape){
  .player-content{gap:6px;padding:max(8px,env(safe-area-inset-top)) 12px max(8px,env(safe-area-inset-bottom))}
  .player-top{min-height:36px}.player-fullscreen-button,.player-fit-button{min-height:36px;padding:6px 9px;font-size:11px}
  .player-hero{grid-template-columns:minmax(0,.55fr) minmax(0,1.45fr);gap:12px}
  .player-copy h1{font-size:clamp(16px,3.5vh,25px);line-height:1.1}
  .player-copy .player-clock,.player-copy .player-dots{display:none}
  .player-art{border-radius:10px}.player-bottom{font-size:8px}
}

/* Full-bleed adaptive signage: media covers the complete available viewport on every aspect ratio. */
.player-content{position:relative;display:block;width:100%;height:100%;min-width:0;min-height:0;padding:0;overflow:hidden}
.player-hero{position:absolute;inset:0;display:block!important;width:100%;height:100%;min-width:0;min-height:0;margin:0}
.player-copy{display:none!important}
.player-art{position:absolute;inset:0;width:100%;height:100%;min-width:0;min-height:0;border-radius:0;overflow:hidden}
.player-media{object-position:50% 50%;background:transparent}
.player-top{position:absolute;z-index:5;top:max(8px,env(safe-area-inset-top,0px));left:max(8px,env(safe-area-inset-left,0px));right:max(8px,env(safe-area-inset-right,0px));box-sizing:border-box;min-height:44px;padding:5px 8px;border-radius:12px;background:linear-gradient(90deg,#090c14b8,#090c1470);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.player-bottom{position:absolute;z-index:5;right:max(8px,env(safe-area-inset-right,0px));bottom:max(8px,env(safe-area-inset-bottom,0px));left:max(8px,env(safe-area-inset-left,0px));box-sizing:border-box;min-height:32px;padding:6px 10px;border-radius:10px;background:linear-gradient(0deg,#090c14b8,#090c1460);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.player-content>.player-cloud-status{position:absolute;z-index:6;top:calc(max(8px,env(safe-area-inset-top,0px)) + 52px);left:max(8px,env(safe-area-inset-left,0px));max-width:min(420px,calc(100vw - 32px));box-sizing:border-box}
.player-fullscreen-error{position:absolute;z-index:7;top:calc(max(8px,env(safe-area-inset-top,0px)) + 52px);right:max(8px,env(safe-area-inset-right,0px));max-width:min(420px,calc(100vw - 32px));box-sizing:border-box}
.player-empty{position:absolute;inset:0;z-index:1;box-sizing:border-box}
.player-controls-hidden .player-content{gap:0!important;padding:0!important}
.player-controls-hidden .player-hero{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:minmax(0,1fr)!important}
.player-controls-hidden .player-art{width:100%;height:100%;border-radius:0}
@media(max-width:760px){.player-top{gap:6px;min-height:44px}.player-brand{font-size:12px}.player-fit-button{font-size:10px}.player-bottom{font-size:8px}}
@media(max-height:420px){.player-top{min-height:36px}.player-bottom{min-height:26px;padding:4px 8px}}
</style>
