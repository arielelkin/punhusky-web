import {createRoot} from 'react-dom/client'
import {Feedback} from './feedback'
import {playRoom} from './room-audio'

let context: AudioContext | undefined
let mix: ReturnType<typeof playRoom> | undefined
function start() {
  if (!window.AudioContext) return
  context ??= new AudioContext()
  void context
    .resume()
    .then(() => {
      if (!context || mix) return
      mix = playRoom(context, new URL('../audio/', location.href))
      mix.enterFeedback()
    })
    .catch(() => {})
}
function stop() {
  window.removeEventListener('pointerdown', start)
  window.removeEventListener('keydown', start)
  mix?.stop()
  if (context) void context.close()
  context = undefined
}
window.addEventListener('pointerdown', start)
window.addEventListener('keydown', start)
window.addEventListener('pagehide', stop, {once: true})
createRoot(document.getElementById('root')!).render(
  <Feedback onContinue={stop} />,
)
