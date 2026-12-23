import { useQuery } from '@tanstack/react-query'
import {
BarChart2,Clock,TrendingUp,AlertTriangle,Building,Sparkles
} from 'lucide-react'
import {
ResponsiveContainer,BarChart,Bar,XAxis,YAxis,Tooltip,Legend
} from 'recharts'
import api from '@shared/lib/api'
import { Button } from '@shared/components/ui/Button'

export default function AdminExamAnalyticsPage() {
  const { data: currentYearData } = useQuery({
    queryKey: ['academic-years-current-exam-analytics'],
    queryFn: async () => {
      const res = await api.get('/academic-years')
      const list = Array.isArray(res.data?.data) ? res.data.data : (Array.isArray(res.data) ? res.data : [])
      const current = list.find((y: any) => y.is_current) || list[0]
      return current?.label || current?.name || `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`
    },
    staleTime: 1000 * 60 * 10,
  })
  const academicYear = currentYearData || `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`
  const semesterFilter = 'all'

  // Fetch Real Analytics Data or fallback stats
  const { data: analyticsData } = useQuery({
    queryKey: ['exam-analytics', academicYear, semesterFilter],
    queryFn: async () => {
      try {
        const res = await api.get('/exam-analytics', { params: { year: academicYear, semester: semesterFilter } })
        return res.data?.data || res.data || {
          overview: { total_exams: 0, total_students_convoked: 0, average_presence_rate: 0, total_absences: 0, total_incidents: 0 },
          by_filiere: [],
          by_timeslot: [],
          by_room: []
        }
      } catch {
        return {
          overview: { total_exams: 0, total_students_convoked: 0, average_presence_rate: 0, total_absences: 0, total_incidents: 0 },
          by_filiere: [],
          by_timeslot: [],
          by_room: []
        }
      }
    }
  })

  const stats = analyticsData?.overview || { total_exams: 0, total_students_convoked: 0, average_presence_rate: 0, total_absences: 0, total_incidents: 0 }
  const filiereData = analyticsData?.by_filiere || []
  const timeslotData = analyticsData?.by_timeslot || []
  const roomData = analyticsData?.by_room || []

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-24 animate-in fade-in">
      
      {/* Header */}
      <div className="relative overflow-hidden text-white p-8 space-y-6 erp-page-banner">

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-white/10 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/20 text-amber-400 shadow-lg">
              <TrendingUp className="w-9 h-9" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-1 bg-amber-400/20 text-amber-300 border border-amber-400/30 rounded-full text-[10px] font-bold uppercase tracking-widest flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-amber-400" /> Analytics Présidence & direction
                </span>
              </div>
              <h1 className="mt-1 erp-page-title">
                Dashboard & Cartographie des Examens
              </h1>
              <p className="text-xs text-blue-100/80 mt-0.5">
                Analyse décisionnelle des taux d'assiduité, créneaux sensibles et cartographie des incidents de fraude.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button
              onClick={() => window.print()}
              className="bg-amber-400 hover:bg-amber-500 text-[#1a3673] font-bold rounded-xl text-xs px-4 shadow-lg hover:scale-105 transition-all"
            >
              📜 Générer Bilan Consolidé A4 (Présidence USMBA)
            </Button>
          </div>
        </div>


        {/* Global KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-white/10">
          <div className="bg-white/10 backdrop-blur-md p-3.5 rounded-xl border border-white/10">
            <span className="text-[10px] uppercase font-bold text-blue-200">Épreuves Organisées</span>
            <div className="text-xl font-bold text-white">{stats.total_exams} Épreuves</div>
          </div>

          <div className="bg-white/10 backdrop-blur-md p-3.5 rounded-xl border border-white/10">
            <span className="text-[10px] uppercase font-bold text-emerald-200">Taux Moyen Présence</span>
            <div className="text-xl font-bold text-emerald-300">{stats.average_presence_rate}%</div>
          </div>

          <div className="bg-white/10 backdrop-blur-md p-3.5 rounded-xl border border-white/10">
            <span className="text-[10px] uppercase font-bold text-red-200">Absences Injustifiées</span>
            <div className="text-xl font-bold text-red-300">{stats.total_absences} Candidats</div>
          </div>

          <div className="bg-white/10 backdrop-blur-md p-3.5 rounded-xl border border-white/10">
            <span className="text-[10px] uppercase font-bold text-rose-200">Incidents & Fraudes</span>
            <div className="text-xl font-bold text-rose-300">{stats.total_incidents} Signalés</div>
          </div>

          <div className="bg-white/10 backdrop-blur-md p-3.5 rounded-xl border border-white/10">
            <span className="text-[10px] uppercase font-bold text-amber-200">Convoqués Global</span>
            <div className="text-xl font-bold text-amber-300">{stats.total_students_convoked}</div>
          </div>
        </div>
      </div>

      {/* Analytics Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Chart 1: Attendance Rate by Filière */}
        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-foreground dark:text-white flex items-center gap-2">
              <BarChart2 className="w-5 h-5 text-primary" />
              Taux d'Assiduité par Filière & Master (%)
            </h3>
            <span className="text-xs text-slate-400 font-medium">Session Normale</span>
          </div>

          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={filiereData} barSize={24}>
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} />
              <YAxis tick={{ fontSize: 10, fill: '#64748b' }} domain={[80, 100]} unit="%" />
              <Tooltip formatter={(val: any) => [`${val}%`, 'Taux de présence']} />
              <Legend />
              <Bar dataKey="presence" name="Présence (%)" fill="#10b981" radius={[8, 8, 0, 0]} />
              <Bar dataKey="absence" name="Absence (%)" fill="#ef4444" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* Chart 2: Absence & Retard by Time Slot */}
        <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-foreground dark:text-white flex items-center gap-2">
              <Clock className="w-5 h-5 text-amber-500" />
              Analyse des Créneaux Horaires Sensibles (%)
            </h3>
            <span className="text-xs text-slate-400 font-medium">Créneaux Matin vs Après-Midi</span>
          </div>

          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={timeslotData} barSize={28}>
              <XAxis dataKey="time" tick={{ fontSize: 9, fill: '#64748b' }} />
              <YAxis tick={{ fontSize: 10, fill: '#64748b' }} domain={[0, 12]} unit="%" />
              <Tooltip formatter={(val: any) => [`${val}%`, 'Taux']} />
              <Legend />
              <Bar dataKey="absence_rate" name="Taux d'Absence (%)" fill="#f43f5e" radius={[8, 8, 0, 0]} />
              <Bar dataKey="retard_rate" name="Taux de Retard (%)" fill="#f59e0b" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

      </div>

      {/* Cartographie par Salle d'Examen */}
      <div className="bg-card border border-border rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-foreground dark:text-white flex items-center gap-2">
            <Building className="w-5 h-5 text-primary" />
            Cartographie des Amphis & Salles — Répartition des Incidents de Fraude
          </h3>
          <span className="text-xs font-bold text-rose-600 bg-rose-50 dark:bg-rose-950 px-3 py-1 rounded-full border border-rose-200">
            🚨 12 Incidents Enregistrés au total
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-muted/50 dark:bg-slate-800/60 text-muted-foreground uppercase tracking-wider font-bold text-[10px]">
                <th className="p-3.5">Salle / Amphi</th>
                <th className="p-3.5 text-center">Effectif Convoqué</th>
                <th className="p-3.5 text-center">Candidats Absents</th>
                <th className="p-3.5 text-center">Taux d'Assiduité</th>
                <th className="p-3.5 text-center">Incidents / Fraudes Signalés</th>
                <th className="p-3.5 text-right">Recommandation Surveillance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {roomData.map((r: any, idx: number) => {
                const presence = Math.round(((r.convoked - r.absents) / r.convoked) * 100)
                return (
                  <tr key={idx} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                    <td className="p-3.5 font-bold text-foreground dark:text-white">
                      {r.room}
                    </td>
                    <td className="p-3.5 text-center font-bold text-slate-700 dark:text-foreground">
                      {r.convoked}
                    </td>
                    <td className="p-3.5 text-center font-bold text-red-600">
                      {r.absents}
                    </td>
                    <td className="p-3.5 text-center">
                      <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 font-bold rounded-full text-[10px]">
                        {presence}%
                      </span>
                    </td>
                    <td className="p-3.5 text-center">
                      {r.fraudes > 0 ? (
                        <span className="px-2.5 py-1 bg-rose-100 text-rose-800 font-bold rounded-full text-[10px] inline-flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-rose-600" /> {r.fraudes} Fraude(s)
                        </span>
                      ) : (
                        <span className="text-slate-400 font-bold">— Zero Incident</span>
                      )}
                    </td>
                    <td className="p-3.5 text-right font-medium">
                      {r.fraudes >= 3 ? (
                        <span className="text-rose-700 font-bold text-[11px]">⚠️ Renforcer l'équipe (+2 surveillants)</span>
                      ) : (
                        <span className="text-muted-foreground text-[11px]">Surveillance standard suffisante</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* 📜 DEDICATED PRINTABLE A4 BILAN CONSOLIDÉ DOCUMENT FOR USMBA PRESIDENT & DEAN */}
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 8mm 12mm 10mm 12mm;
          }
          body {
            background: white !important;
            color: black !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .print\\:hidden, header, nav, sidebar, button {
            display: none !important;
          }
          #executive-bilan-printable-doc {
            display: block !important;
          }
        }
      `}</style>

      <div id="executive-bilan-printable-doc" className="hidden print:block text-black bg-card text-[9.5pt] leading-snug">
        {/* Header */}
        <div className="border-b-2 border-[#1a3673] pb-3 mb-4 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <img src="/logo-encg.png" alt="Logo ENCG Fès" className="h-16 w-auto object-contain" />
            <div>
              <div className="text-[10pt] font-bold uppercase text-[#1a3673]">Royaume du Maroc</div>
              <div className="text-[8.5pt] font-bold text-foreground">Université Sidi Mohamed Ben Abdellah — Fès</div>
              <div className="text-[9.5pt] font-bold text-[#1a3673]">ÉCOLE NATIONALE DE COMMERCE ET DE GESTION</div>
              <div className="text-[8pt] font-bold text-muted-foreground uppercase">Direction & Présidence — Année Académique {academicYear}</div>
            </div>
          </div>
          <div className="text-right space-y-1">
            <div className="px-3 py-1 bg-[#1a3673] text-white font-bold text-[8.5pt] rounded uppercase inline-block">
              RAPPORT EXÉCUTIF A4
            </div>
            <div className="text-[8pt] font-mono text-slate-700">Réf: USMBA-ENCG-2026/BILAN</div>
            <div className="text-[7.5pt] text-slate-400">Édité le : {new Date().toLocaleDateString('fr-FR')}</div>
          </div>
        </div>

        {/* Document Title */}
        <div className="text-center bg-muted/50 border border-slate-300 p-3 rounded-xl mb-4">
          <h1 className="text-[12pt] text-[#1a3673] erp-page-title">
            BILAN SYNTHÉTIQUE ET ANALYTIQUE DE LA SESSION D'EXAMENS
          </h1>
          <p className="text-[8.5pt] font-bold text-muted-foreground">
            Rapport Synthétique Exécutif présenté à la Présidence de l'Université USMBA & au Doyenné de l'ENCG Fès
          </p>
        </div>

        {/* Global KPIs */}
        <div className="grid grid-cols-4 gap-2 mb-4 text-center">
          <div className="p-2 border border-slate-300 rounded-lg bg-muted/50">
            <div className="text-[7.5pt] uppercase font-bold text-muted-foreground">Épreuves Organisées</div>
            <div className="text-[11pt] font-bold text-[#1a3673]">{stats.total_exams} Épreuves</div>
          </div>
          <div className="p-2 border border-slate-300 rounded-lg bg-muted/50">
            <div className="text-[7.5pt] uppercase font-bold text-muted-foreground">Taux Moyen d'Assiduité</div>
            <div className="text-[11pt] font-bold text-emerald-700">{stats.average_presence_rate}%</div>
          </div>
          <div className="p-2 border border-slate-300 rounded-lg bg-muted/50">
            <div className="text-[7.5pt] uppercase font-bold text-muted-foreground">Absences Injustifiées</div>
            <div className="text-[11pt] font-bold text-amber-700">{stats.total_absences} candidats</div>
          </div>
          <div className="p-2 border border-slate-300 rounded-lg bg-muted/50">
            <div className="text-[7.5pt] uppercase font-bold text-muted-foreground">Dossiers Disciplinaires</div>
            <div className="text-[11pt] font-bold text-rose-700">{stats.total_incidents} cas arrêtés</div>
          </div>
        </div>

        {/* Table 1: Filières */}
        <div className="space-y-1 mb-4">
          <h2 className="text-[9pt] font-bold uppercase text-[#1a3673] border-b border-slate-300 pb-1">
            1. Taux d'Assiduité et de Présence par Filières
          </h2>
          <table className="w-full text-[8.5pt] border-collapse border border-slate-300">
            <thead>
              <tr className="bg-muted font-bold text-[#1a3673]">
                <th className="border border-slate-300 p-1.5 text-left">Filière / Spécialité</th>
                <th className="border border-slate-300 p-1.5 text-center">Taux Présence</th>
                <th className="border border-slate-300 p-1.5 text-center">Taux Absence</th>
                <th className="border border-slate-300 p-1.5 text-center">Incidents Signalés</th>
              </tr>
            </thead>
            <tbody>
              {filiereData.map((f: any, idx: number) => (
                <tr key={idx} className="border-b border-border">
                  <td className="border border-slate-300 p-1.5 font-bold">{f.name}</td>
                  <td className="border border-slate-300 p-1.5 text-center font-mono font-bold text-emerald-800">{f.presence}%</td>
                  <td className="border border-slate-300 p-1.5 text-center font-mono text-muted-foreground">{f.absence}%</td>
                  <td className="border border-slate-300 p-1.5 text-center font-mono font-bold text-rose-700">{f.fraudes} cas</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Table 2: Fraud Heatmap */}
        <div className="space-y-1 mb-6">
          <h2 className="text-[9pt] font-bold uppercase text-[#1a3673] border-b border-slate-300 pb-1">
            2. Cartographie des Incidents par Amphi & Salle d'Épreuve
          </h2>
          <table className="w-full text-[8.5pt] border-collapse border border-slate-300">
            <thead>
              <tr className="bg-muted font-bold text-[#1a3673]">
                <th className="border border-slate-300 p-1.5 text-left">Espace d'Épreuve</th>
                <th className="border border-slate-300 p-1.5 text-center">Convocation Total</th>
                <th className="border border-slate-300 p-1.5 text-center">Absences</th>
                <th className="border border-slate-300 p-1.5 text-center">Cas de Fraude Constatés</th>
              </tr>
            </thead>
            <tbody>
              {roomData.map((r: any, idx: number) => (
                <tr key={idx} className="border-b border-border">
                  <td className="border border-slate-300 p-1.5 font-bold">{r.room}</td>
                  <td className="border border-slate-300 p-1.5 text-center font-mono">{r.convoked}</td>
                  <td className="border border-slate-300 p-1.5 text-center font-mono text-muted-foreground">{r.absents}</td>
                  <td className="border border-slate-300 p-1.5 text-center font-mono font-bold text-rose-700">{r.fraudes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Signatures */}
        <div className="pt-8 flex justify-between items-center text-[9pt] border-t border-slate-300">
          <div className="text-center font-bold">
            Pour la Direction de l'ENCG Fès,<br />
            Le Doyen de l'Établissement
            <div className="h-12" />
            __________________________
          </div>
          <div className="text-center font-bold">
            Pour la Présidence de l'Université,<br />
            Le Président de l'USMBA
            <div className="h-12" />
            __________________________
          </div>
        </div>
      </div>

    </div>
  )
}

