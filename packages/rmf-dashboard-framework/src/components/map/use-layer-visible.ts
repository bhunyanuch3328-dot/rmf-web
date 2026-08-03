import React from 'react';
import { scan } from 'rxjs';

import { AppEvents } from '../app-events';

/**
 * Tracks whether a named layer (as toggled via the Map's LayersController
 * checklist) is currently visible. Usable from components outside the Map's
 * own render tree (e.g. sibling Workspace windows) since `AppEvents.disabledLayers`
 * is a plain module-level subject, not React context.
 */
export function useLayerVisible(layerName: string): boolean {
  const [visible, setVisible] = React.useState(true);

  React.useEffect(() => {
    const sub = AppEvents.disabledLayers
      .pipe(scan((acc, value) => ({ ...acc, ...value }), {} as Record<string, boolean>))
      .subscribe((layers) => {
        setVisible(!layers[layerName]);
      });
    return () => sub.unsubscribe();
  }, [layerName]);

  return visible;
}
