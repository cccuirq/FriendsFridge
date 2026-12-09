import { HttpError } from '../../utils/http.js';
import { recognitionIngredients } from '../../../shared/recognition-ingredients.js';

const names = new Set(recognitionIngredients.map((item) => item.name));
const score = (value) => Number.isFinite(value) && value >= 0 && value <= 1;
const invalid = () => new HttpError(502, 'INVALID_RECOGNITION_RESPONSE', 'Photo recognition returned an invalid result. Please retry or add ingredients manually.');

// Treat the model service as an input boundary, before names/boxes reach the UI.
export function validateRecognitionResult(data) {
  const { width, height } = data?.image || {};
  if (data?.source !== 'model' || typeof data.model !== 'string' || !data.model.length || data.model.length > 200
      || !Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1 || width * height > 20_000_000
      || !Array.isArray(data.detections) || data.detections.length > 50) throw invalid();
  for (const item of data.detections) {
    if (!item || !names.has(item.name) || !Array.isArray(item.box) || item.box.length !== 4
        || !item.box.every(Number.isFinite)) throw invalid();
    const [x1, y1, x2, y2] = item.box;
    if (x1 < 0 || y1 < 0 || x2 > width || y2 > height || x2 <= x1 || y2 <= y1) throw invalid();
    if (item.confidence === null) {
      if (item.review_required !== true || item.method !== 'yolo-world+clip'
          || typeof item.detector_name !== 'string' || ![...names, 'bowl', 'paper bag'].includes(item.detector_name)
          || !score(item.detector_confidence)) throw invalid();
    } else if (!score(item.confidence)) throw invalid();
  }
  return data;
}

export async function modelJson(response) {
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > 64 * 1024) throw invalid();
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString()); }
  catch { throw invalid(); }
}
