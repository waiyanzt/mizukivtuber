import type { IModelAdapter } from './IModelAdapter';

export class Live2DAdapter implements IModelAdapter {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private model: any = null;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  setModel(model: any) { this.model = model; }

  setParameter(id: string, value: number) {
    this.model?.internalModel?.coreModel?.setParameterValueById(id, value);
  }

  setParameters(params: Record<string, number>) {
    Object.entries(params).forEach(([id, value]) => this.setParameter(id, value));
  }

  resetAll() {}

  getParameter(id: string): number {
    return this.model?.internalModel?.coreModel?.getParameterValueById(id) ?? 0;
  }

  isLive() { return this.model !== null; }
  startRenderLoop() {}
  stopRenderLoop() {}
}
