import fs from 'node:fs'

const changes = new Map()
function readAndEdit(path, edits) {
  const original = fs.readFileSync(path, 'utf8')
  const crlf = original.includes('\r\n')
  let text = original.replace(/\r\n/g, '\n')
  for (const [before, after, label] of edits) {
    const count = text.split(before).length - 1
    if (count !== 1) throw new Error(`${path}: '${label}' attendu une fois, trouvé ${count}. Aucun fichier n'a été écrit.`)
    text = text.replace(before, after)
  }
  changes.set(path, crlf ? text.replace(/\n/g, '\r\n') : text)
}

const useEdits = [
  [
    "  lastSeen: string; token: string; creativeId?: string | null; creativeIds?: string[]\n",
    "  lastSeen: string; token: string; creativeId?: string | null; creativeIds?: string[]\n  playlistSchedules?: Record<string, { startsAt: string | null; endsAt: string | null }>\n",
    'type Screen'
  ],
  [
    "supabase.from('screen_playlist_items').select('screen_id,creative_id,position').eq('organization_id',orgId).order('position')",
    "supabase.from('screen_playlist_items').select('screen_id,creative_id,position,starts_at,ends_at').eq('organization_id',orgId).order('position')",
    'chargement des horaires'
  ],
  [
    `    const idsByScreen=new Map<string,string[]>()
    for(const row of items||[]) idsByScreen.set(row.screen_id,[...(idsByScreen.get(row.screen_id)||[]),row.creative_id])
    screens.value=(screenRows||[]).map((r:any)=>({...mapScreen(r),creativeIds:idsByScreen.get(r.id)||[]}))`,
    `    const idsByScreen=new Map<string,string[]>()
    const schedulesByScreen=new Map<string,Record<string,{startsAt:string|null;endsAt:string|null}>>()
    for(const row of items||[]) {
      idsByScreen.set(row.screen_id,[...(idsByScreen.get(row.screen_id)||[]),row.creative_id])
      const schedules=schedulesByScreen.get(row.screen_id)||{}
      schedules[row.creative_id]={startsAt:row.starts_at||null,endsAt:row.ends_at||null}
      schedulesByScreen.set(row.screen_id,schedules)
    }
    screens.value=(screenRows||[]).map((r:any)=>({...mapScreen(r),creativeIds:idsByScreen.get(r.id)||[],playlistSchedules:schedulesByScreen.get(r.id)||{}}))`,
    'chargement des horaires par écran'
  ],
  [
    `  async function assignPlaylist(screenId:string,creativeIds:string[]) {
    if(cloudConnected.value && supabase) {
      const {error}=await supabase.rpc('replace_screen_playlist',{p_screen_id:screenId,p_creative_ids:creativeIds})
      if(error) throw error
    }
    screens.value=screens.value.map(s=>s.id===screenId?{...s,creativeIds:[...creativeIds],creativeId:creativeIds[0]||null}:s)
    persist()
  }`,
    `  async function assignPlaylist(screenId:string,creativeIds:string[]) {
    let preserved:Record<string,{startsAt:string|null;endsAt:string|null}>={}
    if(cloudConnected.value && supabase) {
      const {data:existing,error:readError}=await supabase.from('screen_playlist_items').select('creative_id,starts_at,ends_at').eq('screen_id',screenId)
      if(readError) throw readError
      for(const row of existing||[]) if(row.starts_at||row.ends_at) preserved[row.creative_id]={startsAt:row.starts_at||null,endsAt:row.ends_at||null}
      const {error}=await supabase.rpc('replace_screen_playlist',{p_screen_id:screenId,p_creative_ids:creativeIds})
      if(error) throw error
      for(const creativeId of creativeIds) {
        const schedule=preserved[creativeId]
        if(!schedule) continue
        const {error:scheduleError}=await supabase.from('screen_playlist_items').update({starts_at:schedule.startsAt,ends_at:schedule.endsAt}).eq('screen_id',screenId).eq('creative_id',creativeId)
        if(scheduleError) throw scheduleError
      }
    }
    screens.value=screens.value.map(s=>s.id===screenId?{...s,creativeIds:[...creativeIds],creativeId:creativeIds[0]||null,playlistSchedules:Object.fromEntries(creativeIds.filter(id=>preserved[id]).map(id=>[id,preserved[id]]))}:s)
    persist()
  }

  async function setPlaylistSchedule(screenId:string,creativeId:string,startsAt:string|null,endsAt:string|null) {
    if(!cloudConnected.value||!supabase) throw new Error('Connecte-toi à Supabase pour programmer ce média.')
    if(startsAt&&endsAt&&new Date(endsAt).getTime()<=new Date(startsAt).getTime()) throw new Error('La fin doit être postérieure au début.')
    const {data,error}=await supabase.from('screen_playlist_items').update({starts_at:startsAt,ends_at:endsAt}).eq('screen_id',screenId).eq('creative_id',creativeId).select('id').maybeSingle()
    if(error) throw error
    if(!data) throw new Error('Ce média n’est plus dans la playlist. Actualise la page et réessaie.')
    const schedule={startsAt,endsAt}
    screens.value=screens.value.map(s=>s.id===screenId?{...s,playlistSchedules:{...(s.playlistSchedules||{}),[creativeId]:schedule}}:s)
    persist()
  }`,
    'préservation et enregistrement des horaires'
  ],
  [
    'return {screens,campaigns,creatives,hydrate,persist,addScreen,assignPlaylist,addCreative,uploadCreative,addCampaign,cloudConnected,cloudError}',
    'return {screens,campaigns,creatives,hydrate,persist,addScreen,assignPlaylist,setPlaylistSchedule,addCreative,uploadCreative,addCampaign,cloudConnected,cloudError}',
    'export de setPlaylistSchedule'
  ]
]

const screenEdits = [
  [
    "const { screens, creatives, hydrate, addScreen, assignPlaylist } = useAdManager()",
    "const { screens, creatives, hydrate, addScreen, assignPlaylist, setPlaylistSchedule, cloudConnected } = useAdManager()",
    'connexion à la programmation'
  ],
  [
    `function toggleCreative(screenId: string, creativeId: string, event: Event) {
  const checked = (event.target as HTMLInputElement).checked
  const screen = screens.value.find(item => item.id === screenId)
  if (!screen) return
  const current = selectedIds(screen)
  const next = checked ? [...new Set([...current, creativeId])] : current.filter(id => id !== creativeId)
  assignPlaylist(screenId, next)
}`,
    `function toggleCreative(screenId: string, creativeId: string, event: Event) {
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
}`,
    'édition et sauvegarde des horaires'
  ],
  [
    `<div class="playlist-options"><label v-for="creative in creatives" :key="creative.id"><input type="checkbox" :checked="selectedIds(screen).includes(creative.id)" @change="toggleCreative(screen.id, creative.id, $event)"><span>{{ creative.title }}</span><small>{{ creative.type }}</small></label><p v-if="!creatives.length" class="playlist-empty">Crée d’abord un contenu dans le Studio.</p></div>`,
    `<div class="playlist-options"><div v-for="creative in creatives" :key="creative.id" class="playlist-option-row"><label><input type="checkbox" :checked="selectedIds(screen).includes(creative.id)" @change="toggleCreative(screen.id, creative.id, $event)"><span>{{ creative.title }}</span><small>{{ creative.type }}</small></label><details v-if="selectedIds(screen).includes(creative.id)" class="playlist-schedule"><summary>Programmer ce média</summary><div class="schedule-fields"><label>Début<input type="datetime-local" :value="scheduleDraft(screen,creative.id).startsAt" @input="updateScheduleDraft(screen.id,creative.id,'startsAt',$event)"></label><label>Fin<input type="datetime-local" :value="scheduleDraft(screen,creative.id).endsAt" @input="updateScheduleDraft(screen.id,creative.id,'endsAt',$event)"></label></div><small>Heure locale du téléphone. Laissez les deux champs vides pour diffuser en continu.</small><button type="button" class="button button-light schedule-save" :disabled="!cloudConnected" @click="saveSchedule(screen.id,creative.id)">Enregistrer les horaires</button><p v-if="scheduleDraft(screen,creative.id).message" class="schedule-feedback" :class="{ error:scheduleDraft(screen,creative.id).error }">{{ scheduleDraft(screen,creative.id).message }}</p><p v-if="!cloudConnected" class="schedule-feedback error">Connecte-toi à Supabase pour programmer ce média.</p></details></div><p v-if="!creatives.length" class="playlist-empty">Crée d’abord un contenu dans le Studio.</p></div>`,
    'interface de programmation de la playlist'
  ]
]

const playerEdits = [
  [
    '<h1>Aucun contenu assigné</h1><p>Ouvre « Écrans », sélectionne un ou plusieurs contenus dans la playlist, puis actualise cet aperçu.</p>',
    '<h1>Aucun contenu actif à cette heure</h1><p>Ajoute un média à la playlist ou vérifie ses horaires de programmation.</p>',
    'message du lecteur quand aucun média n’est actif'
  ]
]

readAndEdit('composables/useAdManager.ts', useEdits)
readAndEdit('pages/screens.vue', screenEdits)
readAndEdit('pages/player/[token].vue', playerEdits)
for (const [path, text] of changes) fs.writeFileSync(path, text)
console.log('Programmation horaire ajoutée à useAdManager.ts, screens.vue et au message du lecteur.')
