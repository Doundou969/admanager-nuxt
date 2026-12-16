<script setup lang="ts">
interface CampaignView {id:string;name:string;advertiser:string;start:string;end:string;status:string;creativeIds?:string[]}
interface CampaignMetric {campaign_id:string;name:string;advertiser:string;start_date:string|null;end_date:string|null;creative_count:number;screens:number;plays:number}
interface CampaignReport {period_start:string;period_end:string;campaigns:CampaignMetric[]}
interface CampaignMedia {id:string;title:string;type:string;assetUrl?:string|null}
const {campaigns,creatives,hydrate,addCampaign,updateCampaign,deleteCampaign,loadCampaignReport,cloudConnected,cloudError}=useAdManager()
const modalOpen=ref(false),saving=ref(false),loading=ref(false)
const pageError=ref(''),formError=ref(''),statsError=ref('')
const campaignReport=ref<CampaignReport|null>(null),periodDays=ref(30)
const name=ref(''),advertiser=ref(''),startDate=ref(''),endDate=ref(''),selectedCreativeIds=ref<string[]>([])
const editingId=ref<string|null>(null)
const previewMedia=ref<CampaignMedia|null>(null),previewShell=ref<HTMLElement|null>(null),previewError=ref('')
const searchQuery=ref(''),statusFilter=ref('all')
const statsById=computed<Record<string,CampaignMetric>>(()=>Object.fromEntries((campaignReport.value?.campaigns||[]).map(row=>[row.campaign_id,row])))
function today(){return new Date().toISOString().slice(0,10)}
function statusFor(c:CampaignView){if(!c.start&&!c.end)return 'Brouillon';if(c.start&&c.start>today())return 'Programmée';if(c.end&&c.end<today())return 'Terminée';return 'Active'}
function statusClass(c:CampaignView){return ({'Active':'active','Programmée':'scheduled','Terminée':'ended','Brouillon':'draft'} as Record<string,string>)[statusFor(c)]||'draft'}
function normalizeSearch(value:string){return value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr')}
const filteredCampaigns=computed(()=>{
  const query=normalizeSearch(searchQuery.value.trim())
  return campaigns.value.filter(c=>{
    const matchesStatus=statusFilter.value==='all'||statusFor(c)===statusFilter.value
    const searchable=normalizeSearch([c.name,c.advertiser,linkedCreativeNames(c)].join(' '))
    return matchesStatus&&(!query||searchable.includes(query))
  })
})
function linkedCreativeNames(c:CampaignView){const ids=c.creativeIds||[];if(!ids.length)return 'Aucun contenu lié';return ids.map(id=>creatives.value.find(item=>item.id===id)?.title||'Contenu').join(', ')}
function campaignMedia(c:CampaignView):CampaignMedia[]{
  const items:CampaignMedia[]=[]
  for(const id of c.creativeIds||[]){const item=creatives.value.find(media=>media.id===id);if(item)items.push(item)}
  return items
}
function mediaKind(media:CampaignMedia){
  const type=normalizeSearch(media.type),url=media.assetUrl||''
  if(type.includes('video')||type.includes('vidéo')||/\.mp4(?:$|[?#])/i.test(url))return 'video'
  if(type.includes('image')||/\.(?:jpe?g|png|webp)(?:$|[?#])/i.test(url))return 'image'
  return 'unsupported'
}
async function openMediaPreview(media:CampaignMedia){
  if(!media.assetUrl){previewError.value='Aucun fichier accessible pour ce média.';previewMedia.value=media;return}
  previewError.value='';previewMedia.value=media
  await nextTick()
  const node=previewShell.value as (HTMLElement&{webkitRequestFullscreen?:()=>Promise<void>})|null
  try{if(node?.requestFullscreen)await node.requestFullscreen();else if(node?.webkitRequestFullscreen)await node.webkitRequestFullscreen()}catch{/* Le lecteur reste en plein écran dans la page. */}
}
async function closeMediaPreview(){
  previewMedia.value=null;previewError.value=''
  try{if(document.fullscreenElement)await document.exitFullscreen()}catch{/* L’overlay couvre toujours la fenêtre. */}
}
async function requestNativeFullscreen(){
  const node=previewShell.value as (HTMLElement&{webkitRequestFullscreen?:()=>Promise<void>})|null
  try{if(node?.requestFullscreen)await node.requestFullscreen();else if(node?.webkitRequestFullscreen)await node.webkitRequestFullscreen()}catch{previewError.value='Le navigateur ne permet pas le plein écran natif; l’aperçu reste affiché sur toute la fenêtre.'}
}
function toggleCreative(id:string,event:Event){const checked=(event.target as HTMLInputElement).checked;selectedCreativeIds.value=checked?[...new Set([...selectedCreativeIds.value,id])]:selectedCreativeIds.value.filter(item=>item!==id)}
async function refreshStats(){if(!cloudConnected.value)return;statsError.value='';try{campaignReport.value=await loadCampaignReport(periodDays.value)}catch(e:any){statsError.value=e?.message||'Impossible de charger les statistiques de campagne.'}}
async function initialize(){loading.value=true;pageError.value='';try{await hydrate();if(!cloudConnected.value)pageError.value=cloudError.value||'Connecte-toi à Supabase pour gérer des campagnes.';else await refreshStats()}catch(e:any){pageError.value=e?.message||'Impossible de charger les campagnes.'}finally{loading.value=false}}
function resetForm(){editingId.value=null;name.value='';advertiser.value='';startDate.value='';endDate.value='';selectedCreativeIds.value=[];formError.value=''}
function openModal(campaign?:CampaignView){
  resetForm()
  if(campaign){editingId.value=campaign.id;name.value=campaign.name;advertiser.value=campaign.advertiser;startDate.value=campaign.start;endDate.value=campaign.end;selectedCreativeIds.value=[...(campaign.creativeIds||[])]}
  modalOpen.value=true
}
async function submit(){
  if(!name.value.trim()||!advertiser.value.trim())return
  if(startDate.value&&endDate.value&&endDate.value<startDate.value){formError.value='La date de fin doit être postérieure ou égale à la date de début.';return}
  saving.value=true;formError.value=''
  try{
    if(editingId.value) await updateCampaign(editingId.value,name.value,advertiser.value,startDate.value||null,endDate.value||null,selectedCreativeIds.value)
    else await addCampaign(name.value,advertiser.value,startDate.value||null,endDate.value||null,selectedCreativeIds.value)
    modalOpen.value=false;resetForm();await refreshStats()
  }
  catch(e:any){const message=String(e?.message||'');formError.value=/failed to fetch|networkerror|network request failed/i.test(message)?'Réponse réseau interrompue. Vérifiez la campagne après rechargement avant de réessayer.':message||'Impossible d’enregistrer la campagne.'}
  finally{saving.value=false}
}
async function removeCampaign(campaign:CampaignView){
  if(!window.confirm(`Supprimer la campagne « ${campaign.name} » ? Cette action est définitive.`))return
  pageError.value=''
  try{await deleteCampaign(campaign.id);await refreshStats()}
  catch(e:any){const message=String(e?.message||'');pageError.value=/failed to fetch|networkerror|network request failed/i.test(message)?'Réponse réseau interrompue. Rechargez la page et vérifiez la campagne avant de réessayer.':message||'Impossible de supprimer la campagne.'}
}
onMounted(initialize)
watch(periodDays,refreshStats)
</script>
<template>
  <div class="campaign-page">
    <div class="page-heading-row"><div><p class="eyebrow">GESTION PUBLICITAIRE</p><h1>Campagnes</h1><p class="subheading">Regroupez annonceurs et contenus, puis suivez les démarrages de diffusion.</p></div><div class="campaign-actions"><div class="period-control"><button :class="{active:periodDays===7}" @click="periodDays=7">7 j</button><button :class="{active:periodDays===30}" @click="periodDays=30">30 j</button></div><button class="button button-primary" :disabled="!cloudConnected" @click="openModal"><span>＋</span> Nouvelle campagne</button></div></div>
    <div v-if="pageError" class="campaign-alert">{{ pageError }}</div><div v-if="statsError" class="campaign-alert campaign-alert-soft">Statistiques indisponibles : {{ statsError }}</div>
    <div class="stat-grid compact-stats"><article class="stat-card"><div class="stat-head"><span>Campagnes actives</span><span class="stat-icon orange">◉</span></div><div class="stat-value">{{ campaigns.filter(c=>statusFor(c)==='Active').length }}</div><div class="stat-foot">Dates de campagne en cours</div></article><article class="stat-card"><div class="stat-head"><span>Programmées</span><span class="stat-icon purple">◷</span></div><div class="stat-value">{{ campaigns.filter(c=>statusFor(c)==='Programmée').length }}</div><div class="stat-foot">À venir</div></article><article class="stat-card"><div class="stat-head"><span>Total campagnes</span><span class="stat-icon blue">▤</span></div><div class="stat-value">{{ campaigns.length }}</div><div class="stat-foot">Dans votre espace</div></article></div>
    <section class="panel campaign-panel"><div class="panel-heading"><div><h2>Toutes les campagnes</h2><p>Démarrages enregistrés par campagne · {{ periodDays }} derniers jours</p></div><span v-if="loading" class="muted">Chargement…</span></div>
      <div class="campaign-filters"><label class="campaign-search"><span class="sr-only">Rechercher une campagne</span><input v-model="searchQuery" type="search" placeholder="Rechercher campagne, annonceur ou contenu"></label><label><span class="sr-only">Filtrer par statut</span><select v-model="statusFilter" class="campaign-status-filter"><option value="all">Tous les statuts</option><option value="Active">Active</option><option value="Programmée">Programmée</option><option value="Terminée">Terminée</option><option value="Brouillon">Brouillon</option></select></label></div>
      <div class="table-wrap campaign-desktop-table"><table><thead><tr><th>CAMPAGNE / ANNONCEUR</th><th>CONTENUS</th><th>ÉCRANS LIÉS</th><th>PÉRIODE</th><th>STATUT</th><th>DÉMARRAGES</th><th>ACTIONS</th></tr></thead><tbody>
        <tr v-for="campaign in filteredCampaigns" :key="campaign.id"><td><strong>{{ campaign.name }}</strong><small class="table-sub">{{ campaign.advertiser }}</small></td><td class="creative-list"><template v-if="campaignMedia(campaign).length"><button v-for="media in campaignMedia(campaign)" :key="media.id" type="button" class="media-preview-link" :aria-label="`Ouvrir ${media.title} en aperçu plein écran`" @click="openMediaPreview(media)"><span class="media-preview-icon" aria-hidden="true">{{ mediaKind(media)==='video'?'▶':'▧' }}</span><span class="media-preview-copy"><strong>{{ media.title }}</strong><small>Toucher pour ouvrir en plein écran</small></span><span class="media-preview-arrow" aria-hidden="true">⛶</span></button></template><span v-else>Aucun contenu lié</span></td><td>{{ statsById[campaign.id]?.screens??0 }}</td><td>{{ campaign.start||'—' }}<span v-if="campaign.end"> → {{ campaign.end }}</span></td><td><span class="campaign-status" :class="statusClass(campaign)">{{ statusFor(campaign) }}</span></td><td><strong>{{ Number(statsById[campaign.id]?.plays||0).toLocaleString('fr-FR') }}</strong></td><td class="campaign-row-actions"><button type="button" class="button button-light" :disabled="!cloudConnected" @click="openModal(campaign)">Modifier</button><button type="button" class="button button-light campaign-delete-button" :disabled="!cloudConnected" @click="removeCampaign(campaign)">Supprimer</button></td></tr>
      </tbody></table></div>
      <div class="campaign-mobile-list">
        <article v-for="campaign in filteredCampaigns" :key="`mobile-${campaign.id}`" class="campaign-mobile-card">
          <div class="campaign-mobile-heading">
            <div><strong>{{ campaign.name }}</strong><small>{{ campaign.advertiser }}</small></div>
            <span class="campaign-status" :class="statusClass(campaign)">{{ statusFor(campaign) }}</span>
          </div>
          <div class="campaign-mobile-stats">
            <div><span>Période</span><strong>{{ campaign.start||'—' }}<template v-if="campaign.end"> → {{ campaign.end }}</template></strong></div>
            <div><span>Écrans liés</span><strong>{{ statsById[campaign.id]?.screens??0 }}</strong></div>
            <div><span>Démarrages · {{ periodDays }} j</span><strong>{{ Number(statsById[campaign.id]?.plays||0).toLocaleString('fr-FR') }}</strong></div>
          </div>
          <div class="campaign-mobile-creatives"><span>Contenus liés</span><div v-if="campaignMedia(campaign).length" class="campaign-media-links"><button v-for="media in campaignMedia(campaign)" :key="media.id" type="button" class="media-preview-link" :aria-label="`Ouvrir ${media.title} en aperçu plein écran`" @click="openMediaPreview(media)"><span class="media-preview-icon" aria-hidden="true">{{ mediaKind(media)==='video'?'▶':'▧' }}</span><span class="media-preview-copy"><strong>{{ media.title }}</strong><small>Toucher pour ouvrir en plein écran</small></span><span class="media-preview-arrow" aria-hidden="true">⛶</span></button></div><p v-else class="campaign-media-empty">Aucun média associé. Touchez « Modifier » pour en associer un.</p></div>
          <div class="campaign-mobile-actions">
            <button type="button" class="button button-light" :disabled="!cloudConnected" @click="openModal(campaign)">Modifier</button>
            <button type="button" class="button button-light campaign-delete-button" :disabled="!cloudConnected" @click="removeCampaign(campaign)">Supprimer</button>
          </div>
        </article>
      </div>
      <div v-if="!campaigns.length&&!loading" class="empty-state"><span>◉</span><h3>Aucune campagne</h3><p>Créez une campagne et associez-lui des contenus pour suivre sa diffusion.</p></div>
      <div v-else-if="campaigns.length&&!filteredCampaigns.length&&!loading" class="empty-state"><span>⌕</span><h3>Aucun résultat</h3><p>Essayez un autre terme ou un autre statut.</p><button type="button" class="button button-light" @click="searchQuery='';statusFilter='all'">Effacer les filtres</button></div>
    </section>
    <p class="campaign-note">Les écrans liés sont déduits des playlists où figurent les contenus de la campagne. Les dates de campagne sont des dates de suivi ; la programmation effective reste réglée par contenu et par écran dans Écrans. Si une création est liée à plusieurs campagnes, ses démarrages apparaissent dans chacune ; les totaux campagne ne sont alors pas additifs. Les démarrages sont indicatifs, pas des impressions publicitaires certifiées.</p>
    <div v-if="modalOpen" class="modal-backdrop" @click.self="modalOpen=false"><form class="modal campaign-modal" @submit.prevent="submit"><button type="button" class="modal-close" @click="modalOpen=false">×</button><div class="modal-icon">◉</div><h2>{{ editingId ? 'Modifier la campagne' : 'Nouvelle campagne' }}</h2><p>Créez la fiche annonceur et liez les créations déjà présentes dans le Studio.</p>
      <label>Nom de la campagne<input v-model="name" required maxlength="120" placeholder="Ex. Promotion de juin"></label><label>Annonceur<input v-model="advertiser" required maxlength="120" placeholder="Nom de l’entreprise"></label><div class="date-fields"><label>Début<input v-model="startDate" type="date"></label><label>Fin<input v-model="endDate" type="date"></label></div>
      <fieldset class="creative-picker"><legend>Contenus associés</legend><div v-if="!creatives.length" class="picker-empty">Aucun contenu : importez d’abord un média dans le Studio.</div><label v-for="creative in creatives" :key="creative.id" class="creative-choice"><input type="checkbox" :checked="selectedCreativeIds.includes(creative.id)" @change="toggleCreative(creative.id,$event)"><span>{{ creative.title }}</span><small>{{ creative.type }}</small></label></fieldset>
      <p v-if="formError" class="form-error">{{ formError }}</p><p v-if="!cloudConnected" class="form-hint">Connectez Supabase pour enregistrer cette campagne dans le cloud.</p><div class="modal-actions"><button type="button" class="button button-light" @click="modalOpen=false">Annuler</button><button class="button button-primary" :disabled="saving||!cloudConnected">{{ saving?'Enregistrement…':(editingId?'Enregistrer les modifications':'Créer la campagne') }}</button></div>
    </form></div>
    <Teleport to="body"><div v-if="previewMedia" ref="previewShell" class="media-preview-overlay" tabindex="-1" @click.self="closeMediaPreview" @keydown.esc.prevent="closeMediaPreview">
      <header class="media-preview-toolbar"><div class="media-preview-title"><strong>{{ previewMedia.title }}</strong><small>{{ previewMedia.type }}</small></div><div class="media-preview-tools"><button type="button" class="media-toolbar-button media-fullscreen-button" aria-label="Passer en plein écran" @click="requestNativeFullscreen"><span aria-hidden="true">⛶</span><span class="media-fullscreen-label"> Plein écran</span></button><button type="button" class="media-toolbar-button media-close-button" aria-label="Fermer l’aperçu" @click="closeMediaPreview">×</button></div></header>
      <div class="media-preview-stage">
        <img v-if="mediaKind(previewMedia)==='image'&&previewMedia.assetUrl" class="media-preview-content" :src="previewMedia.assetUrl" :alt="previewMedia.title" @error="previewError='Impossible de charger cette image.'">
        <video v-else-if="mediaKind(previewMedia)==='video'&&previewMedia.assetUrl" class="media-preview-content" :src="previewMedia.assetUrl" controls playsinline preload="metadata" @error="previewError='Impossible de lire cette vidéo ou son codec.'"></video>
        <div v-else class="media-preview-message">{{ previewError||'Format non prévisualisable. Les téléchargements actuels acceptent JPG, PNG, WebP et MP4.' }}</div>
        <p v-if="previewError&&mediaKind(previewMedia)!=='unsupported'" class="media-preview-error">{{ previewError }}</p>
      </div>
    </div></Teleport>
  </div>
</template>
<style scoped>
.campaign-page{max-width:1300px;margin:0 auto}.campaign-mobile-list{display:none}.campaign-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.period-control{display:flex;gap:4px;padding:4px;border-radius:9px;background:#f0f1f5}.period-control button{border:0;background:transparent;border-radius:6px;padding:8px 11px;color:#5d6472;font-weight:600}.period-control button.active{background:#fff;color:#252a35;box-shadow:0 1px 5px #18203516}.campaign-alert{padding:12px 15px;margin:14px 0;border-radius:10px;background:#fff1ef;color:#8a3930;font-size:13px}.campaign-alert-soft{background:#f6f4ff;color:#6155ad}.campaign-panel{margin-top:22px;overflow:hidden}.campaign-filters{display:flex;align-items:center;gap:10px;padding:0 16px 14px}.campaign-search{flex:1;min-width:0}.campaign-search input,.campaign-status-filter{box-sizing:border-box;min-height:40px;border:1px solid #e1e4ea;border-radius:9px;background:#fff;color:#303542;padding:9px 12px;font:inherit;font-size:13px}.campaign-search input{width:100%}.campaign-status-filter{width:190px;max-width:100%}.campaign-search input:focus,.campaign-status-filter:focus{outline:2px solid #aebdf5;outline-offset:1px}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.muted{font-size:12px;color:#7c8290}.creative-list{max-width:240px;white-space:normal;font-size:12px;color:#586071}.campaign-row-actions{display:flex;gap:6px;white-space:nowrap}.campaign-row-actions .button{padding:7px 9px;font-size:11px}.campaign-delete-button{color:#9a3932}.campaign-note{margin:14px 2px;color:#73798a;font-size:12px;line-height:1.55}.media-preview-link{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;padding:8px 10px;margin:5px 0;border:1px solid #dcd9ff;border-radius:10px;background:#f7f6ff;color:#35304f;text-align:left;font:inherit;font-size:13px;cursor:pointer;overflow-wrap:anywhere}.media-preview-link:hover,.media-preview-link:focus-visible{background:#eeecff;color:#4034bd;outline:2px solid #8e84ed;outline-offset:1px}.media-preview-icon{flex:none;color:#5144d1;font-size:18px}.media-preview-copy{display:flex;flex:1;min-width:0;flex-direction:column;gap:3px}.media-preview-copy strong{overflow-wrap:anywhere;font-size:13px}.media-preview-copy small{color:#5144d1;font-size:11px;line-height:1.25}.media-preview-arrow{flex:none;color:#5144d1;font-size:19px}.campaign-media-links{margin-top:5px}.campaign-media-empty{margin:5px 0;color:#626a79;font-size:12px;line-height:1.45}.media-preview-overlay{position:fixed;inset:0;z-index:3000;display:flex;flex-direction:column;box-sizing:border-box;background:#050608;color:#fff;width:100vw;height:100vh;height:100dvh;overflow:hidden;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}.media-preview-toolbar{flex:none;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;background:#111318;color:#fff}.media-preview-title{min-width:0;display:flex;flex-direction:column;gap:3px}.media-preview-title strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:14px}.media-preview-title small{color:#b8bbc4;font-size:11px}.media-preview-tools{display:flex;align-items:center;gap:8px}.media-toolbar-button{border:1px solid #50535c;border-radius:8px;background:#22252b;color:#fff;padding:8px 11px;font:inherit;white-space:nowrap;flex:none;cursor:pointer}.media-close-button{width:40px;height:40px;padding:0;font-size:26px;line-height:1}.media-preview-stage{position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;background:#050608;padding:8px}.media-preview-content{display:block;width:100%;height:100%;max-width:100%;max-height:100%;object-fit:contain}.media-preview-message{max-width:520px;padding:22px;color:#e1e2e8;text-align:center;line-height:1.5}.media-preview-error{position:absolute;left:12px;right:12px;bottom:10px;margin:0;padding:9px 12px;border-radius:8px;background:#782e2e;color:white;font-size:13px}.campaign-modal{max-width:560px;max-height:90vh;overflow:auto}.date-fields{display:grid;grid-template-columns:1fr 1fr;gap:12px}.creative-picker{border:1px solid #e4e6ec;border-radius:10px;padding:10px 12px;margin:12px 0;max-height:190px;overflow:auto}.creative-picker legend{font-size:12px;font-weight:700;padding:0 5px}.creative-choice{display:grid!important;grid-template-columns:18px 1fr auto;align-items:center;gap:8px;padding:8px 2px;border-bottom:1px solid #f0f1f4}.creative-choice:last-child{border-bottom:0}.creative-choice input{margin:0}.creative-choice span{font-size:13px}.creative-choice small{font-size:11px;color:#7c8290}.picker-empty,.form-hint{font-size:12px;color:#73798a}.form-error{font-size:12px;color:#a13932;margin:8px 0}.campaign-status{display:inline-block;padding:5px 8px;border-radius:20px;font-size:11px;font-weight:600}.campaign-status.active{background:#e6f5ed;color:#247047}.campaign-status.scheduled{background:#fff3df;color:#926115}.campaign-status.ended{background:#edf0f4;color:#646c79}.campaign-status.draft{background:#f0eefc;color:#675c9f}@media(max-width:760px){.campaign-actions{width:100%;justify-content:space-between}.date-fields{grid-template-columns:1fr}.campaign-panel{overflow-x:hidden}.campaign-desktop-table{display:none}.campaign-mobile-list{display:grid;gap:12px;padding:12px}.campaign-mobile-card{border:1px solid #e8e9ef;border-radius:12px;padding:14px;background:#fff}.campaign-mobile-heading{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}.campaign-mobile-heading>div{min-width:0}.campaign-mobile-heading strong{display:block;color:#252a35;font-size:15px;overflow-wrap:anywhere}.campaign-mobile-heading small{display:block;margin-top:3px;color:#73798a;font-size:12px;overflow-wrap:anywhere}.campaign-mobile-heading .campaign-status{flex:none}.campaign-mobile-stats{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:14px;padding:12px 0;border-top:1px solid #f0f1f4;border-bottom:1px solid #f0f1f4}.campaign-mobile-stats div{min-width:0}.campaign-mobile-stats span,.campaign-mobile-creatives>span{display:block;color:#777e8d;font-size:10px;text-transform:uppercase;letter-spacing:.04em}.campaign-mobile-stats strong{display:block;margin-top:4px;color:#303542;font-size:12px;overflow-wrap:anywhere}.campaign-mobile-creatives{margin-top:12px}.campaign-mobile-creatives p{margin:4px 0 0;color:#586071;font-size:12px;line-height:1.45;overflow-wrap:anywhere;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;line-clamp:3;overflow:hidden}.campaign-mobile-actions{display:flex;gap:8px;margin-top:14px}.campaign-mobile-actions .button{flex:1;justify-content:center;padding:9px 8px;font-size:12px}.campaign-filters{padding:0 12px 12px;flex-direction:column;align-items:stretch}.campaign-status-filter{width:100%}.media-preview-toolbar{padding:8px 10px;gap:8px;min-height:60px}.media-preview-title{flex:1;min-width:0}.media-preview-title strong{font-size:12px}.media-preview-title small{font-size:10px}.media-preview-tools{gap:6px;flex:none}.media-toolbar-button{min-height:44px;padding:8px 10px;font-size:13px;touch-action:manipulation}.media-fullscreen-button{width:44px;height:44px;min-height:44px;padding:0;display:grid;place-items:center;font-size:22px}.media-fullscreen-label{display:none}.media-close-button{width:44px;height:44px;font-size:28px}.media-preview-stage{padding:4px}.campaign-mobile-creatives{min-width:0}.campaign-media-links .media-preview-link{min-height:56px;padding:10px 12px;margin:8px 0;border-color:#c9c3ff;background:#f4f2ff;color:#302a55;box-shadow:0 1px 3px #28205a12}.campaign-media-links .media-preview-link:active{background:#e9e6ff;transform:scale(.99)}.campaign-media-links .media-preview-copy strong{font-size:14px}.campaign-media-links .media-preview-copy small{font-size:12px}.campaign-media-links .media-preview-arrow{font-size:22px}}
</style>
