import { useEffect, useRef, useState } from 'react';
import { Controller, useForm, type Resolver } from 'react-hook-form';
import { Alert, Box, Button, MenuItem, Paper, Stack, TextField, Typography } from '@mui/material';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAccess } from '@/features/auth/access';
import { sectorsApi } from '@/features/registry/api';
import { ApiError } from '@/shared/api/result';
import { invalidateData } from '@/shared/api/invalidate';
import { ApiFeedback, Loading } from '@/shared/components/ApiFeedback';
import { driverProfilesApi, type DriverProfile, type PendingDocument } from './api';
import { DocumentSelection, DriverDocuments } from './DriverDocuments';
import { licenseCategories } from './driver-validation';
import {
  initialProfile,
  profileInput,
  validateProfile,
  type ProfileFields,
} from './profile-validation';

const groups: {
  title: string;
  fields: {
    name: keyof ProfileFields;
    label: string;
    type?: string;
    optional?: boolean;
    maxLength?: number;
  }[];
}[] = [
  {
    title: 'Dados pessoais e profissionais',
    fields: [
      { name: 'name', label: 'Nome completo', maxLength: 150 },
      { name: 'cpf', label: 'CPF' },
      { name: 'phone', label: 'Telefone', type: 'tel', optional: true },
      { name: 'employeeNumber', label: 'Matrícula', optional: true, maxLength: 50 },
      { name: 'sectorId', label: 'Setor' },
    ],
  },
  {
    title: 'Conta de acesso',
    fields: [
      { name: 'email', label: 'E-mail', type: 'email', maxLength: 255 },
      { name: 'password', label: 'Senha inicial', type: 'password' },
    ],
  },
  {
    title: 'Habilitação',
    fields: [
      { name: 'licenseNumber', label: 'Número da CNH', maxLength: 30 },
      { name: 'licenseCategory', label: 'Categoria da CNH' },
      { name: 'licenseExpiresAt', label: 'Validade da CNH', type: 'date' },
    ],
  },
];

function ProfileForm({ driver }: { driver?: DriverProfile }) {
  const creating = !driver;
  const { can } = useAccess();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [documents, setDocuments] = useState<PendingDocument[]>([]);
  const [error, setError] = useState<unknown>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const sectors = useQuery({
    queryKey: ['registry', 'sectors'],
    queryFn: ({ signal }) => sectorsApi.list(signal),
    enabled: can('SECTORS_READ'),
  });
  const resolver: Resolver<ProfileFields> = (values) => {
    const errors = validateProfile(values, creating);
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
  } = useForm<ProfileFields>({
    defaultValues: initialProfile(driver),
    resolver,
    mode: 'onTouched',
    reValidateMode: 'onChange',
  });
  useEffect(() => {
    heading.current?.focus();
  }, []);
  const sectorOptions = [...(sectors.data ?? [])];
  if (driver?.sectorId && !sectorOptions.some((sector) => sector.id === driver.sectorId))
    sectorOptions.push({ id: driver.sectorId, name: driver.sectorName ?? 'Setor atual' });
  const sectorReady = creating
    ? sectors.isSuccess && sectorOptions.length > 0
    : sectorOptions.length > 0;
  return (
    <Stack spacing={3}>
      <Typography component="h1" variant="h4" tabIndex={-1} ref={heading}>
        {creating ? 'Novo motorista' : 'Editar motorista'}
      </Typography>
      <Typography color="text.secondary">
        {creating
          ? 'Cadastre a conta de acesso, os dados profissionais e os documentos do motorista.'
          : 'Atualize os dados cadastrais. Alterações de CNH preservam o histórico.'}
      </Typography>
      <ApiFeedback
        error={sectors.error}
        retry={() => {
          void sectors.refetch();
        }}
      />
      {!can('SECTORS_READ') && creating && (
        <Alert severity="info">
          Sua conta precisa de permissão para consultar setores antes de cadastrar um motorista.
        </Alert>
      )}
      {!can('USERS_WRITE') && (
        <Alert severity="warning">
          O cadastro completo e a edição do perfil alteram uma conta de acesso e exigem permissão
          para gerenciar usuários.
        </Alert>
      )}
      {sectors.isSuccess && !sectorOptions.length && (
        <Alert severity="info">
          Cadastre um setor antes de cadastrar um motorista.
          {can('SECTORS_WRITE') && (
            <Button component={Link} to="/setores">
              Ir para setores
            </Button>
          )}
        </Alert>
      )}
      <Box
        component="form"
        noValidate
        aria-label={creating ? 'Cadastro de motorista' : 'Edição de motorista'}
        onSubmit={handleSubmit(async (values) => {
          setError(null);
          try {
            if (!can('USERS_WRITE'))
              throw new ApiError(403, {
                detail: 'Gerenciar o perfil do motorista exige permissão para gerenciar usuários.',
              });
            const input = profileInput(values);
            const saved = driver
              ? await driverProfilesApi.update(driver.id, input)
              : await driverProfilesApi.register(
                  { ...input, password: values.password },
                  documents,
                );
            await invalidateData(client);
            void navigate(`/motoristas/${saved.id}`, {
              replace: true,
              state: {
                driverSaved: creating
                  ? 'Motorista cadastrado com sucesso.'
                  : 'Motorista atualizado com sucesso.',
              },
            });
          } catch (failure) {
            setError(failure);
            if (failure instanceof ApiError)
              for (const violation of failure.problem.violations ?? []) {
                const name = violation.field.replace(/^profile\./, '') as keyof ProfileFields;
                if (name in initialProfile())
                  setFieldError(
                    name,
                    { type: 'server', message: violation.message },
                    { shouldFocus: true },
                  );
              }
          }
        })}
      >
        <Stack spacing={3}>
          {groups.map((group) => (
            <Paper
              key={group.title}
              component="section"
              variant="outlined"
              sx={{ p: { xs: 2, md: 3 } }}
            >
              <Typography component="h2" variant="h6" sx={{ mb: 2 }}>
                {group.title}
              </Typography>
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))' },
                  gap: 2,
                }}
              >
                {group.fields
                  .filter((field) => creating || field.name !== 'password')
                  .map(({ name, label, type, optional, maxLength }) => (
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
                          select={name === 'sectorId' || name === 'licenseCategory'}
                          disabled={isSubmitting}
                          required={
                            !optional &&
                            (creating ||
                              ![
                                'cpf',
                                'licenseNumber',
                                'licenseCategory',
                                'licenseExpiresAt',
                              ].includes(name))
                          }
                          error={Boolean(errors[name])}
                          helperText={
                            errors[name]?.message ??
                            (name === 'password'
                              ? 'Pelo menos 8 caracteres, até 72 bytes. A conta terá o perfil Motorista.'
                              : undefined)
                          }
                          slotProps={{
                            inputLabel: type === 'date' ? { shrink: true } : undefined,
                            htmlInput: {
                              'aria-label': label,
                              maxLength,
                              autoComplete:
                                name === 'password'
                                  ? 'new-password'
                                  : name === 'email'
                                    ? 'email'
                                    : undefined,
                              ...(name === 'cpf' ? { inputMode: 'numeric' } : {}),
                            },
                          }}
                        >
                          {(name === 'sectorId' || name === 'licenseCategory') && (
                            <MenuItem value="">Selecione</MenuItem>
                          )}
                          {name === 'sectorId' &&
                            sectorOptions.map((sector) => (
                              <MenuItem key={sector.id} value={sector.id}>
                                {sector.name}
                              </MenuItem>
                            ))}
                          {name === 'licenseCategory' &&
                            licenseCategories.map((category) => (
                              <MenuItem key={category} value={category}>
                                {category}
                              </MenuItem>
                            ))}
                        </TextField>
                      )}
                    />
                  ))}
              </Box>
            </Paper>
          ))}
          {creating && (
            <Paper component="section" variant="outlined" sx={{ p: { xs: 2, md: 3 } }}>
              <Typography component="h2" variant="h6" sx={{ mb: 2 }}>
                Documentos
              </Typography>
              <DocumentSelection
                documents={documents}
                onChange={setDocuments}
                disabled={isSubmitting}
              />
            </Paper>
          )}
          <Box aria-live="polite">
            {Object.keys(errors).length > 0 && (
              <Alert severity="error">Revise os campos destacados antes de salvar.</Alert>
            )}
            <ApiFeedback error={error} />
          </Box>
          <Stack direction="row" sx={{ gap: 2, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
            <Button
              component={Link}
              to={driver ? `/motoristas/${driver.id}` : '/motoristas'}
              aria-disabled={isSubmitting}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={isSubmitting || !sectorReady || !can('USERS_WRITE')}
            >
              {isSubmitting ? 'Salvando…' : creating ? 'Cadastrar motorista' : 'Salvar alterações'}
            </Button>
          </Stack>
        </Stack>
      </Box>
      {driver && <DriverDocuments driverId={driver.id} />}
    </Stack>
  );
}

export function DriverFormPage() {
  const { id } = useParams();
  const query = useQuery({
    queryKey: ['registry', 'driver', id],
    queryFn: ({ signal }) => driverProfilesApi.find(id!, signal),
    enabled: Boolean(id),
  });
  if (!id) return <ProfileForm />;
  return (
    <Stack spacing={2}>
      <ApiFeedback
        error={query.error}
        retry={() => {
          void query.refetch();
        }}
      />
      {query.isPending && <Loading />}
      {query.data && <ProfileForm key={query.data.id} driver={query.data} />}
    </Stack>
  );
}
