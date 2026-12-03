import { useState } from 'react';
import { Alert, Box, Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAccess } from '@/features/auth/access';
import { ApiFeedback, Loading } from '@/shared/components/ApiFeedback';
import {
  driverProfilesApi,
  documentLabels,
  type DriverDocument,
  type DriverDocumentType,
  type PendingDocument,
} from './api';
import { documentAccept, validateDocument } from './profile-validation';

export function DocumentSelection({
  documents,
  onChange,
  disabled = false,
}: {
  documents: PendingDocument[];
  onChange: (documents: PendingDocument[]) => void;
  disabled?: boolean;
}) {
  const [error, setError] = useState('');
  return (
    <Stack spacing={2}>
      <Typography color="text.secondary">
        Anexe os documentos autorizados pela instituição. PDF, JPG ou PNG; até 5 MB por arquivo.
      </Typography>
      {Object.entries(documentLabels).map(([type, label]) => {
        const document = documents.find((item) => item.type === type);
        return (
          <Stack key={type} spacing={1}>
            <Typography component="label" htmlFor={`document-${type}`} sx={{ fontWeight: 600 }}>
              {label}
            </Typography>
            <input
              id={`document-${type}`}
              aria-label={`Arquivo ${label}`}
              type="file"
              accept={documentAccept}
              disabled={disabled}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file) return;
                const message = validateDocument(file);
                setError(message ? `${label}: ${message}` : '');
                if (!message)
                  onChange([
                    ...documents.filter((item) => item.type !== type),
                    { type: type as DriverDocumentType, file },
                  ]);
              }}
              style={{ maxWidth: '100%' }}
            />
            {document && (
              <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
                  {document.file.name}
                </Typography>
                <Button
                  size="small"
                  disabled={disabled}
                  onClick={() => onChange(documents.filter((item) => item.type !== type))}
                >
                  Remover {label}
                </Button>
              </Stack>
            )}
          </Stack>
        );
      })}
      {error && <Alert severity="error">{error}</Alert>}
    </Stack>
  );
}

export function DriverDocuments({ driverId }: { driverId: string }) {
  const { can } = useAccess();
  const client = useQueryClient();
  const [type, setType] = useState<DriverDocumentType>('CNH');
  const [replacing, setReplacing] = useState<DriverDocument | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const query = useQuery({
    queryKey: ['registry', 'driver-documents', driverId],
    queryFn: ({ signal }) => driverProfilesApi.documents(driverId, signal),
    enabled: can('DRIVERS_READ'),
  });
  const upload = useMutation({
    mutationFn: () =>
      replacing
        ? driverProfilesApi.replace(driverId, replacing.id, file!)
        : driverProfilesApi.upload(driverId, { type, file: file! }),
    onSuccess: async () => {
      setFile(null);
      setReplacing(null);
      setSuccess('Documento salvo com sucesso. O histórico foi preservado.');
      await client.invalidateQueries({ queryKey: ['registry', 'driver-documents', driverId] });
    },
  });
  const download = useMutation({
    mutationFn: (document: DriverDocument) => driverProfilesApi.download(driverId, document),
  });
  return (
    <Paper
      component="section"
      variant="outlined"
      sx={{ p: { xs: 2, md: 3 } }}
      aria-labelledby="driver-documents-title"
    >
      <Stack spacing={2}>
        <Typography id="driver-documents-title" variant="h6" component="h2">
          Documentos
        </Typography>
        <Typography color="text.secondary">
          Os documentos têm acesso restrito. Substituições preservam as versões anteriores.
        </Typography>
        <ApiFeedback
          error={query.error}
          retry={() => {
            void query.refetch();
          }}
        />
        <ApiFeedback error={download.error} />
        {query.isPending && <Loading />}
        {query.isSuccess && !query.data.length && (
          <Typography>Nenhum documento anexado.</Typography>
        )}
        {query.data?.map((document) => (
          <Box key={document.id} sx={{ borderBottom: '1px solid', borderColor: 'divider', pb: 2 }}>
            <Typography sx={{ fontWeight: 600 }}>
              {documentLabels[document.type]} · versão {document.revision} ·{' '}
              {document.status === 'ACTIVE' ? 'Vigente' : 'Substituído'}
            </Typography>
            <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>
              {document.filename} ·{' '}
              {(document.size / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} KB
            </Typography>
            <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
              <Button
                disabled={download.isPending}
                onClick={() => download.mutate(document)}
                aria-label={`Baixar ${documentLabels[document.type]} versão ${document.revision}`}
              >
                Baixar
              </Button>
              {can('DRIVERS_WRITE') && document.status === 'ACTIVE' && (
                <Button
                  onClick={() => {
                    setReplacing(document);
                    setType(document.type);
                    setFile(null);
                    setError('');
                    setSuccess('');
                    upload.reset();
                  }}
                  aria-label={`Atualizar ${documentLabels[document.type]}`}
                >
                  Atualizar
                </Button>
              )}
            </Stack>
          </Box>
        ))}
        {can('DRIVERS_WRITE') && (
          <Stack
            component="form"
            spacing={2}
            onSubmit={(event) => {
              event.preventDefault();
              if (!file) {
                setError('Selecione um arquivo para enviar.');
                return;
              }
              const message = validateDocument(file);
              setError(message ?? '');
              if (!message) {
                setSuccess('');
                upload.mutate();
              }
            }}
            aria-label="Enviar documento do motorista"
          >
            <Typography component="h3" variant="subtitle1">
              {replacing ? `Atualizar ${documentLabels[replacing.type]}` : 'Anexar documento'}
            </Typography>
            <TextField
              select
              label="Tipo de documento"
              value={type}
              disabled={Boolean(replacing) || upload.isPending}
              onChange={(event) => setType(event.target.value as DriverDocumentType)}
            >
              {Object.entries(documentLabels).map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
            <Typography variant="body2">
              PDF, JPG ou PNG; até 5 MB. O envio salva o documento imediatamente.
            </Typography>
            <input
              aria-label="Arquivo do documento"
              type="file"
              accept={documentAccept}
              disabled={upload.isPending}
              onChange={(event) => {
                const selected = event.target.files?.[0];
                event.target.value = '';
                if (!selected) return;
                const message = validateDocument(selected);
                setError(message ?? '');
                setFile(message ? null : selected);
              }}
              style={{ maxWidth: '100%' }}
            />
            {file && <Typography sx={{ overflowWrap: 'anywhere' }}>{file.name}</Typography>}
            {error && <Alert severity="error">{error}</Alert>}
            <ApiFeedback error={upload.error} />
            {success && (
              <Alert severity="success" role="status">
                {success}
              </Alert>
            )}
            <Stack direction="row" spacing={1}>
              <Button type="submit" variant="contained" disabled={upload.isPending}>
                {upload.isPending ? 'Enviando…' : 'Salvar documento'}
              </Button>
              {replacing && (
                <Button
                  disabled={upload.isPending}
                  onClick={() => {
                    setReplacing(null);
                    setFile(null);
                    setError('');
                  }}
                >
                  Cancelar atualização
                </Button>
              )}
            </Stack>
          </Stack>
        )}
      </Stack>
    </Paper>
  );
}
