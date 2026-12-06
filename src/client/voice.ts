import engine from 'mespeak'
import config from 'mespeak/src/mespeak_config.json'
import english from 'mespeak/voices/en/en.json'
import american from 'mespeak/voices/en/en-us.json'
import german from 'mespeak/voices/de.json'

// Read English spelling with an Italian-influenced vowel inventory and a tapped R.
const mona = {
  voice_id: 'en/mona',
  voice_encoding: 'text',
  voice: `name Mona
language en
gender female
pitch 135 205
intonation 2
replace 0 eI e
replace 0 @U o
replace 0 I i
replace 0 r r*
replace 0 T t
replace 0 D d
`,
}

engine.loadConfig(config)
for (const voice of [english, american, mona, german]) engine.loadVoice(voice)

export function renderLine(text: string, actor: number, laughing: boolean) {
  const voice = [english, mona, laughing ? german : american][actor]!
  const wave = engine.speak(text, {
    voice: voice.voice_id,
    pitch: [28, 55, 18][actor]!,
    speed: [148, 144, 142][actor]!,
    rawdata: 'arraybuffer',
  })
  if (!wave || wave.byteLength <= 44) throw Error('Empty voice track')
  const url = URL.createObjectURL(new Blob([wave], {type: 'audio/wav'}))
  // meSpeak writes mono 16-bit PCM after a standard 44-byte WAV header.
  const envelope: number[] = []
  if (laughing) {
    const samples = new Int16Array(wave, 44)
    const stride = Math.round(new DataView(wave).getUint32(24, true) / 50)
    for (let start = 0; start < samples.length; start += stride) {
      let energy = 0
      const end = Math.min(start + stride, samples.length)
      for (let i = start; i < end; i++) energy += (samples[i]! / 32768) ** 2
      envelope.push(Math.min(1, Math.sqrt(energy / (end - start)) * 5))
    }
  }
  return {url, envelope}
}
