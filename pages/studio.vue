<script setup lang="ts">
const { creatives, hydrate, addCreative, uploadCreative, cloudConnected } = useAdManager()
onMounted(hydrate)
const uploadBusy = ref(false)
const uploadMessage = ref('')
const uploadError = ref(false)
function isImageCreative(creative: { type?: string; assetUrl?: string }) {
  const type = String(creative.type || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  return type.includes('image') || /\.(?:jpe?g|png|webp|gif|avif)(?:$|[?#])/i.test(creative.assetUrl || '')
}
async function onMediaSelected(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  uploadBusy.value = true
  uploadMessage.value = ''
  uploadError.value = false
  try {
    await uploadCreative(file)
    uploadMessage.value = `« ${file.name} » a été envoyé.`
  } catch (error: any) {
    uploadError.value = true
    uploadMessage.value = error?.message || 'Échec de l’envoi du média.'
  } finally { uploadBusy.value = false }
}
const templateOptions = [
  { title: 'Menu du jour', category: 'RESTAURATION', color: 'peach', icon: '☕', description: 'Présentez vos plats et tarifs' },
  { title: 'Offre spéciale', category: 'COMMERCE', color: 'blue', icon: '✦', description: 'Mettez vos promotions en avant' },
  { title: 'Bienvenue', category: 'ACCUEIL', color: 'green', icon: '↗', description: 'Informez vos visiteurs' },
  { title: 'Écran vierge', category: 'PERSONNALISÉ', color: 'neutral', icon: '＋', description: 'Composez votre propre visuel' }
]
function useTemplate(title: string) { const custom = window.prompt('Nom du contenu', title); if (custom?.trim()) addCreative(custom.trim(), title === 'Menu du jour' ? 'Menu board' : 'Modèle personnalisé') }
</script>
<template>
  <div><div class="page-heading-row"><div><p class="eyebrow">CRÉATION VISUELLE</p><h1>Studio de création <span class="new-tag">BETA</span></h1><p class="subheading">Créez et gérez les contenus diffusés sur vos écrans.</p></div><div class="studio-actions"><label class="button button-light upload-button" :class="{ disabled: uploadBusy || !cloudConnected }">{{ uploadBusy ? 'Envoi…' : '↑ Importer un média' }}<input type="file" accept=".jpg,.jpeg,.png,.webp,.gif,.avif,.mp4,.webm,image/jpeg,image/png,image/webp,image/gif,image/avif,video/mp4,video/webm" :disabled="uploadBusy || !cloudConnected" @change="onMediaSelected"></label><button class="button button-primary" @click="useTemplate('Nouveau contenu')"><span>＋</span> Créer un contenu</button></div></div>
    <p v-if="uploadMessage" class="upload-feedback" :class="{ error: uploadError }">{{ uploadMessage }}</p><p v-else-if="!cloudConnected" class="upload-feedback">Connecte-toi à Supabase pour importer des images et vidéos.</p><p v-else class="upload-feedback upload-hint">Formats : JPG, PNG, WebP, GIF, AVIF · MP4, WebM — 50 Mo max.</p>
    <div class="studio-banner"><div class="banner-copy"><span class="ai-pill">✦ ADMANAGER AI</span><h2>Un menu qui donne envie.<br><em>Créé en quelques secondes.</em></h2><p>Décrivez votre activité et générez une première base de menu à personnaliser.</p><button class="button button-white" @click="useTemplate('Menu généré par IA')">Essayer le générateur <span>→</span></button></div><div class="banner-preview"><div class="menu-preview"><div class="menu-preview-head">CHEZ NOUS <span>✦</span></div><div class="menu-preview-sub">LE MENU DU JOUR</div><div class="menu-preview-item"><span>Thieboudienne</span><b>3 500 F</b></div><div class="menu-preview-item"><span>Yassa poulet</span><b>3 000 F</b></div><div class="menu-preview-item"><span>Jus de bissap</span><b>800 F</b></div><div class="preview-leaf">✳</div></div></div></div>
    <div class="section-title-row"><div><h2>Partir d’un modèle</h2><p>Des formats prêts à personnaliser selon votre activité.</p></div><button class="text-link">Tous les modèles <span>→</span></button></div><div class="template-grid"><button v-for="item in templateOptions" :key="item.title" class="template-card" @click="useTemplate(item.title)"><div class="template-art" :class="item.color"><div class="template-symbol">{{ item.icon }}</div><div class="template-lines"><i></i><i></i><i></i></div><span class="template-art-label">{{ item.title }}</span></div><div class="template-info"><div><strong>{{ item.title }}</strong><small>{{ item.description }}</small></div><span class="template-category">{{ item.category }}</span></div></button></div>
    <div class="section-title-row library-heading"><div><h2>Votre bibliothèque</h2><p>{{ creatives.length }} contenus enregistrés</p></div><div class="search-box compact">⌕ <input placeholder="Rechercher…"></div></div><div class="library-grid"><article v-for="creative in creatives" :key="creative.id" class="library-card"><div class="library-art" :class="creative.color"><template v-if="creative.assetUrl"><img v-if="isImageCreative(creative)" class="library-media" :src="creative.assetUrl" :alt="creative.title"><video v-else class="library-media" :src="creative.assetUrl" controls muted preload="metadata"></video></template><template v-else><span class="library-art-mark">✦</span><strong>{{ creative.title }}</strong><small>ADMANAGER · {{ creative.type.toUpperCase() }}</small></template></div><div class="library-meta"><div><strong>{{ creative.title }}</strong><small>{{ creative.type }} · Modifié {{ creative.updatedAt }}</small></div><button class="more-button">•••</button></div></article></div>
  </div>
</template>

<style>
.studio-actions{display:flex;align-items:center;gap:8px}.upload-button{position:relative;overflow:hidden}.upload-button input{position:absolute;inset:0;opacity:0;width:100%;cursor:pointer}.upload-button.disabled{opacity:.55;cursor:not-allowed}.upload-feedback{font-size:10px;color:#6558e8;margin:-14px 0 18px}.upload-feedback.error{color:#bd5f4c}.upload-feedback.upload-hint{color:#737b89;margin-top:-14px}.library-media{width:100%;height:100%;object-fit:contain;background:#17151d}.library-art:has(.library-media){padding:0}.library-art video{object-fit:contain}@media(max-width:700px){.studio-actions{width:100%;flex-wrap:wrap}.studio-actions .button{flex:1}}
</style>
