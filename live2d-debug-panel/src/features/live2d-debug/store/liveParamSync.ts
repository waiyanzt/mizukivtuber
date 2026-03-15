interface SliderRefs {
  sliderEl: HTMLInputElement | null;
  valueEl: HTMLElement | null;
  isDragging: boolean;
}

const paramRegistry = new Map<string, SliderRefs>();

export function registerParamRefs(id: string, refs: Omit<SliderRefs, 'isDragging'>) {
  paramRegistry.set(id, { ...refs, isDragging: false });
}

export function unregisterParamRefs(id: string) {
  paramRegistry.delete(id);
}

export function setDragging(id: string, dragging: boolean) {
  const entry = paramRegistry.get(id);
  if (entry) entry.isDragging = dragging;
}

export function pushLiveValues(values: Record<string, number>) {
  for (const [id, value] of Object.entries(values)) {
    const refs = paramRegistry.get(id);
    if (refs && !refs.isDragging) {
      if (refs.sliderEl) refs.sliderEl.value = String(value);
      if (refs.valueEl) refs.valueEl.textContent = value.toFixed(2);
    }
  }
}
