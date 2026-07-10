import '@fontsource/roboto/300.css';
import '@fontsource/roboto/400.css';
import '@fontsource/roboto/500.css';
import '@fontsource/roboto/700.css';

import React from 'react';
import ReactDOM from 'react-dom/client';
import {
  InitialWindow,
  LocallyPersistentWorkspace,
  MicroAppManifest,
  RmfDashboard,
  Workspace,
} from 'rmf-dashboard-framework/components';
import {
  createMapApp,
  doorsApp,
  liftsApp,
  robotMutexGroupsApp,
  robotsApp,
  tasksApp,
} from 'rmf-dashboard-framework/micro-apps';
import { StubAuthenticator } from 'rmf-dashboard-framework/services';

interface ErrState {
  error: Error | null;
}
class ErrorBoundary extends React.Component<React.PropsWithChildren, ErrState> {
  constructor(props: React.PropsWithChildren) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error): ErrState {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: 32, fontFamily: 'monospace', color: '#c00' }}>
          <h2>Dashboard failed to render</h2>
          <pre style={{ whiteSpace: 'pre-wrap' }}>{this.state.error.stack}</pre>
        </div>
      );
    }
    return this.props.children;
  }
}

const mapApp = createMapApp({
  attributionPrefix: 'Open-RMF',
  defaultMapLevel: 'newNav',
  defaultRobotZoom: 20,
  defaultZoom: 6,
});

const appRegistry: MicroAppManifest[] = [
  mapApp,
  doorsApp,
  liftsApp,
  robotsApp,
  robotMutexGroupsApp,
  tasksApp,
];

const homeWorkspace: InitialWindow[] = [{ layout: { x: 0, y: 0, w: 12, h: 6 }, microApp: mapApp }];

const robotsWorkspace: InitialWindow[] = [
  { layout: { x: 0, y: 0, w: 7, h: 4 }, microApp: robotsApp },
  { layout: { x: 8, y: 0, w: 5, h: 8 }, microApp: mapApp },
  { layout: { x: 0, y: 0, w: 7, h: 4 }, microApp: doorsApp },
  { layout: { x: 0, y: 0, w: 7, h: 4 }, microApp: liftsApp },
  { layout: { x: 8, y: 0, w: 5, h: 4 }, microApp: robotMutexGroupsApp },
];

const tasksWorkspace: InitialWindow[] = [
  { layout: { x: 0, y: 0, w: 7, h: 8 }, microApp: tasksApp },
  { layout: { x: 8, y: 0, w: 5, h: 8 }, microApp: mapApp },
];

// Dynamically resolves to whatever host the browser is accessing from,
// so the dashboard works on any IP without reconfiguration.
const _host = window.location.hostname;
const _apiServerUrl = `http://${_host}:8000`;
const _trajectoryServerUrl = `http://${_host}:8006`;

export default function App() {
  return (
    <ErrorBoundary>
      <RmfDashboard
        apiServerUrl={_apiServerUrl}
        trajectoryServerUrl={_trajectoryServerUrl}
        authenticator={new StubAuthenticator()}
        helpLink="https://osrf.github.io/ros2multirobotbook/rmf-core.html"
        reportIssueLink="https://github.com/open-rmf/rmf-web/issues"
        resources={{ fleets: {}, logos: { header: '/resources/defaultLogo.png' } }}
        tasks={{
          allowedTasks: [
            { taskDefinitionId: 'patrol' },
            { taskDefinitionId: 'delivery' },
            { taskDefinitionId: 'perform_delivery' },
            { taskDefinitionId: 'compose-clean' },
            { taskDefinitionId: 'custom_compose' },
          ],
          pickupZones: [],
          cartIds: [],
        }}
        tabs={[
          {
            name: 'Map',
            route: '',
            element: <Workspace initialWindows={homeWorkspace} />,
          },
          {
            name: 'Robots',
            route: 'robots',
            element: <Workspace initialWindows={robotsWorkspace} />,
          },
          {
            name: 'Tasks',
            route: 'tasks',
            element: <Workspace initialWindows={tasksWorkspace} />,
          },
          {
            name: 'Custom',
            route: 'custom',
            element: (
              <LocallyPersistentWorkspace
                defaultWindows={[]}
                allowDesignMode
                appRegistry={appRegistry}
                storageKey="demoline-custom-workspace"
              />
            ),
          },
        ]}
      />
    </ErrorBoundary>
  );
}

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement);
root.render(<App />);
