// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { pairRoutesPatch } from '../hooks/useUrlState'
import { renderInApp } from '../test/renderInApp'
import { map } from './dataIndexes'
import { ServiceHeader } from './ServiceHeader'

function serviceNamed(name: string) {
  const service = map.services.find(s => s.name === name)
  if (!service) {
    throw new Error(`dataset has no ${name}`)
  }
  return service
}

describe('ServiceHeader', () => {
  it('opens the routes page from a service', async () => {
    const service = serviceNamed('svc-punch')
    const { onNavigate } = renderInApp(<ServiceHeader service={service} onBlast={vi.fn()} />, '?page=microservices&s=svc-punch')

    await userEvent.click(screen.getByRole('link', { name: 'Routes to…' }))

    expect(onNavigate).toHaveBeenCalledWith(pairRoutesPatch('svc-punch'), undefined)
  })
})
