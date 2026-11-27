/** Plays short audio clips (dish-name pronunciations), one at a time across the page. */
let playing: HTMLAudioElement | null = null

/**
 * Plays a clip, stopping the one before.
 * @param url The clip's link (or a local object URL for a new recording).
 * @returns False when the browser couldn't play it.
 */
export async function playClip(url: string): Promise<boolean> {
  try {
    playing?.pause()
    const audio = new Audio(url)
    playing = audio
    await audio.play()
    return true
  } catch {
    return false
  }
}
