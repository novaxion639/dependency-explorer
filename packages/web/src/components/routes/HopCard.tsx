import type { ServiceConnection, ServiceFlow } from '@dependency-explorer/data'
import { pagePatch, resourcePatch } from '../../hooks/useUrlState'
import { NavLink } from '../../shell/NavLink'
import type { Dataset } from '../../utils/dataset'
import type { Hop } from '../../utils/pairRoutes'
import { CARRIERS_SHOWN, busiestOwner, carriersOf, carriesResources, laneInfra } from '../../utils/routeResources'
import styles from './routes.module.css'

const connectionKey = (connection: ServiceConnection) => `${connection.protocol}:${connection.sdkPackage}`

function usedEndpoints(hop: Hop, data: Dataset) {
  const target = data.map.services.find(service => service.name === hop.to)
  const ids = new Set(hop.connections.flatMap(connection => connection.usedEndpoints))
  return (target?.endpoints ?? []).filter(endpoint => ids.has(endpoint.id))
}

function Carriers({ hop, data }: { hop: Hop; data: Dataset }) {
  const carriers = carriersOf(hop, data)
  const hidden = carriers.length - CARRIERS_SHOWN
  return (
    <>
      <h4>Carried by</h4>
      {carriers.length === 0 && <p className={styles.muted}>Carrying resource not found in the dataset</p>}
      {carriers.length > 0 && (
        <ul aria-label="Carried by" className={styles.plain}>
          {carriers.slice(0, CARRIERS_SHOWN).map(({ resource, fromRelation, toRelation, deadLetter }) => (
            <li key={resource.id}>
              <NavLink patch={resourcePatch(resource.id)}>{resource.id}</NavLink>{' '}
              <span className={styles.muted}>{resource.kind} · {resource.store} · {hop.from} {fromRelation} · {hop.to} {toRelation}</span>
              {deadLetter && <> <span className={styles.muted}>dead letters to</span> <NavLink patch={resourcePatch(deadLetter.id)}>{deadLetter.id}</NavLink></>}
            </li>
          ))}
        </ul>
      )}
      {hidden > 0 && <NavLink patch={{ ...pagePatch('resources'), rowner: busiestOwner(carriers) }}>{`and ${hidden} more`}</NavLink>}
    </>
  )
}

function FlowSides({ flow, lanes }: { flow: ServiceFlow; lanes: string[] }) {
  const sides = lanes.map(lane => ({ lane, nodes: laneInfra(flow, lane) })).filter(side => side.nodes.length > 0)
  if (sides.length === 0) {
    return null
  }
  return (
    <>
      <h4>Each side for this hop</h4>
      {sides.map(({ lane, nodes }) => (
        <div key={lane} role="group" aria-label={lane} className={styles.side}>
          <span className={styles.lane}>{lane}</span>
          <ul className={styles.plain}>
            {nodes.map(node => <li key={node.id}><span>{node.label}</span> <span className={styles.muted}>{node.type}</span></li>)}
          </ul>
        </div>
      ))}
    </>
  )
}

export function HopCard({ hop, data, backed }: { hop: Hop; data: Dataset; backed: boolean }) {
  const title = `${hop.from} → ${hop.to}`
  const { step } = hop
  const flow = step ? data.map.flows.find(candidate => candidate.id === step.flowId) : undefined
  return (
    <article aria-label={title} className={styles.card}>
      <h3>{title}</h3>
      {hop.connections.length === 0 && <p className={styles.muted}>described by the flow, no mapped connection</p>}
      {hop.connections.length > 0 && (
        <ul aria-label="Connections" className={styles.connections}>
          {hop.connections.map(connection => (
            <li key={connectionKey(connection)}>
              <span>{connection.protocol}</span>
              <span>{connection.communicationType}</span>
              <span>{connection.authType}</span>
            </li>
          ))}
        </ul>
      )}
      <h4>What passes</h4>
      <ul aria-label="What passes" className={styles.plain}>
        {step && <li>{step.action}</li>}
        {usedEndpoints(hop, data).map(endpoint => (
          <li key={endpoint.id}><NavLink patch={{ drawer: hop.to, ep: endpoint.id }}>{`${endpoint.method} ${endpoint.path}`}</NavLink></li>
        ))}
        {hop.connections.map(connection => <li key={connectionKey(connection)} className={styles.muted}>{connection.description}</li>)}
      </ul>
      {carriesResources(hop) && <Carriers hop={hop} data={data} />}
      {backed && flow && step && <FlowSides flow={flow} lanes={[step.fromLane, step.toLane]} />}
    </article>
  )
}
