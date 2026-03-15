import type { IModelAdapter } from './IModelAdapter';

export class SvgAdapter implements IModelAdapter {
  private params: Map<string, number> = new Map();

  setParameter(id: string, value: number) {
    this.params.set(id, value);
  }

  setParameters(params: Record<string, number>) {
    Object.entries(params).forEach(([id, value]) => this.params.set(id, value));
  }

  resetAll() {
    this.params.clear();
  }

  getParameter(id: string): number {
    return this.params.get(id) ?? 0;
  }

  isLive() { return false; }
  startRenderLoop() {}
  stopRenderLoop() {}
}
