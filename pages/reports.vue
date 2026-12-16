<script setup lang="ts">
interface PlaybackReport {
  period_start:string; period_end:string; total_plays:number
  by_screen:Array<{screen_id:string;name:string;location:string;plays:number}>
  by_creative:Array<{creative_id:string;title:string;type:string;plays:number}>
}
const {hydrate,loadPlaybackReport,cloudConnected,cloudError}=useAdManager()
const days=ref(7), report=ref<PlaybackReport|null>(null), loading=ref(false), error=ref('')
async function refreshReport(){
  loading.value=true;error.value=''
  try {
    await hydrate()
    if(!cloudConnected.value) throw new Error(cloudError.value||'Connecte-toi à Supabase pour consulter les rapports.')
    report.value=await loadPlaybackReport(days.value)
  } catch(e:any) { error.value=e?.message||'Impossible de charger le rapport.' }
  finally { loading.value=false }
}
function barWidth(value:number, rows:Array<{plays:number}>){
  const max=Math.max(1,...rows.map(row=>Number(row.plays)||0))
  return `${Math.max(value>0?4:0,Math.round((Number(value)||0)/max*100))}%`
}
function csvCell(value:unknown){
  let text=String(value??'')
  // Prevent spreadsheet formula execution for user-controlled names/titles.
  if(/^[\s\u0000-\u001f]*[=+\-@]/.test(text)) text="'"+text
  return `"${text.replace(/"/g,'""')}"`
}
function exportCsv(){
  if(!report.value)return
  const start=new Date(report.value.period_start).toISOString()
  const end=new Date(report.value.period_end).toISOString()
  const rows:(string|number)[][]=[['Catégorie','Nom','Emplacement','Type','Démarrages','Période début (UTC)','Période fin (UTC)']]
  for(const row of report.value.by_screen) rows.push(['Écran',row.name,row.location||'', '',Number(row.plays)||0,start,end])
  for(const row of report.value.by_creative) rows.push(['Contenu',row.title,'',row.type,Number(row.plays)||0,start,end])
  const csv='\ufeff'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n')
  const blob=new Blob([csv],{type:'text/csv;charset=utf-8'})
  const url=URL.createObjectURL(blob), link=document.createElement('a')
  link.href=url
  link.download=`admanager-rapport-${days.value}-jours-${new Date().toISOString().slice(0,10)}.csv`
  document.body.appendChild(link);link.click();link.remove()
  window.setTimeout(()=>URL.revokeObjectURL(url),1000)
}
onMounted(refreshReport)
watch(days,refreshReport)
</script>
<template>
  <div class="reports-page">
    <div class="page-heading-row"><div><p class="eyebrow">MESURE DE DIFFUSION</p><h1>Rapports de diffusion</h1><p class="subheading">Suivez les démarrages enregistrés sur vos écrans.</p></div><div class="report-actions"><div class="range-toggle"><button :class="{active:days===7}" @click="days=7">7 jours</button><button :class="{active:days===30}" @click="days=30">30 jours</button></div><button class="export-button" :disabled="loading||!report" @click="exportCsv">↓ Exporter CSV</button></div></div>
    <div v-if="loading" class="report-message">Chargement du rapport…</div>
    <div v-else-if="error" class="report-message report-error"><strong>Rapport indisponible</strong><span>{{ error }}</span><button class="button button-light" @click="refreshReport">Réessayer</button></div>
    <template v-else-if="report">
      <div class="report-summary panel"><span class="summary-icon">↗</span><div><small>DÉMARRAGES DE DIFFUSION · {{ days }} DERNIERS JOURS</small><strong>{{ Number(report.total_plays).toLocaleString('fr-FR') }}</strong><p>Événements reçus des lecteurs cloud</p></div></div>
      <div class="report-grid">
        <section class="panel report-card"><div class="report-card-heading"><div><h2>Par écran</h2><p>Nombre de démarrages par écran</p></div><span>{{ report.by_screen.length }} écran(s)</span></div>
          <div v-if="!report.by_screen.length" class="report-empty">Aucun écran dans cet espace.</div>
          <div v-else class="report-rows"><div v-for="row in report.by_screen" :key="row.screen_id" class="report-row"><div class="row-top"><div><strong>{{ row.name }}</strong><small>{{ row.location||'Emplacement non défini' }}</small></div><b>{{ Number(row.plays).toLocaleString('fr-FR') }}</b></div><div class="bar-track"><span :style="{width:barWidth(row.plays,report.by_screen)}"></span></div></div></div>
        </section>
        <section class="panel report-card"><div class="report-card-heading"><div><h2>Par contenu</h2><p>Nombre de démarrages par création</p></div><span>{{ report.by_creative.length }} contenu(s)</span></div>
          <div v-if="!report.by_creative.length" class="report-empty">Aucun contenu dans cet espace.</div>
          <div v-else class="report-rows"><div v-for="row in report.by_creative" :key="row.creative_id" class="report-row"><div class="row-top"><div><strong>{{ row.title }}</strong><small>{{ row.type }}</small></div><b>{{ Number(row.plays).toLocaleString('fr-FR') }}</b></div><div class="bar-track"><span :style="{width:barWidth(row.plays,report.by_creative)}"></span></div></div></div>
        </section>
      </div>
      <p class="report-note">Mesure indicative : un démarrage est enregistré lorsque le lecteur présente un contenu. Cela ne mesure ni l’audience réelle ni une impression publicitaire certifiée.</p>
    </template>
  </div>
</template>
<style scoped>
.reports-page{max-width:1200px;margin:0 auto}.report-actions{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.range-toggle{display:flex;gap:6px;padding:4px;background:#f0f1f5;border-radius:10px;align-self:flex-start}.range-toggle button{border:0;background:transparent;padding:9px 13px;border-radius:7px;color:#5d6472;font-weight:600}.range-toggle button.active{background:#fff;color:#252a35;box-shadow:0 1px 5px #18203516}.export-button{border:0;border-radius:9px;background:#6558e8;color:#fff;padding:11px 14px;font-weight:600;cursor:pointer}.export-button:disabled{opacity:.5;cursor:not-allowed}.report-message{margin-top:22px;padding:20px;border-radius:12px;background:#fff;color:#535c6d;display:flex;flex-direction:column;gap:10px}.report-error{border:1px solid #f0cccc;color:#8a3434}.report-error .button{align-self:flex-start}.report-summary{display:flex;align-items:center;gap:18px;padding:22px;margin:24px 0}.summary-icon{width:48px;height:48px;border-radius:14px;background:#eeecff;color:#6558e8;display:grid;place-items:center;font-size:24px}.report-summary small{display:block;font-size:10px;letter-spacing:.08em;color:#73798a}.report-summary strong{display:block;font-size:34px;line-height:1.2;color:#252a35;margin:5px 0}.report-summary p,.report-card-heading p{margin:0;color:#73798a;font-size:13px}.report-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px}.report-card{padding:20px;min-width:0}.report-card-heading{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;padding-bottom:14px;border-bottom:1px solid #eceef2}.report-card-heading h2{font-size:17px;margin:0 0 5px}.report-card-heading>span{font-size:11px;color:#73798a}.report-rows{display:flex;flex-direction:column;gap:17px;padding-top:16px}.report-row{min-width:0}.row-top{display:flex;justify-content:space-between;align-items:center;gap:14px;margin-bottom:8px}.row-top>div{min-width:0;display:flex;flex-direction:column;gap:3px}.row-top strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}.row-top small{font-size:11px;color:#73798a}.row-top b{font-size:13px}.bar-track{height:6px;border-radius:8px;background:#f0f1f5;overflow:hidden}.bar-track span{display:block;height:100%;border-radius:8px;background:#6558e8}.report-empty{padding:25px 0;color:#818797;font-size:13px}.report-note{font-size:12px;line-height:1.5;color:#747b89;margin:16px 2px}@media(max-width:760px){.report-grid{grid-template-columns:1fr}.page-heading-row{align-items:flex-start}.report-actions{width:100%;justify-content:space-between}.report-summary{margin-top:18px}}
</style>
