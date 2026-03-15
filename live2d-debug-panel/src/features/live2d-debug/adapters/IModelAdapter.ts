export interface IModelAdapter {
  setParameter(parameterId: string, value: number): void;
  setParameters(params: Record<string, number>): void;
  resetAll(): void;
  getParameter(parameterId: string): number;
  isLive(): boolean;
  startRenderLoop(): void;
  stopRenderLoop(): void;
}
