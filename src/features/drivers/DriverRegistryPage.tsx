import { useState } from 'react';
import { Alert, Button, Stack } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useAccess } from '@/features/auth/access';
import { driversApi, usersApi } from '@/features/registry/api';
import { ActiveChip, RegistryScreen } from '@/features/registry/RegistryScreen';
import { errorMessage } from '@/shared/api/result';
import { FormDialog } from '@/shared/components/FormDialog';
import { invalidateData } from '@/shared/api/invalidate';
import { driverProfilesApi } from './api';

export function DriverRegistryPage() {
  const { can } = useAccess();
  const client = useQueryClient();
  const [linking, setLinking] = useState(false);
  const [linked, setLinked] = useState(false);
  const users = useQuery({
    queryKey: ['registry', 'users'],
    queryFn: ({ signal }) => usersApi.list(signal),
    enabled: linking && can('USERS_READ'),
  });
  const drivers = useQuery({
    queryKey: ['registry', 'drivers'],
    queryFn: ({ signal }) => driverProfilesApi.list(signal),
  });
  const availableUsers =
    users.data?.filter(
      (user) =>
        user.active &&
        user.role === 'MOTORISTA' &&
        !drivers.data?.some((driver) => driver.userId === user.id),
    ) ?? [];
  return (
    <Stack spacing={2}>
      {linked && (
        <Alert severity="success" role="status">
          Usuário vinculado como motorista com sucesso.
        </Alert>
      )}
      {can('DRIVERS_WRITE') && !can('USERS_WRITE') && (
        <Alert severity="info">
          O cadastro completo e a edição do perfil alteram uma conta de acesso e exigem permissão
          para gerenciar usuários. O vínculo com um usuário motorista existente continua disponível
          para quem pode consultar usuários.
        </Alert>
      )}
      {can('DRIVERS_WRITE') && can('USERS_READ') && (
        <Button
          sx={{ alignSelf: 'flex-end' }}
          onClick={() => {
            setLinking(true);
            setLinked(false);
          }}
        >
          Vincular usuário existente
        </Button>
      )}
      <RegistryScreen
        name="drivers"
        title="Motoristas"
        createLabel="Novo motorista"
        createPath="/motoristas/novo"
        createDisabled={!can('USERS_WRITE')}
        description="Gerencie os dados cadastrais, a habilitação e os documentos dos motoristas."
        list={driverProfilesApi.list}
        create={{ title: 'Novo motorista', fields: [], submit: async () => undefined }}
        filters={[
          {
            name: 'active',
            label: 'Situação',
            options: [
              { value: 'true', label: 'Ativo' },
              { value: 'false', label: 'Inativo' },
            ],
            value: (row) => String(row.active && row.userActive),
          },
        ]}
        columns={[
          { label: 'Nome', render: (row) => row.name },
          { label: 'CPF', render: (row) => row.cpf ?? 'Não informado' },
          { label: 'Matrícula', render: (row) => row.employeeNumber ?? 'Não informada' },
          { label: 'Setor', render: (row) => row.sectorName ?? 'Não informado' },
          {
            label: 'Situação',
            render: (row) => <ActiveChip active={row.active && row.userActive} />,
          },
        ]}
        filter={(row, text) =>
          `${row.name} ${row.email} ${row.cpf ?? ''} ${row.employeeNumber ?? ''} ${row.sectorName ?? ''}`
            .toLocaleLowerCase('pt-BR')
            .includes(text)
        }
        actions={(row, open) => (
          <>
            <Button component={Link} to={`/motoristas/${row.id}`} size="small">
              Detalhes
            </Button>
            {can('DRIVERS_WRITE') && can('USERS_WRITE') && (
              <Button component={Link} to={`/motoristas/${row.id}/editar`} size="small">
                Editar
              </Button>
            )}
            <Button component={Link} to={`/motoristas/${row.id}/cnhs`} size="small">
              CNHs
            </Button>
            {row.active && can('DRIVERS_WRITE') && (
              <Button
                color="error"
                size="small"
                onClick={() =>
                  open({
                    title: `Desativar o motorista ${row.name}?`,
                    fields: [],
                    submit: () => driversApi.deactivate(row.id),
                  })
                }
              >
                Desativar
              </Button>
            )}
          </>
        )}
      />
      {linking && (
        <>
          {users.isSuccess && !availableUsers.length && (
            <Alert severity="info">
              Nenhum usuário ativo com perfil Motorista disponível para vínculo.
            </Alert>
          )}
          <FormDialog
            title="Vincular usuário existente"
            fields={[
              {
                name: 'userId',
                label: 'Usuário motorista',
                required: true,
                helper: users.error
                  ? errorMessage(users.error)
                  : users.isPending
                    ? 'Carregando usuários disponíveis…'
                    : !availableUsers.length
                      ? 'Nenhum usuário ativo com perfil Motorista disponível para vínculo.'
                      : undefined,
                options: availableUsers.map((user) => ({
                  value: user.id,
                  label: `${user.name} · ${user.email}`,
                })),
              },
            ]}
            onClose={() => setLinking(false)}
            onSubmit={async (values) => {
              await driversApi.create({ userId: values.userId! });
              await invalidateData(client);
              setLinked(true);
            }}
          />
        </>
      )}
    </Stack>
  );
}
