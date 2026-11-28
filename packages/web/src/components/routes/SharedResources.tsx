import { resourcePatch } from '../../hooks/useUrlState'
import { NavLink } from '../../shell/NavLink'
import type { Dataset } from '../../utils/dataset'
import { sharedResources } from '../../utils/routeResources'
import styles from './routes.module.css'

export function SharedResources({ data, a, b }: { data: Dataset; a: string; b: string }) {
  const shared = sharedResources(a, b, data)
  if (shared.length === 0) {
    return null
  }
  return (
    <section aria-label="Shared resources" className={styles.group}>
      <h2>Shared resources</h2>
      <ul className={styles.plain}>
        {shared.map(({ resource, a: aRelations, b: bRelations }) => (
          <li key={resource.id}>
            <NavLink patch={resourcePatch(resource.id)}>{resource.id}</NavLink>{' '}
            <span className={styles.muted}>{a} {aRelations.join(', ')} · {b} {bRelations.join(', ')}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
