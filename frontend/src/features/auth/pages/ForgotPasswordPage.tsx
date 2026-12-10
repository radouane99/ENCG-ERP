import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail, Loader2, CheckCircle2 } from 'lucide-react';
import api from '@shared/lib/api';
import { KhatamStar } from '@shared/components/layout/FassiZelligeMotifs';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      await api.post('/v1/auth/forgot-password', { email });
      setSuccess(true);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Une erreur est survenue.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 font-sans">
      <div>
        <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-[#A31F24] dark:text-[#DFA642] mb-2">
          <KhatamStar className="h-3 w-3 shrink-0" />
          <span>Récupération d’accès · ENCG Fès</span>
        </p>
        <h1 className="text-foreground erp-page-title" style={{ fontFamily: 'var(--font-academic)' }}>
          Mot de passe oublié
        </h1>
        <p className="text-muted-foreground text-xs mt-1 leading-relaxed">
          Entrez votre adresse email pour recevoir un lien de réinitialisation.
        </p>
      </div>

      {success ? (
        <div className="text-center py-4 space-y-4">
          <div className="w-14 h-14 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center mx-auto text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-foreground">Email envoyé</h2>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Si un compte correspond à <strong className="text-foreground">{email}</strong>, un email avec les instructions a été envoyé.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center justify-center w-full py-2.5 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:bg-secondary transition-colors"
          >
            <ArrowLeft className="w-4 h-4 me-2" />
            Retour à la connexion
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div role="alert" className="p-3.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-xs font-semibold text-foreground">
              Adresse Email Universitaire
            </label>
            <div className="relative">
              <Mail className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full ps-10 pe-4 py-2.5 bg-background/60 border border-border focus:outline-none focus:ring-2 focus:ring-ring text-sm text-foreground rounded-[var(--control-radius)]"
                placeholder="prenom.nom@usmba.ac.ma"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center py-3 px-4 bg-primary text-primary-foreground hover:bg-secondary rounded-lg font-semibold text-sm transition-colors disabled:opacity-70 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Envoyer le lien'}
          </button>

          <div className="text-center pt-1">
            <Link
              to="/login"
              className="inline-flex items-center text-xs font-semibold text-muted-foreground hover:text-primary transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 me-1.5" />
              Retour à la connexion
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
