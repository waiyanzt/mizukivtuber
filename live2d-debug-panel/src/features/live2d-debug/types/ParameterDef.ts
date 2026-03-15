export type ParameterTab = 'face' | 'body' | 'motion';

export interface ParameterDef {
  id: string;
  label: string;
  min: number;
  max: number;
  default: number;
  step: number;
  group: string;
  tab: ParameterTab;
  description: string;
  linkedWith?: string; // ID of the mirrored parameter
  color?: string; // slider track color class
}
