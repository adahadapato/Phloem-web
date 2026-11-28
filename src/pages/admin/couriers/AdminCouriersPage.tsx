import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { unwrap } from '../../../api/apiError'
import type { CourierRegistrationStatus } from '../../../api/contracts/enums'
import type { CourierConcernDto } from '../../../api/contracts/dtos'
import {
  closeCourierConcern, getCourierConcernCount, getCourierConcerns, getCourierRegistrations, getCourierVehicles,
} from '../../../api/services/courierService'
import { Button } from '../../../components/ui/Button'
import { CountryFlag } from '../../../components/ui/CountryFlag'
import { dateTimeText } from '../../../components/ui/labels'
import { Pager } from '../../../components/ui/Pager'
import { StatusBanner } from '../../../components/ui/StatusBanner'
import { useCountry } from '../../../state/CountryContext'
import adminStyles from '../Admin.module.css'
import mod from '../moderation/Moderation.module.css'
import styles from './Couriers.module.css'
import { FindingChip } from './courierParts'
import { registrationStatusText } from './courierText'

const PAGE_SIZE = 20

type Tab = { key: string; label: string; status?: CourierRegistrationStatus; vehicles?: true; alerts?: 'open' | 'closed' }

const TABS: Tab[] = [
  { key: 'waiting', label: 'Waiting', status: 'WaitingForStaff' },
  { key: 'alerts', label: '⚠ Alerts', alerts: 'open' },
  { key: 'vehicles', label: 'Vehicle changes', vehicles: true },
  { key: 'approved', label: 'Approved', status: 'Approved' },
  { key: 'rejected', label: 'Not approved', status: 'Rejected' },
  { key: 'draft', label: 'Not sent yet', status: 'Draft' },
  { key: 'alerts-closed', label: 'Alerts dealt with', alerts: 'closed' },
]

/**
 * Admin → Couriers (/admin/couriers, permission couriers.manage, your countries).
 *
 * <b>Registrations</b>: everyone who wants to deliver (independent couriers, a shop's riders, sellers delivering their
 * own orders) sends ID documents, a passport photo and their vehicle with two live photos. The AI checks the vehicle
 * photos; a person always decides. Approving gives them the Courier role.
 *
 * <b>Vehicle changes</b>: vehicle details waiting for a decision, e.g. an approved courier who changed vehicle.
 * Tabs and page are in the address (?show=approved&page=2).
 */
export default function AdminCouriersPage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.find((t) => t.key === params.get('show')) ?? TABS[0]
  const page = Math.max(1, Number(params.get('page')) || 1)
  const alertCount = useQuery({
    queryKey: ['admin', 'couriers', 'concerns', 'count'],
    queryFn: async ({ signal }) => unwrap(await getCourierConcernCount(signal)),
    staleTime: 30_000,
  })
  const setPage = (p: number) => setParams({ ...(tab.key === 'waiting' ? {} : { show: tab.key }), page: String(p) })

  return (
    <>
      <header className={mod.header}>
        <span className={mod.eyebrow}>Same checks for every courier</span>
        <h1>Couriers</h1>
        <p>
          Before anyone can be given a delivery, check who they are and what they ride. The AI looks at the vehicle
          photos and number plate first; you make the decision.
        </p>
      </header>

      <ol className={mod.how}>
        <li><b>1</b><span><strong>They register in the app:</strong> vehicle with two live photos, passport photo, ID and licence.</span></li>
        <li><b>2</b><span><strong>The AI checks the vehicle:</strong> right type, number plate, real photo, not used by someone else.</span></li>
        <li><b>3</b><span><strong>You decide:</strong> approve (they become a courier) or say what to fix.</span></li>
      </ol>

      <div className={adminStyles.tabs} role="tablist" aria-label="What to show">
        {TABS.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={t === tab} className={adminStyles.tab}
                  onClick={() => setParams(t.key === 'waiting' ? {} : { show: t.key }, { preventScrollReset: true })}>
            {t.label}
          </button>
        ))}
      </div>

      {!!alertCount.data && tab.alerts !== 'open' && (
        <p className={styles.alertBanner} role="alert">
          ⚠ {alertCount.data} "This isn't my courier" {alertCount.data === 1 ? 'alert is' : 'alerts are'} open.{' '}
          <button type="button" className={styles.linkButton} onClick={() => setParams({ show: 'alerts' })}>Open alerts</button>
        </p>
      )}

      {tab.alerts
        ? <ConcernList closed={tab.alerts === 'closed'} page={page} onPage={setPage} />
        : tab.vehicles
        ? <VehicleList page={page} onPage={setPage} />
        : <RegistrationList status={tab.status!} page={page} onPage={setPage} />}
    </>
  )
}

function RegistrationList({ status, page, onPage }: { status: CourierRegistrationStatus; page: number; onPage: (p: number) => void }) {
  const { countries } = useCountry()
  const list = useQuery({
    queryKey: ['admin', 'couriers', 'registrations', status, page],
    queryFn: async ({ signal }) => unwrap(await getCourierRegistrations(status, page, PAGE_SIZE, signal)),
    placeholderData: (previous) => previous,
  })
  const data = list.data

  if (list.isError) return <StatusBanner isError message="We couldn't load the couriers." />
  if (!data) return <p className="muted" aria-busy="true">Loading…</p>
  if (data.items.length === 0) {
    return (
      <div className={mod.empty}>
        <strong>{status === 'WaitingForStaff' ? 'Nobody waiting 🎉' : 'Nobody here yet'}</strong>
        <p>People register in the Phloem app (My account → Become a courier).</p>
      </div>
    )
  }

  return (
    <>
      <p className={adminStyles.count}>
        {data.totalCount} {status === 'WaitingForStaff' ? 'waiting, oldest first' : registrationStatusText[status].toLowerCase()}
      </p>
      <div className={styles.rows}>
        {data.items.map((r) => {
          const country = countries.find((c) => c.country === r.country)
          return (
            <Link key={r.id} to={`/admin/couriers/${r.id}`} className={styles.row}>
              <div>
                <h2>{r.name}</h2>
                <div className={mod.meta}>
                  {country && <span><CountryFlag country={country} /> {country.name}</span>}
                  <span>{r.mobilityName ?? 'No vehicle yet'}</span>
                  {r.submittedAtUtc && <span>sent {dateTimeText(r.submittedAtUtc)}</span>}
                  {r.decidedAtUtc && status !== 'WaitingForStaff' && <span>decided {dateTimeText(r.decidedAtUtc)}</span>}
                </div>
              </div>
              <FindingChip finding={r.vehicleFinding} text={r.vehicleFindingText} />
            </Link>
          )
        })}
      </div>
      <Pager page={data.page} totalPages={data.totalPages} onChange={onPage} />
    </>
  )
}

function VehicleList({ page, onPage }: { page: number; onPage: (p: number) => void }) {
  const { countries } = useCountry()
  const list = useQuery({
    queryKey: ['admin', 'couriers', 'vehicles', 'WaitingForStaff', page],
    queryFn: async ({ signal }) => unwrap(await getCourierVehicles('WaitingForStaff', page, PAGE_SIZE, signal)),
    placeholderData: (previous) => previous,
  })
  const data = list.data

  if (list.isError) return <StatusBanner isError message="We couldn't load the vehicle details." />
  if (!data) return <p className="muted" aria-busy="true">Loading…</p>
  if (data.items.length === 0) {
    return (
      <div className={mod.empty}>
        <strong>No vehicle details waiting 🎉</strong>
        <p>New couriers' vehicles are checked together with their registration.</p>
      </div>
    )
  }

  return (
    <>
      <p className={adminStyles.count}>
        {data.totalCount} waiting, oldest first. A new courier's vehicle is also approved with their registration.
      </p>
      <div className={styles.rows}>
        {data.items.map((v) => {
          const country = countries.find((c) => c.country === v.country)
          return (
            <Link key={v.id} to={`/admin/couriers/vehicles/${v.id}`} className={styles.row}>
              <div>
                <h2>{v.courierName}</h2>
                <div className={mod.meta}>
                  {country && <span><CountryFlag country={country} /> {country.name}</span>}
                  <span>{v.mobilityName}{v.registrationNumber ? ` · ${v.registrationNumber}` : ''}</span>
                  <span>sent {dateTimeText(v.submittedAtUtc)}</span>
                </div>
              </div>
              <FindingChip finding={v.finding} text={v.findingText} />
            </Link>
          )
        })}
      </div>
      <Pager page={data.page} totalPages={data.totalPages} onChange={onPage} />
    </>
  )
}

/** "This isn't my courier" alerts: call the customer, check with the courier, then close with what you found. */
function ConcernList({ closed, page, onPage }: { closed: boolean; page: number; onPage: (p: number) => void }) {
  const list = useQuery({
    queryKey: ['admin', 'couriers', 'concerns', closed, page],
    queryFn: async ({ signal }) => unwrap(await getCourierConcerns(closed, page, PAGE_SIZE, signal)),
    placeholderData: (previous) => previous,
    refetchInterval: closed ? false : 30_000,   // open alerts are urgent
  })
  const data = list.data

  if (list.isError) return <StatusBanner isError message="We couldn't load the alerts." />
  if (!data) return <p className="muted" aria-busy="true">Loading…</p>
  if (data.items.length === 0) {
    return (
      <div className={mod.empty}>
        <strong>{closed ? 'No alerts dealt with yet' : 'No open alerts 🎉'}</strong>
        <p>A customer can tap "This isn't my courier" while a delivery is on its way. You're emailed at once too.</p>
      </div>
    )
  }

  return (
    <>
      <p className={adminStyles.count}>{data.totalCount} {closed ? 'dealt with' : 'open, oldest first'}</p>
      <div className={mod.list}>
        {data.items.map((c) => <ConcernCard key={c.id} c={c} />)}
      </div>
      <Pager page={data.page} totalPages={data.totalPages} onChange={onPage} />
    </>
  )
}

function ConcernCard({ c }: { c: CourierConcernDto }) {
  const { countries } = useCountry()
  const queryClient = useQueryClient()
  const country = countries.find((x) => x.country === c.country)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const link = c.kind === 'Order' ? `/admin/orders/${encodeURIComponent(c.reference)}`
    : `/admin/shipping/parcels/${encodeURIComponent(c.reference)}`

  const close = async () => {
    setBusy(true); setError(null)
    const result = await closeCourierConcern(c.id, note.trim())
    setBusy(false)
    if (!result.ok) { setError(result.error.displayMessage); return }
    await queryClient.invalidateQueries({ queryKey: ['admin', 'couriers'] })
  }

  return (
    <article className={mod.card} aria-label={`Alert on ${c.reference}`}>
      <div className={mod.cardHead}>
        <div>
          <span className={`${mod.pill} ${c.isClosed ? mod.ok : mod.no}`}>{c.isClosed ? 'Dealt with' : '⚠ Open'}</span>
          <h2>{c.kind === 'Order' ? 'Food order' : 'Parcel'} {c.reference}</h2>
          <div className={mod.meta}>
            {country && <span><CountryFlag country={country} /> {country.name}</span>}
            <span>raised {dateTimeText(c.raisedAtUtc)}</span>
            <Link to={link}>Open the {c.kind === 'Order' ? 'order' : 'parcel'} ›</Link>
          </div>
        </div>
      </div>
      <p style={{ margin: 0 }}>
        <strong>{c.raisedByName}</strong>{c.raisedByPhone && <> · <a href={`tel:${c.raisedByPhone}`}>📞 {c.raisedByPhone}</a></>}
        {' '}says the person at the door isn't <strong>{c.courierName ?? 'the courier in the app'}</strong>.
      </p>
      {c.note && <p className={mod.text}>{c.note}</p>}
      {c.isClosed ? (
        <p className="muted" style={{ margin: 0 }}>
          {c.closedByName} · {c.closedAtUtc && dateTimeText(c.closedAtUtc)}{c.staffNote ? `: ${c.staffNote}` : ''}
        </p>
      ) : (
        <div className={mod.reject}>
          <label htmlFor={`concern-${c.id}`}><strong>What did you find / do?</strong></label>
          <textarea id={`concern-${c.id}`} rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)}
                    placeholder="e.g. Called the customer: the courier had changed; new courier confirmed." />
          {error && <p className={`${mod.message} ${mod.no}`} role="alert">{error}</p>}
          <div className={mod.actions}>
            <Button variant="primary" busy={busy} busyText="Saving…" disabled={busy} onClick={() => void close()}>
              ✓ Dealt with
            </Button>
          </div>
        </div>
      )}
    </article>
  )
}
