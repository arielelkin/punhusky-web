import engine from 'mespeak'
import config from 'mespeak/src/mespeak_config.json'
import german from 'mespeak/voices/de.json'
import english from 'mespeak/voices/en/en.json'
import american from 'mespeak/voices/en/en-us.json'
import mona from './mona.json'
import profiles from './voice-profiles.json'

engine.loadConfig(config)
for (const voice of [english, american, german, mona]) engine.loadVoice(voice)

export function renderVoice(text: string, speaker: keyof typeof profiles, laugh: boolean): ArrayBuffer {
  const profile = profiles[speaker]
  const {voice, variant, pitch, amplitude, wordgap} = profile
  const speed = laugh && 'laughSpeed' in profile ? profile.laughSpeed : profile.speed
  const wave = engine.speak(text, {voice: laugh && speaker === 'teddy' ? profiles.teddy.laughVoice : voice,
    variant, pitch, speed, amplitude, wordgap, rawdata: 'arraybuffer'})
  if (!(wave instanceof ArrayBuffer) || wave.byteLength <= 44) throw new Error('Empty voice track')
  return wave
}
