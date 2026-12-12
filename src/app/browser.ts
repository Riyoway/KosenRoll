import { useEffect, useState } from 'react'

export function useReduced() {
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setReduced(mq.matches)
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  return reduced
}

// Keep copy and select-all inside editable controls if the UI later gains text inputs.
export function usePreventCopy() {
  useEffect(() => {
    const editable = () =>
      document.activeElement?.matches('input:not([type=radio]),textarea,[contenteditable=true]')
    const stop = (event: ClipboardEvent) => {
      if (!editable()) event.preventDefault()
    }
    const shortcuts = (event: KeyboardEvent) => {
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        ['a', 'c', 'x'].includes(event.key.toLowerCase()) &&
        !editable()
      )
        event.preventDefault()
    }
    document.addEventListener('copy', stop)
    document.addEventListener('cut', stop)
    document.addEventListener('keydown', shortcuts)
    return () => {
      document.removeEventListener('copy', stop)
      document.removeEventListener('cut', stop)
      document.removeEventListener('keydown', shortcuts)
    }
  }, [])
}

export function useSourceKey(url: string | undefined) {
  useEffect(() => {
    if (!url) return
    let timer: number | undefined
    let held = false
    const cancel = () => {
      clearTimeout(timer)
      held = false
    }
    const up = (e: KeyboardEvent) => {
      if (e.code === 'KeyC') cancel()
    }
    const ignored = () =>
      document.activeElement?.matches('input,textarea,select,[contenteditable]') ||
      document.querySelector('dialog[open]')
    function down(e: KeyboardEvent) {
      if (
        e.code !== 'KeyC' ||
        e.altKey ||
        e.shiftKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.isComposing ||
        ignored()
      ) {
        cancel()
        return
      }
      if (e.repeat || held) return
      held = true
      timer = window.setTimeout(() => {
        if (!url || ignored() || !held || document.hidden) return
        const link = document.createElement('a')
        link.href = url
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
        link.click()
      }, 1000)
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', cancel)
    return () => {
      cancel()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', cancel)
    }
  }, [url])
}
