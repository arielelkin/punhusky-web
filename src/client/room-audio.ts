/** The speech player owns the foreground. This mix contains only the room. */
export function playRoom(context: AudioContext) {
  const controller = new AbortController()
  const timers = new Set<number>()
  const room = context.createGain()
  room.connect(context.destination)

  const path = (name: string) =>
    import.meta.env.BASE_URL + 'audio/' + name + '.mp3'
  function setRoomVolume() {
    room.gain.setTargetAtTime(document.hidden ? 0 : 1, context.currentTime, 0.1)
  }
  setRoomVolume()
  document.addEventListener('visibilitychange', setRoomVolume)

  // Stream the two long recordings so phones don't need to decode them in full.
  const beds = ['dinner-dishes', 'couple-eating'].map((name, index) => {
    const audio = new Audio(path(name))
    audio.loop = true
    const source = context.createMediaElementSource(audio)
    const level = context.createGain()
    level.gain.value = index === 0 ? 0.12 : 0.08
    source.connect(level).connect(room)
    void audio.play().catch(() => {})
    return audio
  })

  async function load(name: string) {
    const response = await fetch(path(name), {signal: controller.signal})
    if (!response.ok) throw Error('Could not load ' + name)
    return context.decodeAudioData(await response.arrayBuffer())
  }
  function schedule(
    buffers: AudioBuffer[],
    volume: number,
    min: number,
    max: number,
  ) {
    if (!buffers.length || controller.signal.aborted) return
    const timer = window.setTimeout(
      () => {
        timers.delete(timer)
        if (!document.hidden && context.state === 'running') {
          const source = context.createBufferSource()
          source.buffer = buffers[Math.floor(Math.random() * buffers.length)]!
          const level = context.createGain()
          level.gain.value = volume
          source.connect(level).connect(room)
          source.onended = () => {
            source.disconnect()
            level.disconnect()
          }
          source.start()
        }
        schedule(buffers, volume, min, max)
      },
      min + Math.random() * (max - min),
    )
    timers.add(timer)
  }
  void load('cough')
    .then(buffer => schedule([buffer], 1, 6000, 12000))
    .catch(() => {})
  void Promise.allSettled(['belch', 'zombie-moan'].map(load)).then(results => {
    const buffers = results.flatMap(r =>
      r.status === 'fulfilled' ? [r.value] : [],
    )
    schedule(buffers, 0.3, 30000, 65000)
  })
  return () => {
    controller.abort()
    document.removeEventListener('visibilitychange', setRoomVolume)
    for (const timer of timers) clearTimeout(timer)
    for (const audio of beds) {
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
    }
    room.disconnect()
  }
}
