import React, { useEffect, useRef } from 'react';
import { useDebugStore } from '../store/useDebugStore';

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

export const SvgFacePreview = React.memo(() => {
  const values = useDebugStore(s => s.values);
  const breathAnimRef = useRef(0);
  const svgRef = useRef<SVGSVGElement>(null);

  // Destructure values
  const eyeLOpen = clamp(values['ParamEyeLOpen'] ?? 1, 0, 1);
  const eyeROpen = clamp(values['ParamEyeROpen'] ?? 1, 0, 1);
  const eyeLSmile = clamp(values['ParamEyeLSmile'] ?? 0, 0, 1);
  const eyeRSmile = clamp(values['ParamEyeRSmile'] ?? 0, 0, 1);
  const eyeBallX = clamp(values['ParamEyeBallX'] ?? 0, -1, 1);
  const eyeBallY = clamp(values['ParamEyeBallY'] ?? 0, -1, 1);
  const pupilScale = clamp(values['ParamPupilScale'] ?? 1, 0.5, 1.5);
  const browLY = clamp(values['ParamBrowLY'] ?? 0, -1, 1);
  const browRY = clamp(values['ParamBrowRY'] ?? 0, -1, 1);
  const browLAngle = clamp(values['ParamBrowLAngle'] ?? 0, -1, 1);
  const browRAngle = clamp(values['ParamBrowRAngle'] ?? 0, -1, 1);
  const mouthOpenY = clamp(values['ParamMouthOpenY'] ?? 0, 0, 1);
  const mouthForm = clamp(values['ParamMouthForm'] ?? 0, -1, 1);
  const mouthWidth = clamp(values['ParamMouthWidth'] ?? 1, 0.5, 1.5);
  const cheek = clamp(values['ParamCheek'] ?? 0, 0, 1);
  const angleX = clamp(values['ParamAngleX'] ?? 0, -30, 30);
  const angleY = clamp(values['ParamAngleY'] ?? 0, -30, 30);
  const angleZ = clamp(values['ParamAngleZ'] ?? 0, -30, 30);
  const breath = clamp(values['ParamBreath'] ?? 0, 0, 1);
  const bodyAngleX = clamp(values['ParamBodyAngleX'] ?? 0, -10, 10);
  const bodyAngleZ = clamp(values['ParamBodyAngleZ'] ?? 0, -10, 10);
  const shoulderL = clamp(values['ParamShoulderL'] ?? 0, -1, 1);
  const shoulderR = clamp(values['ParamShoulderR'] ?? 0, -1, 1);

  // Breathing animation
  useEffect(() => {
    if (breath <= 0) return;
    let raf: number;
    const animate = () => {
      breathAnimRef.current = (breathAnimRef.current + 0.02) % (2 * Math.PI);
      // Force React to re-render by triggering a state update isn't ideal at 60fps.
      // Instead, we use direct DOM manipulation for the breath animation.
      const bodyEl = svgRef.current?.querySelector('#body-group') as SVGElement | null;
      if (bodyEl) {
        const breathOffset = Math.sin(breathAnimRef.current) * breath * 4;
        bodyEl.style.transform = `translateY(${breathOffset}px)`;
      }
      raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [breath]);

  // SVG coordinate space: 200x280, head centered at (100, 110)
  const CX = 100, CY = 110, HR = 52; // head center and radius

  // Head transform based on angles
  const headSkewX = angleX * 0.4;
  const headTranslateY = -angleY * 0.5;
  const headRotate = angleZ;

  // Eye positions
  const eyeLX = CX - 22 + angleX * 0.3;
  const eyeRX = CX + 22 + angleX * 0.3;
  const eyeY = CY - 8 + angleY * 0.3;

  // Eye heights
  const eyeLH = Math.max(1, eyeLOpen * 10 - eyeLSmile * 5);
  const eyeRH = Math.max(1, eyeROpen * 10 - eyeRSmile * 5);

  // Pupil offset
  const pupilOffX = eyeBallX * 5;
  const pupilOffY = eyeBallY * -4;

  // Brow positions
  const browLXL = eyeLX - 14, browLXR = eyeLX + 14;
  const browLYL = eyeY - 16 + browLY * 8 + browLAngle * 5;
  const browLYR = eyeY - 16 + browLY * 8 - browLAngle * 5;
  const browRXL = eyeRX - 14, browRXR = eyeRX + 14;
  const browRYL = eyeY - 16 + browRY * 8 + browRAngle * 5;
  const browRYR = eyeY - 16 + browRY * 8 - browRAngle * 5;

  // Mouth
  const mouthY = CY + 28 + angleY * 0.2;
  const mouthHalfW = 20 * mouthWidth;
  const mouthCtrlY = mouthY + mouthForm * 12 + mouthOpenY * 4;
  const mouthOpenHeight = mouthOpenY * 14;
  const lipY = mouthY + mouthOpenHeight;

  // Body transform
  const bodyRotate = bodyAngleX * 1.5 + bodyAngleZ;

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 200 280"
      className="w-full h-full select-none"
      style={{ background: 'transparent' }}
    >
      {/* Body */}
      <g id="body-group" style={{ transformOrigin: '100px 200px', transform: `rotate(${bodyRotate}deg)` }}>
        {/* Neck */}
        <rect x="88" y="162" width="24" height="22" rx="4" fill="#c9a87c" />

        {/* Torso */}
        <ellipse cx="100" cy="220" rx="40" ry="32" fill="#8b5cf6" />

        {/* Left shoulder */}
        <ellipse
          cx={62 - shoulderL * 4}
          cy={192 - shoulderL * 8}
          rx="14" ry="10"
          fill="#7c3aed"
          style={{ transform: `rotate(${-20 - shoulderL * 15}deg)`, transformOrigin: '75px 195px' }}
        />
        {/* Right shoulder */}
        <ellipse
          cx={138 + shoulderR * 4}
          cy={192 - shoulderR * 8}
          rx="14" ry="10"
          fill="#7c3aed"
          style={{ transform: `rotate(${20 + shoulderR * 15}deg)`, transformOrigin: '125px 195px' }}
        />
      </g>

      {/* Head group with rotation */}
      <g
        style={{
          transform: `rotate(${headRotate}deg) skewX(${headSkewX * 0.3}deg) translateY(${headTranslateY}px)`,
          transformOrigin: `${CX}px ${CY}px`,
        }}
      >
        {/* Head shape */}
        <ellipse cx={CX} cy={CY} rx={HR} ry={HR * 1.1} fill="#f5d5b0" />

        {/* Cheek blush */}
        {cheek > 0.05 && (
          <>
            <ellipse cx={CX - 30} cy={CY + 15} rx={14} ry={8} fill={`rgba(255,100,100,${cheek * 0.4})`} />
            <ellipse cx={CX + 30} cy={CY + 15} rx={14} ry={8} fill={`rgba(255,100,100,${cheek * 0.4})`} />
          </>
        )}

        {/* Left eyebrow */}
        <path
          d={`M${browLXL},${browLYL} Q${(browLXL + browLXR) / 2},${Math.min(browLYL, browLYR) - 3} ${browLXR},${browLYR}`}
          stroke="#5b3a20"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />

        {/* Right eyebrow */}
        <path
          d={`M${browRXL},${browRYL} Q${(browRXL + browRXR) / 2},${Math.min(browRYL, browRYR) - 3} ${browRXR},${browRYR}`}
          stroke="#5b3a20"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />

        {/* Left eye white */}
        <ellipse cx={eyeLX} cy={eyeY} rx={11} ry={Math.max(0.5, eyeLH)} fill="white" stroke="#ddd" strokeWidth="0.5" />
        {/* Left pupil */}
        {eyeLOpen > 0.1 && (
          <ellipse
            cx={eyeLX + pupilOffX}
            cy={eyeY + pupilOffY}
            rx={4 * pupilScale}
            ry={Math.min(4 * pupilScale, eyeLH * 0.9)}
            fill="#2d1a08"
          />
        )}
        {/* Left eye smile overlay */}
        {eyeLSmile > 0.3 && (
          <path
            d={`M${eyeLX - 11},${eyeY} Q${eyeLX},${eyeY + eyeLSmile * 6} ${eyeLX + 11},${eyeY}`}
            fill="#f5d5b0"
          />
        )}

        {/* Right eye white */}
        <ellipse cx={eyeRX} cy={eyeY} rx={11} ry={Math.max(0.5, eyeRH)} fill="white" stroke="#ddd" strokeWidth="0.5" />
        {/* Right pupil */}
        {eyeROpen > 0.1 && (
          <ellipse
            cx={eyeRX + pupilOffX}
            cy={eyeY + pupilOffY}
            rx={4 * pupilScale}
            ry={Math.min(4 * pupilScale, eyeRH * 0.9)}
            fill="#2d1a08"
          />
        )}
        {/* Right eye smile overlay */}
        {eyeRSmile > 0.3 && (
          <path
            d={`M${eyeRX - 11},${eyeY} Q${eyeRX},${eyeY + eyeRSmile * 6} ${eyeRX + 11},${eyeY}`}
            fill="#f5d5b0"
          />
        )}

        {/* Nose */}
        <path d={`M${CX - 4},${CY + 15} Q${CX},${CY + 22} ${CX + 4},${CY + 15}`} stroke="#c9a87c" strokeWidth="1.5" fill="none" />

        {/* Mouth */}
        {mouthOpenHeight < 2 ? (
          /* Closed mouth - curved line */
          <path
            d={`M${CX - mouthHalfW},${mouthY} Q${CX},${mouthCtrlY} ${CX + mouthHalfW},${mouthY}`}
            stroke="#a0522d"
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
          />
        ) : (
          /* Open mouth */
          <path
            d={`M${CX - mouthHalfW},${mouthY} Q${CX},${mouthCtrlY - 4} ${CX + mouthHalfW},${mouthY} Q${CX},${lipY + mouthForm * 6} ${CX - mouthHalfW},${mouthY}`}
            fill="#7b2d2d"
            stroke="#a0522d"
            strokeWidth="1.5"
          />
        )}

        {/* Hair */}
        <ellipse cx={CX} cy={CY - HR * 0.8} rx={HR + 4} ry={HR * 0.5} fill="#2d1a08" />
        <ellipse cx={CX - HR} cy={CY - 10} rx={10} ry={20} fill="#2d1a08" />
        <ellipse cx={CX + HR} cy={CY - 10} rx={10} ry={20} fill="#2d1a08" />
      </g>
    </svg>
  );
});
SvgFacePreview.displayName = 'SvgFacePreview';
