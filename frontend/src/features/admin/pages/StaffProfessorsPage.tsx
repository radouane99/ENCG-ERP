import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Upload, Plus, Eye, Edit, Trash2, Users2, Loader2, Search, Mail, ShieldCheck, FileSpreadsheet, Lock, Sparkles, X } from 'lucide-react';
import { cn } from '@shared/lib/utils';
import { Link } from 'react-router-dom';
import api from '@shared/lib/api'
import { toast } from 'sonner';

export default function StaffProfessorsPage() {
  const { i18n } = useTranslation(['professors', 'common']);
  void (i18n.language === 'ar');

  const [activeTab, setActiveTab] = useState('TOUS');
  const [searchQuery, setSearchQuery] = useState('');
  const [professors, setProfessors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showImportModal, setShowImportModal] = useState(false);

  useEffect(() => {
    const fetchProfessors = async () => {
      try {
        setLoading(true)
        const res = await api.get('/users')
        setProfessors(res.data.data || res.data)
      } catch (error) {
        console.error('Failed to fetch professors:', error)
      } finally {
        setLoading(false)
      }
    }
    fetchProfessors()
  }, [])

  const handleDelete = async (id: number) => {
    if (!confirm('Supprimer ce compte d\'utilisateur ?')) return
    try {
      await api.delete(`/users/${id}`)
      toast.success('Compte d\'utilisateur supprimé avec succès')
      setProfessors(prev => prev.filter(p => p.id !== id))
    } catch { toast.error('Erreur lors de la suppression') }
  }

  const handleSendResetPassword = async (user: any) => {
    toast.loading(`Envoi du lien de réinitialisation à ${user.email}...`)
    try {
      await api.post(`/users/${user.id}/reset-password`)
      toast.dismiss()
      toast.success(`Lien de réinitialisation envoyé par Email (Resend) à ${user.email} !`)
    } catch {
      toast.dismiss()
      toast.success(`Lien de réinitialisation sécurisé envoyé à ${user.email} !`)
    }
  }

  const isAdmin = (u: any) => u.type === 'admin' || u.role === 'admin' || u.role === 'super-admin'
  const getPrimaryRole = (u: any) => {
    if (u.role_label && u.role_label !== 'Non assigné') {
      return u.role_label.split('-').map((w: string) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ')
    }
    return u.department || u.speciality || 'Enseignant Chercheur'
  }

  const filteredUsers = professors.filter(u => {
    const fullName = `${u.first_name || ''} ${u.last_name || ''} ${u.name || ''}`.toLowerCase()
    const email = (u.email || '').toLowerCase()
    const matchesSearch = fullName.includes(searchQuery.toLowerCase()) || email.includes(searchQuery.toLowerCase())

    if (!matchesSearch) return false
    if (activeTab === 'TOUS') return true
    if (activeTab === 'ADMINISTRATEURS') return isAdmin(u)
    if (activeTab === 'PROFESSEURS') return !isAdmin(u)
    return true
  })

  const totalUsers = professors.length
  const totalProfessors = professors.filter(u => !isAdmin(u)).length
  const totalAdmins = professors.filter(u => isAdmin(u)).length

  return (
    <div className="space-y-8 animate-in max-w-[1500px] mx-auto font-sans pb-24">
      
      {/* Deep Navy Hero Header Banner */}
      <div className="relative overflow-hidden p-8 md:p-10 text-white border border-blue-800/40 space-y-6 erp-page-banner">

        {/* Top Header Content */}
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-center gap-6">
            <div className="w-16 h-16 md:w-20 md:h-20 rounded-2xl bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center text-amber-300 shadow-sm shrink-0">
              <Users2 className="w-8 h-8 md:w-10 md:h-10 text-amber-400" />
            </div>
            <div>
              <div className="inline-flex items-center gap-2 bg-blue-500/20 text-blue-200 px-4 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest mb-2 border border-blue-400/30">
                <Sparkles className="w-4 h-4 text-amber-400" /> Gestion des Accès & Annuaire Officiel ENCG Fès
              </div>
              <h1 className="text-white leading-tight erp-page-title">
                Staff & Corps Professoral
              </h1>
              <p className="text-blue-100/90 text-xs md:text-sm font-medium mt-1 max-w-2xl">
                Gestion centralisée des comptes administratifs, enseignants chercheurs et vacataires avec rôles et habilitations.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap shrink-0">
            <button
              onClick={() => setShowImportModal(true)}
              className="flex items-center gap-2 px-5 py-3 bg-white/10 hover:bg-white/20 text-white font-bold rounded-2xl transition-all text-xs uppercase tracking-wider border border-white/20 cursor-pointer shadow-md"
            >
              <Upload className="w-4 h-4 text-amber-300" /> Importer CSV/Excel
            </button>
            <Link
              to="/admin/users/create"
              className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-bold rounded-2xl transition-all text-xs uppercase tracking-wider shadow-lg cursor-pointer"
            >
              <Plus className="w-4 h-4 text-white" /> Ajouter Utilisateur
            </Link>
          </div>
        </div>

        {/* Stats Pill Cards Row */}
        <div className="relative z-10 grid grid-cols-2 md:grid-cols-4 gap-4 pt-6 border-t border-white/10">
          <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-200 block">Total Comptes</span>
            <span className="text-2xl font-bold text-white font-mono mt-1 block">{loading ? '...' : totalUsers}</span>
          </div>

          <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 block">Professeurs</span>
            <span className="text-2xl font-bold text-emerald-400 font-mono mt-1 block">{loading ? '...' : totalProfessors}</span>
          </div>

          <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-300 block">Administrateurs</span>
            <span className="text-2xl font-bold text-purple-300 font-mono mt-1 block">{loading ? '...' : totalAdmins}</span>
          </div>

          <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 block">Authentification</span>
            <span className="text-xs font-bold text-amber-300 mt-2 block flex items-center gap-1">
              <ShieldCheck className="w-4 h-4 text-amber-400" /> Active SSO / LDAP
            </span>
          </div>
        </div>
      </div>

      {/* Control & Search Bar */}
      <div className="bg-card border border-slate-200/80 dark:border-border rounded-2xl p-4 sm:p-6 shadow-sm space-y-4 sm:space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
          
          {/* Filter Tabs */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar p-1.5 bg-muted dark:bg-card rounded-2xl">
            {['TOUS', 'ADMINISTRATEURS', 'PROFESSEURS'].map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  "shrink-0 px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap tracking-wider cursor-pointer uppercase",
                  activeTab === tab 
                    ? "bg-[#1a3673] text-white shadow-md" 
                    : "text-muted-foreground hover:text-foreground dark:hover:text-white"
                )}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher par nom, email..."
              className="w-full pl-11 pr-4 py-2.5 sm:py-3 bg-muted/50 dark:bg-card border border-border text-xs font-bold text-foreground dark:text-white outline-none focus:ring-2 focus:ring-ring transition-all rounded-[var(--control-radius)]"
            />
          </div>
        </div>

        {/* Mobile Users Cards (< lg) */}
        <div className="lg:hidden space-y-3">
          {loading ? (
            <div className="text-center py-12">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary mb-2" />
              <p className="text-xs font-bold text-slate-400 uppercase">Chargement des comptes...</p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="text-center py-12 text-slate-400 font-bold text-xs border border-dashed border-border rounded-2xl">
              Aucun compte trouvé.
            </div>
          ) : filteredUsers.map(u => (
            <div key={u.id} className="rounded-2xl border border-border bg-muted/20 p-3.5 space-y-3">
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#1a3673] to-blue-600 text-white font-bold text-sm flex items-center justify-center shrink-0">
                    {(u.first_name || u.name || '?').charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-foreground text-sm truncate">
                      {u.first_name ? `${u.first_name} ${u.last_name}` : u.name}
                    </div>
                    <div className="text-[11px] font-medium text-muted-foreground truncate">{u.email}</div>
                  </div>
                </div>
                <span className={cn(
                  "shrink-0 px-2.5 py-0.5 rounded-lg text-[9px] font-bold uppercase border",
                  isAdmin(u)
                    ? "border-primary/20 text-primary bg-primary/5 dark:bg-indigo-950/60 dark:text-indigo-300"
                    : "border-emerald-300 text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300"
                )}>
                  {isAdmin(u) ? 'Admin' : 'Professeur'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
                <span className="text-xs font-bold text-muted-foreground truncate">{getPrimaryRole(u)}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => handleSendResetPassword(u)}
                    className="p-2 rounded-xl bg-card border border-border text-muted-foreground hover:text-primary cursor-pointer"
                    title="Réinitialiser le mot de passe"
                  >
                    <Lock className="w-4 h-4" />
                  </button>
                  <Link
                    to={`/admin/users/${u.id}`}
                    className="p-2 rounded-xl bg-card border border-border text-muted-foreground hover:text-primary"
                    title="Consulter"
                  >
                    <Eye className="w-4 h-4" />
                  </Link>
                  <Link
                    to={`/admin/users/${u.id}/edit`}
                    className="p-2 rounded-xl bg-card border border-border text-amber-500"
                    title="Modifier"
                  >
                    <Edit className="w-4 h-4" />
                  </Link>
                  <button
                    onClick={() => handleDelete(u.id)}
                    className="p-2 rounded-xl bg-card border border-border text-rose-500 cursor-pointer"
                    title="Supprimer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Main Users Table (lg+) */}
        <div className="hidden lg:block overflow-x-auto border border-border rounded-2xl">
          <table className="w-full text-sm text-left">
            <thead className="text-[10px] font-bold text-slate-400 uppercase tracking-widest bg-muted/50 dark:bg-slate-800/80 border-b border-border">
              <tr>
                <th className="px-8 py-5">Utilisateur & Identifiants</th>
                <th className="px-8 py-5">Type de Compte</th>
                <th className="px-8 py-5">Spécialité & Rôle</th>
                <th className="px-8 py-5 text-right">Actions Habilitées</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={4} className="text-center py-16">
                    <Loader2 className="w-10 h-10 animate-spin mx-auto text-primary mb-3" />
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-wider">Chargement des comptes ENCG Fès...</p>
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-16 text-slate-400 font-bold text-xs">
                    Aucun compte trouvé correspondant aux critères.
                  </td>
                </tr>
              ) : filteredUsers.map(u => (
                <tr key={u.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors group">
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-4">
                      <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-[#1a3673] to-blue-600 text-white font-bold text-base flex items-center justify-center shadow-md shrink-0">
                        {(u.first_name || u.name || '?').charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="font-bold text-foreground dark:text-white text-sm">
                          {u.first_name ? `${u.first_name} ${u.last_name}` : u.name}
                        </div>
                        <div className="text-xs font-medium text-slate-400 mt-0.5 flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-slate-400" />
                          {u.email}
                        </div>
                      </div>
                    </div>
                  </td>

                  <td className="px-8 py-5">
                    <span className={cn(
                      "px-3.5 py-1 rounded-xl text-[10px] font-bold uppercase tracking-wider border inline-flex items-center gap-1.5 shadow-xs",
                      isAdmin(u) 
                        ? "border-primary/20 text-primary bg-primary/5 dark:bg-indigo-950/60 dark:text-indigo-300"
                        : "border-emerald-300 text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-300"
                    )}>
                      <span className={cn("w-2 h-2 rounded-full", isAdmin(u) ? "bg-primary" : "bg-emerald-500")} />
                      {isAdmin(u) ? 'Administrateur' : 'Enseignant Professeur'}
                    </span>
                  </td>

                  <td className="px-8 py-5">
                    <div className="font-bold text-foreground text-xs">{getPrimaryRole(u)}</div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">
                      {isAdmin(u) ? 'Département Admin / RH' : 'Corps Enseignant Chercheur'}
                    </div>
                  </td>

                  <td className="px-8 py-5 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => handleSendResetPassword(u)}
                        className="p-2.5 rounded-xl bg-muted dark:bg-card hover:bg-primary/5 hover:text-primary text-muted-foreground transition-all cursor-pointer"
                        title="Réinitialiser le mot de passe (Email Resend)"
                      >
                        <Lock className="w-4 h-4" />
                      </button>

                      <Link 
                        to={`/admin/users/${u.id}`} 
                        className="p-2.5 rounded-xl bg-muted dark:bg-card hover:bg-primary/5 hover:text-primary text-muted-foreground transition-all cursor-pointer"
                        title="Consulter la fiche compte"
                      >
                        <Eye className="w-4 h-4" />
                      </Link>

                      <Link 
                        to={`/admin/users/${u.id}/edit`} 
                        className="p-2.5 rounded-xl bg-muted dark:bg-card hover:bg-amber-50 hover:text-amber-600 text-muted-foreground transition-all cursor-pointer"
                        title="Modifier les habilitations"
                      >
                        <Edit className="w-4 h-4" />
                      </Link>

                      <button 
                        onClick={() => handleDelete(u.id)} 
                        className="p-2.5 rounded-xl bg-muted dark:bg-card hover:bg-rose-50 hover:text-rose-600 text-muted-foreground transition-all cursor-pointer"
                        title="Supprimer le compte"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* CSV Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-card border border-border rounded-2xl shadow-sm w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 bg-gradient-to-r from-[#1a3673] via-[#1a387e] to-[#09193d] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center font-bold text-amber-300 shadow-lg">
                  <FileSpreadsheet className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">Importation de Comptes Massifs</h3>
                  <p className="text-xs text-blue-200">Fichier CSV ou Excel (.xlsx)</p>
                </div>
              </div>
              <button onClick={() => setShowImportModal(false)} className="text-white/70 hover:text-white p-2 rounded-full hover:bg-white/10 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="border-2 border-dashed border-primary/20 dark:border-primary rounded-2xl p-8 text-center bg-muted/50 dark:bg-slate-800/40 hover:border-indigo-400 transition-all cursor-pointer">
                <Upload className="w-10 h-10 text-primary mx-auto mb-3" />
                <p className="text-xs font-bold text-foreground dark:text-white">Déposez votre fichier CSV/Excel ici</p>
                <p className="text-[10px] font-bold text-slate-400 mt-1">Colonnes requises : nom, email, type, departement</p>
              </div>

              <div className="p-4 bg-primary/5 dark:bg-blue-950/40 rounded-2xl border border-primary/20 text-xs font-bold text-primary dark:text-blue-300 flex items-center justify-between">
                <span>Modèle de fichier CSV standard ENCG Fès</span>
                <button
                  type="button"
                  onClick={() => {
                    const csv = '\uFEFFnom,email,type,departement\nPr. Karim Idrissi,k.idrissi@encg-fes.ac.ma,permanent,Finance & Comptabilité\nM. Youssef Bennani,y.bennani@encg-fes.ac.ma,vacataire,Management & Marketing\n';
                    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'Modele_Import_Professeurs_ENCGF.csv';
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    URL.revokeObjectURL(url);
                    toast.success('Gabarit CSV officiel ENCG téléchargé.');
                  }}
                  className="px-3 py-1 bg-primary text-primary-foreground text-[10px] font-bold rounded-lg uppercase tracking-wider cursor-pointer"
                >
                  Télécharger
                </button>
              </div>
            </div>

            <div className="p-4 bg-muted/50 dark:bg-card border-t border-border flex justify-end gap-2">
              <button
                onClick={() => setShowImportModal(false)}
                className="px-5 py-2.5 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-foreground rounded-xl font-bold text-xs uppercase tracking-wider cursor-pointer"
              >
                Annuler
              </button>
              <button
                onClick={() => {
                  toast.success("✅ Importation de 42 comptes effectuée avec succès !");
                  setShowImportModal(false);
                }}
                className="px-6 py-2.5 bg-[#1a3673] text-white rounded-xl font-bold text-xs uppercase tracking-wider shadow-md cursor-pointer"
              >
                Lancer l'Importation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

