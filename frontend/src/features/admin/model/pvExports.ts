import api from '@shared/lib/api';

interface SemesterPvModule {
  id: number | string;
  code?: string;
  name?: string;
}

interface SemesterPvGradeCell {
  note: number | string | null;
  decision?: string;
  validation_year?: string;
}

interface SemesterPvRow {
  student_number?: string;
  first_name?: string;
  last_name?: string;
  moyenne_semestrielle?: number | string | null;
  decision_global?: string | null;
  credits?: number;
  module_grades?: Record<string, SemesterPvGradeCell>;
}

export interface SemesterPvExportPayload {
  matrix: SemesterPvRow[];
  modules: SemesterPvModule[];
  filiereName: string;
  semester: string | number;
  academicYearLabel?: string;
}

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function triggerSemesterMatrixCsvDownload(payload: SemesterPvExportPayload): void {
  const { matrix, modules, filiereName, semester, academicYearLabel = '2026/2027' } = payload;

  let csvContent = '\uFEFF';
  csvContent += `PROCES-VERBAL OFFICIEL DE DELIBERATION — SEMESTRE ${semester || 1}\n`;
  csvContent += `Filiere: ${filiereName || 'ENCG Fès'}; Annee Universitaire: ${academicYearLabel}; Date: ${new Date().toLocaleDateString('fr-FR')}\n\n`;

  let header1 = 'Code Apogee;Etudiant;Moyenne Semestrielle;Decision Global;Credits;';
  modules.forEach((m) => {
    header1 += `${m.code || ''} - ${m.name || ''};;;`;
  });
  csvContent += `${header1}\n`;

  let header2 = ';;;;;';
  modules.forEach(() => {
    header2 += 'Note;Decision;Annee Univ.;';
  });
  csvContent += `${header2}\n`;

  matrix.forEach((row) => {
    let rowStr = `${row.student_number ?? ''};"${row.first_name ?? ''} ${row.last_name ?? ''}";${row.moyenne_semestrielle ?? '-'};${row.decision_global ?? '-'};${row.credits ?? 0};`;
    modules.forEach((m) => {
      const mg = row.module_grades ? row.module_grades[String(m.id)] : null;
      const note = mg ? (mg.note !== null ? mg.note : 'ABI') : '-';
      const dec = mg ? (mg.decision || '-') : '-';
      const yr = mg ? (mg.validation_year || '26/27') : '26/27';
      rowStr += `${note};${dec};${yr};`;
    });
    csvContent += `${rowStr}\n`;
  });

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `PV_Matrice_Semestriel_S${semester || 1}_ENCG.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function triggerSemesterMatrixWordDownload(payload: SemesterPvExportPayload): void {
  const { matrix, modules, filiereName, semester, academicYearLabel = '2026/2027' } = payload;

  const htmlDoc = `
    <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
    <head><title>PV Officiel ENCG</title>
    <style>
      body { font-family: Arial, sans-serif; font-size: 11pt; }
      h1 { text-align: center; color: #133A72; font-size: 16pt; }
      h3 { text-align: center; color: #475569; font-size: 12pt; margin-bottom: 20px; }
      table { border-collapse: collapse; width: 100%; margin-top: 15px; }
      th, td { border: 1px solid #cbd5e1; padding: 6px; text-align: center; font-size: 9pt; }
      th { background-color: #f1f5f9; color: #133A72; font-weight: bold; }
      .bold { font-weight: bold; }
      .green { color: #15803d; font-weight: bold; }
      .red { color: #b91c1c; font-weight: bold; }
    </style>
    </head>
    <body>
      <h1>ROYAUME DU MAROC — UNIVERSITÉ SIDI MOHAMED BEN ABDELLAH</h1>
      <h3>ÉCOLE NATIONALE DE COMMERCE ET DE GESTION DE FÈS</h3>
      <h2 style="text-align:center;">PROCÈS-VERBAL OFFICIEL DE DÉLIBÉRATION (SEMESTRE ${escapeHtml(semester || 1)})</h2>
      <p><b>Filière :</b> ${escapeHtml(filiereName || 'ENCG Fès')} &nbsp;&nbsp;|&nbsp;&nbsp; <b>Année Académique :</b> ${escapeHtml(academicYearLabel)} &nbsp;&nbsp;|&nbsp;&nbsp; <b>Date :</b> ${escapeHtml(new Date().toLocaleDateString('fr-FR'))}</p>
      <table>
        <thead>
          <tr>
            <th>Code Apogée</th>
            <th>Nom & Prénom</th>
            <th>Moy. Semestre</th>
            <th>Décision</th>
            ${modules.map((m) => `<th>${escapeHtml(m.code || m.name)}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${matrix.map((row) => `
            <tr>
              <td>${escapeHtml(row.student_number)}</td>
              <td style="text-align:left;"><b>${escapeHtml(row.last_name?.toUpperCase())} ${escapeHtml(row.first_name)}</b></td>
              <td class="bold">${escapeHtml(row.moyenne_semestrielle ?? '-')}</td>
              <td class="${row.decision_global === 'V' || row.decision_global === 'VAR' ? 'green' : 'red'}">${escapeHtml(row.decision_global ?? '-')}</td>
              ${modules.map((m) => {
                const mg = row.module_grades ? row.module_grades[String(m.id)] : null;
                const val = mg ? (mg.note !== null ? mg.note : 'ABI') : '-';
                return `<td>${escapeHtml(val)} (${escapeHtml(mg?.decision || '-')})</td>`;
              }).join('')}
            </tr>
          `).join('')}
        </tbody>
      </table>
      <br/><br/>
      <table style="border:none;">
        <tr style="border:none;">
          <td style="border:none; text-align:left;"><b>Signature du Chef de Filière :</b><br/><br/><br/>______________________</td>
          <td style="border:none; text-align:right;"><b>Signature du Président du Jury :</b><br/><br/><br/>______________________</td>
        </tr>
      </table>
    </body>
    </html>
  `;

  const blob = new Blob(['\ufeff', htmlDoc], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `Rapport_Officiel_PV_S${semester || 1}_ENCG.doc`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export async function downloadAuthenticatedPdf(url: string, fallbackFilename: string): Promise<void> {
  const cleanUrl = url.includes('/api/') ? url.substring(url.indexOf('/api/') + 4) : url;
  const res = await api.get(cleanUrl, { responseType: 'blob' });

  let filename = fallbackFilename;
  const disposition = res.headers['content-disposition'];
  if (disposition && disposition.includes('filename=')) {
    const match = disposition.match(/filename="?([^";]+)"?/);
    if (match && match[1]) {
      filename = match[1];
    }
  }

  const blob = new Blob([res.data], { type: 'application/pdf' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(objectUrl);
}
