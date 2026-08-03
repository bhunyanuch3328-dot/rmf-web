import { createMicroApp } from '../components';

export default createMicroApp(
  'map-overview-panel',
  'Overview',
  () => import('../components/map/map-overview-panel'),
  () => ({}),
);
