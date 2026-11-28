// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { renderInApp } from '../../test/renderInApp'
import { APP, EMPLOYEES, FRONT, PUNCH, SCHED, WS, USERS, routeDataset } from '../../test/routeFixtures'
import { findRoutes, type Hop } from '../../utils/pairRoutes'
import { HopCard } from './HopCard'
import { RoutesPage } from './RoutesPage'

const map = routeDataset.map
const firstHop = (from: string, to: string) => findRoutes(map, from, to).forward[0].hops[0]
const replyHop = findRoutes(map, FRONT, SCHED).backward[0].hops[0]
const punchToWs = findRoutes(map, APP, EMPLOYEES).forward[0].hops[1]
const renderCard = (hop: Hop, backed = true) => {
  renderInApp(<HopCard hop={hop} data={routeDataset} backed={backed} />, `?page=routes&a=${hop.from}&b=${hop.to}`)
  return screen.getByRole('article', { name: `${hop.from} → ${hop.to}` })
}
const noop = () => {}

describe('HopCard', () => {
  it('heads a card with the hop', () => {
    const card = renderCard(firstHop(SCHED, APP))

    expect(within(card).getByRole('heading', { name: `${SCHED} → ${APP}` })).toBeTruthy()
  })

  it.each(['rest', 'cdc', 'sync', 'async', 'jwt', 'iam-role'])('names each connection\'s protocol, mode and auth: %s', text => {
    const card = renderCard(firstHop(SCHED, APP))

    expect(within(within(card).getByRole('list', { name: 'Connections' })).getByText(text)).toBeTruthy()
  })

  it('puts the flow step text first', () => {
    const card = renderCard(firstHop(SCHED, APP))
    const [first] = within(within(card).getByRole('list', { name: 'What passes' })).getAllByRole('listitem')

    expect(first.textContent).toBe('GET /v3/api/automatic_scheduling/users')
  })

  it('lists the endpoints a connection uses', () => {
    const card = renderCard(firstHop(FRONT, SCHED))

    expect(within(card).getByRole('link', { name: 'POST /automatic_assignment/compute' }).getAttribute('href')).toContain(`drawer=${SCHED}&ep=compute`)
  })

  it('marks a hop the flow describes without a connection', () => {
    const card = renderCard(replyHop)

    expect(within(card).getByText('described by the flow, no mapped connection')).toBeTruthy()
  })

  it('lists no carriers on a sync hop', () => {
    const card = renderCard(firstHop(FRONT, SCHED))

    expect(within(card).queryByRole('heading', { name: 'Carried by' })).toBeNull()
  })

  it('caps carriers and links to the rest', () => {
    const card = renderCard(firstHop(SCHED, APP))

    expect(within(within(card).getByRole('list', { name: 'Carried by' })).getAllByRole('link')).toHaveLength(5)
    expect(within(card).getByRole('link', { name: 'and 3 more' }).getAttribute('href')).toContain(`page=resources&rowner=${APP}`)
  })

  it("shows a queue's dead-letter queue", () => {
    const card = renderCard(firstHop(APP, PUNCH))
    const carried = within(card).getByRole('list', { name: 'Carried by' })

    expect(within(carried).getByRole('link', { name: 'sqs:shiftsQueueDlq' })).toBeTruthy()
    expect(within(carried).getByText('dead letters to')).toBeTruthy()
  })

  it('says when no carrier is known', () => {
    const card = renderCard(punchToWs)

    expect([punchToWs.from, punchToWs.to]).toEqual([PUNCH, WS])
    expect(within(card).getByText('Carrying resource not found in the dataset')).toBeTruthy()
  })

  it('shows the endpoints and the carriers of a merged rest and cdc hop together', () => {
    const card = renderCard(firstHop(SCHED, APP))

    expect(within(card).getByRole('link', { name: 'GET /v3/api/automatic_scheduling/users' })).toBeTruthy()
    expect(within(card).getByRole('list', { name: 'Carried by' })).toBeTruthy()
  })

  it('shows no flow infra on a hop its route does not take through a flow', () => {
    const card = renderCard(firstHop(SCHED, APP), false)

    expect(within(card).queryByRole('heading', { name: 'Each side for this hop' })).toBeNull()
  })

  it('shows what each side touches in the flow', () => {
    const card = renderCard(firstHop(SCHED, APP))

    expect(within(within(card).getByRole('group', { name: 'skello-app (data)' })).getByText('read database')).toBeTruthy()
  })
})

describe('pair resources', () => {
  it('lists the resources both points share', () => {
    renderInApp(<RoutesPage data={routeDataset} a={SCHED} b={APP} onPick={noop} />)
    const shared = screen.getByRole('region', { name: 'Shared resources' })

    expect(within(shared).getByRole('link', { name: USERS })).toBeTruthy()
    expect(within(shared).getAllByText(`${SCHED} reads · ${APP} writes`).length).toBeGreaterThan(0)
  })

  it('folds what each end relies on', () => {
    renderInApp(<RoutesPage data={routeDataset} a={SCHED} b={APP} onPick={noop} />)

    expect(screen.getByRole('button', { name: `${APP} reads and writes 10 resources`, expanded: false })).toBeTruthy()
  })
})
