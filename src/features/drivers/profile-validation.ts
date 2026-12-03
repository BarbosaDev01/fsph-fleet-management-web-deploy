import type { DriverProfile, DriverProfileInput } from './api';
import { digits, licenseCategories, validCpf } from './driver-validation';

export type ProfileFields = {
  name: string;
  email: string;
  password: string;
  sectorId: string;
  cpf: string;
  phone: string;
  employeeNumber: string;
  licenseNumber: string;
  licenseCategory: string;
  licenseExpiresAt: string;
};

export function initialProfile(driver?: DriverProfile): ProfileFields {
  return {
    name: driver?.name ?? '',
    email: driver?.email ?? '',
    password: '',
    sectorId: driver?.sectorId ?? '',
    cpf: driver?.cpf ?? '',
    phone: driver?.phone ?? '',
    employeeNumber: driver?.employeeNumber ?? '',
    licenseNumber: driver?.currentLicense?.licenseNumber ?? '',
    licenseCategory: driver?.currentLicense?.category ?? '',
    licenseExpiresAt: driver?.currentLicense?.expiresOn ?? '',
  };
}
export function validateProfile(values: ProfileFields, creating: boolean) {
  const errors: Partial<Record<keyof ProfileFields, string>> = {};
  for (const key of ['name', 'email', 'sectorId'] as const) {
    if (!values[key].trim()) errors[key] = 'Preencha este campo.';
  }
  if (values.name.trim().length > 150) errors.name = 'Use no máximo 150 caracteres.';
  if (
    values.email &&
    (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()) || values.email.length > 255)
  )
    errors.email = 'Informe um e-mail válido de até 255 caracteres.';
  if (
    creating &&
    (values.password.length < 8 || new TextEncoder().encode(values.password).length > 72)
  )
    errors.password = 'Informe uma senha com pelo menos 8 caracteres e no máximo 72 bytes.';
  if ((creating || values.cpf) && !validCpf(values.cpf)) errors.cpf = 'Informe um CPF válido.';
  if (
    values.phone &&
    (!/^[+\d().\s-]+$/.test(values.phone.trim()) || !/^\d{10,13}$/.test(digits(values.phone)))
  )
    errors.phone =
      'Informe telefone com DDD e de 10 a 13 dígitos, incluindo o código do país se necessário.';
  if (values.employeeNumber.trim().length > 50)
    errors.employeeNumber = 'Use no máximo 50 caracteres.';
  const licenseRequired =
    creating || Boolean(values.licenseNumber || values.licenseCategory || values.licenseExpiresAt);
  if (licenseRequired) {
    if (!values.licenseNumber.trim() || values.licenseNumber.trim().length > 30)
      errors.licenseNumber = 'Informe o número da CNH com até 30 caracteres.';
    if (!licenseCategories.includes(values.licenseCategory))
      errors.licenseCategory = 'Selecione uma categoria válida.';
    const date = values.licenseExpiresAt;
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      Number.isNaN(Date.parse(date)) ||
      new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) !== date
    )
      errors.licenseExpiresAt = 'Informe uma data de validade da CNH válida.';
  }
  return errors;
}
export function profileInput(values: ProfileFields): DriverProfileInput {
  return {
    name: values.name.trim(),
    email: values.email.trim(),
    sectorId: values.sectorId,
    cpf: values.cpf ? digits(values.cpf) : null,
    phone: values.phone ? digits(values.phone) : null,
    employeeNumber: values.employeeNumber.trim() || null,
    licenseNumber: values.licenseNumber.trim() || null,
    licenseCategory: values.licenseCategory || null,
    licenseExpiresAt: values.licenseExpiresAt || null,
  };
}

export const documentAccept = '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png';
export function validateDocument(file: File): string | undefined {
  if (!file.size) return 'O arquivo está vazio.';
  if (file.size > 5 * 1024 * 1024) return 'O arquivo deve ter no máximo 5 MB.';
  const allowed: Record<string, string[]> = {
    'application/pdf': ['pdf'],
    'image/jpeg': ['jpg', 'jpeg'],
    'image/png': ['png'],
  };
  const extension = file.name.split('.').at(-1)?.toLowerCase() ?? '';
  if (!allowed[file.type]?.includes(extension))
    return 'Selecione um PDF, JPG ou PNG com extensão e tipo correspondentes.';
}
