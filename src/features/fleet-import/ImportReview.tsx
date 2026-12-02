import {
  Alert,
  Box,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import type { ImportIssue, ImportPreview } from './api';

export function ImportIssues({ issues }: { issues: ImportIssue[] }) {
  if (issues.length === 0) return null;
  return (
    <TableContainer tabIndex={0} role="region" aria-label="Inconsistências da planilha">
      <Table size="small" sx={{ minWidth: 700 }}>
        <TableHead>
          <TableRow>
            {['Tipo', 'Aba', 'Linha', 'Campo', 'Erro', 'Orientação'].map((label) => (
              <TableCell key={label}>{label}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {issues.map((issue, index) => (
            <TableRow key={`${issue.sheet}-${issue.row}-${issue.field}-${index}`}>
              <TableCell>{issue.severity}</TableCell>
              <TableCell>{issue.sheet}</TableCell>
              <TableCell>{issue.row || '—'}</TableCell>
              <TableCell>{issue.field || '—'}</TableCell>
              <TableCell>{issue.error}</TableCell>
              <TableCell>{issue.correction}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export function ImportReview({ preview }: { preview: ImportPreview }) {
  return (
    <Stack spacing={2}>
      <Typography component="h2" variant="h2">
        Conferir dados
      </Typography>
      <Typography>
        Veículos: {preview.vehicleCount} · Motoristas: {preview.driverCount} · Fornecedores:{' '}
        {preview.supplierCount} · Vínculos: {preview.linkCount} · Erros impeditivos:{' '}
        {preview.errorCount}
      </Typography>
      <Alert severity={preview.canImport ? 'success' : 'error'}>
        {preview.canImport
          ? 'Planilha validada. Confira os dados antes de confirmar a importação.'
          : 'Corrija os erros e valide a planilha novamente. Nenhum dado foi gravado.'}
      </Alert>
      <ImportIssues issues={preview.issues} />
      {Object.entries(preview.rows).map(([sheet, rows]) => {
        if (rows.length === 0) return null;
        const columns = Object.keys(rows[0]!).filter((key) => key !== '_linha');
        return (
          <Box key={sheet} sx={{ minWidth: 0 }}>
            <Typography component="h3" variant="h3" sx={{ mb: 1 }}>
              {sheet}
            </Typography>
            <TableContainer
              tabIndex={0}
              role="region"
              aria-label={`Prévia da aba ${sheet}`}
              sx={{ maxHeight: 300 }}
            >
              <Table size="small" stickyHeader>
                <TableHead>
                  <TableRow>
                    <TableCell>Linha</TableCell>
                    {columns.map((column) => (
                      <TableCell key={column}>{column}</TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {rows.map((row, index) => (
                    <TableRow key={`${row._linha}-${index}`}>
                      <TableCell>{row._linha ?? index + 2}</TableCell>
                      {columns.map((column) => (
                        <TableCell key={column}>{row[column] || '—'}</TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </Box>
        );
      })}
    </Stack>
  );
}
