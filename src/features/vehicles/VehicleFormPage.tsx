import { useState } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { Alert, Box, Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAccess } from '@/features/auth/access';
import { sectorsApi, vehiclesApi } from '@/features/registry/api';
import { ApiError } from '@/shared/api/result';
import { invalidateData } from '@/shared/api/invalidate';
import { ApiFeedback, Loading } from '@/shared/components/ApiFeedback';
import { PageHeading } from '@/shared/components/PageHeading';
import {
  initialVehicle,
  validateVehicleRegistration,
  vehicleRegistrationInput,
  vehicleSituation,
  type RegistrationFields,
  type VehicleRecord,
} from './registration-validation';

const fields: {
  name: keyof RegistrationFields;
  label: string;
  type?: string;
  maxLength?: number;
  helper?: string;
}[] = [
  {
    name: 'plate',
    label: 'Placa',
    maxLength: 11,
    helper: 'Letras e números; o hífen é opcional após os 3 primeiros caracteres.',
  },
  { name: 'model', label: 'Modelo', maxLength: 150 },
  {
    name: 'capacity',
    label: 'Capacidade',
    type: 'number',
    helper: 'Total de pessoas, incluindo o condutor.',
  },
  {
    name: 'usageType',
    label: 'Tipo de uso',
    maxLength: 50,
    helper: 'Por exemplo: administrativo, coleta ou transporte de passageiros.',
  },
  { name: 'currentOdometerKm', label: 'Quilometragem atual (km)', type: 'number' },
  {
    name: 'sectorId',
    label: 'Setor ou superintendência responsável',
    helper: 'Selecione a unidade responsável. O vínculo é opcional.',
  },
];

function VehicleForm({ vehicle }: { vehicle?: VehicleRecord }) {
  const { can } = useAccess();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [error, setError] = useState<unknown>(null);
  const creating = !vehicle;
  const sectors = useQuery({
    queryKey: ['registry', 'sectors'],
    queryFn: ({ signal }) => sectorsApi.list(signal),
    enabled: can('SECTORS_READ'),
  });
  const resolver: Resolver<RegistrationFields> = (values) => {
    const errors = validateVehicleRegistration(values, vehicle?.currentOdometerKm);
    return Object.keys(errors).length
      ? {
          values: {},
          errors: Object.fromEntries(
            Object.entries(errors).map(([key, message]) => [key, { type: 'validate', message }]),
          ),
        }
      : { values, errors: {} };
  };
  const {
    control,
    handleSubmit,
    setError: setFieldError,
    formState: { errors, isSubmitting },
  } = useForm<RegistrationFields>({
    defaultValues: initialVehicle(vehicle),
    resolver,
    mode: 'onTouched',
    reValidateMode: 'onChange',
  });
  const sectorOptions = [...(sectors.data ?? [])];
  if (vehicle?.sectorId && !sectorOptions.some((sector) => sector.id === vehicle.sectorId))
    sectorOptions.push({ id: vehicle.sectorId, name: vehicle.sectorName ?? 'Setor atual' });
  return (
    <Stack spacing={3}>
      <PageHeading
        title={creating ? 'Novo veículo' : 'Editar veículo'}
        description="Mantenha os dados de identificação, capacidade e responsabilidade do veículo."
      />
      <ApiFeedback
        error={sectors.error}
        retry={() => {
          void sectors.refetch();
        }}
      />
      {!can('SECTORS_READ') && (
        <Alert severity="info">
          A consulta de setores exige permissão.{' '}
          {vehicle?.sectorId
            ? 'O setor atual será preservado.'
            : 'O veículo pode ser cadastrado sem setor.'}
        </Alert>
      )}
      <Box
        component="form"
        noValidate
        aria-label={creating ? 'Cadastro de veículo' : 'Edição de veículo'}
        onSubmit={handleSubmit(async (values) => {
          setError(null);
          try {
            const input = vehicleRegistrationInput(values);
            const saved = vehicle
              ? await vehiclesApi.update(vehicle.id, input)
              : await vehiclesApi.create(input);
            await invalidateData(client);
            void navigate(`/veiculos/${saved.id}`, {
              replace: true,
              state: {
                vehicleSaved: creating
                  ? 'Veículo cadastrado com sucesso.'
                  : 'Veículo atualizado com sucesso.',
              },
            });
          } catch (failure) {
            setError(failure);
            if (failure instanceof ApiError) {
              const violations = failure.problem.violations ?? [];
              for (const violation of violations) {
                const name = violation.field as keyof RegistrationFields;
                if (name in initialVehicle())
                  setFieldError(
                    name,
                    { type: 'server', message: violation.message },
                    { shouldFocus: true },
                  );
              }
              if (failure.status === 409 && !violations.length && /placa/i.test(failure.message))
                setFieldError(
                  'plate',
                  { type: 'server', message: failure.message },
                  { shouldFocus: true },
                );
            }
          }
        })}
      >
        <Stack spacing={3}>
          <Paper component="section" variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
            <Typography component="h2" variant="h6" sx={{ mb: 2 }}>
              Dados do veículo
            </Typography>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
                gap: 2,
              }}
            >
              {fields.map(({ name, label, type, maxLength, helper }) => (
                <Controller
                  key={name}
                  name={name}
                  control={control}
                  render={({ field: { ref, ...field } }) => (
                    <TextField
                      {...field}
                      inputRef={ref}
                      label={label}
                      type={type}
                      fullWidth
                      select={name === 'sectorId'}
                      required={name !== 'sectorId'}
                      disabled={
                        isSubmitting ||
                        (name === 'sectorId' && (!can('SECTORS_READ') || !sectors.isSuccess))
                      }
                      error={Boolean(errors[name])}
                      helperText={errors[name]?.message ?? helper}
                      slotProps={{
                        htmlInput: {
                          'aria-label': label,
                          maxLength,
                          ...(type === 'number'
                            ? {
                                min: name === 'capacity' ? 1 : (vehicle?.currentOdometerKm ?? 0),
                                step: 1,
                              }
                            : {}),
                        },
                      }}
                    >
                      {name === 'sectorId' && <MenuItem value="">Sem setor</MenuItem>}
                      {name === 'sectorId' &&
                        sectorOptions.map((sector) => (
                          <MenuItem key={sector.id} value={sector.id}>
                            {sector.name}
                          </MenuItem>
                        ))}
                    </TextField>
                  )}
                />
              ))}
            </Box>
          </Paper>
          <Paper component="section" variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
            <Typography component="h2" variant="h6" sx={{ mb: 1 }}>
              Situação operacional
            </Typography>
            <Typography>
              {vehicle ? vehicleSituation(vehicle) : 'Ativo e fora de manutenção ao cadastrar.'}
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 1 }}>
              A disponibilidade para alocação considera a situação operacional e os conflitos do
              período solicitado.
            </Typography>
          </Paper>
          <Box aria-live="polite">
            {Object.keys(errors).length > 0 && (
              <Alert severity="error">Revise os campos destacados antes de salvar.</Alert>
            )}
            <ApiFeedback error={error} />
          </Box>
          <Stack direction="row" sx={{ gap: 2, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <Button
              component={Link}
              to={vehicle ? `/veiculos/${vehicle.id}` : '/veiculos'}
              disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button type="submit" variant="contained" disabled={isSubmitting}>
              {isSubmitting ? 'Salvando…' : creating ? 'Cadastrar veículo' : 'Salvar alterações'}
            </Button>
          </Stack>
        </Stack>
      </Box>
    </Stack>
  );
}

export function VehicleFormPage() {
  const { id } = useParams();
  const query = useQuery({
    queryKey: ['registry', 'vehicle', id],
    queryFn: () => vehiclesApi.find(id!),
    enabled: Boolean(id),
  });
  if (!id) return <VehicleForm />;
  return (
    <Stack spacing={2}>
      <ApiFeedback
        error={query.error}
        retry={() => {
          void query.refetch();
        }}
      />
      {query.isPending && <Loading />}
      {query.data &&
        (query.data.active ? (
          <VehicleForm key={query.data.id} vehicle={query.data} />
        ) : (
          <>
            <Alert severity="info">Este veículo está inativo e não pode ser editado.</Alert>
            <Button component={Link} to={`/veiculos/${id}`} sx={{ alignSelf: 'flex-start' }}>
              Consultar veículo
            </Button>
          </>
        ))}
    </Stack>
  );
}
