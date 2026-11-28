import { useState } from 'react'
import type { DoorCheckDto } from '../../api/contracts/dtos'
import type { CourierConcernKind } from '../../api/contracts/enums'
import { raiseCourierConcern } from '../../api/services/deliveryService'
import { fileUrl } from '../../api/config'
import { Button } from '../ui/Button'
import styles from './DoorCheck.module.css'

/**
 * Door safety (customer or parcel sender, while it's on its way): who is coming (photo, first name, vehicle and
 * plate), the door word to ask for BEFORE opening, the handover PIN to give only when taking it, and
 * "This isn't my courier", which alerts Phloem staff at once.
 */
export function DoorCheckCard({ check, kind, reference }: {
  check: DoorCheckDto | null | undefined
  kind: CourierConcernKind
  reference: string
}) {
  const [asking, setAsking] = useState(false)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [answer, setAnswer] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  if (!check) return null

  const c = check.courier
  const vehicle = c ? [c.colour, c.mobilityName?.toLowerCase(), c.make && `(${c.make})`].filter(Boolean).join(' ') : ''
  const isParcel = kind === 'Parcel'

  const raise = async () => {
    setBusy(true); setError(null)
    const result = await raiseCourierConcern(kind, reference, note)
    setBusy(false)
    if (!result.ok) { setError(result.error.displayMessage); return }
    setAnswer(result.value.message)
  }

  return (
    <section className={styles.card} aria-labelledby="door-title">
      <h2 id="door-title" className={styles.title}>🛡️ Before you open the door</h2>
      {isParcel && (
        <p className={styles.small}>Share the door word and PIN with the person receiving the parcel.</p>
      )}

      {c && (
        <div className={styles.courier}>
          {c.photoUrl
            ? <img src={fileUrl(c.photoUrl)} alt={`${c.firstName}, your courier`} className={styles.photo} />
            : <span className={styles.noPhoto} aria-hidden="true">🛵</span>}
          <div>
            <p className={styles.name}>{c.firstName} is bringing it</p>
            {vehicle && <p className={styles.small}>{vehicle}</p>}
            {c.registrationNumber && <p className={styles.plate}>{c.registrationNumber}</p>}
          </div>
        </div>
      )}

      <ol className={styles.steps}>
        <li>Check the person looks like the photo{c?.registrationNumber ? ' and the number plate matches' : ''}.</li>
        <li>Ask them for the door word. It must be <strong className={styles.word}>{check.doorWord}</strong>.</li>
        <li>When you take it, give them your PIN: <strong className={styles.pin}>{check.handoverPin}</strong></li>
      </ol>

      {answer ? (
        <p className={styles.alerted} role="alert">{answer}</p>
      ) : !asking ? (
        <Button variant="outline" onClick={() => setAsking(true)}>⚠ This isn't my courier</Button>
      ) : (
        <div className={styles.ask}>
          <p className={styles.danger}>
            <strong>Don't open the door.</strong> If you feel in danger, call {check.emergencyNumber} now.
          </p>
          <label className={styles.field}>
            What doesn't match? (optional)
            <input value={note} maxLength={500} onChange={(e) => setNote(e.target.value)}
                   placeholder="e.g. Different person, wrong door word" />
          </label>
          {error && <p className={styles.danger} role="alert">{error}</p>}
          <div className={styles.buttons}>
            <Button variant="cta" busy={busy} busyText="Alerting…" onClick={() => void raise()}>Alert Phloem now</Button>
            <Button variant="outline" disabled={busy} onClick={() => setAsking(false)}>It's fine</Button>
          </div>
        </div>
      )}
    </section>
  )
}
