import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quantityHundredths } from '../../public/js/pages/recognition/recognition.js';
import { validateRecognitionResult, modelJson } from '../../src/modules/recognition/result.js';

test('recognition quantities preserve decimal units and reject rounding/overflow', () => {
  for (const [input, expected] of [['1', 100], ['0.01', 1], ['125.25', 12525], ['0002.50', 250], ['90071992547409.91', Number.MAX_SAFE_INTEGER]]) {
    assert.equal(quantityHundredths(input), expected);
  }
  for (const input of ['', '0', '-1', '1.001', '1e3', 'Infinity', '90071992547409.92', '90071992547409.93']) assert.equal(quantityHundredths(input), null);
});

const result = (detection = { name: 'egg', confidence: .7, box: [0, 0, 5, 5] }) => ({
  source: 'model', model: 'TEST-CONTRACT', image: { width: 10, height: 10 }, detections: [detection],
});

test('model contract accepts real-style review provenance and empty results', () => {
  const reviewed = result({ name: 'sugar', confidence: null, review_required: true, method: 'yolo-world+clip', detector_name: 'bowl', detector_confidence: .8, box: [0, 0, 5, 5] });
  assert.equal(validateRecognitionResult(reviewed), reviewed);
  assert.equal(validateRecognitionResult({ ...result(), detections: [] }).detections.length, 0);
});

test('malformed model output cannot become editable inventory suggestions', () => {
  const base = result();
  const detection = base.detections[0];
  const bad = [null, {}, { ...base, image: { width: 0, height: 10 } }, { ...base, detections: Array(51).fill(detection) },
    ...[{ name: 'not-in-catalog' }, { confidence: null }, { confidence: 1.1 }, { confidence: NaN },
      { box: [-1, 0, 5, 5] }, { box: [5, 0, 2, 5] }, { box: [0, 0, 11, 5] }, { box: [0, 0, Infinity, 5] }].map(patch => result({ ...detection, ...patch }))];
  for (const value of bad) assert.throws(() => validateRecognitionResult(value), { status: 502 });
});

test('upstream response size and JSON parsing are bounded', async () => {
  await assert.rejects(modelJson(new Response('x'.repeat(65537))), { status: 502 });
  await assert.rejects(modelJson(new Response('bad-json')), { status: 502 });
  assert.deepEqual(await modelJson(new Response('{"status":"ready"}')), { status: 'ready' });
});
