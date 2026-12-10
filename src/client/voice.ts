const profiles = {
  husky: {lang: 'en-GB', pitch: 0.9, rate: 1.04},
  mona: {lang: 'it-IT', pitch: 1.1, rate: 0.94},
  teddy: {lang: 'en-US', pitch: 0.78, rate: 0.97},
  exit: {lang: 'en-US', pitch: 0.7, rate: 0.8},
}

export function makeLine(text: string, speaker: keyof typeof profiles) {
  const {lang, pitch, rate} = profiles[speaker]
  const voices = window.speechSynthesis.getVoices()
  const language = (voice: SpeechSynthesisVoice) =>
    voice.lang.toLowerCase().replaceAll('_', '-')
  const voice =
    voices.find(v => language(v) === lang.toLowerCase()) ??
    voices.find(v => language(v).split('-')[0] === lang.slice(0, 2)) ??
    voices.find(v => language(v).split('-')[0] === 'en')
  const line = new SpeechSynthesisUtterance(text)
  line.lang = voice?.lang ?? (lang === 'it-IT' ? 'en-US' : lang)
  if (voice) line.voice = voice
  line.pitch = pitch
  line.rate = rate
  return line
}
