import {useEffect, useRef, useState, type CSSProperties} from 'react'
import {createRoot} from 'react-dom/client'
import type {Joke} from '../shared/jokes'
import {fetchJokes} from './fetch-jokes'
import {drawJoke} from './joke-deck'
import {Feedback} from './feedback'
import {playRoom} from './room-audio'
import './stage.css'

const cast = [
  {key: 'husky', name: 'PunHusky', laugh: 'Huehuehuehue.'},
  {key: 'mona', name: 'Mona Lisa', laugh: 'Ha. Ha. Ha.'},
  {key: 'teddy', name: 'Teddy Roosevelt', laugh: 'Hahahahahaha.'},
]
function AudienceMember({row, i}: {row: number; i: number}) {
  const [watching, setWatching] = useState(false)
  useEffect(() => {
    if (!watching) return
    const timer = window.setTimeout(() => setWatching(false), 6400)
    return () => clearTimeout(timer)
  }, [watching])
  return (
    <button
      type='button'
      aria-label={'Audience member ' + (i + 1) + ', row ' + (row + 1)}
      aria-pressed={watching}
      onClick={() => setWatching(value => !value)}
      className={
        'person hair' +
        ((i + row * 2) % 5) +
        ' ' +
        ((i * 3 + row) % 7 === 2 ? 'still' : 'swaying')
      }
      style={
        {
          '--rise': ((i * 37 + row * 17) % 25) + '%',
          '--tilt': (((i * 7) % 11) - 5) * 0.5 + 'deg',
          '--tempo':
            (1.8 + ((i * 17 + row * 7) % 65) / 10) *
              ((i + row) % 4 === 1 ? 1 : 2.4) +
            's',
          '--delay': -i * 0.73 - row * 0.45 + 's',
        } as CSSProperties
      }
    >
      <i aria-hidden='true'>
        <span className='stare'>
          <span />
        </span>
      </i>
      <b aria-hidden='true' />
    </button>
  )
}
function Audience() {
  return (
    <div className='audience' role='group' aria-label='Comedy club audience'>
      {[17, 13, 9].map((count, row) => (
        <div className={'row row' + row} key={row}>
          {Array.from({length: count}, (_, i) => (
            <AudienceMember key={i} row={row} i={i} />
          ))}
        </div>
      ))}
    </div>
  )
}

const endOfSet = 3
const audioCheck = -4
const usherExit = -3
const dimLights = -2
const usherWalkMs = 1400
const dimMs = 1250
const crossingMs = 2200
const poses = ['asks', 'tells', 'laughs'] as const
const portraits = cast.map(comic =>
  poses.map(pose => {
    const base = import.meta.env.BASE_URL + 'cast/'
    return {
      src: base + comic.key + '_' + pose + '.webp',
      mask:
        comic.key === 'mona'
          ? undefined
          : new URL(
              base + 'masks/' + comic.key + '_' + pose + '.svg',
              document.baseURI,
            ).href,
    }
  }),
)

function Performer({
  actor,
  phase,
  motion,
}: {
  actor: number
  phase: number
  motion: string
}) {
  const pose = poses[Math.max(phase, 0)]!
  return (
    <div
      className={`performer ${cast[actor]!.key} ${motion} pose-${pose}`}
      aria-hidden={motion !== 'standing'}
    >
      <div className='steps'>
        {portraits[actor]!.map(({src, mask}, i) => (
          <img
            key={src}
            src={src}
            alt={cast[actor]!.name}
            className={poses[i]}
            hidden={pose !== poses[i]}
            style={
              mask
                ? ({'--silhouette': `url("${mask}")`} as CSSProperties)
                : undefined
            }
          />
        ))}
      </div>
    </div>
  )
}

function Club() {
  const deck = useRef<Joke[]>([])
  const feed = useRef<Promise<Joke[] | null> | null>(null)
  const controller = useRef<AbortController | null>(null)
  const [feedError, setFeedError] = useState(false)
  function requestSet() {
    controller.current?.abort()
    const request = new AbortController()
    controller.current = request
    const timer = window.setTimeout(() => request.abort(), 15000)
    feed.current = fetchJokes(request.signal)
      .catch(() => null)
      .finally(() => clearTimeout(timer))
  }
  const [show, setShow] = useState({
    joke: undefined as Joke | undefined,
    actor: 0,
    phase: audioCheck,
    previous: -1,
  })
  const [captionedShow, setCaptionedShow] = useState<typeof show | null>(null)
  const [exit, setExit] = useState<
    'seated' | 'speaking' | 'walking' | 'feedback'
  >('seated')
  const departing = exit !== 'seated'
  const mix = useRef<ReturnType<typeof playRoom> | null>(null)
  const exitAudio = useRef<HTMLAudioElement>(null)
  const exitRequested = useRef(false)
  const masks = useRef<HTMLImageElement[]>([])
  const [prompt, setPrompt] = useState('')
  const retry = useRef<() => void>(() => {})
  const roomContext = useRef<AudioContext | null>(null)
  const stage = useRef<HTMLElement>(null)
  const player = useRef<HTMLAudioElement>(null)
  useEffect(() => {
    const room = stage.current!
    const touchOnly = matchMedia('(pointer: coarse)')
    let zoom = 1
    function onWheel(event: WheelEvent) {
      if (
        touchOnly.matches ||
        event.ctrlKey ||
        event.metaKey ||
        !event.deltaY ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
      )
        return
      event.preventDefault()
      const unit =
        event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? room.clientHeight
            : 1
      zoom = Math.min(
        1.7,
        Math.max(1, zoom * Math.exp(-event.deltaY * unit * 0.0012)),
      )
      room.style.setProperty('--camera-zoom', String(zoom))
    }
    function reset() {
      zoom = 1
      room.style.removeProperty('--camera-zoom')
    }
    room.addEventListener('wheel', onWheel, {passive: false})
    touchOnly.addEventListener('change', reset)
    return () => {
      room.removeEventListener('wheel', onWheel)
      touchOnly.removeEventListener('change', reset)
    }
  }, [])
  const {joke, actor, phase} = show
  const roomOpen = phase !== audioCheck
  useEffect(() => {
    const context = roomContext.current
    if (!roomOpen || !context) return
    mix.current = playRoom(context)
    return () => {
      mix.current?.stop()
      mix.current = null
      if (context.state !== 'closed') void context.close()
      roomContext.current = null
    }
  }, [roomOpen])
  useEffect(
    () => () => {
      const context = roomContext.current
      if (context && context.state !== 'closed') void context.close()
    },
    [],
  )
  const comic = cast[actor]!
  const line = [joke?.setup, joke?.punchline, comic.laugh][phase]!
  useEffect(() => {
    masks.current = portraits.flat().flatMap(({mask}) => {
      if (!mask) return []
      const image = new Image()
      image.src = mask
      return [image]
    })
    requestSet()
    return () => controller.current?.abort()
  }, [])
  useEffect(() => {
    if (departing || phase === endOfSet) return
    if (phase === audioCheck) {
      const audio = player.current!
      let active = true
      const quiet = () => audio.muted || audio.volume === 0
      function check() {
        if (quiet()) {
          audio.pause()
          setPrompt('Click here to enable sound to hear the comedians.')
          return
        }
        audio
          .play()
          .then(() => {
            if (!active || quiet()) return
            if (window.AudioContext) {
              roomContext.current ??= new AudioContext()
              void roomContext.current.resume().catch(() => {})
            }
            setPrompt('')
          })
          .catch(error => {
            if (active && error.name !== 'AbortError')
              setPrompt(
                error.name === 'NotAllowedError'
                  ? 'Click here to enable sound to hear the comedians.'
                  : 'Psst… tap to retry sound.',
              )
          })
      }
      retry.current = () => {
        if (audio.error) audio.load()
        audio.muted = false
        if (!audio.volume) audio.volume = 1
        check()
      }
      audio.src = import.meta.env.BASE_URL + 'house-chime.wav'
      audio.onvolumechange = check
      audio.onended = () => {
        if (active && !quiet()) {
          setPrompt('')
          setShow({...show, phase: usherExit})
        }
      }
      check()
      return () => {
        active = false
        audio.onended = null
        audio.onvolumechange = null
        audio.pause()
      }
    }
    if (phase === usherExit || phase === dimLights) {
      if (phase === usherExit) {
        const audio = player.current!
        audio.src = import.meta.env.BASE_URL + 'audio/applause.mp3'
        void audio.play().catch(() => {})
      }
      let active = true
      async function enter() {
        if (phase === dimLights) {
          const images =
            stage.current!.querySelectorAll<HTMLImageElement>('.performer img')
          try {
            await Promise.all(
              [...Array.from(images), ...masks.current].map(image =>
                image.decode(),
              ),
            )
          } catch {
            if (active) {
              setPrompt('Tap to reload the stage.')
              retry.current = () => location.reload()
            }
            return
          }
        }
        if (active)
          setShow({...show, phase: phase === usherExit ? dimLights : -1})
      }
      const timer = window.setTimeout(
        enter,
        phase === usherExit ? usherWalkMs : dimMs,
      )
      return () => {
        active = false
        clearTimeout(timer)
      }
    }
    if (phase === -1) {
      let active = true
      const timer = window.setTimeout(async () => {
        let next = drawJoke(deck.current)
        if (!next) {
          if (!feed.current) requestSet()
          const pool = await feed.current
          if (!active) return
          feed.current = null
          setFeedError(!pool)
          deck.current = pool ?? []
          next = drawJoke(deck.current)
        }
        setShow({...show, joke: next ?? show.joke, phase: next ? 0 : endOfSet})
      }, crossingMs + 350)
      return () => {
        active = false
        clearTimeout(timer)
      }
    }
    const audio = player.current!
    let active = true
    let url = ''
    let timer: number
    let frame = 0
    let envelope: number[] = []
    let lean = 0
    let lastMotionTime = 0
    function bend() {
      const current = envelope[Math.floor(audio.currentTime * 50)] ?? 0
      const elapsed = Math.max(0, audio.currentTime - lastMotionTime)
      lastMotionTime = audio.currentTime
      lean += (current - lean) * (1 - Math.exp(-elapsed / 0.16))
      stage.current?.style.setProperty('--lean', String(lean))
      if (actor === 0 && phase === 2) {
        const angle =
          2.8 * Math.sin((audio.currentTime * 2 * Math.PI) / 0.7) * lean
        stage.current?.style.setProperty('--laugh-turn', angle + 'deg')
      }
      if (!audio.ended && active) frame = requestAnimationFrame(bend)
    }
    function advance() {
      if (phase < 2) setShow({...show, phase: phase + 1})
      else {
        setShow({
          ...show,
          actor: (actor + 1) % cast.length,
          phase: -1,
          previous: actor,
        })
      }
    }
    function play() {
      audio
        .play()
        .then(() => {
          if (active) setPrompt('')
        })
        .catch(error => {
          if (active)
            setPrompt(
              error.name === 'NotAllowedError'
                ? 'Click here to enable sound to hear the comedians.'
                : 'Psst… tap to retry sound.',
            )
        })
    }
    async function prepare() {
      try {
        const image = stage.current!.querySelector<HTMLImageElement>(
          '.standing img:not([hidden])',
        )!
        const [{renderLine}] = await Promise.all([
          import('./voice'),
          image.decode(),
        ])
        await new Promise<void>(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        )

        if (!active) return
        const track = renderLine(line, actor, phase === 2)
        url = track.url
        envelope = track.envelope
        audio.src = url
        retry.current = play
        play()
      } catch {
        if (active) {
          retry.current = prepare
          setPrompt('Psst… tap to retry sound.')
        }
      }
    }
    audio.onplaying = () => {
      if (!active || !url || audio.currentSrc !== url) return
      setCaptionedShow(show)
      if (
        envelope.length &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        cancelAnimationFrame(frame)
        bend()
      }
    }
    audio.onended = () => {
      cancelAnimationFrame(frame)
      stage.current?.style.removeProperty('--lean')
      stage.current?.style.removeProperty('--laugh-turn')
      timer = window.setTimeout(advance, [680, 380, 1650][phase])
    }
    audio.onerror = () => {
      if (active) setPrompt('Psst… tap to retry sound.')
    }
    void prepare()
    return () => {
      active = false
      clearTimeout(timer)
      cancelAnimationFrame(frame)
      stage.current?.style.removeProperty('--lean')
      stage.current?.style.removeProperty('--laugh-turn')
      audio.onplaying = null
      audio.onended = null
      audio.onerror = null
      audio.pause()
      if (url) URL.revokeObjectURL(url)
    }
  }, [show, actor, joke, line, phase, departing])
  useEffect(() => {
    const audio = exitAudio.current!
    const worker = new Worker(
      new URL('./exit-voice.worker.ts', import.meta.url),
      {type: 'module'},
    )
    let url = ''
    audio.preservesPitch = false
    audio.defaultPlaybackRate = 0.76
    audio.playbackRate = audio.defaultPlaybackRate
    worker.onmessage = ({data}) => {
      url = URL.createObjectURL(new Blob([data], {type: 'audio/wav'}))
      audio.src = url
      if (exitRequested.current)
        void audio.play().catch(() => setExit('walking'))
      worker.terminate()
    }
    worker.onerror = () => {
      audio.dataset.unavailable = 'true'
      if (exitRequested.current) setExit('walking')
    }
    worker.postMessage(null)
    return () => {
      worker.terminate()
      audio.pause()
      audio.oncanplay = audio.onerror = null
      if (url) URL.revokeObjectURL(url)
    }
  }, [])

  function leave() {
    if (departing) return
    const audio = exitAudio.current!
    exitRequested.current = true
    player.current?.pause()
    setExit('speaking')
    const walk = () => setExit('walking')
    audio.onended = audio.onerror = walk
    if (audio.src) void audio.play().catch(walk)
    else if (audio.dataset.unavailable) walk()
  }
  useEffect(() => {
    if (exit !== 'walking') return
    const timer = window.setTimeout(() => {
      mix.current?.enterFeedback()
      setExit('feedback')
    }, 2000)
    return () => clearTimeout(timer)
  }, [exit])
  return (
    <main
      ref={stage}
      className={
        'stage phase' +
        phase +
        (exit === 'walking'
          ? ' departing'
          : exit === 'feedback'
            ? ' in-feedback'
            : '')
      }
      style={
        {
          '--crossing': crossingMs + 'ms',
          '--walk': usherWalkMs + 'ms',
          '--dim': dimMs + 'ms',
        } as CSSProperties
      }
    >
      <div className='camera'>
        <div className='backstage'>
          <h1 className='sign'>
            PunHusky <span>Comedy Club</span>
          </h1>
          {cast.map((comic, i) => {
            const onstage = i === actor && phase >= -1 && phase < endOfSet
            const exiting = phase === -1 && i === show.previous
            return (
              <Performer
                key={comic.key}
                actor={i}
                phase={exiting ? 2 : onstage ? phase : 0}
                motion={
                  exiting
                    ? 'leaving'
                    : onstage
                      ? phase === -1
                        ? 'entering'
                        : 'standing'
                      : 'offstage'
                }
              />
            )
          })}
        </div>
        <Audience />
      </div>
      <div
        className={'house-light' + (phase <= usherExit ? ' bright' : '')}
        aria-hidden='true'
      />
      {(phase === audioCheck || phase === usherExit || prompt) && (
        <div
          className={'usher-position' + (phase === usherExit ? ' walking' : '')}
        >
          <div className='attendant' aria-hidden='true'>
            <span>🤫</span>
            <i />
            <b />
          </div>
          {prompt && (
            <button className='usher' onClick={() => retry.current()}>
              {prompt}
              <small>Check your device volume, too.</small>
            </button>
          )}
        </div>
      )}
      <section className='subtitles' aria-live='polite'>
        {phase === endOfSet ? (
          <>
            <p>
              {feedError
                ? 'The joke feed is unavailable.'
                : 'No unheard jokes in this batch.'}
            </p>
            <button
              onClick={() => {
                requestSet()
                setShow({...show, phase: -1})
              }}
            >
              Fetch another set
            </button>
          </>
        ) : (
          !departing && captionedShow === show && <p key={line}>{line}</p>
        )}
      </section>
      {(show.previous >= 0 || phase === endOfSet) && !departing && (
        <button className='leave' onClick={leave}>
          Stand up and leave
        </button>
      )}
      {(exit === 'walking' || exit === 'feedback') && (
        <div className={'club-feedback ' + exit} inert={exit === 'walking'}>
          <Feedback
            onContinue={() => {
              mix.current?.stop()
              mix.current = null
              if (roomContext.current) void roomContext.current.close()
              roomContext.current = null
            }}
          />
        </div>
      )}
      <audio ref={exitAudio} preload='auto' />
      <audio ref={player} preload='auto' />
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<Club />)
