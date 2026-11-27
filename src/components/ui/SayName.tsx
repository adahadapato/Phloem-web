/**
 * 🔊 next to a dish name: plays the recording of the name said properly (recorded by Phloem staff), and shows the
 * written guide ("WAH-chay") when there is one. Renders nothing when there's neither.
 *
 * One clip plays at a time across the page (playClip); a second tap while it plays starts it again.
 */
import { useState } from 'react'
import { playClip } from './playClip'
import styles from './SayName.module.css'

export function SayName({ name, guide, audioUrl, showGuide = true }: {
  /** The dish name (for the button's label). */
  name: string
  guide?: string | null
  audioUrl?: string | null
  /** Show the written guide next to the button. */
  showGuide?: boolean
}) {
  const [failed, setFailed] = useState(false)
  if (!audioUrl && !(showGuide && guide)) return null

  return (
    <span className={styles.say}>
      {audioUrl && (
        <button type="button" className={styles.play} aria-label={`Hear how “${name}” is said`}
                title={failed ? "Couldn't play the recording" : 'Hear how it’s said'}
                onClick={async (e) => {
                  e.preventDefault()
                  e.stopPropagation()   // inside list items that are buttons themselves
                  setFailed(!(await playClip(audioUrl)))
                }}>
          🔊
        </button>
      )}
      {showGuide && guide && <span className={styles.guide}>{guide}</span>}
    </span>
  )
}
