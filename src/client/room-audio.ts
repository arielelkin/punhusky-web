/** The speech player owns the foreground. This mix contains only the room. */
export function playRoom(context: AudioContext) {
  const controller = new AbortController()
  let coughTimer = 0
  async function load(name: string) {
    const response = await fetch(
      import.meta.env.BASE_URL + 'audio/' + name + '.mp3',
      {signal: controller.signal},
    )
    if (!response.ok) throw Error('Could not load ' + name)
    return context.decodeAudioData(await response.arrayBuffer())
  }
  function play(buffer: AudioBuffer) {
    const source = context.createBufferSource()
    source.buffer = buffer
    source.connect(context.destination)
    source.onended = () => source.disconnect()
    source.start()
  }
  void load('cough')
    .then(buffer => {
      function schedule() {
        if (controller.signal.aborted) return
        coughTimer = window.setTimeout(
          () => {
            if (
              document.visibilityState === 'visible' &&
              context.state === 'running'
            )
              play(buffer)
            schedule()
          },
          6000 + Math.random() * 6000,
        )
      }
      schedule()
    })
    .catch(() => {})
  return () => {
    controller.abort()
    clearTimeout(coughTimer)
  }
}
