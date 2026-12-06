import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateSyntheticAlerts } from '../public/op007/alert-engine.js';
import { validateSyntheticObservation } from '../public/op007/validation.js';
const observation = (parameter, value, minute = 0, unit = 'bpm') => ({ parameter, value: String(value), unit, measuredAt: new Date(Date.UTC(2026,0,1,0,minute)).toISOString() });
const event = (loss = [], observations = []) => ({ measurements: loss.map(value => ({ value })), observations });
const cases = [
  ['empty event', event(), 0],
  ['299 mL', event([299]), 0],
  ['300 mL without abnormal observation', event([300]), 0],
  ['300 mL plus pulse 101', event([300],[observation('Pulse rate',101)]), 1],
  ['300 mL plus systolic 99', event([300],[observation('Systolic blood pressure',99,0,'mmHg')]), 1],
  ['300 mL plus diastolic 59', event([300],[observation('Diastolic blood pressure',59,0,'mmHg')]), 1],
  ['strict boundaries 100/100', event([300],[observation('Pulse rate',100),observation('Systolic blood pressure',100,0,'mmHg')]), 0],
  ['shock-index comparison', event([300],[observation('Pulse rate',101),observation('Systolic blood pressure',100,0,'mmHg')]), 1],
  ['500 mL without observations', event([500]), 1],
  ['latest timestamp wins', event([300],[observation('Pulse rate',101,0),observation('Pulse rate',96,1)]), 0],
  ['missing observations remain missing', event([300]), 0],
  ['demo record', event([120,85,60],[observation('Pulse rate',96)]), 0]
];
for (const [name, input, expected] of cases) test(name, () => assert.equal(evaluateSyntheticAlerts(input).rules.length, expected));
test('removing latest abnormal observation recalculates', () => {
  const input = event([300],[observation('Pulse rate',96,0),observation('Pulse rate',101,1)]);
  assert.equal(evaluateSyntheticAlerts(input).rules.length,1);
  input.observations = input.observations.filter(x => x.value !== '101');
  assert.equal(evaluateSyntheticAlerts(input).rules.length,0);
});
test('freshness is explicitly not assessed', () => assert.equal(evaluateSyntheticAlerts(event()).freshness,'not_assessed'));
test('observation units and bounds are enforced', () => {
  assert.equal(validateSyntheticObservation('Pulse rate',99,'bpm').valid,true);
  assert.equal(validateSyntheticObservation('Pulse rate',99,'mmHg').valid,false);
  assert.equal(validateSyntheticObservation('Pulse rate',301,'bpm').valid,false);
  assert.equal(validateSyntheticObservation('Oxygen saturation',101,'%').valid,false);
  assert.equal(validateSyntheticObservation('Other',4,'index').valid,true);
});
