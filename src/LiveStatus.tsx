import { useSyncExternalStore } from 'react';
import { getLiveStatus, subscribeToLiveStatus } from './api';

export function LiveStatus() {
  const status = useSyncExternalStore(subscribeToLiveStatus, getLiveStatus);
  return <span className={`live-label ${status === 'live' ? '' : 'live-pending'}`} role="status"
    title={status === 'live' ? 'Updates appear automatically.' : 'Reconnecting. Updates will appear automatically when the shop is reachable.'}>
    <span />{status === 'live' ? 'Live' : status === 'connecting' ? 'Connecting…' : 'Reconnecting…'}
  </span>;
}
