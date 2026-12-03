import { Alert, Button, Paper, Stack, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useAccess } from '@/features/auth/access';
import { ActiveChip } from '@/features/registry/RegistryScreen';
import { ApiFeedback, Loading } from '@/shared/components/ApiFeedback';
import { PageHeading } from '@/shared/components/PageHeading';
import { localDate } from '@/shared/format';
import { driverProfilesApi } from './api';
import { DriverDocuments } from './DriverDocuments';

export function DriverProfilePage() {
  const { id = '' } = useParams();
  const { can } = useAccess();
  const location = useLocation();
  const message = (location.state as { driverSaved?: string } | null)?.driverSaved;
  const query = useQuery({
    queryKey: ['registry', 'driver', id],
    queryFn: ({ signal }) => driverProfilesApi.find(id, signal),
  });
  const driver = query.data;
  return (
    <Stack spacing={3}>
      <Button component={Link} to="/motoristas" sx={{ alignSelf: 'flex-start' }}>
        Voltar aos motoristas
      </Button>
      <PageHeading
        title="Detalhes do motorista"
        action={
          can('DRIVERS_WRITE') &&
          can('USERS_WRITE') &&
          driver && (
            <Button component={Link} to={`/motoristas/${id}/editar`} variant="contained">
              Editar motorista
            </Button>
          )
        }
      />
      {message && (
        <Alert severity="success" role="status">
          {message}
        </Alert>
      )}
      <ApiFeedback
        error={query.error}
        retry={() => {
          void query.refetch();
        }}
      />
      {query.isPending && <Loading />}
      {driver && (
        <>
          <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
            <Stack spacing={1.5} sx={{ overflowWrap: 'anywhere' }}>
              <Typography component="h2" variant="h6">
                {driver.name}
              </Typography>
              <ActiveChip active={driver.active && driver.userActive} />
              <Typography>CPF: {driver.cpf ?? 'Não informado'}</Typography>
              <Typography>Telefone: {driver.phone ?? 'Não informado'}</Typography>
              <Typography>E-mail: {driver.email}</Typography>
              <Typography>Matrícula: {driver.employeeNumber ?? 'Não informada'}</Typography>
              <Typography>
                Setor: {driver.sectorName ?? driver.sectorId ?? 'Não informado'}
              </Typography>
              <Typography>Usuário vinculado: {driver.userActive ? 'Ativo' : 'Inativo'}</Typography>
              <Typography>Identificador do usuário: {driver.userId}</Typography>
              <Typography>
                Número da CNH: {driver.currentLicense?.licenseNumber ?? 'Não informado'}
              </Typography>
              <Typography>
                Categoria da CNH: {driver.currentLicense?.category ?? 'Não informada'}
              </Typography>
              <Typography>
                Validade da CNH:{' '}
                {driver.currentLicense
                  ? localDate(driver.currentLicense.expiresOn)
                  : 'Não informada'}
              </Typography>
              {driver.currentLicense?.expired && (
                <Alert severity="warning">
                  A CNH está vencida. Atualize a habilitação antes de alocar o motorista.
                </Alert>
              )}
              <Typography color="text.secondary">
                O veículo é atribuído em cada operação de viagem.
              </Typography>
              <Button
                component={Link}
                to={`/motoristas/${id}/cnhs`}
                sx={{ alignSelf: 'flex-start' }}
              >
                Consultar histórico de CNHs
              </Button>
            </Stack>
          </Paper>
          <DriverDocuments driverId={id} />
        </>
      )}
    </Stack>
  );
}
