/**
 * Admin → Dish names → a dish's side panel → "How it's said": the recording (record in the browser, or upload a file;
 * listen; remove), the written guide ("WAH-chay") and other spellings, which typed and voice search also match
 * ("whatchy" → Waakye). Same as the app's Admin → Dish names → Pronunciation.
 */
import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import type { AdminDishCatalogDto } from '../../../api/contracts/dtos'
import { removeDishPronunciation, setDishPronunciation, uploadDishPronunciation } from '../../../api/services/adminService'
import { Button } from '../../../components/ui/Button'
import { playClip } from '../../../components/ui/playClip'
import { StatusBanner } from '../../../components/ui/StatusBanner'
import styles from './Pronunciation.module.css'
import { startWavRecording, type WavRecording } from './wavRecorder'

const MAX_SECONDS = 10
const MAX_BYTES = 2 * 1024 * 1024
const MAX_SPELLINGS = 10

type Message = { text: string; isError: boolean } | null

export function PronunciationPanel({ dish }: { dish: AdminDishCatalogDto }) {
  const queryClient = useQueryClient()
  const [guide, setGuide] = useState(dish.pronunciationGuide ?? '')
  const [spellings, setSpellings] = useState((dish.aliases ?? []).join('\n'))
  const [recording, setRecording] = useState<WavRecording | null>(null)
  const [newClip, setNewClip] = useState<File | null>(null)
  const [busy, setBusy] = useState<'text' | 'upload' | 'remove' | null>(null)
  const [message, setMessage] = useState<Message>(null)
  const autoStop = useRef<number | null>(null)
  const newClipUrl = useRef<string | null>(null)

  // Leaving the panel: release the microphone and the preview
  useEffect(() => () => {
    recording?.cancel()
    if (autoStop.current) window.clearTimeout(autoStop.current)
  }, [recording])
  useEffect(() => () => {
    if (newClipUrl.current) URL.revokeObjectURL(newClipUrl.current)
  }, [])

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'dish-names'] })

  const keepClip = (file: File | null) => {
    if (newClipUrl.current) URL.revokeObjectURL(newClipUrl.current)
    newClipUrl.current = file ? URL.createObjectURL(file) : null
    setNewClip(file)
  }

  const stop = async (current: WavRecording) => {
    if (autoStop.current) window.clearTimeout(autoStop.current)
    autoStop.current = null
    setRecording(null)
    const file = await current.stop()
    keepClip(file)
    setMessage(file ? { text: 'Recorded. Listen, then Upload.', isError: false }
                    : { text: 'Nothing was recorded. Please try again.', isError: true })
  }

  const onRecord = async () => {
    if (recording) return stop(recording)
    setMessage(null)
    try {
      const started = await startWavRecording(`${dish.name}.wav`)
      setRecording(started)
      setMessage({ text: 'Recording… say the name once, clearly.', isError: false })
      autoStop.current = window.setTimeout(() => void stop(started), MAX_SECONDS * 1000)
    } catch {
      setMessage({ text: 'The microphone isn’t available. Allow it in the browser, or upload a file instead.', isError: true })
    }
  }

  const onPickFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null
    e.target.value = ''
    if (!file) return
    if (file.size > MAX_BYTES) {
      setMessage({ text: 'The recording is too long. Please keep it under 10 seconds (2 MB).', isError: true })
      return
    }
    keepClip(file)
    setMessage({ text: `“${file.name}” chosen. Listen, then Upload.`, isError: false })
  }

  const onListen = async () => {
    const url = newClipUrl.current ?? dish.pronunciationAudioUrl
    if (url && !(await playClip(url))) setMessage({ text: 'This browser couldn’t play the recording.', isError: true })
  }

  const onUpload = async () => {
    if (!newClip) return
    setBusy('upload'); setMessage(null)
    const result = await uploadDishPronunciation(dish.id, newClip)
    setBusy(null)
    if (!result.ok) return setMessage({ text: result.error.displayMessage, isError: true })
    keepClip(null)
    await refresh()
    setMessage({ text: 'Uploaded. Sellers and buyers can now hear it with 🔊.', isError: false })
  }

  const onRemove = async () => {
    if (!window.confirm(`Remove how “${dish.name}” is said?`)) return
    setBusy('remove'); setMessage(null)
    const result = await removeDishPronunciation(dish.id)
    setBusy(null)
    if (!result.ok) return setMessage({ text: result.error.displayMessage, isError: true })
    await refresh()
    setMessage({ text: 'Recording removed.', isError: false })
  }

  const onSaveText = async (e: FormEvent) => {
    e.preventDefault()
    const list = spellings.split(/[\n,]/).map((s) => s.trim()).filter(Boolean)
    if (list.length > MAX_SPELLINGS) {
      setMessage({ text: `Please give at most ${MAX_SPELLINGS} other spellings.`, isError: true })
      return
    }
    setBusy('text'); setMessage(null)
    const result = await setDishPronunciation(dish.id, guide.trim() || null, list)
    setBusy(null)
    if (!result.ok) return setMessage({ text: result.error.displayMessage, isError: true })
    await refresh()
    setMessage({ text: 'Saved. Search now matches these spellings too.', isError: false })
  }

  const hasSaved = !!dish.pronunciationAudioUrl

  return (
    <section className={styles.panel} aria-labelledby="say-title">
      <h3 id="say-title">How it’s said</h3>
      <StatusBanner message={message?.text} isError={message?.isError} />

      <div className={styles.block}>
        <p className="muted">
          {newClip ? 'New recording ready: listen, then Upload.' : hasSaved ? 'A recording is saved.' : 'No recording yet.'}
          {' '}Say the name once, clearly, in a quiet place (up to {MAX_SECONDS} seconds).
        </p>
        <div className={styles.buttons}>
          <Button small variant={recording ? 'cta' : 'secondary'} onClick={onRecord}>
            <span className={recording ? styles.recDot : undefined} aria-hidden="true" />
            {recording ? 'Stop' : 'Record'}
          </Button>
          <Button small variant="outline" onClick={onListen} disabled={!newClip && !hasSaved}>▶ Listen</Button>
          <label className={styles.fileButton}>
            Upload a file
            <input type="file" accept=".m4a,.mp3,.wav,audio/mp4,audio/mpeg,audio/wav" onChange={onPickFile} />
          </label>
        </div>
        <div className={styles.buttons}>
          {newClip && (
            <Button small busy={busy === 'upload'} busyText="Uploading…" onClick={onUpload}>Upload recording</Button>
          )}
          {hasSaved && !newClip && (
            <Button small variant="plain" busy={busy === 'remove'} busyText="Removing…" onClick={onRemove}>
              Remove recording
            </Button>
          )}
        </div>
        <p className={styles.hint}>m4a, mp3 or wav up to 2 MB (WebM / Ogg aren’t accepted: iPhones can’t play them).</p>
      </div>

      <form className={styles.block} onSubmit={onSaveText}>
        <label className={styles.field}>
          <span>Written guide</span>
          <input value={guide} maxLength={60} placeholder="e.g. WAH-chay" onChange={(e) => setGuide(e.target.value)} />
        </label>
        <label className={styles.field}>
          <span>Other spellings <span className="muted">(one per line, max {MAX_SPELLINGS})</span></span>
          <textarea rows={4} value={spellings} placeholder={'jolof\njellof rice'}
                    onChange={(e) => setSpellings(e.target.value)} />
          <span className={styles.hint}>
            Misspellings and what phones mishear when people search by voice. Search finds the dish from these too.
          </span>
        </label>
        <Button type="submit" small busy={busy === 'text'} busyText="Saving…">Save guide &amp; spellings</Button>
      </form>
    </section>
  )
}
