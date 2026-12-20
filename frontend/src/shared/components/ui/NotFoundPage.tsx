import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Calendar, Compass, Home, LayoutDashboard, LogIn, ShieldAlert } from 'lucide-react';
import { useAuthStore } from '@stores/authStore';
import { ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';

export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user } = useAuthStore();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      {/* Subtle Decorative Ambient Glow */}
      <div
        className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-amber-400/10 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-[#0c2340]/15 dark:bg-sky-500/10 blur-3xl"
        aria-hidden="true"
      />

      <div className="relative w-full max-w-xl bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <ZelligeFrieze height={5} />

        {/* Navy Institutional Header */}
        <div className="bg-gradient-to-br from-[#0c2340] via-[#13325b] to-[#091a30] text-white px-6 py-8 sm:px-10 text-center space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-[10px] font-extrabold uppercase tracking-widest">
            <ShieldAlert className="w-3.5 h-3.5" />
            ENCG Fès · USMBA · Erreur 404
          </div>
          <div className="text-7xl sm:text-8xl font-black tracking-tighter bg-gradient-to-b from-white via-amber-100 to-amber-400 bg-clip-text text-transparent leading-none select-none">
            404
          </div>
          <h1 className="text-lg sm:text-xl font-extrabold text-white">
            Page introuvable ou déplacée
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
            La ressource demandée n’existe pas, a été archivée ou l’adresse saisie comporte une erreur.
          </p>
        </div>

        {/* Body & Smart Actions */}
        <div className="p-6 sm:p-8 space-y-6">
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-4 py-3 flex items-center justify-between gap-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 shrink-0">
              Adresse demandée
            </span>
            <code className="text-xs font-mono font-bold text-[#0c2340] dark:text-amber-300 truncate">
              {location.pathname}
            </code>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-extrabold transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Page précédente
            </button>

            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-extrabold shadow-md transition"
              >
                <LayoutDashboard className="w-4 h-4 text-amber-300" />
                Retour au Tableau de Bord
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-extrabold shadow-md transition"
              >
                <LogIn className="w-4 h-4 text-amber-300" />
                Se connecter au Portail
              </Link>
            )}
          </div>

          {/* Helpful Quick Links */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 text-center mb-3">
              Raccourcis utiles
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <Link
                to="/evenements"
                className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-amber-400 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-bold text-slate-700 dark:text-slate-200 transition"
              >
                <Calendar className="w-4 h-4 text-amber-500 shrink-0" />
                Agenda Public des Événements
              </Link>
              <Link
                to={isAuthenticated ? '/profile' : '/'}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-amber-400 bg-slate-50/70 dark:bg-slate-800/40 text-xs font-bold text-slate-700 dark:text-slate-200 transition"
              >
                {isAuthenticated ? (
                  <>
                    <Compass className="w-4 h-4 text-sky-500 shrink-0" />
                    Mon Profil ({user?.name?.split(' ')[0] || 'Compte'})
                  </>
                ) : (
                  <>
                    <Home className="w-4 h-4 text-sky-500 shrink-0" />
                    Portail Officiel ENCG Fès
                  </>
                )}
              </Link>
            </div>
          </div>
        </div>
      </div>

      <p className="mt-5 text-[11px] text-slate-400 font-medium text-center">
        École Nationale de Commerce et de Gestion de Fès — Université Sidi Mohamed Ben Abdellah
      </p>
    </div>
  );
};

export default NotFoundPage;
