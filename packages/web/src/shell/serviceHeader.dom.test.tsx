// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { pairRoutesPatch } from '../hooks/useUrlState'
import { renderInApp } from '../test/renderInApp'
import { map } from './dataIndexes'
import { ServiceHeader } from './ServiceHeader'

describe('ServiceHeader', () => {
  it('opens the routes page from a service', async () => {
    const service = map.services.find(s => s.name === 'svc-punch')
    if (!service) {
      throw new Error('dataset has no svc-punch')
    }
    const { onNavigate } = renderInApp(<ServiceHeader service={service} onBlast={vi.fn()} />, '?page=microservices&s=svc-punch')

    await userEvent.click(screen.getByRole('link', { name: 'Routes to…' }))

    expect(onNavigate).toHaveBeenCalledWith(pairRoutesPatch('svc-punch'), undefined)
  })
})
