declare module 'mespeak' {
  const engine: {
    loadConfig(config: object): void
    loadVoice(voice: object): void
    speak(text: string, options: {
      voice: string, variant: string, pitch: number, speed: number,
      amplitude: number, wordgap: number, rawdata: 'arraybuffer'
    }): ArrayBuffer | undefined
  }
  export default engine
}
