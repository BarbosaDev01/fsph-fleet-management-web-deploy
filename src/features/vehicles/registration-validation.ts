import type { Dto } from '@/shared/api/types';

export type VehicleRecord = Dto['VehicleResponse'];
export type RegistrationFields = {
  plate: string;
  model: string;
  capacity: string;
  usageType: string;
  currentOdometerKm: string;
  sectorId: string;
};
export const normalizeVehiclePlate = (plate: string) => plate.trim().replace('-', '').toUpperCase();
export function initialVehicle(vehicle?: VehicleRecord): RegistrationFields {
  return {
    plate: vehicle?.plate ?? '',
    model: vehicle?.model ?? '',
    capacity: vehicle ? String(vehicle.capacity) : '',
    usageType: vehicle?.usageType ?? '',
    currentOdometerKm: vehicle ? String(vehicle.currentOdometerKm) : '0',
    sectorId: vehicle?.sectorId ?? '',
  };
}
export function validateVehicleRegistration(
  values: RegistrationFields,
  previousOdometer = 0,
): Partial<Record<keyof RegistrationFields, string>> {
  const errors: Partial<Record<keyof RegistrationFields, string>> = {};
  if (!values.plate.trim()) errors.plate = 'Informe a placa.';
  else if (!/^[a-z0-9]{3}-?[a-z0-9]{4,7}$/i.test(values.plate.trim()))
    errors.plate =
      'Informe de 7 a 10 letras ou números. O hífen é opcional após os 3 primeiros caracteres.';
  for (const [field, label, maximum] of [
    ['model', 'o modelo', 150],
    ['usageType', 'o tipo de uso', 50],
  ] as const) {
    if (!values[field].trim()) errors[field] = `Informe ${label}.`;
    else if (values[field].trim().length > maximum)
      errors[field] = `Use até ${maximum} caracteres.`;
  }
  const capacity = Number(values.capacity);
  if (
    !/^\d+$/.test(values.capacity.trim()) ||
    !Number.isSafeInteger(capacity) ||
    capacity < 1 ||
    capacity > 2147483647
  )
    errors.capacity = 'Informe uma capacidade inteira de 1 a 2.147.483.647, incluindo o condutor.';
  const odometer = Number(values.currentOdometerKm);
  if (
    !/^\d+$/.test(values.currentOdometerKm.trim()) ||
    !Number.isSafeInteger(odometer) ||
    odometer < 0
  )
    errors.currentOdometerKm = 'Informe uma quilometragem inteira igual ou maior que zero.';
  else if (odometer < previousOdometer)
    errors.currentOdometerKm = `A quilometragem não pode ser menor que ${previousOdometer.toLocaleString('pt-BR')} km.`;
  return errors;
}
export function vehicleRegistrationInput(values: RegistrationFields): Dto['CreateVehicleRequest'] {
  return {
    plate: normalizeVehiclePlate(values.plate),
    model: values.model.trim(),
    capacity: Number(values.capacity),
    usageType: values.usageType.trim(),
    currentOdometerKm: Number(values.currentOdometerKm),
    sectorId: values.sectorId || null,
  };
}
export function vehicleSituation(vehicle: VehicleRecord) {
  if (!vehicle.active) return 'Inativo';
  if (vehicle.inMaintenance) return 'Em manutenção';
  return 'Ativo';
}
