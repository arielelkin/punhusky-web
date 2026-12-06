declare module 'mespeak' {
  const engine: {
    loadConfig(data: object): void
    loadVoice(data: object): void
    speak(
      text: string,
      options: {
        voice: string
        speed: number
        pitch: number
        amplitude?: number
        rawdata: 'arraybuffer'
      },
    ): ArrayBuffer
  }
  export default engine
}
