// Synthetic-only OP-007 rule evaluator. Not a clinical decision-support engine.
export function totalLoss(event) {
  return (event.measurements || []).reduce((sum, item) => sum + Number(item.value || 0), 0);
}
export function evaluateSyntheticAlerts(event) {
  const loss = totalLoss(event);
  const latest = parameter => (event.observations || [])
    .filter(item => item.parameter === parameter && Number.isFinite(Number(item.value)) && Number.isFinite(Date.parse(item.measuredAt)))
    .sort((a, b) => Date.parse(b.measuredAt) - Date.parse(a.measuredAt))[0] || null;
  const pulse = latest('Pulse rate');
  const systolic = latest('Systolic blood pressure');
  const diastolic = latest('Diastolic blood pressure');
  const abnormal = [];
  if (pulse && Number(pulse.value) > 100) abnormal.push('Pulse rate >100 bpm');
  if (systolic && Number(systolic.value) < 100) abnormal.push('Systolic BP <100 mmHg');
  if (diastolic && Number(diastolic.value) < 60) abnormal.push('Diastolic BP <60 mmHg');
  if (pulse && systolic && Number(systolic.value) > 0 && Number(pulse.value) / Number(systolic.value) > 1) abnormal.push('Shock index >1 (pulse ÷ systolic BP)');
  const rules = [];
  if (loss >= 500) rules.push({ code: 'PPH-LOSS-500', title: 'Synthetic trigger: blood-loss threshold', reason: 'Recorded cumulative blood loss is at least 500 mL.' });
  if (loss >= 300 && abnormal.length) rules.push({ code: 'PPH-LOSS-300-HAEMO', title: 'Synthetic trigger: blood loss plus observation', reason: 'Recorded cumulative blood loss is at least 300 mL and at least one configured observation comparison is met.' });
  return { loss, abnormal, rules, latest: { pulse, systolic, diastolic }, freshness: 'not_assessed' };
}
