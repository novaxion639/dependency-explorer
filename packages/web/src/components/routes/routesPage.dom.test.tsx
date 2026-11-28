// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderInApp } from '../../test/renderInApp'
import { EMPLOYEES, FRONT, SCHED, letterDataset, routeDataset, unconnectedDataset } from '../../test/routeFixtures'
import { RoutesPage } from './RoutesPage'

const noop = () => {}
const pick = async (name: string, option: string) => {
  await userEvent.click(screen.getByRole('combobox', { name }))
  await userEvent.click(await screen.findByRole('option', { name: option }))
}
const forward = () => screen.getByRole('region', { name: `${FRONT} → ${SCHED}` })
const sevenRoutes = letterDataset(['X1', 'X2', 'X3', 'X4', 'X5', 'X6', 'X7'].flatMap((via): Array<[string, string]> => [['A', via], [via, 'B']]))

describe('RoutesPage', () => {
  it('shows only the pickers without a pair', () => {
    renderInApp(<RoutesPage data={routeDataset} a={null} b={null} onPick={noop} />)

    expect(screen.getByRole('combobox', { name: 'From' })).toBeTruthy()
    expect(screen.getByRole('combobox', { name: 'To' })).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
  })

  it('keeps a filled in when only a is set', () => {
    renderInApp(<RoutesPage data={routeDataset} a={SCHED} b={null} onPick={noop} />)

    expect(screen.getByRole('combobox', { name: 'From' })).toHaveProperty('value', SCHED)
  })

  it('writes the pair when both are picked', async () => {
    const onPick = vi.fn()
    renderInApp(<RoutesPage data={routeDataset} a={null} b={null} onPick={onPick} />)

    await pick('From', FRONT)
    await pick('To', SCHED)

    expect(onPick).toHaveBeenCalledWith(FRONT, SCHED)
  })

  it('drops the pair when a picker is cleared', async () => {
    const onPick = vi.fn()
    renderInApp(<RoutesPage data={routeDataset} a={FRONT} b={SCHED} onPick={onPick} />)

    await userEvent.clear(screen.getByRole('combobox', { name: 'To' }))

    expect(onPick).toHaveBeenCalledWith(FRONT, null)
  })

  it('renders both directions', () => {
    renderInApp(<RoutesPage data={routeDataset} a={FRONT} b={SCHED} onPick={noop} />)

    expect(forward()).toBeTruthy()
    expect(screen.getByRole('region', { name: `${SCHED} → ${FRONT}` })).toBeTruthy()
  })

  it('names the flow on a flow-backed route', () => {
    renderInApp(<RoutesPage data={routeDataset} a={FRONT} b={SCHED} onPick={noop} />)

    expect(within(forward()).getAllByRole('link', { name: 'AI Auto-Planning' }).length).toBeGreaterThan(0)
  })

  it('draws a route as a strip of linked points', () => {
    renderInApp(<RoutesPage data={routeDataset} a={FRONT} b={SCHED} onPick={noop} />)
    const strip = within(forward()).getAllByRole('list', { name: 'Route' })[0]

    expect(within(strip).getByRole('link', { name: FRONT })).toBeTruthy()
    expect(within(strip).getByRole('link', { name: SCHED })).toBeTruthy()
    expect(within(strip).getByText('rest')).toBeTruthy()
  })

  it('caps other routes and reveals the rest', async () => {
    renderInApp(<RoutesPage data={sevenRoutes} a="A" b="B" onPick={noop} />)
    const group = screen.getByRole('region', { name: 'A → B' })

    expect(within(group).getAllByRole('list', { name: 'Route' })).toHaveLength(5)

    await userEvent.click(within(group).getByRole('button', { name: 'Show 2 more routes' }))

    expect(within(group).getAllByRole('list', { name: 'Route' })).toHaveLength(7)
  })

  it('says when nothing connects', () => {
    renderInApp(<RoutesPage data={unconnectedDataset} a={EMPLOYEES} b={FRONT} onPick={noop} />)

    expect(screen.getByText(`No route of 3 hops or fewer between ${EMPLOYEES} and ${FRONT}`)).toBeTruthy()
  })

  it('lists the flows that mention both points when nothing connects', () => {
    renderInApp(<RoutesPage data={unconnectedDataset} a={EMPLOYEES} b={FRONT} onPick={noop} />)

    expect(screen.getByRole('link', { name: 'Billing Sync' })).toBeTruthy()
  })
})
