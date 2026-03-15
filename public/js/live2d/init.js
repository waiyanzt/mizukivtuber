/**
 * Mizuki — Live2D Initialization
 * ─────────────────────────────────────────────────────────────────────────────
 * Bootstraps the Live2D model, PixiJS renderer, and all companion layers:
 *  - EmotionRig   : spring-based facial expression control
 *  - IdleLayer    : breath / sway / blink animations
 *  - SpinLayer    : spin animations
 *  - FaceTracker  : optional MediaPipe FaceMesh camera input
 *
 * Exposes window.debug in the browser console for Live2D development:
 *   debug.setEmotion(tag)      — spring-interpolate to emotion
 *   debug.snapEmotion(tag)     — instant snap (scene cut)
 *   debug.testAllEmotions()    — cycle all 9 emotions, 1.5s each
 *   debug.calibrate()          — recalibrate face tracker neutral
 *   debug.toggleCamera()       — switch camera on / off
 *   debug.spin(dir)            — spin animation ('left' | 'right')
 *   debug.chat(msg)            — test streaming pipeline from console
 *
 * Dependencies (must load before this file):
 *   live2dcubismcore.min.js, pixi.js, pixi-live2d-display cubism4.min.js
 *   spring.js, emotionRig.js, idle.js, spin.js, faceTracker.js, companion.js
 */

const MODEL_PATH = '/models/Mizuki/mizuki.model3.json';

(async () => {
  // ── 1. Load Live2D model ──────────────────────────────────────────────────
  const canvas = document.getElementById('live2d-canvas');
  const { Live2DModel } = PIXI.live2d;

  const app = new PIXI.Application({
    view:            canvas,
    autoStart:       true,
    backgroundAlpha: 0,
    antialias:       true,
    resizeTo:        window,
    resolution:      window.devicePixelRatio || 1,
  });

  const model = await Live2DModel.from(MODEL_PATH, { autoInteract: false });
  app.stage.addChild(model);

  function fit() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    model.scale.set((h * 1.0) / model.height);
    model.x = w / 2;
    model.y = h * 0.5;
    model.anchor.set(0.5, 0.5);
  }
  fit();
  window.addEventListener('resize', fit);

  // ── 2. EmotionRig ─────────────────────────────────────────────────────────
  const emotionRig = new EmotionRig(model);
  emotionRig.setEmotion('neutral', true); // snap to clean baseline

  // ── 3. IdleLayer ──────────────────────────────────────────────────────────
  const idleLayer = new IdleLayer(model);

  // ── 3b. SpinLayer ─────────────────────────────────────────────────────────
  const spinLayer = new SpinLayer(model);

  // ── 4. FaceTracker ────────────────────────────────────────────────────────
  let faceTracker;

  // ── 5. Start camera — fall back to NullFaceTracker if denied ──────────────
  try {
    await navigator.mediaDevices.getUserMedia({ video: true });
    faceTracker = new FaceTracker((data) => emotionRig.setFaceData(data));
    await faceTracker.start();
    console.log('[Mizuki] Camera started ✨');
  } catch (err) {
    console.warn('[Mizuki] Camera unavailable — using NullFaceTracker:', err.message);
    faceTracker = new NullFaceTracker((data) => emotionRig.setFaceData(data));
    await faceTracker.start();
  }

  // ── 6. Render loop ────────────────────────────────────────────────────────
  let lastTime = performance.now();

  app.ticker.add(() => {
    const now = performance.now();
    const dt  = Math.min((now - lastTime) / 1000, 0.05);
    lastTime  = now;

    emotionRig.update(dt);

    // idleLayer.currentEmotion = emotionRig.currentEmotion;
    // idleLayer.update(dt);

    // spinLayer.update(dt);

    // model.update() and renderer.render() are handled by PixiJS autoStart
  });

  // ── Debug console API ─────────────────────────────────────────────────────
  const EMOTION_TAGS = [
    'joy', 'shy', 'sad', 'angry', 'surprised',
    'thinking', 'excited', 'sleepy', 'neutral',
  ];

  window.debug = {
    /** Spring-interpolate to emotion */
    setEmotion:  (tag) => emotionRig.setEmotion(tag),

    /** Instant snap to emotion (scene cut) */
    snapEmotion: (tag) => emotionRig.setEmotion(tag, true),

    /** Re-calibrate face tracker neutral pose */
    calibrate:   () => faceTracker.calibrate(),

    /** Stop / restart the face tracker */
    toggleCamera: (() => {
      let cameraOn = !(faceTracker instanceof NullFaceTracker);
      return async () => {
        faceTracker.stop();
        if (cameraOn) {
          faceTracker = new NullFaceTracker((data) => emotionRig.setFaceData(data));
          await faceTracker.start();
          cameraOn = false;
          console.log('[debug] Camera OFF — using NullFaceTracker');
        } else {
          try {
            faceTracker = new FaceTracker((data) => emotionRig.setFaceData(data));
            await faceTracker.start();
            cameraOn = true;
            console.log('[debug] Camera ON');
          } catch (err) {
            faceTracker = new NullFaceTracker((data) => emotionRig.setFaceData(data));
            await faceTracker.start();
            console.warn('[debug] Camera failed — staying on NullFaceTracker:', err.message);
          }
        }
      };
    })(),

    /** Cycle through all 9 emotions, 1.5s each, logging each one */
    testAllEmotions: () => {
      console.log('[debug] Starting emotion cycle:', EMOTION_TAGS.join(', '));
      EMOTION_TAGS.forEach((tag, i) => {
        setTimeout(() => {
          console.log(`[debug] → ${tag}`);
          emotionRig.setEmotion(tag);
        }, i * 1500);
      });
      setTimeout(() => {
        emotionRig.setEmotion('neutral');
        console.log('[debug] Emotion cycle complete → neutral');
      }, EMOTION_TAGS.length * 1500);
    },

    /** Spin animations */
    spin:     (dir = 'right') => spinLayer.spin({ direction: dir }),
    spinFast: ()              => spinLayer.spin({ speed: 'fast' }),
    spinSlow: ()              => spinLayer.spin({ speed: 'slow' }),

    /** Send a test message through the streaming pipeline */
    chat: (msg) => streamResponse(
      msg || 'Say hello!',
      emotionRig,
      (chunk) => process.stdout && process.stdout.write
        ? process.stdout.write(chunk)
        : console.log(chunk),
    ),
  };

  console.log('[Mizuki] Ready ✨  Try: debug.testAllEmotions()');
})();
