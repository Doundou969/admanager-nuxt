export interface Screen {
  id: string; name: string; location: string; status: 'En ligne' | 'Hors ligne'
  lastSeen: string; token: string; creativeId?: string | null; creativeIds?: string[]
  playlistSchedules?: Record<string, { startsAt: string | null; endsAt: string | null; repeatDays?: number[] | null; dailyStart?: string | null; dailyEnd?: string | null; timezone?: string | null }>
}
export interface ScreenGroup { id:string; name:string; screenIds:string[] }
export interface Campaign { id: string; name: string; advertiser: string; screens: number; start: string; end: string; status: 'Active' | 'Programmée' | 'Brouillon' | 'Terminée'; creativeIds?: string[] }
export interface Creative { id: string; title: string; type: string; updatedAt: string; color: string; assetUrl?: string | null }

const colorHex: Record<string,string> = { peach:'#f1a66f', blue:'#6887e9', green:'#68ad78', neutral:'#6558e8' }
function localId(prefix:string) { return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2,7)}` }
function campaignStatus(start:string|null|undefined,end:string|null|undefined):Campaign['status'] {
  const today=new Date().toISOString().slice(0,10)
  if(!start&&!end)return 'Brouillon'
  if(start&&start>today)return 'Programmée'
  if(end&&end<today)return 'Terminée'
  return 'Active'
}
function mapCampaign(row:any,creativeIds:string[]=[]):Campaign {
  const start=row.start_date||'';const end=row.end_date||''
  return {id:row.id,name:row.name,advertiser:row.advertiser,screens:0,start,end,status:campaignStatus(start,end),creativeIds}
}
function mapScreen(row:any):Screen {
  const recent = row.last_seen_at && Date.now() - new Date(row.last_seen_at).getTime() < 120000
  return { id:row.id, name:row.name, location:row.location || '', status:recent?'En ligne':'Hors ligne', lastSeen:row.last_seen_at ? new Date(row.last_seen_at).toLocaleString('fr-FR') : 'Jamais connectée', token:row.device_token, creativeIds:[] }
}
function mapCreative(row:any):Creative {
  const color = Object.entries(colorHex).find(([,hex]) => hex.toLowerCase() === String(row.background_color || '').toLowerCase())?.[0] || 'blue'
  return { id:row.id, title:row.title, type:row.content_type || 'Diaporama', updatedAt:row.updated_at ? new Date(row.updated_at).toLocaleDateString('fr-FR') : '—', color, assetUrl:row.asset_url || null }
}

export const useAdManager = () => {
  const screens = useState<Screen[]>('admanager-screens', () => [
    { id:'scr-01', name:'Écran comptoir', location:'Dakar · Plateau', status:'En ligne', lastSeen:'À l’instant', token:'demo-screen-01' },
    { id:'scr-02', name:'Vitrine principale', location:'Dakar · Almadies', status:'En ligne', lastSeen:'Il y a 2 min', token:'demo-screen-02' },
    { id:'scr-03', name:'Menu board — salle', location:'Thiès · Centre', status:'Hors ligne', lastSeen:'Il y a 3 h', token:'demo-screen-03' }
  ])
  const screenGroups = useState<ScreenGroup[]>('admanager-screen-groups', () => [])
  const campaigns = useState<Campaign[]>('admanager-campaigns', () => [
    { id:'cmp-01', name:'Offre déjeuner', advertiser:'Le Baobab', screens:4, start:'2026-06-01', end:'2026-06-30', status:'Active' },
    { id:'cmp-02', name:'Ouverture été', advertiser:'Maison Kër', screens:2, start:'2026-06-20', end:'2026-07-15', status:'Programmée' },
    { id:'cmp-03', name:'Promotion Tabaski', advertiser:'Sunu Market', screens:8, start:'2026-05-20', end:'2026-06-05', status:'Brouillon' }
  ])
  const creatives = useState<Creative[]>('admanager-creatives', () => [
    { id:'cr-01', title:'Menu déjeuner', type:'Menu board', updatedAt:'Aujourd’hui', color:'peach' },
    { id:'cr-02', title:'Promo de la semaine', type:'Visuel promotionnel', updatedAt:'Hier', color:'blue' },
    { id:'cr-03', title:'Bienvenue chez nous', type:'Diaporama', updatedAt:'12 juin', color:'green' }
  ])
  const initialized = useState<boolean>('admanager-initialized', () => false)
  const cloudConnected = useState<boolean>('admanager-cloud-connected', () => false)
  const organizationId = useState<string>('admanager-organization-id', () => '')
  const cloudError = useState<string>('admanager-cloud-error', () => '')
  const supabase = import.meta.client ? useNuxtApp().$supabase : null

  function persist() {
    if (!import.meta.client) return
    localStorage.setItem('admanager-demo-v1', JSON.stringify({ screens:screens.value, campaigns:campaigns.value, creatives:creatives.value, screenGroups:screenGroups.value }))
  }
  function loadLocal() {
    if (!import.meta.client) return
    try {
      const raw=localStorage.getItem('admanager-demo-v1')
      if (raw) { const d=JSON.parse(raw); if(Array.isArray(d.screens))screens.value=d.screens; if(Array.isArray(d.campaigns))campaigns.value=d.campaigns; if(Array.isArray(d.creatives))creatives.value=d.creatives; if(Array.isArray(d.screenGroups))screenGroups.value=d.screenGroups }
    } catch(e) { console.warn('Données locales illisibles',e) }
  }
  async function importLocalToCloud(orgId:string) {
    if(!supabase) return
    const localScreens=[...screens.value], localCreatives=[...creatives.value]
    const creativeMap=new Map<string,string>(), screenMap=new Map<string,string>()
    for(const c of localCreatives) {
      const {data,error}=await supabase.from('creatives').insert({organization_id:orgId,title:c.title,content_type:c.type,background_color:colorHex[c.color]||colorHex.blue,duration_seconds:8}).select('*').single()
      if(error) throw error
      creativeMap.set(c.id,data.id)
    }
    for(const s of localScreens) {
      const {data,error}=await supabase.from('screens').insert({organization_id:orgId,name:s.name,location:s.location||''}).select('*').single()
      if(error) throw error
      screenMap.set(s.id,data.id)
      const ids=Array.isArray(s.creativeIds)?s.creativeIds:(s.creativeId?[s.creativeId]:[])
      const playlist=ids.map(id=>creativeMap.get(id)).filter((id):id is string=>Boolean(id))
      if(playlist.length) {
        const {error:playlistError}=await supabase.rpc('replace_screen_playlist',{p_screen_id:data.id,p_creative_ids:playlist})
        if(playlistError) throw playlistError
      }
    }
  }
  async function loadCloud() {
    if(!supabase) return
    const {data:{session},error:sessionError}=await supabase.auth.getSession()
    if(sessionError) throw sessionError
    if(!session) return
    const {data:membership,error:memberError}=await supabase.from('organization_members').select('organization_id').eq('user_id',session.user.id).limit(1).maybeSingle()
    if(memberError) throw memberError
    if(!membership?.organization_id) throw new Error('Aucun espace de travail associé à ce compte. Vérifie que la migration SQL a été exécutée.')
    const orgId=membership.organization_id as string
    organizationId.value=orgId
    let [{data:screenRows,error:screenError},{data:creativeRows,error:creativeError}]=await Promise.all([
      supabase.from('screens').select('*').eq('organization_id',orgId).order('created_at'),
      supabase.from('creatives').select('*').eq('organization_id',orgId).order('created_at')
    ])
    if(screenError) throw screenError
    if(creativeError) throw creativeError
    // One-time bootstrap: if the new workspace is empty, copy this browser's demo data to it.
    if((screenRows||[]).length===0 && (creativeRows||[]).length===0 && (screens.value.length>0 || creatives.value.length>0)) {
      await importLocalToCloud(orgId)
      ;[{data:screenRows,error:screenError},{data:creativeRows,error:creativeError}]=await Promise.all([
        supabase.from('screens').select('*').eq('organization_id',orgId).order('created_at'),
        supabase.from('creatives').select('*').eq('organization_id',orgId).order('created_at')
      ])
      if(screenError) throw screenError
      if(creativeError) throw creativeError
    }
    const [{data:campaignRows,error:campaignError},{data:campaignCreativeRows,error:campaignCreativeError}]=await Promise.all([
      supabase.from('campaigns').select('*').eq('organization_id',orgId).order('created_at',{ascending:false}),
      supabase.from('campaign_creatives').select('campaign_id,creative_id').eq('organization_id',orgId)
    ])
    if(campaignError) throw campaignError
    if(campaignCreativeError) throw campaignCreativeError
    const creativeIdsByCampaign=new Map<string,string[]>()
    for(const row of campaignCreativeRows||[]) creativeIdsByCampaign.set(row.campaign_id,[...(creativeIdsByCampaign.get(row.campaign_id)||[]),row.creative_id])
    campaigns.value=(campaignRows||[]).map((row:any)=>mapCampaign(row,creativeIdsByCampaign.get(row.id)||[]))
    const {data:items,error:itemError}=await supabase.from('screen_playlist_items').select('screen_id,creative_id,position,starts_at,ends_at,repeat_days,daily_start,daily_end,timezone').eq('organization_id',orgId).order('position')
    if(itemError) throw itemError
    const idsByScreen=new Map<string,string[]>()
    const schedulesByScreen=new Map<string,Record<string,{startsAt:string|null;endsAt:string|null;repeatDays:number[]|null;dailyStart:string|null;dailyEnd:string|null;timezone:string|null}>>()
    for(const row of items||[]) {
      idsByScreen.set(row.screen_id,[...(idsByScreen.get(row.screen_id)||[]),row.creative_id])
      const schedules=schedulesByScreen.get(row.screen_id)||{}
      schedules[row.creative_id]={startsAt:row.starts_at||null,endsAt:row.ends_at||null,repeatDays:row.repeat_days||null,dailyStart:row.daily_start||null,dailyEnd:row.daily_end||null,timezone:row.timezone||null}
      schedulesByScreen.set(row.screen_id,schedules)
    }
    screens.value=(screenRows||[]).map((r:any)=>({...mapScreen(r),creativeIds:idsByScreen.get(r.id)||[],playlistSchedules:schedulesByScreen.get(r.id)||{}}))
    creatives.value=(creativeRows||[]).map(mapCreative)
    const [{data:groupRows,error:groupError},{data:groupMemberRows,error:groupMemberError}]=await Promise.all([
      supabase.from('screen_groups').select('id,name').eq('organization_id',orgId).order('created_at'),
      supabase.from('screen_group_screens').select('group_id,screen_id').eq('organization_id',orgId)
    ])
    if(groupError) throw groupError
    if(groupMemberError) throw groupMemberError
    const membersByGroup=new Map<string,string[]>()
    for(const row of groupMemberRows||[]) membersByGroup.set(row.group_id,[...(membersByGroup.get(row.group_id)||[]),row.screen_id])
    screenGroups.value=(groupRows||[]).map((row:any)=>({id:row.id,name:row.name,screenIds:membersByGroup.get(row.id)||[]}))
    cloudConnected.value=true
    cloudError.value=''
    persist()
  }
  async function refreshScreenStatuses() {
    if(!supabase || !cloudConnected.value || !organizationId.value) return
    const {data,error}=await supabase.from('screens').select('id,last_seen_at').eq('organization_id',organizationId.value)
    if(error) throw error
    const latest=new Map<string,string|null>((data||[]).map((row:any)=>[String(row.id),row.last_seen_at as string|null] as [string,string|null]))
    const now=Date.now()
    screens.value=screens.value.map(screen=>{
      if(!latest.has(screen.id)) return screen
      const value=latest.get(screen.id)
      const timestamp=value?new Date(value).getTime():NaN
      const online=Number.isFinite(timestamp)&&now-timestamp<120000
      return {...screen,status:online?'En ligne':'Hors ligne',lastSeen:value?new Date(value).toLocaleString('fr-FR'):'Jamais connectée'}
    })
    persist()
  }
  async function hydrate() {
    if(!import.meta.client) return
    // Retry cloud hydration after auth/session becomes available, even if local data was already hydrated.
    if(initialized.value && (!supabase || cloudConnected.value)) return
    if(!initialized.value) loadLocal()
    try { await loadCloud() } catch(e:any) { cloudError.value=e?.message||'Erreur de synchronisation Supabase'; console.warn('Cloud AdManager:',cloudError.value) }
    initialized.value=true
  }
  async function createScreenPairingCode(screenId:string) {
    if(!supabase||!cloudConnected.value) throw new Error('Connecte-toi à Supabase pour générer un code TV.')
    const {data,error}=await supabase.rpc('create_admanager_screen_pairing_code',{p_screen_id:screenId})
    if(error) throw error
    return data as {code:string;expires_at:string}
  }
  async function consumeScreenPairingCode(code:string) {
    if(!supabase) throw new Error('Configuration Supabase introuvable sur cet appareil.')
    const clean=String(code||'').toUpperCase().replace(/[^A-F0-9]/g,'')
    if(!clean) throw new Error('Saisis un code d’appairage valide.')
    const {data,error}=await supabase.rpc('consume_admanager_screen_pairing_code',{p_code:clean})
    if(error) throw error
    return data as {device_token:string;screen_name:string;location:string}
  }
  async function addScreen(name:string,location:string) {
    if(cloudConnected.value && supabase) {
      const {data,error}=await supabase.from('screens').insert({organization_id:organizationId.value,name,location:location||'Emplacement à définir'}).select('*').single()
      if(error) throw error
      screens.value.unshift(mapScreen(data)); persist(); return
    }
    screens.value.unshift({id:localId('scr'),name,location:location||'Emplacement à définir',status:'Hors ligne',lastSeen:'Jamais connectée',token:localId('screen'),creativeIds:[]}); persist()
  }
  async function assignPlaylist(screenId:string,creativeIds:string[]) {
    type PlaylistSchedule={startsAt:string|null;endsAt:string|null;repeatDays:number[]|null;dailyStart:string|null;dailyEnd:string|null;timezone:string|null}
    let preserved:Record<string,PlaylistSchedule>={}
    if(cloudConnected.value && supabase) {
      const {data:existing,error:readError}=await supabase.from('screen_playlist_items').select('creative_id,starts_at,ends_at,repeat_days,daily_start,daily_end,timezone').eq('screen_id',screenId)
      if(readError) throw readError
      for(const row of existing||[]) if(row.starts_at||row.ends_at||row.repeat_days?.length) preserved[row.creative_id]={startsAt:row.starts_at||null,endsAt:row.ends_at||null,repeatDays:row.repeat_days||null,dailyStart:row.daily_start||null,dailyEnd:row.daily_end||null,timezone:row.timezone||null}
      const {error}=await supabase.rpc('replace_screen_playlist',{p_screen_id:screenId,p_creative_ids:creativeIds})
      if(error) throw error
      for(const creativeId of creativeIds) {
        const schedule=preserved[creativeId]
        if(!schedule) continue
        const {error:scheduleError}=await supabase.from('screen_playlist_items').update({starts_at:schedule.startsAt,ends_at:schedule.endsAt,repeat_days:schedule.repeatDays,daily_start:schedule.dailyStart,daily_end:schedule.dailyEnd,timezone:schedule.timezone}).eq('screen_id',screenId).eq('creative_id',creativeId)
        if(scheduleError) throw scheduleError
      }
    }
    screens.value=screens.value.map(s=>s.id===screenId?{...s,creativeIds:[...creativeIds],creativeId:creativeIds[0]||null,playlistSchedules:Object.fromEntries(creativeIds.filter(id=>preserved[id]).map(id=>[id,preserved[id]]))}:s)
    persist()
  }

  async function saveScreenGroup(groupId:string|null,name:string,screenIds:string[]) {
    const cleanName=name.trim(),ids=[...new Set(screenIds)]
    if(!cleanName) throw new Error('Donne un nom au groupe.')
    if(cleanName.length>80) throw new Error('Le nom du groupe ne peut pas dépasser 80 caractères.')
    if(ids.some(id=>!screens.value.some(screen=>screen.id===id))) throw new Error('Un écran sélectionné n’est plus disponible. Actualise la page.')
    if(cloudConnected.value && supabase) {
      const {data,error}=await supabase.rpc('save_admanager_screen_group',{p_group_id:groupId,p_name:cleanName,p_screen_ids:ids})
      if(error) throw error
      let row:any=data
      if(typeof row==='string'){try{row=JSON.parse(row)}catch{}}
      if(!row?.id) throw new Error('Supabase n’a pas retourné le groupe enregistré.')
      const group:ScreenGroup={id:String(row.id),name:String(row.name||cleanName),screenIds:Array.isArray(row.screen_ids)?row.screen_ids.map(String):ids}
      screenGroups.value=groupId?screenGroups.value.map(item=>item.id===groupId?group:item):[...screenGroups.value,group]
      persist();return group
    }
    const group:ScreenGroup={id:groupId||localId('grp'),name:cleanName,screenIds:ids}
    screenGroups.value=groupId?screenGroups.value.map(item=>item.id===groupId?group:item):[...screenGroups.value,group]
    persist();return group
  }
  async function deleteScreenGroup(groupId:string) {
    if(cloudConnected.value && supabase) {
      const {error}=await supabase.rpc('delete_admanager_screen_group',{p_group_id:groupId})
      if(error) throw error
    }
    screenGroups.value=screenGroups.value.filter(group=>group.id!==groupId);persist()
  }
  async function assignPlaylistToGroup(groupId:string,creativeIds:string[]) {
    const group=screenGroups.value.find(item=>item.id===groupId)
    if(!group) throw new Error('Groupe introuvable. Actualise la page.')
    const targets=group.screenIds.filter(id=>screens.value.some(screen=>screen.id===id))
    if(!targets.length) throw new Error('Ce groupe ne contient aucun écran disponible.')
    let completed=0
    for(const screenId of targets) {
      try { await assignPlaylist(screenId,creativeIds); completed++ }
      catch(error:any) { throw new Error(`Playlist appliquée à ${completed}/${targets.length} écran(s). Échec sur « ${screens.value.find(s=>s.id===screenId)?.name||screenId} » : ${error?.message||'erreur inconnue'}`) }
    }
    return {completed,total:targets.length}
  }

  async function setPlaylistSchedule(screenId:string,creativeId:string,startsAt:string|null,endsAt:string|null) {
    if(!cloudConnected.value||!supabase) throw new Error('Connecte-toi à Supabase pour programmer ce média.')
    if(startsAt&&endsAt&&new Date(endsAt).getTime()<=new Date(startsAt).getTime()) throw new Error('La fin doit être postérieure au début.')
    const {data,error}=await supabase.from('screen_playlist_items').update({starts_at:startsAt,ends_at:endsAt,repeat_days:null,daily_start:null,daily_end:null,timezone:null}).eq('screen_id',screenId).eq('creative_id',creativeId).select('id').maybeSingle()
    if(error) throw error
    if(!data) throw new Error('Ce média n’est plus dans la playlist. Actualise la page et réessaie.')
    const schedule={startsAt,endsAt,repeatDays:null,dailyStart:null,dailyEnd:null,timezone:null}
    screens.value=screens.value.map(s=>s.id===screenId?{...s,playlistSchedules:{...(s.playlistSchedules||{}),[creativeId]:schedule}}:s)
    persist()
  }
  async function setWeeklyPlaylistSchedule(screenId:string,creativeId:string,repeatDays:number[],dailyStart:string,dailyEnd:string,timezone:string) {
    if(!cloudConnected.value||!supabase) throw new Error('Connecte-toi à Supabase pour programmer ce média.')
    const days=[...new Set(repeatDays)].sort((a,b)=>a-b)
    if(!days.length||days.some(day=>!Number.isInteger(day)||day<1||day>7)) throw new Error('Choisis au moins un jour valide.')
    if(!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(dailyStart)||!/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(dailyEnd)||dailyEnd<=dailyStart) throw new Error('L’heure de fin doit être postérieure à l’heure de début, le même jour.')
    if(!timezone) throw new Error('Choisis un fuseau horaire.')
    const {data,error}=await supabase.from('screen_playlist_items').update({starts_at:null,ends_at:null,repeat_days:days,daily_start:dailyStart,daily_end:dailyEnd,timezone}).eq('screen_id',screenId).eq('creative_id',creativeId).select('id').maybeSingle()
    if(error) throw error
    if(!data) throw new Error('Ce média n’est plus dans la playlist. Actualise la page et réessaie.')
    const schedule={startsAt:null,endsAt:null,repeatDays:days,dailyStart,dailyEnd,timezone}
    screens.value=screens.value.map(s=>s.id===screenId?{...s,playlistSchedules:{...(s.playlistSchedules||{}),[creativeId]:schedule}}:s)
    persist()
  }
  async function uploadCreative(file: File) {
    if (!supabase || !cloudConnected.value || !organizationId.value) {
      throw new Error('Connecte-toi à Supabase avant d’envoyer un média.')
    }
    const supportedMimeTypes = new Set(['image/jpeg','image/png','image/webp','image/gif','image/avif','video/mp4','video/webm'])
    const extension = file.name.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] || ''
    const mimeByExtension:Record<string,string> = {jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',avif:'image/avif',mp4:'video/mp4',webm:'video/webm'}
    const mimeAliases:Record<string,string> = {'image/jpg':'image/jpeg','image/pjpeg':'image/jpeg','video/x-webm':'video/webm'}
    const rawMime = String(file.type || '').toLowerCase()
    const reportedMime = mimeAliases[rawMime] || rawMime
    const genericMime = !reportedMime || reportedMime === 'application/octet-stream' || reportedMime === 'binary/octet-stream'
    const extensionMime = mimeByExtension[extension]
    const extensionSupported = !extension || Boolean(extensionMime)
    const mimeType = !extensionSupported ? '' : genericMime ? extensionMime : (supportedMimeTypes.has(reportedMime) && (!extensionMime || extensionMime === reportedMime) ? reportedMime : '')
    if (!mimeType) throw new Error('Format non pris en charge. Images : JPG, PNG, WebP, GIF ou AVIF. Vidéos : MP4 ou WebM. Convertis HEIC/MOV en JPG/MP4.')
    if (file.size > 50 * 1024 * 1024) throw new Error('Le fichier dépasse la limite de 50 Mo.')

    const isVideo = mimeType.startsWith('video/')
    const baseName = file.name.replace(/\.[^.]+$/, '').trim() || 'Nouveau média'
    const safeName = file.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(-100) || 'media'
    const objectPath = `${organizationId.value}/${localId('asset')}-${safeName}`
    const bucket = supabase.storage.from('admanager-media')
    const { error: uploadError } = await bucket.upload(objectPath, file, { contentType: mimeType, upsert: false })
    if (uploadError) throw uploadError

    const { data: publicData } = bucket.getPublicUrl(objectPath)
    const { data, error } = await supabase.from('creatives').insert({
      organization_id: organizationId.value,
      title: baseName,
      content_type: isVideo ? 'Vidéo' : 'Image',
      asset_url: publicData.publicUrl,
      background_color: colorHex.blue,
      duration_seconds: 8
    }).select('*').single()
    if (error) {
      await bucket.remove([objectPath])
      throw error
    }
    creatives.value.unshift(mapCreative(data))
    persist()
    return data
  }

  async function addCreative(title:string,type='Visuel personnalisé',assetUrl:string|null=null) {
    const color=['peach','blue','green'][Math.floor(Math.random()*3)]!
    if(cloudConnected.value && supabase) {
      const {data,error}=await supabase.from('creatives').insert({organization_id:organizationId.value,title,content_type:type,asset_url:assetUrl,background_color:colorHex[color],duration_seconds:8}).select('*').single()
      if(error) throw error
      creatives.value.unshift(mapCreative(data)); persist(); return
    }
    creatives.value.unshift({id:localId('cr'),title,type,updatedAt:'À l’instant',color,assetUrl}); persist()
  }
  async function loadPlaybackReport(days:number=7) {
    if(!supabase||!cloudConnected.value) throw new Error('Connecte-toi à Supabase pour consulter les rapports.')
    const {data,error}=await supabase.rpc('get_playback_report',{p_days:days})
    if(error) throw error
    return data as {period_start:string;period_end:string;total_plays:number;by_screen:Array<{screen_id:string;name:string;location:string;plays:number}>;by_creative:Array<{creative_id:string;title:string;type:string;plays:number}>}
  }
  async function loadCampaignTargets() {
    if(!supabase||!cloudConnected.value||!organizationId.value) throw new Error('Connecte-toi à Supabase pour charger les cibles de campagne.')
    const {data,error}=await supabase.from('campaign_screen_targets').select('campaign_id,screen_id,timezone,active_days,daily_start,daily_end').eq('organization_id',organizationId.value)
    if(error) throw error
    // Supabase normally returns an array here; normalize unexpected object responses before mapping.
    const rows:any[]=Array.isArray(data)?data:(data&&typeof data==='object'?[data]:[])
    return rows.map((row:any)=>({campaign_id:String(row.campaign_id),screen_id:String(row.screen_id),timezone:String(row.timezone||'Africa/Dakar'),active_days:Array.isArray(row.active_days)?row.active_days.map(Number):null,daily_start:row.daily_start||null,daily_end:row.daily_end||null})) as Array<{campaign_id:string;screen_id:string;timezone:string;active_days:number[]|null;daily_start:string|null;daily_end:string|null}>
  }
  async function saveCampaignTargets(campaignId:string,screenIds:string[],timezone:string,activeDays:number[],dailyStart:string|null,dailyEnd:string|null) {
    if(!supabase||!cloudConnected.value) throw new Error('Connecte-toi à Supabase pour programmer une campagne.')
    const ids=[...new Set(screenIds)],days=[...new Set(activeDays)].sort((a,b)=>a-b)
    if(!timezone) throw new Error('Choisis un fuseau horaire.')
    if(!days.length||days.some(day=>!Number.isInteger(day)||day<1||day>7)) throw new Error('Choisis au moins un jour valide.')
    if(Boolean(dailyStart)!==Boolean(dailyEnd)) throw new Error('Renseigne les deux heures ou aucune.')
    const {error}=await supabase.rpc('set_admanager_campaign_targets_v2',{p_campaign_id:campaignId,p_screen_ids:ids,p_timezone:timezone,p_active_days:days,p_daily_start:dailyStart,p_daily_end:dailyEnd})
    if(error) throw error
  }

  async function addCampaign(name:string,advertiser:string,start:string|null,end:string|null,creativeIds:string[]) {
    if(!supabase||!cloudConnected.value) throw new Error('Connecte-toi à Supabase pour créer une campagne.')
    const cleanName=name.trim(),cleanAdvertiser=advertiser.trim(),ids=[...new Set(creativeIds)]
    if(!cleanName||!cleanAdvertiser) throw new Error('Renseigne le nom de la campagne et l’annonceur.')
    if(start&&end&&end<start) throw new Error('La date de fin doit être égale ou postérieure à la date de début.')
    const {data,error}=await supabase.rpc('create_admanager_campaign',{p_name:cleanName,p_advertiser:cleanAdvertiser,p_start_date:start||null,p_end_date:end||null,p_creative_ids:ids})
    if(error) throw error
    let row:any=data
    if(typeof row==='string'){try{row=JSON.parse(row)}catch{}}
    campaigns.value.unshift(mapCampaign(row,ids));persist();return String(row.id)
  }
  async function reloadCampaignsFromCloud() {
    if(!supabase||!cloudConnected.value||!organizationId.value) throw new Error('Connexion Supabase indisponible.')
    const orgId=organizationId.value
    const [{data:rows,error:campaignError},{data:links,error:linksError}]=await Promise.all([
      supabase.from('campaigns').select('*').eq('organization_id',orgId).order('created_at',{ascending:false}),
      supabase.from('campaign_creatives').select('campaign_id,creative_id').eq('organization_id',orgId)
    ])
    if(campaignError) throw campaignError
    if(linksError) throw linksError
    const idsByCampaign=new Map<string,string[]>()
    for(const link of links||[]) idsByCampaign.set(link.campaign_id,[...(idsByCampaign.get(link.campaign_id)||[]),link.creative_id])
    campaigns.value=(rows||[]).map((row:any)=>mapCampaign(row,idsByCampaign.get(row.id)||[]))
    persist()
  }
  function isAmbiguousFetchFailure(error:any) {
    return error instanceof TypeError || /failed to fetch|networkerror|network request failed/i.test(String(error?.message||error||''))
  }
  async function updateCampaign(campaignId:string,name:string,advertiser:string,start:string|null,end:string|null,creativeIds:string[]) {
    if(!supabase||!cloudConnected.value) throw new Error('Connecte-toi à Supabase pour modifier une campagne.')
    const cleanName=name.trim(),cleanAdvertiser=advertiser.trim(),ids=[...new Set(creativeIds)]
    if(!cleanName||!cleanAdvertiser) throw new Error('Renseigne le nom de la campagne et l’annonceur.')
    if(start&&end&&end<start) throw new Error('La date de fin doit être égale ou postérieure à la date de début.')
    try {
      const {data,error}=await supabase.rpc('update_admanager_campaign',{p_campaign_id:campaignId,p_name:cleanName,p_advertiser:cleanAdvertiser,p_start_date:start||null,p_end_date:end||null,p_creative_ids:ids})
      if(error) throw error
      let row:any=data
      if(typeof row==='string'){try{row=JSON.parse(row)}catch{}}
      campaigns.value=campaigns.value.map(c=>c.id===campaignId?mapCampaign(row,ids):c)
      persist()
    } catch(error:any) {
      if(isAmbiguousFetchFailure(error)) {
        try {
          await reloadCampaignsFromCloud()
          const saved=campaigns.value.find(c=>c.id===campaignId)
          const sameIds=(saved?.creativeIds||[]).slice().sort().join('|')===ids.slice().sort().join('|')
          if(saved&&saved.name===cleanName&&saved.advertiser===cleanAdvertiser&&(saved.start||null)===(start||null)&&(saved.end||null)===(end||null)&&sameIds) return
        } catch { /* Keep the original network error if reconciliation also fails. */ }
      }
      throw error
    }
  }
  async function deleteCampaign(campaignId:string) {
    if(!supabase||!cloudConnected.value) throw new Error('Connecte-toi à Supabase pour supprimer une campagne.')
    try {
      const {error}=await supabase.rpc('delete_admanager_campaign',{p_campaign_id:campaignId})
      if(error) throw error
      campaigns.value=campaigns.value.filter(c=>c.id!==campaignId)
      persist()
    } catch(error:any) {
      if(isAmbiguousFetchFailure(error)) {
        try {
          await reloadCampaignsFromCloud()
          if(!campaigns.value.some(c=>c.id===campaignId)) return
        } catch { /* Keep the original network error if reconciliation also fails. */ }
      }
      throw error
    }
  }

  async function loadCampaignReport(days:number=30) {
    if(!supabase||!cloudConnected.value) throw new Error('Connecte-toi à Supabase pour consulter les campagnes.')
    const {data,error}=await supabase.rpc('get_campaign_report',{p_days:days})
    if(error) throw error
    return data as {period_start:string;period_end:string;campaigns:Array<{campaign_id:string;name:string;advertiser:string;start_date:string|null;end_date:string|null;creative_count:number;screens:number;plays:number}>}
  }
  return {screens,screenGroups,campaigns,creatives,hydrate,createScreenPairingCode,consumeScreenPairingCode,refreshScreenStatuses,persist,addScreen,assignPlaylist,saveScreenGroup,deleteScreenGroup,assignPlaylistToGroup,setPlaylistSchedule,setWeeklyPlaylistSchedule,addCreative,uploadCreative,addCampaign,updateCampaign,deleteCampaign,reloadCampaignsFromCloud,loadCampaignTargets,saveCampaignTargets,loadCampaignReport,cloudConnected,cloudError,loadPlaybackReport}
}
