import { SkAccordion } from '@skelloapp/skello-ds-web'
import { resourcePatch } from '../../hooks/useUrlState'
import { NavLink } from '../../shell/NavLink'
import type { Dataset } from '../../utils/dataset'
import { plural } from '../../utils/plural'
import { reliedOn } from '../../utils/routeResources'
import { ServiceStores } from '../resources/ServiceStores'
import styles from './routes.module.css'

export function ReliedOn({ data, service }: { data: Dataset; service: string }) {
  const resources = reliedOn(service, data)
  const declared = data.map.services.find(candidate => candidate.name === service)
  return (
    <SkAccordion title={`${service} reads and writes ${plural(resources.length, 'resource')}`} disableGutters slotProps={{ transition: { unmountOnExit: true } }}>
      {declared && <ServiceStores service={declared} resources={data.resources.resources} />}
      <ul className={styles.plain}>
        {resources.map(resource => <li key={resource.id}><NavLink patch={resourcePatch(resource.id)}>{resource.id}</NavLink></li>)}
      </ul>
    </SkAccordion>
  )
}
