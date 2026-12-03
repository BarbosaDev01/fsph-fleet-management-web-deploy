import {
  initialVehicle,
  normalizeVehiclePlate,
  validateVehicleRegistration,
  vehicleRegistrationInput,
} from './registration-validation';

const valid = {
  ...initialVehicle(),
  plate: 'abc-1d23',
  model: ' Van ',
  capacity: '8',
  usageType: ' Coleta ',
  currentOdometerKm: '1200',
};

it('normaliza os campos persistidos e mantém setor opcional', () => {
  expect(validateVehicleRegistration(valid)).toEqual({});
  expect(vehicleRegistrationInput(valid)).toEqual({
    plate: 'ABC1D23',
    model: 'Van',
    capacity: 8,
    usageType: 'Coleta',
    currentOdometerKm: 1200,
    sectorId: null,
  });
  expect(normalizeVehiclePlate(' xyz-1234 ')).toBe('XYZ1234');
  expect(validateVehicleRegistration({ ...valid, plate: 'ABC1234567' })).toEqual({});
});

it.each(['', 'AB1234', 'ABC12345678', 'ABC--1234', 'AB-C1234', 'ABC 1234', 'ABC@123'])(
  'rejeita placa inválida %s',
  (plate) => {
    expect(validateVehicleRegistration({ ...valid, plate })).toHaveProperty('plate');
  },
);

it.each(['', '0', '-1', '1.5', '1e2', '2147483648'])(
  'rejeita capacidade inválida %s',
  (capacity) => {
    expect(validateVehicleRegistration({ ...valid, capacity })).toHaveProperty('capacity');
  },
);

it.each(['', '-1', '0.5', '1e2', '9007199254740992'])(
  'rejeita quilometragem inválida %s',
  (currentOdometerKm) => {
    expect(validateVehicleRegistration({ ...valid, currentOdometerKm })).toHaveProperty(
      'currentOdometerKm',
    );
  },
);

it('impede regressão do odômetro e exige modelo e uso sem espaços em branco', () => {
  expect(validateVehicleRegistration({ ...valid, currentOdometerKm: '1199' }, 1200)).toHaveProperty(
    'currentOdometerKm',
  );
  expect(validateVehicleRegistration({ ...valid, model: ' ', usageType: ' ' })).toMatchObject({
    model: expect.any(String),
    usageType: expect.any(String),
  });
  expect(
    validateVehicleRegistration({ ...valid, model: 'x'.repeat(151), usageType: 'x'.repeat(51) }),
  ).toMatchObject({ model: expect.any(String), usageType: expect.any(String) });
});
