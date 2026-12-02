import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  LinearProgress,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { useAccess } from '@/features/auth/access';
import { invalidateData } from '@/shared/api/invalidate';
import { ApiError } from '@/shared/api/result';
import { ApiFeedback, Loading } from '@/shared/components/ApiFeedback';
import { DataTable, type Column } from '@/shared/components/DataTable';
import { PageHeading } from '@/shared/components/PageHeading';
import { dateTime } from '@/shared/format';
import {
  fleetImportApi,
  importHistoryKey,
  type ImportOutcome,
  type ImportPreview,
  type ImportRun,
} from './api';
import { ImportIssues, ImportReview } from './ImportReview';

const historyColumns: Column<ImportRun>[] = [
  { label: 'Data', render: (row) => dateTime(row.importedAt) },
  { label: 'Identificador', render: (row) => row.id },
  { label: 'Veículos', render: (row) => row.vehicleCount },
  { label: 'Motoristas', render: (row) => row.driverCount },
];

function saveWorkbook(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function FleetImportPage() {
  const { user } = useAccess();
  const client = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [outcome, setOutcome] = useState<ImportOutcome | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const [confirming, setConfirming] = useState(false);
  const history = useQuery({
    queryKey: [...importHistoryKey, user?.id],
    queryFn: ({ signal }) => fleetImportApi.history(signal),
    enabled: user?.role === 'ADMIN',
  });

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }

  async function validate() {
    if (!file) return;
    setPreview(null);
    setOutcome(null);
    setPreview(await fleetImportApi.validate(file));
  }

  async function confirm() {
    if (!file || !preview?.canImport || !preview.validationToken) return;
    setConfirming(false);
    // A token is consumed for one attempt. A rejection or connection failure
    // requires a fresh review instead of resubmitting a potentially stale load.
    const token = preview.validationToken;
    setPreview(null);
    const result = await fleetImportApi.confirm(file, token);
    setOutcome(result);
    if (result.imported) {
      setFile(null);
      await invalidateData(client);
    }
  }

  return (
    <Stack spacing={3} sx={{ minWidth: 0 }} aria-busy={busy}>
      <PageHeading
        title="Importação da frota"
        description="Cadastre veículos e motoristas em lote com validação e conferência antes de salvar."
      />
      <Alert severity="info">
        Preencha o modelo sem alterar os cabeçalhos e sem incluir senhas. As abas de locadoras e
        contratos devem ficar vazias até a definição dos identificadores oficiais da FSPH.
      </Alert>
      <Paper sx={{ p: { xs: 2, sm: 3 } }}>
        <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
          <Typography component="h2" variant="h2">
            Preparar planilha
          </Typography>
          <Button
            variant="outlined"
            disabled={busy}
            onClick={() =>
              void run(async () =>
                saveWorkbook(await fleetImportApi.template(), 'modelo-importacao-frota.xlsx'),
              )
            }
          >
            Baixar modelo .xlsx
          </Button>
          <Button component="label" variant="outlined" disabled={busy}>
            Selecionar planilha
            <input
              hidden
              type="file"
              accept=".xlsx"
              aria-label="Planilha de importação"
              disabled={busy}
              onChange={(event) => {
                const selected = event.target.files?.[0] ?? null;
                event.target.value = '';
                setPreview(null);
                setOutcome(null);
                setError(undefined);
                if (selected && !/\.xlsx$/i.test(selected.name)) {
                  setFile(null);
                  setError(
                    new ApiError(400, { detail: 'Selecione uma planilha no formato .xlsx.' }),
                  );
                  return;
                }
                setFile(selected);
              }}
            />
          </Button>
          {file && (
            <Typography sx={{ overflowWrap: 'anywhere' }}>
              Arquivo selecionado: {file.name}
            </Typography>
          )}
          <Button variant="contained" disabled={!file || busy} onClick={() => void run(validate)}>
            Validar planilha
          </Button>
        </Stack>
      </Paper>
      {busy && <LinearProgress aria-label="Processando importação" />}
      <ApiFeedback error={error} />
      {preview && (
        <Paper sx={{ p: { xs: 2, sm: 3 }, minWidth: 0 }}>
          <Stack spacing={3}>
            <ImportReview preview={preview} />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <Button
                variant="outlined"
                disabled={busy || !file}
                onClick={() =>
                  file &&
                  void run(async () =>
                    saveWorkbook(
                      await fleetImportApi.report(file),
                      'inconsistencias-importacao.xlsx',
                    ),
                  )
                }
              >
                Baixar relatório de validação
              </Button>
              <Button
                variant="contained"
                disabled={busy || !preview.canImport || !preview.validationToken}
                onClick={() => setConfirming(true)}
              >
                Conferir e importar
              </Button>
            </Stack>
          </Stack>
        </Paper>
      )}
      {outcome && (
        <Stack spacing={2}>
          <Alert severity={outcome.imported ? 'success' : 'error'}>
            {outcome.message}
            {outcome.imported && (
              <Typography variant="body2" sx={{ mt: 1, overflowWrap: 'anywhere' }}>
                Veículos: {outcome.vehicleCount} · Motoristas: {outcome.driverCount} ·
                Identificador: {outcome.importId}
              </Typography>
            )}
            {!outcome.imported && ' Valide a planilha novamente antes de tentar importar.'}
          </Alert>
          <ImportIssues issues={outcome.issues} />
        </Stack>
      )}
      <Paper sx={{ p: { xs: 2, sm: 3 }, minWidth: 0 }}>
        <Stack spacing={2}>
          <Typography component="h2" variant="h2">
            Importações realizadas
          </Typography>
          <Typography color="text.secondary" variant="body2">
            Até 100 importações mais recentes.
          </Typography>
          {history.isPending && <Loading />}
          <ApiFeedback error={history.error} retry={() => void history.refetch()} />
          {history.data && <DataTable rows={history.data} columns={historyColumns} />}
        </Stack>
      </Paper>
      <Dialog open={confirming} onClose={() => setConfirming(false)} aria-labelledby="import-title">
        <DialogTitle id="import-title">Confirmar importação</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Importar {preview?.vehicleCount ?? 0} veículo(s) e {preview?.driverCount ?? 0}{' '}
            motorista(s) da planilha {file?.name}? Confira os dados antes de continuar.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirming(false)}>Voltar à conferência</Button>
          <Button variant="contained" disabled={busy} onClick={() => void run(confirm)}>
            Confirmar importação
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
