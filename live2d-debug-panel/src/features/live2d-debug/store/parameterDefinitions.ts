import type { ParameterDef } from '../types/ParameterDef';

export const PARAMETER_DEFINITIONS: ParameterDef[] = [
  // ── Face / Eyes ──────────────────────────────────────────────────────
  { id: 'ParamEyeLOpen',   label: 'Eye Open L',    min: 0,   max: 1,   default: 1,    step: 0.01, group: 'Eyes',        tab: 'face', description: 'Left eye openness',            linkedWith: 'ParamEyeROpen',  color: 'blue' },
  { id: 'ParamEyeROpen',   label: 'Eye Open R',    min: 0,   max: 1,   default: 1,    step: 0.01, group: 'Eyes',        tab: 'face', description: 'Right eye openness',           linkedWith: 'ParamEyeLOpen',  color: 'blue' },
  { id: 'ParamEyeLSmile',  label: 'Eye Smile L',   min: 0,   max: 1,   default: 0,    step: 0.01, group: 'Eyes',        tab: 'face', description: 'Left eye smile squint',        linkedWith: 'ParamEyeRSmile', color: 'blue' },
  { id: 'ParamEyeRSmile',  label: 'Eye Smile R',   min: 0,   max: 1,   default: 0,    step: 0.01, group: 'Eyes',        tab: 'face', description: 'Right eye smile squint',       linkedWith: 'ParamEyeLSmile', color: 'blue' },
  { id: 'ParamEyeBallX',   label: 'Eye Ball X',    min: -1,  max: 1,   default: 0,    step: 0.01, group: 'Eyes',        tab: 'face', description: 'Gaze horizontal',              color: 'blue' },
  { id: 'ParamEyeBallY',   label: 'Eye Ball Y',    min: -1,  max: 1,   default: 0,    step: 0.01, group: 'Eyes',        tab: 'face', description: 'Gaze vertical',               color: 'blue' },
  { id: 'ParamPupilScale', label: 'Pupil Scale',   min: 0.5, max: 1.5, default: 1,    step: 0.01, group: 'Eyes',        tab: 'face', description: 'Pupil dilation',              color: 'blue' },
  // ── Face / Eyebrows ───────────────────────────────────────────────────
  { id: 'ParamBrowLY',     label: 'Brow L Y',      min: -1,  max: 1,   default: 0,    step: 0.01, group: 'Eyebrows',    tab: 'face', description: 'Left brow height',            linkedWith: 'ParamBrowRY',     color: 'violet' },
  { id: 'ParamBrowRY',     label: 'Brow R Y',      min: -1,  max: 1,   default: 0,    step: 0.01, group: 'Eyebrows',    tab: 'face', description: 'Right brow height',           linkedWith: 'ParamBrowLY',     color: 'violet' },
  { id: 'ParamBrowLAngle', label: 'Brow L Angle',  min: -1,  max: 1,   default: 0,    step: 0.01, group: 'Eyebrows',    tab: 'face', description: 'Left brow tilt',              linkedWith: 'ParamBrowRAngle', color: 'violet' },
  { id: 'ParamBrowRAngle', label: 'Brow R Angle',  min: -1,  max: 1,   default: 0,    step: 0.01, group: 'Eyebrows',    tab: 'face', description: 'Right brow tilt',             linkedWith: 'ParamBrowLAngle', color: 'violet' },
  { id: 'ParamBrowLForm',  label: 'Brow L Form',   min: -1,  max: 1,   default: 0,    step: 0.01, group: 'Eyebrows',    tab: 'face', description: 'Left brow curvature',         linkedWith: 'ParamBrowRForm',  color: 'violet' },
  { id: 'ParamBrowRForm',  label: 'Brow R Form',   min: -1,  max: 1,   default: 0,    step: 0.01, group: 'Eyebrows',    tab: 'face', description: 'Right brow curvature',        linkedWith: 'ParamBrowLForm',  color: 'violet' },
  // ── Face / Mouth ──────────────────────────────────────────────────────
  { id: 'ParamMouthOpenY', label: 'Mouth Open Y',  min: 0,   max: 1,   default: 0,    step: 0.01, group: 'Mouth',       tab: 'face', description: 'Mouth open amount',           color: 'amber' },
  { id: 'ParamMouthForm',  label: 'Mouth Form',    min: -1,  max: 1,   default: 0,    step: 0.01, group: 'Mouth',       tab: 'face', description: 'Smile (+1) to frown (-1)',    color: 'amber' },
  { id: 'ParamMouthWidth', label: 'Mouth Width',   min: 0.5, max: 1.5, default: 1,    step: 0.01, group: 'Mouth',       tab: 'face', description: 'Mouth horizontal stretch',    color: 'amber' },
  { id: 'ParamLipSync',    label: 'Lip Sync',      min: 0,   max: 1,   default: 0,    step: 0.01, group: 'Mouth',       tab: 'face', description: 'Lip sync / speaking shape',   color: 'amber' },
  { id: 'ParamMouthPuff',  label: 'Mouth Puff',    min: 0,   max: 1,   default: 0,    step: 0.01, group: 'Mouth',       tab: 'face', description: 'Cheek puff',                  color: 'amber' },
  // ── Face / General ────────────────────────────────────────────────────
  { id: 'ParamAngleX',     label: 'Face Angle X',  min: -30, max: 30,  default: 0,    step: 0.5,  group: 'Face General', tab: 'face', description: 'Head yaw',                  color: 'teal' },
  { id: 'ParamAngleY',     label: 'Face Angle Y',  min: -30, max: 30,  default: 0,    step: 0.5,  group: 'Face General', tab: 'face', description: 'Head pitch',                color: 'teal' },
  { id: 'ParamAngleZ',     label: 'Face Angle Z',  min: -30, max: 30,  default: 0,    step: 0.5,  group: 'Face General', tab: 'face', description: 'Head roll',                 color: 'teal' },
  { id: 'ParamCheek',      label: 'Cheek Blush',   min: 0,   max: 1,   default: 0,    step: 0.01, group: 'Face General', tab: 'face', description: 'Blush intensity',           color: 'rose' },
  { id: 'ParamFaceTense',  label: 'Face Tense',    min: 0,   max: 1,   default: 0,    step: 0.01, group: 'Face General', tab: 'face', description: 'Overall facial tension',    color: 'teal' },
  // ── Body / Upper Body ─────────────────────────────────────────────────
  { id: 'ParamBodyAngleX', label: 'Body Angle X',  min: -10, max: 10,  default: 0,    step: 0.1,  group: 'Upper Body',  tab: 'body', description: 'Torso lean left/right',       color: 'cyan' },
  { id: 'ParamBodyAngleY', label: 'Body Angle Y',  min: -10, max: 10,  default: 0,    step: 0.1,  group: 'Upper Body',  tab: 'body', description: 'Torso lean forward/back',     color: 'cyan' },
  { id: 'ParamBodyAngleZ', label: 'Body Angle Z',  min: -10, max: 10,  default: 0,    step: 0.1,  group: 'Upper Body',  tab: 'body', description: 'Torso rotation',              color: 'cyan' },
  { id: 'ParamShoulderL',  label: 'Shoulder L',    min: -1,  max: 1,   default: 0,    step: 0.01, group: 'Upper Body',  tab: 'body', description: 'Left shoulder raise/drop',    linkedWith: 'ParamShoulderR', color: 'cyan' },
  { id: 'ParamShoulderR',  label: 'Shoulder R',    min: -1,  max: 1,   default: 0,    step: 0.01, group: 'Upper Body',  tab: 'body', description: 'Right shoulder raise/drop',   linkedWith: 'ParamShoulderL', color: 'cyan' },
  { id: 'ParamBreath',     label: 'Breath',        min: 0,   max: 1,   default: 0,    step: 0.01, group: 'Upper Body',  tab: 'body', description: 'Breathing amplitude',         color: 'cyan' },
  // ── Body / Arms / Hands ───────────────────────────────────────────────
  { id: 'ParamArmL',       label: 'Arm L',         min: -1,  max: 1,   default: 0,    step: 0.01, group: 'Arms / Hands', tab: 'body', description: 'Left arm position',          linkedWith: 'ParamArmR',  color: 'indigo' },
  { id: 'ParamArmR',       label: 'Arm R',         min: -1,  max: 1,   default: 0,    step: 0.01, group: 'Arms / Hands', tab: 'body', description: 'Right arm position',         linkedWith: 'ParamArmL',  color: 'indigo' },
  { id: 'ParamHandL',      label: 'Hand L',        min: 0,   max: 1,   default: 0,    step: 0.01, group: 'Arms / Hands', tab: 'body', description: 'Left hand open/close',       linkedWith: 'ParamHandR', color: 'indigo' },
  { id: 'ParamHandR',      label: 'Hand R',        min: 0,   max: 1,   default: 0,    step: 0.01, group: 'Arms / Hands', tab: 'body', description: 'Right hand open/close',      linkedWith: 'ParamHandL', color: 'indigo' },
  // ── Body / Hair / Physics ─────────────────────────────────────────────
  { id: 'ParamHairFront',  label: 'Hair Front',    min: -1,  max: 1,   default: 0,    step: 0.01, group: 'Hair / Physics', tab: 'body', description: 'Front hair sway',          color: 'lime' },
  { id: 'ParamHairSide',   label: 'Hair Side',     min: -1,  max: 1,   default: 0,    step: 0.01, group: 'Hair / Physics', tab: 'body', description: 'Side hair sway',           color: 'lime' },
  { id: 'ParamHairBack',   label: 'Hair Back',     min: -1,  max: 1,   default: 0,    step: 0.01, group: 'Hair / Physics', tab: 'body', description: 'Back hair sway',           color: 'lime' },
  { id: 'ParamHairFluffy', label: 'Hair Fluffy',   min: 0,   max: 1,   default: 0,    step: 0.01, group: 'Hair / Physics', tab: 'body', description: 'Hair volume',              color: 'lime' },
  // ── Motion / Idle ─────────────────────────────────────────────────────
  { id: 'IdleAmplitude',   label: 'Idle Amplitude', min: 0,  max: 1,   default: 0.3,  step: 0.01, group: 'Idle Motion',  tab: 'motion', description: 'How much idle sway moves',  color: 'orange' },
  { id: 'IdleSpeed',       label: 'Idle Speed',     min: 0.1,max: 3,   default: 1,    step: 0.1,  group: 'Idle Motion',  tab: 'motion', description: 'Speed of idle cycle',       color: 'orange' },
  { id: 'BlinkInterval',   label: 'Blink Interval', min: 1,  max: 10,  default: 4,    step: 0.1,  group: 'Idle Motion',  tab: 'motion', description: 'Seconds between blinks',    color: 'orange' },
  { id: 'BlinkSpeed',      label: 'Blink Speed',    min: 0.05,max: 0.5,default: 0.15, step: 0.01, group: 'Idle Motion',  tab: 'motion', description: 'Duration of one blink',     color: 'orange' },
  // ── Motion / Transition ───────────────────────────────────────────────
  { id: 'TransitionDuration', label: 'Transition Time', min: 0.1, max: 2, default: 0.5, step: 0.05, group: 'Transition', tab: 'motion', description: 'Blend time (seconds)', color: 'yellow' },
  { id: 'Overshoot',       label: 'Overshoot',      min: 0,  max: 0.5, default: 0,    step: 0.01, group: 'Transition',  tab: 'motion', description: 'Bounce on transitions',     color: 'yellow' },
  { id: 'Damping',         label: 'Damping',        min: 0,  max: 1,   default: 0.5,  step: 0.01, group: 'Transition',  tab: 'motion', description: 'Spring damping',            color: 'yellow' },
  // ── Motion / Micro-Expressions ────────────────────────────────────────
  { id: 'MicroJitter',     label: 'Jitter Amount',  min: 0,  max: 0.1, default: 0.02, step: 0.005,group: 'Micro-Expressions', tab: 'motion', description: 'Random micro-movement', color: 'pink' },
  { id: 'MicroJitterSpeed',label: 'Jitter Speed',   min: 0.1,max: 5,   default: 1,    step: 0.1,  group: 'Micro-Expressions', tab: 'motion', description: 'Micro-jitter cycle speed', color: 'pink' },
  { id: 'GazeWander',      label: 'Gaze Wander',    min: 0,  max: 1,   default: 0.1,  step: 0.01, group: 'Micro-Expressions', tab: 'motion', description: 'Random subtle eye movement', color: 'pink' },
  { id: 'GazeWanderSpeed', label: 'Gaze Wander Spd',min: 0.1,max: 3,  default: 0.5,  step: 0.1,  group: 'Micro-Expressions', tab: 'motion', description: 'Gaze wandering speed', color: 'pink' },
];

export const FACE_PARAMS = PARAMETER_DEFINITIONS.filter(p => p.tab === 'face');
export const BODY_PARAMS = PARAMETER_DEFINITIONS.filter(p => p.tab === 'body');
export const MOTION_PARAMS = PARAMETER_DEFINITIONS.filter(p => p.tab === 'motion');

// EasingType is a special dropdown-only param, not in the slider list
export const EASING_TYPES = ['linear', 'easeIn', 'easeOut', 'easeInOut', 'spring'] as const;
export type EasingType = (typeof EASING_TYPES)[number];

/** Build initial values map from defaults */
export function buildDefaultValues(): Record<string, number> {
  return Object.fromEntries(PARAMETER_DEFINITIONS.map(p => [p.id, p.default]));
}
