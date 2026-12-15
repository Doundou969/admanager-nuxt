<script setup lang="ts">
definePageMeta({ layout: false })
type Check={label:string;ok:boolean|null;detail:string}
const checks=ref<Check[]>([]), busy=ref(false)
async function runChecks(){
  busy.value=true; checks.value=[]
  const add=(label:string,ok:boolean|null,detail:string)=>checks.value.push({label,ok,detail})
  const supabase=import.meta.client?useNuxtApp().$supabase:null
  if(!supabase){add('Client Supabase',false,'Non initialisé. Vérifie les variables .env puis redémarre Nuxt.');busy.value=false;return}
  add('Client Supabase',true,'Client chargé dans le navigateur (aucune clé affichée).')
  const {data:{session},error:authError}=await supabase.auth.getSession()
  if(authError){add('Session utilisateur',false,authError.message);busy.value=false;return}
  if(!session){add('Session utilisateur',false,'Aucune session active. Reconnecte-toi sur /login.');busy.value=false;return}
  add('Session utilisateur',true,'Session active.')
  const {data:member,error:memberError}=await supabase.from('organization_members').select('organization_id').eq('user_id',session.user.id).limit(1).maybeSingle()
  if(memberError){add('Espace de travail',false,memberError.message);busy.value=false;return}
  if(!member?.organization_id){add('Espace de travail',false,'Aucune adhésion trouvée. Vérifie que la migration 0001 a créé le workspace après l’inscription.');busy.value=false;return}
  add('Espace de travail',true,'Adhésion trouvée (identifiant masqué).')
  const [{data:screens,error:screensError},{data:creatives,error:creativesError}]=await Promise.all([
    supabase.from('screens').select('id').eq('organization_id',member.organization_id).limit(1),
    supabase.from('creatives').select('id').eq('organization_id',member.organization_id).limit(1)
  ])
  add('Lecture des écrans',!screensError,screensError?.message||(screens?.length?'Accès autorisé ; au moins un écran existe.':'Accès autorisé ; aucun écran cloud pour le moment.'))
  add('Lecture des contenus',!creativesError,creativesError?.message||(creatives?.length?'Accès autorisé ; au moins un contenu existe.':'Accès autorisé ; aucun contenu cloud pour le moment.'))
  const {error:manifestError}=await supabase.rpc('get_screen_playlist',{p_device_token:'admanager-diagnostic-invalid-token'})
  add('RPC lecteur get_screen_playlist',!manifestError,manifestError?.message||'Fonction accessible (test avec jeton fictif, aucune donnée modifiée).')
  const {error:heartbeatError}=await supabase.rpc('heartbeat_screen',{p_device_token:'admanager-diagnostic-invalid-token'})
  add('RPC heartbeat_screen',!heartbeatError,heartbeatError?.message||'Fonction accessible (test avec jeton fictif, aucune donnée modifiée).')
  busy.value=false
}
onMounted(runChecks)
</script>
<template><main class="diag-page"><div class="diag-card"><span class="diag-brand"><span class="brand-mark">A</span> admanager</span><p class="eyebrow">DIAGNOSTIC CLOUD</p><h1>Connexion Supabase</h1><p class="diag-intro">Vérifie la configuration sans afficher l’URL, les clés, l’adresse e-mail ou les identifiants de l’espace.</p><div v-if="busy" class="diag-loading">Vérification en cours…</div><div class="diag-list"><article v-for="check in checks" :key="check.label" class="diag-row"><span class="diag-state" :class="check.ok===true?'ok':check.ok===false?'bad':'wait'">{{ check.ok===true?'✓':check.ok===false?'!':'…' }}</span><div><strong>{{ check.label }}</strong><p>{{ check.detail }}</p></div></article></div><div class="diag-actions"><button class="button button-light" @click="runChecks" :disabled="busy">Relancer le test</button><NuxtLink to="/screens" class="button button-primary">Retour aux écrans</NuxtLink></div></div></main></template>
<style>
.diag-page{min-height:100vh;background:#f7f7fb;display:grid;place-items:center;padding:20px;font-family:'DM Sans',sans-serif;color:#20212b}.diag-card{background:#fff;border:1px solid #ececf1;border-radius:16px;padding:26px;width:min(620px,100%);box-shadow:0 15px 50px #2520400c}.diag-brand{display:flex;align-items:center;gap:10px;font:800 16px Manrope;margin-bottom:26px}.diag-brand .brand-mark{width:31px;height:31px;border-radius:10px;background:#6558e8;color:white;display:grid;place-items:center}.diag-card h1{font:800 24px Manrope;margin:0}.diag-intro{font-size:11px;line-height:1.6;color:#8c8d98;margin:8px 0 20px}.diag-loading{color:#6558e8;font-size:11px;padding:12px 0}.diag-row{display:flex;gap:11px;padding:13px 0;border-top:1px solid #f0f0f4}.diag-state{width:23px;height:23px;border-radius:50%;display:grid;place-items:center;flex:none;font-weight:700;font-size:12px}.diag-state.ok{background:#e8f8f0;color:#22966d}.diag-state.bad{background:#fff0ed;color:#d16d59}.diag-state.wait{background:#f1efff;color:#6558e8}.diag-row strong{font-size:11px}.diag-row p{font-size:10px;line-height:1.5;color:#858692;margin:4px 0 0;overflow-wrap:anywhere}.diag-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:19px}.diag-actions .button{height:36px}.diag-page .eyebrow{font-size:9px;letter-spacing:1.2px;color:#999;margin:0 0 7px}@media(max-width:500px){.diag-card{padding:20px}.diag-actions{flex-wrap:wrap}.diag-actions .button{flex:1}}
</style>
