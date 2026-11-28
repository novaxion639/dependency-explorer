import { describe, it, expect } from 'vitest'
import { connectivityMap } from '@dependency-explorer/data'
import { edgeKey, parseUrl } from '../hooks/useUrlState'
import { validateUrlState } from './validateUrlState'

describe('validateUrlState', () => {
  it('keeps the page and flags an unknown flow', () => {
    const st = validateUrlState(parseUrl('?page=flows&flow=retired-flow'))
    expect([st.page, st.flow, st.notFound?.param]).toEqual(['flows', null, 'flow'])
  })
  it('sends an unknown service back to the microservices overview', () => {
    const st = validateUrlState(parseUrl('?s=svc-nope'))
    expect([st.page, st.s, st.notFound?.param]).toEqual(['microservices', null, 's'])
  })
  it('opens the monolith page for skello-app', () => {
    expect(validateUrlState(parseUrl('?page=microservices&s=skello-app')).page).toBe('monolith')
  })
  it('sends another service off the monolith page to the microservices page', () => {
    expect(validateUrlState(parseUrl('?page=monolith&s=svc-punch')).page).toBe('microservices')
  })
})

describe('edge lists', () => {
  it('drops an edge list with any unknown key', () => {
    const [a, b] = connectivityMap.connections
    if (!a || !b) {
      throw new Error('dataset has fewer than two connections')
    }
    const pair = `${edgeKey(a.from, a.to, a.protocol)},${edgeKey(b.from, b.to, b.protocol)}`
    expect(validateUrlState(parseUrl(`?page=microservices&edge=${pair}`)).edge).toBe(pair)
    expect(validateUrlState(parseUrl(`?page=microservices&edge=${edgeKey(a.from, a.to, a.protocol)},svc-x~svc-y~sqs`)).edge).toBeNull()
  })
})

describe('flow page keys', () => {
  it('drops a unit that is not part of the flow', () => {
    expect(validateUrlState(parseUrl('?page=flows&flow=shift-creation&unit=cu-create-service')).unit).toBe('cu-create-service')
    expect(validateUrlState(parseUrl('?page=flows&flow=shift-creation&unit=pg-skello-shifts')).unit).toBe('pg-skello-shifts')
    expect(validateUrlState(parseUrl('?page=flows&flow=shift-creation&unit=cu-from-another-flow')).unit).toBeNull()
  })
  it("drops a chapter beyond the flow's chapters", () => {
    expect(validateUrlState(parseUrl('?page=flows&flow=planning-template&chapter=99')).chapter).toBeNull()
    expect(validateUrlState(parseUrl('?page=flows&flow=planning-template&chapter=1')).chapter).toBe(1)
  })
  it('drops both without a flow', () => {
    const st = validateUrlState(parseUrl('?page=flows&unit=cu-create-service&chapter=1'))
    expect([st.unit, st.chapter]).toEqual([null, null])
  })
})

describe('impact origin', () => {
  it('flags an unknown impact origin', () => {
    const st = validateUrlState(parseUrl('?page=impact&blast=svc-retired'))
    expect([st.blast, st.notFound?.param, st.notFound?.value]).toEqual([null, 'blast', 'svc-retired'])
  })
})

describe('listener params', () => {
  it('drops a listener that is not on the open table and unknown filter values', () => {
    const st = validateUrlState({ ...parseUrl('?page=resources&resource=pg:skello_production.shifts&listener=nope&lkind=bogus&lgrade=text'), notFound: null })
    expect([st.listener, st.lkind, st.lgrade]).toEqual([null, null, 'text'])
  })
})

describe('resource index params', () => {
  it('drops a filter value no resource has', () => {
    const st = validateUrlState(parseUrl('?page=resources&rkind=table&rowner=nobody&rsort=bogus'))
    expect([st.rkind, st.rowner, st.rsort]).toEqual(['table', null, null])
  })
})

describe('routes page keys', () => {
  it('flags an unknown point', () => {
    const st = validateUrlState(parseUrl('?page=routes&a=svc-nope&b=skello-app'))

    expect([st.a, st.b, st.notFound]).toEqual([null, 'skello-app', { param: 'a', value: 'svc-nope' }])
  })

  it('flags a pair that is one point', () => {
    const st = validateUrlState(parseUrl('?page=routes&a=svc-punch&b=svc-punch'))

    expect([st.a, st.b, st.notFound]).toEqual(['svc-punch', null, { param: 'b', value: 'svc-punch' }])
  })
})
