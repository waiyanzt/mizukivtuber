/**
 * Rig Automation Service
 * ─────────────────────────────────────────────────────────────────────────────
 * Uses Claude to generate Live2D expression files (.exp3.json) for Mizuki
 * based on her actual parameter list from mizuki.cdi3.json.
 *
 * Each expression is a set of parameter overrides that define a facial pose.
 * Claude receives the full parameter list + emotion name and returns the values.
 */

const fs = require('fs');
const path = require('path');
const Anthropic = require('@anthropic-ai/sdk');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const MODEL_DIR = path.join(__dirname, '../../public/models/Mizuki');
const CDI_PATH  = path.join(MODEL_DIR, 'mizuki.cdi3.json');
const MODEL3_PATH = path.join(MODEL_DIR, 'mizuki.model3.json');

// ─── Controllable face parameters ────────────────────────────────────────────
// Only these are useful for expressions — physics/rotation chain params are excluded
const EXPRESSION_PARAMS = [
  { id: 'ParamEyeLOpen',   note: 'Left Eye Open/Close (0=closed, 1=open)' },
  { id: 'ParamEyeROpen',   note: 'Right Eye Open/Close (0=closed, 1=open)' },
  { id: 'ParamEyeLSmile',  note: 'Left Eye Smile Squint (0=normal, 1=squinted)' },
  { id: 'ParamEyeRSmile',  note: 'Right Eye Smile Squint (0=normal, 1=squinted)' },
  { id: 'Param49',         note: 'Wide Eyes / Stare (0=normal, 1=wide)' },
  { id: 'ParamBrowLY',     note: 'Left Brow Up/Down (-1=down, 1=up)' },
  { id: 'ParamBrowRY',     note: 'Right Brow Up/Down (-1=down, 1=up)' },
  { id: 'ParamBrowLAngle', note: 'Left Brow Angle (inner up=sad, inner down=angry)' },
  { id: 'ParamBrowRAngle', note: 'Right Brow Angle (inner up=sad, inner down=angry)' },
  { id: 'ParamBrowLForm',  note: 'Left Brow Shape (-1 to 1)' },
  { id: 'ParamBrowRForm',  note: 'Right Brow Shape (-1 to 1)' },
  { id: 'ParamMouthForm',  note: 'Mouth Shape (-1=frown, 0=neutral, 1=smile)' },
  { id: 'ParamMouthOpenY', note: 'Mouth Open Amount (0=closed, 1=open)' },
  { id: 'ParamCheek',      note: 'Cheek Blush (0=none, 1=full blush)' },
  { id: 'Param46',         note: 'Puffed Cheeks (0=normal, 1=puffed)' },
  { id: 'Param47',         note: 'Jaw (0=normal, 1=open)' },
];

/**
 * Calls Claude to generate an expression config for a given emotion.
 * @param {string} emotion - e.g. "happy", "angry", "surprised"
 * @returns {Promise<{ Id: string, Value: number, Blend: string }[]>}
 */
async function generateExpressionParams(emotion) {
  const paramList = EXPRESSION_PARAMS
    .map(p => `  - ${p.id}: ${p.note}`)
    .join('\n');

  const prompt = `You are a Live2D rigger creating an expression config for an anime bunny-girl character named Mizuki.

Emotion to express: "${emotion}"

Available face parameters (only use these):
${paramList}

Rules:
- Only include parameters that differ from their neutral/default value
- Neutral defaults: EyeLOpen=1, EyeROpen=1, EyeLSmile=0, EyeRSmile=0, all Brow params=0, MouthForm=0, MouthOpenY=0, ParamCheek=0, Param46=0, Param47=0, Param49=0
- Values must stay within their described range
- Make the expression clear and readable — exaggerate slightly for expressiveness
- Symmetric expressions (happy, sad, angry) should have matching L/R values

Return ONLY a valid JSON array, no explanation:
[
  { "Id": "ParamMouthForm", "Value": 1.0, "Blend": "Overwrite" },
  ...
]`;

  const response = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 512,
    messages: [{ role: 'user', content: prompt }],
  });

  const text = response.content[0].text.trim();

  // Strip markdown code fences if present
  const cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  return JSON.parse(cleaned);
}

/**
 * Generates a .exp3.json file for one emotion and saves it to the model dir.
 * @param {string} emotion
 * @returns {Promise<string>} - filename written
 */
async function generateExpression(emotion) {
  console.log(`[Rig] Generating expression: ${emotion}...`);
  const params = await generateExpressionParams(emotion);

  const exp3 = {
    Type: 'Live2D Expression',
    Parameters: params,
  };

  const filename = `mizuki_${emotion}.exp3.json`;
  const filepath = path.join(MODEL_DIR, filename);
  fs.writeFileSync(filepath, JSON.stringify(exp3, null, '\t'), 'utf-8');
  console.log(`[Rig] Written: ${filename} (${params.length} params)`);
  return filename;
}

/**
 * Updates mizuki.model3.json to include all generated expression files.
 * @param {{ name: string, file: string }[]} expressions
 */
function updateModelManifest(expressions) {
  const model3 = JSON.parse(fs.readFileSync(MODEL3_PATH, 'utf-8'));
  model3.FileReferences.Expressions = expressions;
  fs.writeFileSync(MODEL3_PATH, JSON.stringify(model3, null, '\t'), 'utf-8');
  console.log(`[Rig] model3.json updated with ${expressions.length} expression(s)`);
}

module.exports = { generateExpression, updateModelManifest, EXPRESSION_PARAMS };
