import { createMicroApp } from '../components';

export default createMicroApp(
  'map-robots-panel',
  'Robots',
  () => import('../components/map/map-robots-panel'),
  () => ({}),
);
