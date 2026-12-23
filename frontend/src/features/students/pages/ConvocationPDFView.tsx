import { Download, FileText, Printer } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '@/stores/authStore';
import api from '@shared/lib/api';

export default function ConvocationPDFView() {
  const { user } = useAuthStore();

  const { data: convocations = [], isLoading } = useQuery({
    queryKey: ['student-convocations-print'],
    queryFn: async () => {
      const res = await api.get('/student/convocations');
      const raw = res.data?.data ?? res.data?.convocations ?? res.data ?? [];
      return Array.isArray(raw) ? raw : [];
    },
  });

  const handlePrint = () => {
    window.print();
  };

  const now = new Date();
  const dynamicAcademicYear =
    now.getMonth() >= 8
      ? `${now.getFullYear()}/${now.getFullYear() + 1}`
      : `${now.getFullYear() - 1}/${now.getFullYear()}`;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans print:bg-white print:block">
      {/* Top Toolbar (Hidden in print) */}
      <div className="bg-[#1f2937] text-white p-4 flex items-center justify-between print:hidden shadow-md sticky top-0 z-50">
        <h1 className="font-medium text-sm flex items-center gap-2">
          <FileText className="w-4 h-4" /> Convocation aux Examens — {user?.name || 'Étudiant ENCG Fès'}
        </h1>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handlePrint}
            className="hover:bg-white/10 p-2 rounded transition-colors cursor-pointer"
            title="Imprimer / Sauvegarder en PDF"
          >
            <Printer className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="hover:bg-white/10 p-2 rounded transition-colors cursor-pointer"
            title="Télécharger"
          >
            <Download className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Document Container */}
      <div className="flex-1 overflow-y-auto p-8 print:p-0 flex justify-center">
        <div className="bg-white w-[210mm] min-h-[297mm] shadow-2xl relative print:shadow-none print:w-auto print:h-auto mx-auto shrink-0 border-4 border-[#c29624] p-8 box-border">
          {/* Header */}
          <div className="flex justify-between items-start mb-8">
            <div className="text-[#001A4B] font-bold text-xs leading-tight w-1/3">
              ROYAUME DU MAROC<br />
              UNIVERSITÉ SIDI MOHAMED BEN ABDELLAH<br />
              ÉCOLE NATIONALE DE COMMERCE<br />
              ET DE GESTION DE FÈS
            </div>
            <div className="flex flex-col items-center justify-center w-1/3">
              <img src="/logo-encg.png" alt="ENCG Fès" className="h-16 object-contain mb-1" />
              <div className="text-[10px] font-bold text-[#001A4B]">ENCG FÈS</div>
            </div>
            <div className="text-[#001A4B] font-bold text-xs leading-tight text-right w-1/3" dir="rtl">
              المملكة المغربية<br />
              جامعة سيدي محمد بن عبد الله<br />
              المدرسة الوطنية للتجارة والتسيير بفاس
            </div>
          </div>

          <div className="text-center mb-8">
            <h2 className="text-2xl font-black text-[#001A4B] uppercase tracking-wide mb-1 border-b-2 border-rose-600 inline-block pb-1">
              CONVOCATION AUX EXAMENS
            </h2>
            <div className="text-sm font-bold text-[#001A4B] mt-2">
              Année Académique : {dynamicAcademicYear} — Session d'Examens
            </div>
          </div>

          {/* Student Info Box */}
          <div className="border-y-2 border-[#c29624] py-4 mb-8">
            <div className="grid grid-cols-2 gap-y-4 gap-x-8">
              <div className="flex font-bold text-sm text-[#001A4B]">
                <div className="w-36 uppercase">CODE CNE</div>
                <div>: {(user as any)?.cne || '—'}</div>
              </div>
              <div className="flex font-bold text-sm text-[#001A4B] items-center">
                <div className="w-36 uppercase">N° DE C.I.N</div>
                <div>: {(user as any)?.cin || '—'}</div>
              </div>
              <div className="flex font-bold text-sm text-[#001A4B]">
                <div className="w-36 uppercase">NOM & PRÉNOM</div>
                <div className="uppercase">: {user?.name || '—'}</div>
              </div>
              <div className="flex font-bold text-sm text-[#001A4B]">
                <div className="w-36 uppercase">EMAIL</div>
                <div>: {user?.email || '—'}</div>
              </div>
            </div>
          </div>

          {/* Exams Table */}
          <table className="w-full text-xs border-collapse border border-slate-300 mb-8">
            <thead>
              <tr className="bg-[#001A4B] text-white">
                <th className="border border-slate-300 px-3 py-2 text-left">Date</th>
                <th className="border border-slate-300 px-3 py-2 text-left">Horaire</th>
                <th className="border border-slate-300 px-3 py-2 text-left">Module</th>
                <th className="border border-slate-300 px-3 py-2 text-left">Salle</th>
                <th className="border border-slate-300 px-3 py-2 text-center">Place</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={5} className="border border-slate-300 px-3 py-6 text-center text-slate-500">
                    Chargement de vos convocations…
                  </td>
                </tr>
              ) : convocations.length === 0 ? (
                <tr>
                  <td colSpan={5} className="border border-slate-300 px-3 py-6 text-center text-slate-500">
                    Aucune épreuve d'examen planifiée pour votre dossier actuellement.
                  </td>
                </tr>
              ) : (
                convocations.map((item: any, idx: number) => (
                  <tr key={item.id ?? idx} className="even:bg-slate-50 text-slate-900">
                    <td className="border border-slate-300 px-3 py-2 font-mono">
                      {item.exam_date || item.exam?.exam_date || '—'}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 font-mono">
                      {item.start_time || item.exam?.start_time || '—'}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 font-semibold">
                      {item.module_name || item.exam?.module?.name || '—'}
                    </td>
                    <td className="border border-slate-300 px-3 py-2">
                      {item.room_name || item.room?.name || item.exam?.room?.name || '—'}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-center font-bold">
                      {item.seat_number || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          <div className="text-[11px] text-slate-600 border-t border-slate-200 pt-4">
            <strong>Consigne officielle :</strong> L'étudiant(e) doit se présenter 15 minutes avant le début de chaque épreuve muni(e) de sa carte d'étudiant ou CIN et de la présente convocation.
          </div>
        </div>
      </div>
    </div>
  );
}
