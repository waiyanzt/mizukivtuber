export interface ConflictWarning {
  paramIds: string[];
  message: string;
}

export function detectConflicts(values: Record<string, number>): ConflictWarning[] {
  const warnings: ConflictWarning[] = [];

  const eyeLOpen = values['ParamEyeLOpen'] ?? 1;
  const eyeROpen = values['ParamEyeROpen'] ?? 1;
  const eyeLSmile = values['ParamEyeLSmile'] ?? 0;
  const eyeRSmile = values['ParamEyeRSmile'] ?? 0;
  if (eyeLOpen > 0.95 && eyeLSmile > 0.95) {
    warnings.push({ paramIds: ['ParamEyeLOpen', 'ParamEyeLSmile'], message: "Left eye can't be fully open and fully smiling" });
  }
  if (eyeROpen > 0.95 && eyeRSmile > 0.95) {
    warnings.push({ paramIds: ['ParamEyeROpen', 'ParamEyeRSmile'], message: "Right eye can't be fully open and fully smiling" });
  }

  const mouthForm = values['ParamMouthForm'] ?? 0;
  const faceTense = values['ParamFaceTense'] ?? 0;
  if (mouthForm > 0.9 && faceTense > 0.8) {
    warnings.push({ paramIds: ['ParamMouthForm', 'ParamFaceTense'], message: 'Tense smile may look unnatural' });
  }

  const ax = Math.abs(values['ParamAngleX'] ?? 0);
  const ay = Math.abs(values['ParamAngleY'] ?? 0);
  const az = Math.abs(values['ParamAngleZ'] ?? 0);
  if (ax > 25 && ay > 25 && az > 25) {
    warnings.push({ paramIds: ['ParamAngleX', 'ParamAngleY', 'ParamAngleZ'], message: 'Extreme head rotation may distort model' });
  }

  return warnings;
}

export function isExtremeValue(_id: string, value: number, min: number, max: number): boolean {
  const range = max - min;
  const normalized = (value - min) / range;
  return normalized > 0.9 || normalized < 0.1;
}
