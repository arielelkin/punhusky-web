export function playThankYou() {
  const video = document.createElement('video')
  video.autoplay = true
  video.playsInline = true
  video.disablePictureInPicture = true
  video.src = 'https://cdn.mtdv.me/video/skibidi.mp4'
  video.setAttribute('aria-label', 'Thank you')
  video.style.cssText =
    'position:fixed;inset:0;display:block;width:100%;height:100%;height:100dvh;object-fit:contain;background:#120d14'
  document.title = 'Thank you · PunHusky Comedy Club'
  document.body.replaceChildren(video)
  void video
    .play()
    .catch(async (error: DOMException) => {
      if (error.name !== 'NotAllowedError') return
      video.muted = true
      await video.play()
      video.addEventListener(
        'click',
        () => {
          video.muted = false
        },
        {once: true},
      )
    })
    .catch(() => {})
}
