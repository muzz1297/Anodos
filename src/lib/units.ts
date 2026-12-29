export type WeightUnit = 'kg' | 'lb';

const LB_PER_KG = 2.2046226218;

export const convertWeight = (
  weight: number,
  from: WeightUnit,
  to: WeightUnit
) => {
  if (from === to) return weight;
  return from === 'kg' ? weight * LB_PER_KG : weight / LB_PER_KG;
};

/** A weight stored in kg, shown in the user's unit. */
export const formatWeight = (kg: number, unit: WeightUnit) =>
  convertWeight(kg, 'kg', unit).toFixed(1);

/** Keeps typed weights parseable: digits and one decimal point. */
export const cleanWeightInput = (value: string) => {
  const [whole, ...decimals] = value
    .replace(/,/g, '.')
    .replace(/[^0-9.]/g, '')
    .split('.');

  return decimals.length ? `${whole}.${decimals.join('')}` : whole;
};

export const cleanRepsInput = (value: string) => value.replace(/[^0-9]/g, '');
