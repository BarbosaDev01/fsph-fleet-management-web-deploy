import {
  initialProfile,
  profileInput,
  validateDocument,
  validateProfile,
} from './profile-validation';

const valid = {
  ...initialProfile(),
  name: ' Ana Motorista ',
  email: 'ana@example.test',
  password: 'SenhaInicial!2026',
  sectorId: 's1',
  cpf: '111.444.777-35',
  phone: '+55 (79) 99999-1234',
  employeeNumber: ' FSPH-42 ',
  licenseNumber: 'CNH-001',
  licenseCategory: 'ACC',
  licenseExpiresAt: '2020-01-01',
};
it('normaliza o perfil sem inventar emissão da CNH nem alocar veículo', () => {
  expect(validateProfile(valid, true)).toEqual({});
  expect(profileInput(valid)).toEqual({
    name: 'Ana Motorista',
    email: 'ana@example.test',
    sectorId: 's1',
    cpf: '11144477735',
    phone: '5579999991234',
    employeeNumber: 'FSPH-42',
    licenseNumber: 'CNH-001',
    licenseCategory: 'ACC',
    licenseExpiresAt: '2020-01-01',
  });
});
it('exige conta, CPF e habilitação para um novo motorista', () => {
  expect(validateProfile(initialProfile(), true)).toMatchObject({
    name: expect.any(String),
    email: expect.any(String),
    sectorId: expect.any(String),
    password: expect.any(String),
    cpf: expect.any(String),
    licenseNumber: expect.any(String),
    licenseCategory: expect.any(String),
    licenseExpiresAt: expect.any(String),
  });
});
it('permite editar dados legados sem CPF ou CNH e rejeita habilitação incompleta', () => {
  const legacy = {
    ...initialProfile(),
    name: 'Motorista legado',
    email: 'legado@example.test',
    sectorId: 's1',
  };
  expect(validateProfile(legacy, false)).toEqual({});
  expect(validateProfile({ ...legacy, licenseNumber: 'CNH-001' }, false)).toMatchObject({
    licenseCategory: expect.any(String),
    licenseExpiresAt: expect.any(String),
  });
});
it('valida CPF, calendário, senha em bytes e limites profissionais', () => {
  expect(
    validateProfile(
      {
        ...valid,
        cpf: '11111111111',
        licenseExpiresAt: '2026-02-30',
        phone: '123',
        employeeNumber: 'x'.repeat(51),
        password: 'ç'.repeat(40),
        licenseNumber: 'x'.repeat(31),
      },
      true,
    ),
  ).toMatchObject({
    cpf: expect.any(String),
    licenseExpiresAt: expect.any(String),
    phone: expect.any(String),
    employeeNumber: expect.any(String),
    password: expect.any(String),
    licenseNumber: expect.any(String),
  });
});
it('aceita somente arquivos não vazios PDF/JPG/PNG até 5 MiB e extensão compatível', () => {
  expect(
    validateDocument(new File(['%PDF-test'], 'cnh.PDF', { type: 'application/pdf' })),
  ).toBeUndefined();
  expect(validateDocument(new File([], 'cnh.pdf', { type: 'application/pdf' }))).toContain('vazio');
  expect(validateDocument(new File(['bad'], 'cnh.exe', { type: 'application/pdf' }))).toContain(
    'extensão',
  );
  expect(validateDocument(new File(['bad'], 'cnh.svg', { type: 'image/svg+xml' }))).toContain(
    'PDF',
  );
  expect(
    validateDocument(
      new File([new Uint8Array(5 * 1024 * 1024 + 1)], 'cnh.png', { type: 'image/png' }),
    ),
  ).toContain('5 MB');
});
