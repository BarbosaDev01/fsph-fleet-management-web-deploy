import { Button, Chip, Stack } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useAccess } from '@/features/auth/access';
import { sectorsApi, vehiclesApi } from '@/features/registry/api';
import { RegistryScreen } from '@/features/registry/RegistryScreen';
import { ApiFeedback } from '@/shared/components/ApiFeedback';
import { vehicleSituation, type VehicleRecord } from './registration-validation';

export function VehicleStatus({ vehicle }: { vehicle: VehicleRecord }) {
  return (
    <Chip
      size="small"
      label={vehicleSituation(vehicle)}
      color={!vehicle.active ? 'default' : vehicle.inMaintenance ? 'warning' : 'success'}
    />
  );
}
export function VehicleRegistryPage() {
  const { can } = useAccess();
  const sectors = useQuery({
    queryKey: ['registry', 'sectors'],
    queryFn: ({ signal }) => sectorsApi.list(signal),
    enabled: can('SECTORS_READ'),
  });
  const sectorName = (row: VehicleRecord) =>
    row.sectorName ??
    sectors.data?.find((sector) => sector.id === row.sectorId)?.name ??
    (row.sectorId ? 'Setor vinculado' : 'Sem setor');
  return (
    <Stack spacing={2}>
      <ApiFeedback
        error={sectors.error}
        retry={() => {
          void sectors.refetch();
        }}
      />
      <RegistryScreen<VehicleRecord>
        name="vehicles"
        title="Veículos"
        createLabel="Novo veículo"
        createPath="/veiculos/novo"
        description="Gerencie o cadastro e acompanhe a situação operacional da frota."
        list={vehiclesApi.list}
        create={{ title: 'Novo veículo', fields: [], submit: async () => undefined }}
        filters={[
          {
            name: 'active',
            label: 'Situação',
            options: [
              { value: 'true', label: 'Ativo' },
              { value: 'false', label: 'Inativo' },
              { value: 'maintenance', label: 'Em manutenção' },
            ],
            value: (row) => (row.active && row.inMaintenance ? 'maintenance' : String(row.active)),
          },
          ...(can('SECTORS_READ')
            ? [
                {
                  name: 'sector',
                  label: 'Setor',
                  options: [
                    { value: 'none', label: 'Sem setor' },
                    ...(sectors.data ?? []).map((sector) => ({
                      value: sector.id,
                      label: sector.name,
                    })),
                  ],
                  value: (row: VehicleRecord) => row.sectorId ?? 'none',
                },
              ]
            : []),
        ]}
        columns={[
          { label: 'Placa', render: (row) => row.plate },
          { label: 'Modelo', render: (row) => row.model },
          { label: 'Capacidade', render: (row) => row.capacity },
          { label: 'Uso', render: (row) => row.usageType },
          { label: 'Setor', render: sectorName },
          {
            label: 'Quilometragem',
            render: (row) => `${row.currentOdometerKm.toLocaleString('pt-BR')} km`,
          },
          { label: 'Situação', render: (row) => <VehicleStatus vehicle={row} /> },
          {
            label: 'Disponibilidade',
            render: (row) =>
              row.available === undefined
                ? 'Não informada'
                : row.available
                  ? 'Disponível'
                  : 'Indisponível',
          },
        ]}
        filter={(row, text) =>
          `${row.plate} ${row.model} ${row.usageType} ${sectorName(row)}`
            .toLocaleLowerCase('pt-BR')
            .includes(text)
        }
        actions={(row, open) => (
          <>
            <Button size="small" component={Link} to={`/veiculos/${row.id}`}>
              Detalhes
            </Button>
            {row.active && can('VEHICLES_WRITE') && (
              <Button size="small" component={Link} to={`/veiculos/${row.id}/editar`}>
                Editar
              </Button>
            )}
            <Button size="small" component={Link} to={`/veiculos/${row.id}/documentos`}>
              Documentos
            </Button>
            {row.active && can('VEHICLES_WRITE') && (
              <Button
                color="error"
                size="small"
                onClick={() =>
                  open({
                    title: `Desativar o veículo ${row.plate}?`,
                    fields: [],
                    submit: () => vehiclesApi.deactivate(row.id),
                  })
                }
              >
                Desativar
              </Button>
            )}
          </>
        )}
      />
    </Stack>
  );
}
