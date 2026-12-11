import profiles from './voice-profiles.json'

// Remove the full emoji sequence, including flags, skin tones and joined figures.
// Digits, # and * are ordinary text unless they form a keycap.
function spokenText(text: string) {
  const emoji = /[#*0-9]\uFE0F?\u20E3|[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}](?:[\uFE0E\uFE0F\p{Emoji_Modifier}\u{E0020}-\u{E007F}]|\u200D\p{Extended_Pictographic})*/gu
  return text.replace(emoji, ' ').replace(/[ \t]+/g, ' ').trim()
}

let context: AudioContext | undefined
function voiceContext() {
  if (!context || context.state === 'closed') context = new AudioContext()
  return context
}

export function enableSpeechFromTap() {
  try {
    void voiceContext().resume().catch(() => {})
  } catch {
    // The line's recovery prompt handles unavailable audio.
  }
}

export function speakLine(
  text: string,
  speaker: keyof typeof profiles,
  started: () => void,
  ended: () => void,
  unavailable: () => void,
  laugh = false,
) {
  const spoken = spokenText(text)
  if (!spoken) {
    started()
    ended()
    return () => {}
  }
  let active = true
  let source: AudioBufferSourceNode | undefined
  let timer = window.setTimeout(failed, 12000)
  function stop() {
    if (!active) return
    active = false
    clearTimeout(timer)
    window.removeEventListener('pagehide', failed)
    if (source) {
      source.onended = null
      // A source can fail before start() on an interrupted audio session.
      try { source.stop() } catch { /* Already inactive. */ }
      source.disconnect()
    }
  }
  function failed() {
    if (!active) return
    stop()
    unavailable()
  }
  async function play() {
    const audio = voiceContext()
    const [, {renderVoice}] = await Promise.all([audio.resume(), import('./render-voice')])
    if (!active) return
    const buffer = await audio.decodeAudioData(renderVoice(spoken, speaker, laugh))
    if (!active) return
    const rate = speaker === 'exit' ? profiles.exit.playbackRate : 1
    source = audio.createBufferSource()
    source.buffer = buffer
    source.playbackRate.value = rate
    source.connect(audio.destination)
    source.onended = () => {
      stop()
      ended()
    }
    source.start()
    clearTimeout(timer)
    timer = window.setTimeout(failed, 5000 + buffer.duration * 1000 / rate)
    started()
  }
  window.addEventListener('pagehide', failed)
  void play().catch(failed)
  return stop
}
