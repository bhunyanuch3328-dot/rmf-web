import { createMicroApp } from '../components';

export default createMicroApp(
  'map-alerts-panel',
  'Recent Alerts',
  () => import('../components/map/map-alerts-panel'),
  () => ({}),
);
