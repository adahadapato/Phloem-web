import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router'
import { unwrap } from '../../../api/apiError'
import type { CourierRegistrationStatus } from '../../../api/contracts/enums'
import { getCourierRegistrations, getCourierVehicles } from '../../../api/services/courierService'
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

type Tab = { key: string; label: string; status?: CourierRegistrationStatus; vehicles?: true }

const TABS: Tab[] = [
  { key: 'waiting', label: 'Waiting', status: 'WaitingForStaff' },
  { key: 'vehicles', label: 'Vehicle changes', vehicles: true },
  { key: 'approved', label: 'Approved', status: 'Approved' },
  { key: 'rejected', label: 'Not approved', status: 'Rejected' },
  { key: 'draft', label: 'Not sent yet', status: 'Draft' },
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

      {tab.vehicles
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
