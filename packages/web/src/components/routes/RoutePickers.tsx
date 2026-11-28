import { useState } from 'react'
import { SkAutocomplete } from '@skelloapp/skello-ds-web'
import styles from './routes.module.css'

interface Props {
  names: string[]
  a: string | null
  b: string | null
  onPick: (a: string | null, b: string | null) => void
}

export function RoutePickers({ names, a, b, onPick }: Props) {
  const [from, setFrom] = useState(a)
  const [to, setTo] = useState(b)
  const choose = (nextFrom: string | null, nextTo: string | null) => {
    setFrom(nextFrom)
    setTo(nextTo)
    if ((nextFrom && nextTo) || (a && b)) {
      onPick(nextFrom, nextTo)
    }
  }
  return (
    <div className={styles.pickers}>
      <SkAutocomplete label="From" options={names} value={from} onChange={(_, value) => choose(value, to)} getOptionDisabled={name => name === to} />
      <SkAutocomplete label="To" options={names} value={to} onChange={(_, value) => choose(from, value)} getOptionDisabled={name => name === from} />
    </div>
  )
}
