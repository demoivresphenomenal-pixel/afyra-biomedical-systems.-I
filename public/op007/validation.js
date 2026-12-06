// Input validation for synthetic OP-007 records. Bounds are engineering guardrails,
// not clinical reference ranges or interpretation limits.
const units = {
  'Pulse rate': { unit: 'bpm', min: 20, max: 300 },
  'Systolic blood pressure': { unit: 'mmHg', min: 30, max: 300 },
  'Diastolic blood pressure': { unit: 'mmHg', min: 10, max: 200 },
  'Respiratory rate': { unit: '/min', min: 1, max: 100 },
  'Temperature': { unit: '°C', min: 25, max: 45 },
  'Oxygen saturation': { unit: '%', min: 0, max: 100 }
};
export function validateSyntheticObservation(parameter, rawValue, rawUnit) {
  const value = Number(rawValue);
  const unit = String(rawUnit || '').trim();
  if (!Number.isFinite(value)) return { valid: false, message: 'Enter a finite numeric value.' };
  if (units[parameter]) {
    const spec = units[parameter];
    if (unit !== spec.unit) return { valid: false, message: parameter + ' requires unit ' + spec.unit + '.' };
    if (value < spec.min || value > spec.max) return { valid: false, message: 'Value is outside the configured engineering input bounds (' + spec.min + '–' + spec.max + ' ' + spec.unit + ').' };
  } else if (parameter === 'Other') {
    if (!unit || unit.length > 16) return { valid: false, message: 'Other observations require a unit of 1–16 characters.' };
    if (value < -100000 || value > 100000) return { valid: false, message: 'Value exceeds the configured input bounds.' };
  } else return { valid: false, message: 'Select a supported parameter.' };
  return { valid: true, value, unit };
}
