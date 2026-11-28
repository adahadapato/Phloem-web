/**
 * Pieces shared by the Admin → Couriers pages: the AI finding chip, a photo (or PDF link), and the vehicle card with
 * the AI comparison.
 */
import type { CourierVehicleDetailsDto } from '../../../api/contracts/dtos'
import type { VehicleAiFinding } from '../../../api/contracts/enums'
import mod from '../moderation/Moderation.module.css'
import styles from './Couriers.module.css'

/** The AI vehicle check's finding as a coloured chip (advice for staff, never a decision). */
export function FindingChip({ finding, text }: { finding: VehicleAiFinding | null; text?: string | null }) {
  if (!finding) return <span className={`${mod.pill} ${mod.none}`}>No vehicle yet</span>
  const tone = finding === 'LooksRight' ? mod.ok : finding === 'NeedsLook' ? mod.look : mod.none
  const icon = finding === 'LooksRight' ? '✅' : finding === 'NeedsLook' ? '🟠' : '⚪'
  return <span className={`${mod.pill} ${tone}`}>{icon} {text ?? finding}</span>
}

/** A private photo (short-lived link) or a PDF to open. */
export function DocumentPicture({ url, contentType, caption }: { url: string | null; contentType?: string; caption: string }) {
  if (!url) return null
  return (
    <figure className={styles.photo}>
      {contentType === 'application/pdf' ? (
        <a className={styles.pdf} href={url} target="_blank" rel="noreferrer">📄 Open the PDF</a>
      ) : (
        <a href={url} target="_blank" rel="noreferrer" title="Open full size">
          <img src={url} alt={caption} loading="lazy" />
        </a>
      )}
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

const yesNo = (value: boolean | null, yes: string, no: string, unknown = '–') =>
  value === null ? unknown : value ? `✅ ${yes}` : `❌ ${no}`

/** The vehicle: photos, what the courier typed vs what the AI saw, and anything that didn't fit. */
export function VehicleDetails({ vehicle }: { vehicle: CourierVehicleDetailsDto }) {
  const v = vehicle
  return (
    <>
      <div className={styles.photos}>
        <DocumentPicture url={v.frontPhotoUrl} caption="Front (number plate)" />
        <DocumentPicture url={v.sidePhotoUrl} caption="Side" />
      </div>
      {v.summary.mobility === 'OnFoot' ? (
        <p className="muted">On foot: no vehicle to check.</p>
      ) : (
        <table className={styles.compare}>
          <thead>
            <tr><th scope="col"></th><th scope="col">The courier says</th><th scope="col">The AI sees</th><th scope="col">Fits?</th></tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Vehicle</th>
              <td>{v.summary.mobilityName}{v.colour ? `, ${v.colour}` : ''}{v.make ? ` (${v.make})` : ''}</td>
              <td>{v.aiVehicleType ?? '–'}</td>
              <td>{yesNo(v.typeMatches, 'Yes', 'No')}</td>
            </tr>
            <tr>
              <th scope="row">Number plate</th>
              <td>{v.summary.registrationNumber ?? '–'}</td>
              <td>{v.aiPlateText || (v.plateMatches === false ? "Couldn't read it" : '–')}</td>
              <td>{yesNo(v.plateMatches, 'Yes', 'No', 'No plate')}</td>
            </tr>
            <tr>
              <th scope="row">Real photo</th>
              <td>Live camera</td>
              <td>{yesNo(v.looksLikeRealPhoto, 'Looks real', 'Maybe a screen / printout')}</td>
              <td>{yesNo(v.looksLikeRealPhoto, 'Yes', 'No')}</td>
            </tr>
          </tbody>
        </table>
      )}
      {v.aiReason && <p className="muted" style={{ margin: 0 }}>AI: {v.aiReason}</p>}
      {v.problems.length > 0 ? (
        <ul className={styles.problems}>{v.problems.map((p) => <li key={p}>{p}</li>)}</ul>
      ) : v.summary.finding === 'LooksRight' ? (
        <p className={styles.allGood}>✅ Everything fits. Please still look at the photos before deciding.</p>
      ) : null}
    </>
  )
}
