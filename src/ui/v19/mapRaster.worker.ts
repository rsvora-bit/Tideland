import { waveLines } from './mapLive';
import { contourLabels, paintRows, type MapTerrain, type MapWindow } from './mapRaster';

const scope = self as unknown as { onmessage: ((event: MessageEvent) => void) | null; postMessage(message: unknown, transfer?: Transferable[]): void };
let terrain: MapTerrain | null = null;
scope.onmessage = async event => {
  const m = event.data as { terrain?: MapTerrain; draw?: { id: number; view: MapWindow } };
  if (m.terrain) { terrain = m.terrain; scope.postMessage({ labels: contourLabels(terrain) }); scope.postMessage({ waves: waveLines(terrain) }); }
  if (m.draw && terrain) {
    const { id, view } = m.draw, start = performance.now(), image = new ImageData(view.width, view.height); paintRows(terrain, view, image.data, 0, view.height);
    const picture = await createImageBitmap(image); scope.postMessage({ picture, id, ms: performance.now() - start }, [picture]);
  }
};
