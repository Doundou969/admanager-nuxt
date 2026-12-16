import fs from 'node:fs'

const file = 'pages/player/[token].vue'
let source = fs.readFileSync(file, 'utf8')
const edits = [
  [
    "const creative=computed(()=>playlist.value.length?playlist.value[currentIndex.value%playlist.value.length]:undefined)\n",
    "const creative=computed(()=>playlist.value.length?playlist.value[currentIndex.value%playlist.value.length]:undefined)\nconst videoElement=ref<HTMLVideoElement|null>(null)\n"
  ],
  [
    "function scheduleSlide(){if(slideTimer)clearTimeout(slideTimer);if(!import.meta.client||playlist.value.length<2)return;const seconds=playlist.value[currentIndex.value%playlist.value.length]?.durationSeconds||8;slideTimer=setTimeout(()=>{currentIndex.value=(currentIndex.value+1)%playlist.value.length;scheduleSlide()},seconds*1000)}",
    `function advanceSlide(){
  if(playlist.value.length<2){
    if(creative.value?.assetUrl && creative.value.type==='Vidéo' && videoElement.value){
      videoElement.value.currentTime=0
      void videoElement.value.play().catch(()=>{})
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
}`
  ],
  [
    '<video v-else-if="creative.assetUrl" class="player-media" :src="creative.assetUrl" autoplay muted playsinline></video>',
    '<video v-else-if="creative.assetUrl" ref="videoElement" class="player-media" :src="creative.assetUrl" autoplay muted playsinline preload="auto" @ended="advanceSlide"></video>'
  ]
]
for (const [before, after] of edits) {
  const matches = source.split(before).length - 1
  if (matches !== 1) {
    console.error(`Patch stopped: expected one matching block, found ${matches}. No further edits made.`)
    process.exit(1)
  }
  source = source.replace(before, after)
}
fs.writeFileSync(file, source)
console.log('Video playback fix applied to', file)
