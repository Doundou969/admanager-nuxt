<script setup lang="ts">
const { creatives, hydrate, uploadCreative, cloudConnected } = useAdManager()
onMounted(hydrate)

type TemplateId = 'menu' | 'menu-carte' | 'promotion' | 'soldes' | 'welcome' | 'info' | 'event' | 'event-promo'
type Orientation = 'landscape' | 'portrait'
const templateId = ref<TemplateId>('menu')
const orientation = ref<Orientation>('landscape')
const businessName = ref('CHEZ NOUS')
const headline = ref('Le menu du jour')
const subtitle = ref('Des saveurs préparées avec soin')
const price = ref('À partir de 3 500 F')
const item1 = ref('Thieboudienne')
const item1Price = ref('3 500 F')
const item2 = ref('Yassa poulet')
const item2Price = ref('3 000 F')
const item3 = ref('Jus de bissap')
const item3Price = ref('800 F')
const accent = ref('#d7654a')
type BackgroundMode = 'template' | 'color' | 'image'
const backgroundMode = ref<BackgroundMode>('template')
const backgroundColor = ref('#fff7ed')
const backgroundImage = ref<HTMLImageElement | null>(null)
const backgroundFileName = ref('')
const backgroundFit = ref<'cover' | 'contain'>('cover')
const backgroundZoom = ref(100)
const backgroundPositionX = ref(50)
const backgroundPositionY = ref(50)
const textColorMode = ref<'auto' | 'dark' | 'light'>('auto')
const textColorOptions: Array<{ id: 'auto' | 'dark' | 'light'; label: string }> = [{ id: 'auto', label: 'Auto' }, { id: 'dark', label: 'Sombre' }, { id: 'light', label: 'Clair' }]
const overlayOpacity = ref(28)
const backgroundError = ref('')
let backgroundObjectUrl = ''
const canvasRef = ref<HTMLCanvasElement | null>(null)
const uploadBusy = ref(false)
const uploadMessage = ref('')
const uploadError = ref(false)
const searchQuery = ref('')
const templateSearch = ref('')
const activeTemplateCategory = ref('Tout')
const templateCategories = ['Tout', 'Restauration', 'Commerce', 'Accueil', 'Événements']

const templates: Array<{ id: TemplateId; title: string; description: string; icon: string; category: string; kind: 'menu' | 'promotion' | 'welcome'; accent: string; background: string; defaultHeadline: string; defaultSubtitle: string; defaultPrice?: string }> = [
  { id: 'menu', title: 'Menu du jour', description: 'Plats et tarifs, faciles à lire.', icon: '☕', category: 'Restauration', kind: 'menu', accent: '#d7654a', background: '#fff7ed', defaultHeadline: 'Le menu du jour', defaultSubtitle: 'Des saveurs préparées avec soin' },
  { id: 'menu-carte', title: 'Carte du restaurant', description: 'Présentez vos incontournables.', icon: '♨', category: 'Restauration', kind: 'menu', accent: '#47735c', background: '#f3f5eb', defaultHeadline: 'Nos incontournables', defaultSubtitle: 'Les favoris de la maison' },
  { id: 'promotion', title: 'Offre spéciale', description: 'Mettez une promotion en avant.', icon: '✦', category: 'Commerce', kind: 'promotion', accent: '#6558e8', background: '#f7f5ff', defaultHeadline: 'Offre spéciale', defaultSubtitle: 'Profitez de notre offre en magasin', defaultPrice: 'À partir de 3 500 F' },
  { id: 'soldes', title: 'Prix réduits', description: 'Annoncez une remise en un coup d’œil.', icon: '%', category: 'Commerce', kind: 'promotion', accent: '#c64b6b', background: '#fff2f5', defaultHeadline: 'Prix réduits', defaultSubtitle: 'Une sélection à prix doux', defaultPrice: 'Jusqu’à -30 %' },
  { id: 'welcome', title: 'Bienvenue', description: 'Accueillez vos visiteurs avec style.', icon: '↗', category: 'Accueil', kind: 'welcome', accent: '#198b77', background: '#f1f5ed', defaultHeadline: 'Bienvenue chez nous', defaultSubtitle: 'Nous sommes heureux de vous accueillir' },
  { id: 'info', title: 'Information visiteurs', description: 'Diffusez un message utile et clair.', icon: 'i', category: 'Accueil', kind: 'welcome', accent: '#2879c7', background: '#f0f6fc', defaultHeadline: 'Informations pratiques', defaultSubtitle: 'Nous sommes là pour vous aider' },
  { id: 'event', title: 'Événement à venir', description: 'Faites connaître votre prochain rendez-vous.', icon: '★', category: 'Événements', kind: 'welcome', accent: '#b27c18', background: '#fff8e8', defaultHeadline: 'À noter dans vos agendas', defaultSubtitle: 'Rejoignez-nous pour un moment spécial' },
  { id: 'event-promo', title: 'Annonce d’événement', description: 'Mettez une date ou une activité en lumière.', icon: '◷', category: 'Événements', kind: 'promotion', accent: '#c26038', background: '#fff4ed', defaultHeadline: 'Prochainement', defaultSubtitle: 'Réservez la date', defaultPrice: 'Entrée libre' }
]
const filteredTemplates = computed(() => {
  const query = templateSearch.value.trim().toLocaleLowerCase('fr')
  return templates.filter(item => (activeTemplateCategory.value === 'Tout' || item.category === activeTemplateCategory.value)
    && (!query || `${item.title} ${item.description} ${item.category}`.toLocaleLowerCase('fr').includes(query)))
})
const colorChoices = ['#e8794f', '#6558e8', '#198b77', '#d49a22', '#2879c7', '#c64b6b']
const filteredCreatives = computed(() => {
  const query = searchQuery.value.trim().toLocaleLowerCase('fr')
  return query ? creatives.value.filter(c => `${c.title} ${c.type}`.toLocaleLowerCase('fr').includes(query)) : creatives.value
})
const currentTemplate = computed(() => templates.find(t => t.id === templateId.value)?.title || 'Menu du jour')

function chooseTemplate(id: TemplateId) {
  const selected = templates.find(item => item.id === id)
  if (!selected) return
  templateId.value = id
  accent.value = selected.accent
  backgroundColor.value = selected.background
  headline.value = selected.defaultHeadline
  subtitle.value = selected.defaultSubtitle
  if (selected.defaultPrice) price.value = selected.defaultPrice
  uploadMessage.value = ''
}
async function onBackgroundSelected(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  backgroundError.value = ''
  const allowed = /\.(?:jpe?g|png|webp|gif|avif)$/i.test(file.name)
  if (!(file.type.startsWith('image/') || allowed)) {
    backgroundError.value = 'Choisis une image JPG, PNG, WebP, GIF ou AVIF.'
    return
  }
  if (file.size > 50 * 1024 * 1024) {
    backgroundError.value = 'Cette image dépasse la limite de 50 Mo.'
    return
  }
  const nextUrl = URL.createObjectURL(file)
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image()
      element.onload = () => resolve(element)
      element.onerror = () => reject(new Error('Impossible de lire cette image. Essaie un autre fichier.'))
      element.src = nextUrl
    })
    if (backgroundObjectUrl) URL.revokeObjectURL(backgroundObjectUrl)
    backgroundObjectUrl = nextUrl
    backgroundImage.value = image
    backgroundFileName.value = file.name
    backgroundZoom.value = 100
    backgroundPositionX.value = 50
    backgroundPositionY.value = 50
    backgroundMode.value = 'image'
  } catch (error: any) {
    URL.revokeObjectURL(nextUrl)
    backgroundError.value = error?.message || 'Impossible de charger cette image.'
  }
}
onUnmounted(() => { if (backgroundObjectUrl) URL.revokeObjectURL(backgroundObjectUrl) })

function isImageCreative(creative: { type?: string; assetUrl?: string | null }) {
  const type = String(creative.type || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  return type.includes('image') || /\.(?:jpe?g|png|webp|gif|avif)(?:$|[?#])/i.test(creative.assetUrl || '')
}
function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}
function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, start: number, min = 24) {
  let size = start
  while (size > min) {
    ctx.font = `700 ${size}px system-ui, sans-serif`
    if (ctx.measureText(text).width <= maxWidth) break
    size -= 2
  }
  return size
}
function drawPreview() {
  const canvas = canvasRef.value
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx) return
  const W = orientation.value === 'landscape' ? 1280 : 720
  const H = orientation.value === 'landscape' ? 720 : 1280
  canvas.width = W
  canvas.height = H
  const pad = orientation.value === 'landscape' ? 82 : 58
  const cream = '#fff8ed'
  const template = templates.find(item => item.id === templateId.value)
  const kind = template?.kind || 'menu'

  const baseBackground = backgroundMode.value === 'color'
    ? backgroundColor.value
    : (template?.background || (kind === 'welcome' ? '#f1f5ed' : cream))
  ctx.fillStyle = baseBackground
  ctx.fillRect(0, 0, W, H)
  if (backgroundMode.value === 'image' && backgroundImage.value) {
    const image = backgroundImage.value
    const baseScale = backgroundFit.value === 'cover'
      ? Math.max(W / image.naturalWidth, H / image.naturalHeight)
      : Math.min(W / image.naturalWidth, H / image.naturalHeight)
    const scale = baseScale * backgroundZoom.value / 100
    const drawWidth = image.naturalWidth * scale
    const drawHeight = image.naturalHeight * scale
    const drawX = (W - drawWidth) * backgroundPositionX.value / 100
    const drawY = (H - drawHeight) * backgroundPositionY.value / 100
    ctx.drawImage(image, drawX, drawY, drawWidth, drawHeight)
    if (overlayOpacity.value > 0) {
      ctx.fillStyle = `rgba(255, 248, 237, ${overlayOpacity.value / 100})`
      ctx.fillRect(0, 0, W, H)
    }
  }
  let backgroundLuminance = 235
  try {
    const sample = ctx.getImageData(Math.floor(W / 2), Math.floor(H * 0.48), 1, 1).data
    backgroundLuminance = 0.2126 * sample[0] + 0.7152 * sample[1] + 0.0722 * sample[2]
  } catch { /* Fall back to a light background if pixel sampling is unavailable. */ }
  const useLightText = textColorMode.value === 'light' || (textColorMode.value === 'auto' && backgroundLuminance < 150)
  const ink = useLightText ? '#ffffff' : '#20231f'
  const muted = useLightText ? 'rgba(255,255,255,.86)' : '#686961'

  // Decorative corner shapes keep the design readable while giving each template a distinct look.
  ctx.fillStyle = accent.value
  ctx.globalAlpha = 0.12
  ctx.beginPath(); ctx.arc(W + 20, -15, orientation.value === 'landscape' ? 220 : 170, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(-18, H + 30, orientation.value === 'landscape' ? 145 : 120, 0, Math.PI * 2); ctx.fill()
  ctx.globalAlpha = 1

  ctx.fillStyle = accent.value
  roundedRect(ctx, pad, pad, 9, 44, 5); ctx.fill()
  ctx.textAlign = 'left'
  ctx.fillStyle = ink
  ctx.font = '700 27px system-ui, sans-serif'
  ctx.fillText((businessName.value.trim() || 'VOTRE ÉTABLISSEMENT').toLocaleUpperCase('fr'), pad + 25, pad + 32, W - pad * 2 - 35)
  ctx.textAlign = 'right'
  ctx.fillStyle = accent.value
  ctx.font = '700 19px system-ui, sans-serif'
  ctx.fillText('ADMANAGER', W - pad, pad + 30)
  ctx.textAlign = 'left'

  if (kind === 'menu') {
    const titleY = H * 0.29
    const titleSize = fitText(ctx, headline.value || 'Le menu du jour', W - pad * 2, orientation.value === 'landscape' ? 66 : 54, 30)
    ctx.fillStyle = ink; ctx.font = `800 ${titleSize}px system-ui, sans-serif`
    ctx.fillText(headline.value || 'Le menu du jour', pad, titleY, W - pad * 2)
    ctx.fillStyle = muted; ctx.font = '400 24px system-ui, sans-serif'
    ctx.fillText(subtitle.value || 'Votre sous-titre', pad, titleY + 45, W - pad * 2)
    const lineY = titleY + 78
    ctx.strokeStyle = useLightText ? 'rgba(255,255,255,.36)' : '#ded8cb'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(pad, lineY); ctx.lineTo(W - pad, lineY); ctx.stroke()
    const rows = [[item1.value, item1Price.value], [item2.value, item2Price.value], [item3.value, item3Price.value]]
    const rowGap = orientation.value === 'landscape' ? 82 : 105
    const startY = lineY + (orientation.value === 'landscape' ? 62 : 78)
    rows.forEach(([name, cost], index) => {
      const y = startY + index * rowGap
      ctx.fillStyle = ink; ctx.font = '650 27px system-ui, sans-serif'
      ctx.textAlign = 'left'; ctx.fillText(name || 'Votre plat', pad, y, W * 0.65)
      ctx.fillStyle = accent.value; ctx.font = '750 26px system-ui, sans-serif'
      ctx.textAlign = 'right'; ctx.fillText(cost || 'Prix', W - pad, y, W * 0.3)
      ctx.strokeStyle = useLightText ? 'rgba(255,255,255,.25)' : '#e6e0d5'; ctx.lineWidth = 1
      ctx.beginPath(); ctx.moveTo(pad, y + 24); ctx.lineTo(W - pad, y + 24); ctx.stroke()
    })
    ctx.textAlign = 'left'
    ctx.fillStyle = muted; ctx.font = '500 18px system-ui, sans-serif'
    ctx.fillText('FAIT MAISON · BON APPÉTIT', pad, H - pad * 0.55)
  } else if (kind === 'promotion') {
    const centerY = H * 0.40
    ctx.fillStyle = accent.value
    roundedRect(ctx, pad, centerY - 104, 176, 42, 21); ctx.fill()
    ctx.fillStyle = '#fff'; ctx.font = '800 17px system-ui, sans-serif'; ctx.textAlign = 'center'
    ctx.fillText('OFFRE DU MOMENT', pad + 88, centerY - 77)
    ctx.textAlign = 'left'; ctx.fillStyle = ink
    const size = fitText(ctx, headline.value || 'Offre spéciale', W - pad * 2, orientation.value === 'landscape' ? 68 : 52, 30)
    ctx.font = `800 ${size}px system-ui, sans-serif`
    ctx.fillText(headline.value || 'Offre spéciale', pad, centerY + 12, W - pad * 2)
    ctx.fillStyle = muted; ctx.font = '400 24px system-ui, sans-serif'
    ctx.fillText(subtitle.value || 'Votre sous-titre', pad, centerY + 58, W - pad * 2)
    ctx.fillStyle = accent.value
    roundedRect(ctx, pad, centerY + 105, Math.min(W - pad * 2, 390), 82, 18); ctx.fill()
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = '800 29px system-ui, sans-serif'
    ctx.fillText(price.value || 'Votre offre', pad + Math.min(W - pad * 2, 390) / 2, centerY + 157, Math.min(W - pad * 2, 360))
    ctx.textAlign = 'left'; ctx.fillStyle = muted; ctx.font = '500 18px system-ui, sans-serif'
    ctx.fillText('RENDEZ-VOUS EN MAGASIN', pad, H - pad * 0.55)
  } else {
    const title = headline.value || 'Bienvenue chez nous'
    const size = fitText(ctx, title, W - pad * 2, orientation.value === 'landscape' ? 72 : 54, 30)
    ctx.textAlign = 'center'; ctx.fillStyle = accent.value; ctx.font = '700 24px system-ui, sans-serif'
    ctx.fillText('✦', W / 2, H * 0.34)
    ctx.fillStyle = ink; ctx.font = `800 ${size}px system-ui, sans-serif`
    ctx.fillText(title, W / 2, H * 0.46, W - pad * 2)
    ctx.fillStyle = muted; ctx.font = '400 25px system-ui, sans-serif'
    ctx.fillText(subtitle.value || 'Votre sous-titre', W / 2, H * 0.46 + 52, W - pad * 2)
    ctx.fillStyle = accent.value
    roundedRect(ctx, W / 2 - 88, H * 0.46 + 92, 176, 5, 2); ctx.fill()
    ctx.fillStyle = muted; ctx.font = '600 18px system-ui, sans-serif'
    ctx.fillText('AU PLAISIR DE VOUS VOIR', W / 2, H - pad * 0.7)
  }
}
watch([templateId, orientation, businessName, headline, subtitle, price, item1, item1Price, item2, item2Price, item3, item3Price, accent, backgroundMode, backgroundColor, backgroundImage, backgroundFit, backgroundZoom, backgroundPositionX, backgroundPositionY, overlayOpacity, textColorMode], () => nextTick(drawPreview))
onMounted(async () => { await hydrate(); await nextTick(); drawPreview() })

async function saveDesign() {
  if (!cloudConnected.value) {
    uploadError.value = true
    uploadMessage.value = 'Connecte-toi à Supabase pour enregistrer ce contenu.'
    return
  }
  const canvas = canvasRef.value
  if (!canvas) return
  uploadBusy.value = true
  uploadError.value = false
  uploadMessage.value = ''
  try {
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Impossible de générer l’image.')), 'image/png'))
    const title = `${businessName.value.trim() || 'Création'} — ${headline.value.trim() || currentTemplate.value}`
    const safeTitle = title.normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'creation-admanager'
    const file = new File([blob], `${safeTitle}.png`, { type: 'image/png' })
    await uploadCreative(file)
    uploadMessage.value = `« ${title} » a été enregistré dans la bibliothèque et peut être ajouté à une playlist.`
  } catch (error: any) {
    uploadError.value = true
    uploadMessage.value = error?.message || 'Échec de l’enregistrement du contenu.'
  } finally { uploadBusy.value = false }
}
async function onMediaSelected(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  uploadBusy.value = true; uploadMessage.value = ''; uploadError.value = false
  try { await uploadCreative(file); uploadMessage.value = `« ${file.name} » a été envoyé.` }
  catch (error: any) { uploadError.value = true; uploadMessage.value = error?.message || 'Échec de l’envoi du média.' }
  finally { uploadBusy.value = false }
}
</script>

<template>
  <div class="studio-page">
    <div class="page-heading-row studio-heading">
      <div><p class="eyebrow">CRÉATION VISUELLE</p><h1>Studio de création <span class="new-tag">BETA</span></h1><p class="subheading">Compose un visuel, prévisualise-le, puis enregistre-le pour tes écrans.</p></div>
      <label class="button button-light upload-button" :class="{ disabled: uploadBusy || !cloudConnected }">{{ uploadBusy ? 'Envoi…' : '↑ Importer un média' }}<input type="file" accept=".jpg,.jpeg,.png,.webp,.gif,.avif,.mp4,.webm,image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm" :disabled="uploadBusy || !cloudConnected" @change="onMediaSelected"></label>
    </div>

    <section class="studio-editor-card">
      <div class="editor-heading"><div><span class="editor-step">1</span><div><h2>Choisis une base</h2><p>Tu pourras personnaliser tous les textes.</p></div></div><div class="orientation-switch" aria-label="Orientation du visuel"><button type="button" :class="{ active: orientation === 'landscape' }" @click="orientation = 'landscape'">▰ Paysage</button><button type="button" :class="{ active: orientation === 'portrait' }" @click="orientation = 'portrait'">▯ Portrait</button></div></div>
      <div class="template-gallery-tools"><div class="template-categories" role="tablist" aria-label="Catégories de modèles"><button v-for="category in templateCategories" :key="category" type="button" role="tab" :aria-selected="activeTemplateCategory === category" :class="{ active: activeTemplateCategory === category }" @click="activeTemplateCategory = category">{{ category }}</button></div><label class="template-search">⌕ <input v-model="templateSearch" aria-label="Rechercher un modèle" placeholder="Rechercher un modèle…"></label></div><div class="template-gallery"><button v-for="item in filteredTemplates" :key="item.id" type="button" class="template-option" :class="{ selected: templateId === item.id }" @click="chooseTemplate(item.id)"><span class="template-thumb" :class="item.kind" :style="{ '--template-accent': item.accent, '--template-background': item.background }"><i></i><b></b><em></em><small>{{ item.icon }}</small></span><span class="template-copy"><strong>{{ item.title }}</strong><small>{{ item.category }} · {{ item.description }}</small></span><span v-if="templateId === item.id" class="selected-check">✓</span></button></div><p v-if="!filteredTemplates.length" class="template-no-results">Aucun modèle ne correspond à la recherche.</p><p class="gallery-count">{{ filteredTemplates.length }} modèles originaux</p>

      <div class="editor-heading customize-heading"><div><span class="editor-step">2</span><div><h2>Personnalise ton visuel</h2><p>Les changements apparaissent directement dans l’aperçu.</p></div></div></div>
      <div class="editor-layout">
        <div class="editor-fields">
          <label class="field-label">Nom de l’établissement<input v-model="businessName" maxlength="40" placeholder="Ex. Chez Nous"></label>
          <label class="field-label">Titre principal<input v-model="headline" maxlength="70" placeholder="Le menu du jour"></label>
          <label class="field-label">Texte secondaire<input v-model="subtitle" maxlength="90" placeholder="Une phrase courte"></label>
          <div class="background-panel"><div class="field-divider">ARRIÈRE-PLAN</div><div class="background-mode-buttons" role="group" aria-label="Type d’arrière-plan"><button type="button" :class="{ active: backgroundMode === 'template' }" @click="backgroundMode = 'template'; backgroundError = ''">Modèle</button><button type="button" :class="{ active: backgroundMode === 'color' }" @click="backgroundMode = 'color'; backgroundError = ''">Couleur</button><button type="button" :class="{ active: backgroundMode === 'image' }" @click="backgroundMode = 'image'; backgroundError = ''">Photo</button></div>
            <p v-if="backgroundMode === 'template'" class="background-help">Garde le fond prévu pour ce modèle.</p>
            <label v-if="backgroundMode === 'color'" class="field-label background-color-field">Choisir une couleur<input v-model="backgroundColor" type="color" aria-label="Couleur de fond"></label>
            <template v-if="backgroundMode === 'image'"><label class="background-file-button">{{ backgroundFileName || '＋ Choisir une photo depuis le téléphone' }}<input type="file" accept=".jpg,.jpeg,.png,.webp,.gif,.avif,image/jpeg,image/png,image/webp,image/gif,image/avif" @change="onBackgroundSelected"></label><p class="background-help">La photo est intégrée au visuel PNG lors de l’enregistrement. GIF : première image utilisée.</p><div v-if="backgroundImage" class="background-image-options"><label class="field-label">Affichage<select v-model="backgroundFit"><option value="cover">Remplir (recadrer si besoin)</option><option value="contain">Ajuster (sans recadrage)</option></select></label><label class="field-label">Zoom · {{ backgroundZoom }} %<input v-model.number="backgroundZoom" type="range" min="100" max="250" step="5"></label><p class="background-help">Augmente le zoom pour rogner les marges déjà présentes dans la photo; ajuste ensuite sa position.</p><label class="field-label">Position horizontale · {{ backgroundPositionX }} %<input v-model.number="backgroundPositionX" type="range" min="0" max="100" step="1"></label><label class="field-label">Position verticale · {{ backgroundPositionY }} %<input v-model.number="backgroundPositionY" type="range" min="0" max="100" step="1"></label><label class="field-label">Voile clair · {{ overlayOpacity }} %<input v-model.number="overlayOpacity" type="range" min="0" max="75" step="5"></label></div><p v-if="backgroundError" class="background-error" role="alert">{{ backgroundError }}</p></template></div>
          <template v-if="templateId === 'menu'"><div class="field-divider">PLATS ET PRIX</div><div class="menu-edit-row"><input v-model="item1" aria-label="Nom du plat 1" maxlength="32" placeholder="Plat 1"><input v-model="item1Price" aria-label="Prix du plat 1" maxlength="18" placeholder="Prix"></div><div class="menu-edit-row"><input v-model="item2" aria-label="Nom du plat 2" maxlength="32" placeholder="Plat 2"><input v-model="item2Price" aria-label="Prix du plat 2" maxlength="18" placeholder="Prix"></div><div class="menu-edit-row"><input v-model="item3" aria-label="Nom du plat 3" maxlength="32" placeholder="Plat 3"><input v-model="item3Price" aria-label="Prix du plat 3" maxlength="18" placeholder="Prix"></div></template>
          <label v-if="templateId === 'promotion'" class="field-label">Prix ou texte de l’offre<input v-model="price" maxlength="32" placeholder="Ex. -20 %"></label>
          <div class="field-label">Couleur d’accent<div class="color-picker"><button v-for="color in colorChoices" :key="color" type="button" class="color-swatch" :class="{ chosen: accent === color }" :style="{ backgroundColor: color }" :aria-label="`Choisir la couleur ${color}`" :aria-pressed="accent === color" @click="accent = color"></button></div></div>
          <div class="field-label">Contraste du texte<div class="text-color-modes"><button v-for="option in textColorOptions" :key="option.id" type="button" :class="{ active: textColorMode === option.id }" @click="textColorMode = option.id">{{ option.label }}</button></div><small class="contrast-hint">Auto adapte le texte à la luminosité du fond.</small></div>
          <button type="button" class="button button-primary save-design" :disabled="uploadBusy || !cloudConnected" @click="saveDesign">{{ uploadBusy ? 'Enregistrement…' : 'Enregistrer dans ma bibliothèque' }} <span>→</span></button>
          <p v-if="!cloudConnected" class="connection-note">Connecte-toi à Supabase pour enregistrer le visuel.</p>
        </div>
        <div class="preview-column"><div class="preview-label"><span>APERÇU EN DIRECT</span><span>{{ orientation === 'landscape' ? '16:9 · Paysage' : '9:16 · Portrait' }}</span></div><div class="canvas-frame" :class="orientation"><canvas ref="canvasRef" :aria-label="`Aperçu du modèle ${currentTemplate}`"></canvas></div><p class="preview-footnote">Le visuel sera enregistré comme image PNG. Vérifie les textes et les prix avant de le diffuser.</p></div>
      </div>
    </section>

    <p v-if="uploadMessage" class="upload-feedback" :class="{ error: uploadError }" role="status">{{ uploadMessage }}</p>
    <p v-else class="upload-feedback upload-hint">Import accepté : JPG, PNG, WebP, GIF, AVIF, MP4 et WebM · 50 Mo maximum.</p>

    <div class="library-heading"><div><h2>Ta bibliothèque</h2><p>{{ creatives.length }} contenu{{ creatives.length > 1 ? 's' : '' }} enregistré{{ creatives.length > 1 ? 's' : '' }}</p></div><label class="search-box compact">⌕ <input v-model="searchQuery" placeholder="Rechercher…" aria-label="Rechercher dans la bibliothèque"></label></div>
    <div v-if="filteredCreatives.length" class="library-grid"><article v-for="creative in filteredCreatives" :key="creative.id" class="library-card"><div class="library-art" :class="creative.color"><template v-if="creative.assetUrl"><img v-if="isImageCreative(creative)" class="library-media" :src="creative.assetUrl" :alt="creative.title"><video v-else class="library-media" :src="creative.assetUrl" controls muted preload="metadata"></video></template><template v-else><span class="library-art-mark">✦</span><strong>{{ creative.title }}</strong><small>ADMANAGER · {{ creative.type.toUpperCase() }}</small></template></div><div class="library-meta"><div><strong>{{ creative.title }}</strong><small>{{ creative.type }} · Modifié {{ creative.updatedAt }}</small></div></div></article></div>
    <div v-else class="library-empty">{{ searchQuery ? 'Aucun contenu ne correspond à cette recherche.' : 'Ta bibliothèque est vide. Crée un visuel ou importe un média pour commencer.' }}</div>
  </div>
</template>

<style scoped>
.studio-page{max-width:1180px;margin:0 auto}.studio-heading{align-items:flex-start;margin-bottom:18px}.upload-button{position:relative;overflow:hidden;white-space:nowrap}.upload-button input{position:absolute;inset:0;opacity:0;width:100%;cursor:pointer}.upload-button.disabled{opacity:.55;cursor:not-allowed}
.studio-editor-card{padding:22px;border:1px solid #e7e8ee;border-radius:18px;background:#fff;box-shadow:0 8px 28px #25294a08}.editor-heading{display:flex;align-items:center;justify-content:space-between;gap:14px}.editor-heading>div:first-child{display:flex;align-items:center;gap:12px}.editor-step{display:grid;place-items:center;flex:none;width:32px;height:32px;border-radius:50%;background:#f0edff;color:#6558e8;font-size:14px;font-weight:800}.editor-heading h2,.library-heading h2{margin:0;font-size:18px}.editor-heading p,.library-heading p{margin:4px 0 0;color:#7b8190;font-size:12px}.orientation-switch{display:flex;padding:3px;border-radius:10px;background:#f4f5f8}.orientation-switch button{border:0;border-radius:8px;padding:8px 10px;background:transparent;color:#747989;font:600 12px system-ui,sans-serif;cursor:pointer}.orientation-switch button.active{background:#fff;color:#5143d6;box-shadow:0 1px 5px #20243a16}
.template-picker{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:16px 0 24px}.template-option{position:relative;display:flex;align-items:center;gap:11px;min-width:0;padding:13px;border:1px solid #e8e9ee;border-radius:12px;background:#fff;text-align:left;cursor:pointer}.template-option.selected{border-color:#796cf0;background:#f9f8ff;box-shadow:0 0 0 2px #796cf01a}.template-icon{display:grid;place-items:center;flex:none;width:38px;height:38px;border-radius:10px;background:#f0edff;color:#6558e8;font-size:18px}.template-option strong,.template-option small{display:block}.template-option strong{font-size:13px;color:#292d38}.template-option small{margin-top:4px;color:#7b8190;font-size:10px;line-height:1.4}.selected-check{margin-left:auto;color:#6558e8;font-weight:800}.customize-heading{justify-content:flex-start;padding-top:18px;border-top:1px solid #ececf1}
.editor-layout{display:grid;grid-template-columns:minmax(250px,.72fr) minmax(0,1.28fr);gap:22px;margin-top:18px}.editor-fields{display:flex;flex-direction:column;gap:12px}.field-label{display:flex;flex-direction:column;gap:6px;color:#454a58;font-size:11px;font-weight:700}.field-label>input,.menu-edit-row input{box-sizing:border-box;width:100%;min-width:0;height:40px;padding:0 11px;border:1px solid #e2e4ea;border-radius:9px;background:#fff;color:#282c36;font:400 13px system-ui,sans-serif;outline:none}.field-label>input:focus,.menu-edit-row input:focus{border-color:#7568ea;box-shadow:0 0 0 3px #7568ea1a}.field-divider{margin:3px 0 -4px;color:#858b99;font-size:9px;font-weight:800;letter-spacing:.08em}.menu-edit-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(80px,.48fr);gap:8px}.color-picker{display:flex;gap:9px;padding:3px}.color-swatch{width:25px;height:25px;border:2px solid white;border-radius:50%;box-shadow:0 0 0 1px #d8dae1;cursor:pointer}.color-swatch.chosen{box-shadow:0 0 0 2px #6558e8}.save-design{justify-content:center;margin-top:4px;min-height:44px}.save-design:disabled{opacity:.55;cursor:not-allowed}.connection-note{margin:-5px 0 0;color:#8a6b39;font-size:10px}.preview-column{min-width:0}.preview-label{display:flex;justify-content:space-between;gap:8px;margin-bottom:8px;color:#777d8c;font-size:9px;font-weight:800;letter-spacing:.05em}.canvas-frame{display:flex;align-items:center;justify-content:center;min-height:330px;max-height:510px;padding:14px;border:1px solid #e7e8ed;border-radius:14px;background:radial-gradient(#e6e7ec 1px,transparent 1px),#f4f5f8;background-size:12px 12px;overflow:hidden}.canvas-frame canvas{display:block;max-width:100%;max-height:470px;width:auto;height:auto;object-fit:contain;border-radius:5px;box-shadow:0 8px 24px #1c203025}.canvas-frame.landscape canvas{width:min(100%,720px);height:auto;aspect-ratio:16/9}.canvas-frame.portrait canvas{height:min(460px,65vh);width:auto;aspect-ratio:9/16}.preview-footnote{margin:8px 0 0;color:#808593;font-size:10px;line-height:1.5}.upload-feedback{margin:12px 0 20px;color:#6558e8;font-size:11px}.upload-feedback.error{color:#bd5f4c}.upload-feedback.upload-hint{color:#737b89}.library-heading{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:25px 0 12px}.library-heading>div:first-child{display:flex;align-items:baseline;gap:9px;flex-wrap:wrap}.library-heading p{margin:0}.search-box.compact{display:flex;align-items:center;gap:6px;width:min(220px,45%);height:36px;padding:0 10px;border:1px solid #e5e6eb;border-radius:9px;color:#767c89}.search-box.compact input{width:100%;border:0;outline:0;background:transparent;font:400 12px system-ui,sans-serif}.library-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px}.library-card{overflow:hidden;border:1px solid #e7e8ed;border-radius:13px;background:#fff}.library-art{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:7px;height:140px;padding:14px;overflow:hidden;color:#fff;text-align:center}.library-art.peach{background:#f1a66f}.library-art.blue{background:#6887e9}.library-art.green{background:#68ad78}.library-art.neutral{background:#6558e8}.library-art-mark{font-size:20px}.library-art strong{font-size:13px}.library-art small{font-size:8px;letter-spacing:.08em}.library-art:has(.library-media){padding:0}.library-media{width:100%;height:100%;object-fit:contain;background:#17151d}.library-meta{padding:11px}.library-meta strong,.library-meta small{display:block}.library-meta strong{overflow:hidden;color:#2d313b;font-size:12px;text-overflow:ellipsis;white-space:nowrap}.library-meta small{margin-top:4px;color:#858a97;font-size:10px}.library-empty{padding:24px;border:1px dashed #dfe1e8;border-radius:12px;color:#747989;font-size:12px;text-align:center}

.text-color-modes{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;padding:3px;border-radius:9px;background:#f0f1f5}.text-color-modes button{border:0;border-radius:7px;padding:8px 5px;background:transparent;color:#707686;font:600 11px system-ui,sans-serif;cursor:pointer}.text-color-modes button.active{background:#fff;color:#5143d6;box-shadow:0 1px 4px #20243a16}.contrast-hint{color:#7b8190;font-size:10px;font-weight:400;line-height:1.4}
.background-panel{display:flex;flex-direction:column;gap:9px;padding:11px;border:1px solid #e8e9ef;border-radius:11px;background:#fafaff}.background-mode-buttons{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;padding:3px;border-radius:9px;background:#f0f1f5}.background-mode-buttons button{border:0;border-radius:7px;padding:8px 5px;background:transparent;color:#707686;font:600 11px system-ui,sans-serif;cursor:pointer}.background-mode-buttons button.active{background:#fff;color:#5143d6;box-shadow:0 1px 4px #20243a16}.background-help{margin:0;color:#7b8190;font-size:10px;line-height:1.45}.background-color-field input[type=color]{width:100%;height:38px;padding:3px;border:1px solid #e2e4ea;border-radius:8px;background:#fff}.background-file-button{position:relative;display:block;overflow:hidden;padding:11px;border:1px dashed #aaa2f0;border-radius:9px;background:#f7f6ff;color:#5547db;font-size:11px;font-weight:700;text-align:center;cursor:pointer}.background-file-button input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.background-image-options{display:grid;gap:9px}.background-image-options select{height:36px;padding:0 8px;border:1px solid #e2e4ea;border-radius:8px;background:white;color:#454a58;font:400 11px system-ui,sans-serif}.background-image-options input[type=range]{width:100%;accent-color:#6558e8}.background-error{margin:0;color:#bd5f4c;font-size:10px}
.template-gallery-tools{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:16px 0 12px}.template-categories{display:flex;gap:6px;overflow-x:auto;padding:2px}.template-categories button{flex:none;padding:8px 11px;border:1px solid transparent;border-radius:18px;background:#f4f5f8;color:#656b79;font:600 11px system-ui,sans-serif;cursor:pointer}.template-categories button.active{border-color:#dedaff;background:#f3f1ff;color:#5547db}.template-search{display:flex;align-items:center;gap:7px;flex:none;width:220px;height:36px;padding:0 10px;border:1px solid #e5e6eb;border-radius:9px;color:#777d89}.template-search input{width:100%;min-width:0;border:0;outline:0;background:transparent;font:400 11px system-ui,sans-serif}.template-gallery{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:11px}.template-option{display:flex;flex-direction:column;align-items:stretch;gap:9px;min-width:0;padding:9px;border:1px solid #e8e9ee;border-radius:12px;background:#fff;text-align:left;cursor:pointer;transition:border-color .15s,box-shadow .15s,transform .15s}.template-option:hover{transform:translateY(-1px);border-color:#bbb4fb}.template-option.selected{border-color:#796cf0;background:#fcfbff;box-shadow:0 0 0 2px #796cf01a}.template-thumb{position:relative;display:block;overflow:hidden;height:86px;border-radius:8px;background:var(--template-background);color:var(--template-accent)}.template-thumb:before{position:absolute;top:12px;left:12px;width:5px;height:23px;border-radius:5px;background:var(--template-accent);content:''}.template-thumb i,.template-thumb b,.template-thumb em{position:absolute;left:25px;display:block;height:5px;border-radius:5px;background:#3333}.template-thumb i{top:17px;width:40%}.template-thumb b{top:33px;width:68%;height:20px;border-radius:4px;background:var(--template-accent);opacity:.85}.template-thumb em{top:61px;width:52%;height:4px}.template-thumb small{position:absolute;right:10px;bottom:7px;display:grid;place-items:center;width:25px;height:25px;border-radius:50%;background:var(--template-accent);color:#fff;font-size:13px;font-weight:800}.template-thumb.promotion b{left:12px;width:74%;height:27px}.template-thumb.welcome i{top:20px;left:50%;width:54%;transform:translateX(-50%)}.template-thumb.welcome b{top:37px;left:50%;width:62%;height:14px;transform:translateX(-50%)}.template-thumb.welcome em{top:59px;left:50%;width:40%;transform:translateX(-50%)}.template-copy{display:block;min-width:0;padding:0 2px}.template-copy strong,.template-copy small{display:block}.template-copy strong{overflow:hidden;color:#303440;font-size:11px;text-overflow:ellipsis;white-space:nowrap}.template-copy small{display:-webkit-box;overflow:hidden;margin-top:4px;color:#7b8190;font-size:9px;line-height:1.4;-webkit-box-orient:vertical;-webkit-line-clamp:2}.template-gallery .selected-check{position:absolute;top:15px;right:15px;display:grid;place-items:center;width:21px;height:21px;border-radius:50%;background:#6558e8;color:#fff;font-size:12px}.template-no-results{grid-column:1/-1;padding:18px;color:#777d89;text-align:center;font-size:12px}.gallery-count{margin:8px 0 22px;color:#858b98;font-size:10px}.template-option{position:relative}
@media(max-width:900px){.template-gallery{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:760px){.text-color-modes{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;padding:3px;border-radius:9px;background:#f0f1f5}.text-color-modes button{border:0;border-radius:7px;padding:8px 5px;background:transparent;color:#707686;font:600 11px system-ui,sans-serif;cursor:pointer}.text-color-modes button.active{background:#fff;color:#5143d6;box-shadow:0 1px 4px #20243a16}.contrast-hint{color:#7b8190;font-size:10px;font-weight:400;line-height:1.4}
.background-panel{display:flex;flex-direction:column;gap:9px;padding:11px;border:1px solid #e8e9ef;border-radius:11px;background:#fafaff}.background-mode-buttons{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;padding:3px;border-radius:9px;background:#f0f1f5}.background-mode-buttons button{border:0;border-radius:7px;padding:8px 5px;background:transparent;color:#707686;font:600 11px system-ui,sans-serif;cursor:pointer}.background-mode-buttons button.active{background:#fff;color:#5143d6;box-shadow:0 1px 4px #20243a16}.background-help{margin:0;color:#7b8190;font-size:10px;line-height:1.45}.background-color-field input[type=color]{width:100%;height:38px;padding:3px;border:1px solid #e2e4ea;border-radius:8px;background:#fff}.background-file-button{position:relative;display:block;overflow:hidden;padding:11px;border:1px dashed #aaa2f0;border-radius:9px;background:#f7f6ff;color:#5547db;font-size:11px;font-weight:700;text-align:center;cursor:pointer}.background-file-button input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.background-image-options{display:grid;gap:9px}.background-image-options select{height:36px;padding:0 8px;border:1px solid #e2e4ea;border-radius:8px;background:white;color:#454a58;font:400 11px system-ui,sans-serif}.background-image-options input[type=range]{width:100%;accent-color:#6558e8}.background-error{margin:0;color:#bd5f4c;font-size:10px}
.template-gallery-tools{align-items:stretch;flex-direction:column}.template-search{box-sizing:border-box;width:100%}.template-gallery{grid-template-columns:repeat(2,minmax(0,1fr))}.studio-heading{flex-direction:column;gap:12px}.template-picker{grid-template-columns:1fr}.template-option{padding:10px}.editor-layout{grid-template-columns:1fr}.studio-editor-card{padding:15px}.editor-heading{align-items:flex-start;flex-wrap:wrap}.orientation-switch{margin-left:44px}.canvas-frame{min-height:260px;padding:9px}.canvas-frame.landscape canvas{width:100%}.canvas-frame.portrait canvas{height:min(420px,58vh)}.library-heading{align-items:flex-start;flex-direction:column}.search-box.compact{width:100%;box-sizing:border-box}.library-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:380px){.library-grid{grid-template-columns:1fr}.orientation-switch{margin-left:0}.orientation-switch button{padding:7px}}
</style>
