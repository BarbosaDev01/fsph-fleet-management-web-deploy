import { Alert, Button, Paper, Stack, Typography } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useAccess } from '@/features/auth/access';
import { sectorsApi, vehiclesApi } from '@/features/registry/api';
import { ApiFeedback, Loading } from '@/shared/components/ApiFeedback';
import { PageHeading } from '@/shared/components/PageHeading';
import type { VehicleRecord } from './registration-validation';
import { VehicleStatus } from './VehicleRegistryPage';

export function VehicleDetailPage() {
  const { id = '' } = useParams();
  const { can } = useAccess();
  const location = useLocation();
  const saved = (location.state as { vehicleSaved?: string } | null)?.vehicleSaved;
  const query = useQuery({
    queryKey: ['registry', 'vehicle', id],
    queryFn: () => vehiclesApi.find(id),
  });
  const sectors = useQuery({
    queryKey: ['registry', 'sectors'],
    queryFn: ({ signal }) => sectorsApi.list(signal),
    enabled: can('SECTORS_READ'),
  });
  const vehicle: VehicleRecord | undefined = query.data;
  return (
    <Stack spacing={3}>
      <Button component={Link} to="/veiculos" sx={{ alignSelf: 'flex-start' }}>
        Voltar aos veículos
      </Button>
      <PageHeading
        title="Detalhes do veículo"
        action={
          can('VEHICLES_WRITE') &&
          vehicle?.active && (
            <Button variant="contained" component={Link} to={`/veiculos/${id}/editar`}>
              Editar veículo
            </Button>
          )
        }
      />
      {saved && (
        <Alert severity="success" role="status">
          {saved}
        </Alert>
      )}
      <ApiFeedback
        error={query.error}
        retry={() => {
          void query.refetch();
        }}
      />
      <ApiFeedback
        error={sectors.error}
        retry={() => {
          void sectors.refetch();
        }}
      />
      {query.isPending && <Loading />}
      {vehicle && (
        <Paper variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
          <Stack spacing={2}>
            <Typography component="h2" variant="h6">
              {vehicle.plate} · {vehicle.model}
            </Typography>
            <Stack direction="row">
              <VehicleStatus vehicle={vehicle} />
            </Stack>
            <Typography>
              Capacidade total: {vehicle.capacity} pessoa(s), incluindo o condutor.
            </Typography>
            <Typography>Tipo de uso: {vehicle.usageType}</Typography>
            <Typography>
              Quilometragem: {vehicle.currentOdometerKm.toLocaleString('pt-BR')} km
            </Typography>
            <Typography sx={{ overflowWrap: 'anywhere' }}>
              Setor:{' '}
              {vehicle.sectorName ??
                sectors.data?.find((sector) => sector.id === vehicle.sectorId)?.name ??
                (vehicle.sectorId ? 'Setor vinculado' : 'Sem setor')}
            </Typography>
            <Typography>
              Disponibilidade operacional:{' '}
              {vehicle.available === undefined
                ? 'Não informada'
                : vehicle.available
                  ? 'Disponível'
                  : 'Indisponível'}
            </Typography>
            <Typography color="text.secondary">
              A alocação também verifica os conflitos do período solicitado. A desativação preserva
              os registros de viagens, abastecimentos e documentos.
            </Typography>
            <Button
              component={Link}
              to={`/veiculos/${id}/documentos`}
              sx={{ alignSelf: 'flex-start' }}
            >
              Consultar documentos
            </Button>
          </Stack>
        </Paper>
      )}
    </Stack>
  );
}
