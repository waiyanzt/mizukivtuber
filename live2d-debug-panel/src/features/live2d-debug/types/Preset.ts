export interface Preset {
  id: string;
  name: string;
  timestamp: string;
  parameters: Record<string, number>;
  motion: {
    IdleAmplitude: number;
    IdleSpeed: number;
    BlinkInterval: number;
    BlinkSpeed: number;
    TransitionDuration: number;
    EasingType: string;
    Overshoot: number;
    Damping: number;
    MicroJitter: number;
    MicroJitterSpeed: number;
    GazeWander: number;
    GazeWanderSpeed: number;
  };
  isBuiltIn?: boolean;
}
