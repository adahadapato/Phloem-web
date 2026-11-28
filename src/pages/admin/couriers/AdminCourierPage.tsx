import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { unwrap } from '../../../api/apiError'
import type { CourierRegistrationDetailsDto } from '../../../api/contracts/dtos'
import type { CourierDocumentType } from '../../../api/contracts/enums'
import {
  approveCourierRegistration, getCourierRegistration, rejectCourierRegistration,
} from '../../../api/services/courierService'
import { Button } from '../../../components/ui/Button'
import { CountryFlag } from '../../../components/ui/CountryFlag'
import { dateTimeText, documentStatusText } from '../../../components/ui/labels'
import { StatusBanner } from '../../../components/ui/StatusBanner'
import { useCountry } from '../../../state/CountryContext'
import mod from '../moderation/Moderation.module.css'
import styles from './Couriers.module.css'
import { DocumentPicture, FindingChip, VehicleDetails } from './courierParts'
import { registrationStatusText, vehicleStatusText } from './courierText'

const NOTE_MAX = 500   // CourierRegistration.NoteMaxLength

/**
 * One courier registration (/admin/couriers/:id): the person, their vehicle with the AI photo check, their documents
 * (10-minute links) and everything that needs a careful look. Opening it is recorded in the audit log, so the page
 * doesn't load again when you come back to the tab.
 *
 * Approve: they get the Courier role (their waiting vehicle is approved too). Not approved: say why and tick what
 * they must give again; they see your reason in the app and by email.
 */
export default function AdminCourierPage() {
  const { id = '' } = useParams()
  const details = useQuery({
    queryKey: ['admin', 'couriers', 'registration', id],
    queryFn: async ({ signal }) => unwrap(await getCourierRegistration(id, signal)),
    refetchOnWindowFocus: false,   // each open is audited
  })

  return (
    <>
      <Link to="/admin/couriers" className={styles.back}>‹ All couriers</Link>
      {details.isError && <StatusBanner isError message="We couldn't load this registration (it may be in another country)." />}
      {details.isPending && <p className="muted" aria-busy="true">Loading…</p>}
      {details.data && <Registration r={details.data} />}
    </>
  )
}

function Registration({ r }: { r: CourierRegistrationDetailsDto }) {
  const { countries } = useCountry()
  const country = countries.find((c) => c.country === r.summary.country)
  const waiting = r.summary.status === 'WaitingForStaff'
  const photo = r.documents.find((d) => d.type === 'PassportPhoto')

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <header className={mod.header}>
        <span className={mod.eyebrow}>{registrationStatusText[r.summary.status]}</span>
        <h1>{r.summary.name}</h1>
        <div className={mod.meta}>
          {country && <span><CountryFlag country={country} /> {country.name}</span>}
          {r.summary.submittedAtUtc && <span>sent {dateTimeText(r.summary.submittedAtUtc)}</span>}
          {r.decidedByName && r.summary.decidedAtUtc && (
            <span>decided by {r.decidedByName}, {dateTimeText(r.summary.decidedAtUtc)}</span>
          )}
        </div>
      </header>

      {r.decisionNote && <p className={mod.text}>Note: {r.decisionNote}</p>}

      {r.problems.length > 0 ? (
        <section className={styles.section} aria-label="Needs a careful look">
          <h2>🟠 Needs a careful look</h2>
          <ul className={styles.problems}>{r.problems.map((p) => <li key={p}>{p}</li>)}</ul>
        </section>
      ) : (
        <p className={styles.allGood}>✅ Nothing flagged. Please still compare the photos with the documents.</p>
      )}

      <section className={styles.section} aria-label="The person">
        <h2>The person</h2>
        <div className={styles.photos}>
          {photo && <DocumentPicture url={photo.fileUrl} contentType={photo.contentType} caption="Passport photograph" />}
        </div>
        <dl className={styles.facts}>
          <div><dt>Email</dt><dd>{r.email ?? '–'}</dd></div>
          <div><dt>Phone</dt><dd>{r.phone ?? 'Not given'}</dd></div>
          <div><dt>Date of birth</dt><dd>{r.dateOfBirth ?? 'Not given'}{r.age !== null ? ` (${r.age})` : ''}</dd></div>
        </dl>
      </section>

      <section className={styles.section} aria-label="Vehicle">
        <h2>
          Vehicle{' '}
          <FindingChip finding={r.vehicle?.summary.finding ?? null} text={r.vehicle?.summary.findingText} />
        </h2>
        {r.vehicle ? (
          <>
            <p className="muted" style={{ margin: 0 }}>{vehicleStatusText[r.vehicle.summary.status]}</p>
            <VehicleDetails vehicle={r.vehicle} />
          </>
        ) : <p className="muted">No vehicle details yet.</p>}
      </section>

      <section className={styles.section} aria-label="Documents">
        <h2>Documents</h2>
        {r.documents.filter((d) => d.type !== 'PassportPhoto').length === 0 && <p className="muted">No documents yet.</p>}
        <div className={styles.photos}>
          {r.documents.filter((d) => d.type !== 'PassportPhoto').map((d) => (
            <div key={d.type} style={{ display: 'grid', gap: 6 }}>
              <DocumentPicture url={d.fileUrl} contentType={d.contentType} caption={d.name} />
              <dl className={styles.facts} style={{ gridTemplateColumns: '1fr' }}>
                <div><dt>Number</dt><dd><strong>{d.number ?? '–'}</strong> (compare with the document)</dd></div>
                <div><dt>Status</dt><dd>{documentStatusText[d.status]}{d.rejectionReason ? `: ${d.rejectionReason}` : ''}</dd></div>
                {d.numberAlsoUsedBy && <div><dt>⚠ Same number</dt><dd>Also given by {d.numberAlsoUsedBy.name}</dd></div>}
              </dl>
            </div>
          ))}
        </div>
        <p className="muted" style={{ margin: 0 }}>Links work for 10 minutes. Reload the page for fresh ones.</p>
      </section>

      {waiting && <Decision r={r} />}
    </div>
  )
}

function Decision({ r }: { r: CourierRegistrationDetailsDto }) {
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<'none' | 'reject'>('none')
  const [note, setNote] = useState('')
  const [redo, setRedo] = useState<CourierDocumentType[]>([])
  const [redoVehicle, setRedoVehicle] = useState(false)
  const [busy, setBusy] = useState<'approve' | 'reject' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  const toggle = (type: CourierDocumentType) =>
    setRedo((list) => (list.includes(type) ? list.filter((t) => t !== type) : [...list, type]))

  const decide = async (approve: boolean) => {
    setBusy(approve ? 'approve' : 'reject'); setError(null)
    const result = approve
      ? await approveCourierRegistration(r.summary.id)
      : await rejectCourierRegistration(r.summary.id, note.trim(), redo, redoVehicle)
    setBusy(null)
    if (!result.ok) { setError(result.error.displayMessage); return }
    setDone(approve ? `${r.summary.name} is now an approved courier.` : `${r.summary.name} has been told what to fix.`)
    await queryClient.invalidateQueries({ queryKey: ['admin', 'couriers'] })
  }

  if (done) return <p className={styles.allGood} role="status">✅ {done}</p>

  return (
    <section className={styles.section} aria-label="Decision">
      <h2>Your decision</h2>
      {error && <p className={`${mod.message} ${mod.no}`} role="alert">{error}</p>}
      {mode === 'none' ? (
        <div className={mod.actions}>
          <Button variant="primary" busy={busy === 'approve'} busyText="Approving…" disabled={!!busy || !r.vehicle}
                  onClick={() => void decide(true)}>
            ✓ Approve: make them a courier
          </Button>
          <Button variant="outline" disabled={!!busy} onClick={() => setMode('reject')}>Not approved…</Button>
        </div>
      ) : (
        <div className={mod.reject}>
          <label htmlFor="courier-note"><strong>Why? The person sees this in the app and by email.</strong></label>
          <textarea id="courier-note" rows={3} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. Your NIN slip is blurry. Please take a new photo in good light." />
          <fieldset className={styles.redo}>
            <legend><strong>What must they give again?</strong></legend>
            {r.documents.map((d) => (
              <label key={d.type}>
                <input type="checkbox" checked={redo.includes(d.type)} onChange={() => toggle(d.type)} /> {d.name}
              </label>
            ))}
            {r.vehicle && r.vehicle.summary.status === 'WaitingForStaff' && (
              <label>
                <input type="checkbox" checked={redoVehicle} onChange={() => setRedoVehicle((v) => !v)} /> Vehicle details and photos
              </label>
            )}
          </fieldset>
          <div className={mod.actions}>
            <Button variant="cta" busy={busy === 'reject'} busyText="Saving…" disabled={!note.trim() || !!busy}
                    onClick={() => void decide(false)}>
              Send: not approved yet
            </Button>
            <Button variant="outline" disabled={!!busy} onClick={() => setMode('none')}>Cancel</Button>
          </div>
        </div>
      )}
    </section>
  )
}
