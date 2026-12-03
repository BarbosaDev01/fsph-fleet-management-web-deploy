import { apiRequest } from '@/shared/api/client';
import { ApiError } from '@/shared/api/result';
import type { Dto } from '@/shared/api/types';

export type DriverProfile = Dto['DriverResponse'] & {
  cpf?: string | null;
  phone?: string | null;
  employeeNumber?: string | null;
  sectorName?: string | null;
  currentLicense?:
    (Omit<Dto['DriverLicenseResponse'], 'issuedOn'> & { issuedOn: string | null }) | null;
};
export type DriverProfileInput = {
  name: string;
  email: string;
  sectorId: string;
  cpf: string | null;
  phone: string | null;
  employeeNumber: string | null;
  licenseNumber: string | null;
  licenseCategory: string | null;
  licenseExpiresAt: string | null;
  active?: boolean;
};
export const documentLabels = {
  CNH: 'CNH',
  IDENTIDADE: 'Identidade',
  COMPROVANTE_RESIDENCIA: 'Comprovante de residência',
  COMPROVANTE_VINCULO: 'Comprovante de vínculo',
} as const;
export type DriverDocumentType = keyof typeof documentLabels;
export type PendingDocument = { type: DriverDocumentType; file: File };
export type DriverDocument = {
  id: string;
  type: DriverDocumentType;
  filename: string;
  contentType: string;
  size: number;
  revision: number;
  status: 'ACTIVE' | 'REPLACED';
  createdAt: string;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await apiRequest(`/api/v1/drivers${path}`, init);
  if (!response.ok) throw new ApiError(response.status, await response.json().catch(() => ({})));
  return response.status === 204 ? (undefined as T) : response.json();
}
const json = (body: unknown): RequestInit => ({
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

export const driverProfilesApi = {
  list: (signal?: AbortSignal) => request<DriverProfile[]>('', { signal }),
  find: (id: string, signal?: AbortSignal) => request<DriverProfile>(`/${id}`, { signal }),
  register: (profile: DriverProfileInput & { password: string }, documents: PendingDocument[]) => {
    const body = new FormData();
    body.append('profile', new Blob([JSON.stringify(profile)], { type: 'application/json' }));
    for (const document of documents) {
      body.append('documentTypes', document.type);
      body.append('documents', document.file, document.file.name);
    }
    return request<DriverProfile>('/registration', { method: 'POST', body });
  },
  update: (id: string, body: DriverProfileInput) =>
    request<DriverProfile>(`/${id}`, { method: 'PUT', ...json(body) }),
  documents: (id: string, signal?: AbortSignal) =>
    request<DriverDocument[]>(`/${id}/documents`, { signal }),
  upload: (id: string, document: PendingDocument) => {
    const body = new FormData();
    body.append('type', document.type);
    body.append('file', document.file, document.file.name);
    return request<DriverDocument>(`/${id}/documents`, { method: 'POST', body });
  },
  replace: (id: string, documentId: string, file: File) => {
    const body = new FormData();
    body.append('file', file, file.name);
    return request<DriverDocument>(`/${id}/documents/${documentId}`, { method: 'PUT', body });
  },
  download: async (id: string, document: DriverDocument) => {
    const response = await apiRequest(`/api/v1/drivers/${id}/documents/${document.id}/content`);
    if (!response.ok) throw new ApiError(response.status, await response.json().catch(() => ({})));
    const url = URL.createObjectURL(await response.blob());
    const anchor = window.document.createElement('a');
    anchor.href = url;
    anchor.download = document.filename;
    anchor.click();
    URL.revokeObjectURL(url);
  },
};
