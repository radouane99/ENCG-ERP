import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Lock, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import api from '@shared/lib/api';
import { isPasswordPolicyValid, PASSWORD_POLICY_HINT } from '@shared/lib/htmlSafe';
import { KhatamStar } from '@shared/components/layout/FassiZelligeMotifs';

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const email = searchParams.get('email') || '';
  const token = searchParams.get('token') || '';

  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || !email) {
      setError('Lien de réinitialisation invalide ou expiré.');
    }
  }, [token, email]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPasswordPolicyValid(password)) {
      setError(PASSWORD_POLICY_HINT);
      return;
    }
    if (password !== passwordConfirmation) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await api.post('/v1/auth/reset-password', {
        email,
        token,
        password,
        password_confirmation: passwordConfirmation,
      });
      setSuccess(true);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Une erreur est survenue lors de la réinitialisation.');
    } finally {
      setLoading(false);
    }
  };

  if (!token || !email) {
    return (
      <div className="text-center py-4 space-y-4 font-sans">
        <div className="w-14 h-14 rounded-full bg-destructive/10 border border-destructive/20 flex items-center justify-center mx-auto text-destructive">
          <AlertTriangle className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-foreground">Lien invalide</h2>
        <p className="text-sm text-muted-foreground">
          Le lien de réinitialisation est incomplet ou expiré.
        </p>
        <Link
          to="/forgot-password"
          className="inline-flex items-center justify-center w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-secondary transition-colors"
        >
          Demander un nouveau lien
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5 font-sans">
      <div>
        <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-[#A31F24] dark:text-[#DFA642] mb-2">
          <KhatamStar className="h-3 w-3 shrink-0" />
          <span>Sécurité du compte · ENCG Fès</span>
        </p>
        <h1 className="text-foreground erp-page-title" style={{ fontFamily: 'var(--font-academic)' }}>
          Nouveau Mot de passe
        </h1>
        <p className="text-muted-foreground text-xs mt-1">
          Définissez un nouveau mot de passe pour <strong className="text-foreground">{email}</strong>
        </p>
      </div>

      {success ? (
        <div className="text-center py-4 space-y-4">
          <div className="w-14 h-14 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center mx-auto text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-foreground">Réinitialisation réussie</h2>
          <p className="text-sm text-muted-foreground">
            Votre mot de passe a été mis à jour avec succès.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center justify-center w-full py-2.5 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-secondary transition-colors"
          >
            Se connecter maintenant
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div role="alert" className="p-3.5 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-foreground">
                Nouveau mot de passe
              </label>
              <p className="text-[11px] text-muted-foreground">{PASSWORD_POLICY_HINT}</p>
              <div className="relative">
                <Lock className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full ps-10 pe-4 py-2.5 bg-background/60 border border-border focus:outline-none focus:ring-2 focus:ring-ring text-sm text-foreground rounded-[var(--control-radius)]"
                  placeholder={PASSWORD_POLICY_HINT}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-foreground">
                Confirmer le mot de passe
              </label>
              <div className="relative">
                <Lock className="absolute start-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={passwordConfirmation}
                  onChange={(e) => setPasswordConfirmation(e.target.value)}
                  className="w-full ps-10 pe-4 py-2.5 bg-background/60 border border-border focus:outline-none focus:ring-2 focus:ring-ring text-sm text-foreground rounded-[var(--control-radius)]"
                  placeholder="Confirmez le mot de passe"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex items-center justify-center py-3 px-4 bg-primary text-primary-foreground hover:bg-secondary rounded-lg font-semibold text-sm transition-colors disabled:opacity-70 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Mettre à jour le mot de passe'}
          </button>
        </form>
      )}
    </div>
  );
}
