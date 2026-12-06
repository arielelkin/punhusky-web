// Each departure gets a fresh synthesizer, independent of the performer onstage.
import engine from 'mespeak'
import config from 'mespeak/src/mespeak_config.json'
import english from 'mespeak/voices/en/en-us.json'
self.onmessage = () => {
  engine.loadConfig(config)
  engine.loadVoice(english)
  const wave = engine.speak('Fuck this.', {
    voice: english.voice_id,
    pitch: 35,
    amplitude: 140,
    speed: 122,
    rawdata: 'arraybuffer',
  })
  self.postMessage(wave, {transfer: [wave]})
}
