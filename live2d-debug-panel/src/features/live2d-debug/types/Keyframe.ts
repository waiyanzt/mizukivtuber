export interface Keyframe {
  id: string;
  time: number; // position in seconds on the timeline
  label: string;
  parameters: Record<string, number>;
  easing: string;
}
