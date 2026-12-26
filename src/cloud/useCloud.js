import { useEffect, useState } from 'react'
import { cloud } from './index.js'

// The sync status, kept current for whichever screen shows it.
export function useCloudStatus() {
  const [status, setStatus] = useState(cloud.status)
  useEffect(() => cloud.subscribe(setStatus), [])
  return status
}
