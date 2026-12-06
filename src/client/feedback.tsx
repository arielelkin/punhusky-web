import {useEffect, type MouseEvent} from 'react'
import {playThankYou} from './thank-you'
import './feedback.css'

export function Feedback({onContinue}: {onContinue?: () => void}) {
  useEffect(() => {
    document.title = 'Please leave us a review · PunHusky Comedy Club'
    const reload = () => location.reload()
    window.addEventListener('popstate', reload)
    return () => window.removeEventListener('popstate', reload)
  }, [])
  function follow(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    onContinue?.()
    history.pushState(null, '', event.currentTarget.href)
    playThankYou()
  }
  return (
    <div className='feedback-screen'>
      <section>
        <h1>Thank you for visiting our comedy club.</h1>
        <p>We’re glad you spent part of your evening with us.</p>
        <p>
          Please leave us a review. Knowing which line made you laugh, or which
          one sent you looking for the exit, helps us put on a better show for
          the next person in your seat.
        </p>
        <nav>
          <a onClick={follow} href='./thank-you/'>
            <span aria-hidden='true'>✍️</span>
            Click here to leave a review
          </a>
          <a onClick={follow} href='./thank-you/'>
            <span aria-hidden='true'>🚶</span>
            Click here to continue with your life
          </a>
        </nav>
      </section>
    </div>
  )
}
