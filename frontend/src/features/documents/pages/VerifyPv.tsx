import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CheckCircle2, XCircle, FileText, ArrowLeft, Building2, ShieldCheck, Clock, Layers } from 'lucide-react';
import api from '@/shared/lib/api';
import { ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';

export default function VerifyPv() {
  const { moduleId, groupId } = useParams();
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<any>(null);

  useEffect(() => {
    const verifyPv = async () => {
      try {
        const response = await api.get(`/verify/pv/${moduleId}/${groupId}`);
        setResult(response.data);
      } catch {
        setResult({ success: false });
      } finally {
        setLoading(false);
      }
    };
    verifyPv();
  }, [moduleId, groupId]);

  return (
    <div className="min-h-screen zellige-canvas flex flex-col items-center justify-center p-4" data-testid="verify-pv-page">
      <div className="w-full max-w-md bg-card rounded-2xl shadow-sm overflow-hidden border border-border">
        <ZelligeFrieze height={6} />
        {/* Header */}
        <div className="erp-page-banner !rounded-none !border-t-0 p-6 text-center">
          <div className="w-14 h-14 bg-white/10 border border-white/20 rounded-xl mx-auto flex items-center justify-center mb-3">
            <Building2 className="w-7 h-7 text-[#DFA642]" />
          </div>
          <h1 className="text-white erp-page-title">ENCG Fès</h1>
          <p className="text-white/80 text-sm">Portail Public de Vérification</p>
        </div>

        {/* Content */}
        <div className="p-8 text-center">
          {loading ? (
            <div className="space-y-4">
              <div className="w-16 h-16 border-4 border-primary/20 border-t-primary rounded-full animate-spin mx-auto" />
              <p className="text-muted-foreground font-medium animate-pulse">Validation de signature en cours...</p>
            </div>
          ) : result?.success ? (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="w-20 h-20 bg-emerald-100 dark:bg-emerald-950/60 rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400" />
              </div>

              <div>
                <h2 className="text-2xl font-bold text-foreground mb-2">PV Signé & Authentique</h2>
                <p className="text-muted-foreground text-xs font-semibold">
                  Ce procès-verbal de délibération a été certifié avec signature électronique et archivé.
                </p>
              </div>

              <div className="bg-muted/50 rounded-2xl p-5 text-left space-y-3 border border-border text-xs">
                <div className="flex items-start gap-3">
                  <FileText className="w-4 h-4 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mb-0.5">Type de Document</p>
                    <p className="font-bold text-foreground">{result.data.document_type}</p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-border flex items-start gap-3">
                  <Layers className="w-4 h-4 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mb-0.5">Détail du Module</p>
                    <p className="font-bold text-foreground">{result.data.module}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">Groupe: {result.data.group} | Filière: {result.data.filiere}</p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-border flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mb-0.5">Signataire</p>
                    <p className="font-bold text-foreground">{result.data.signed_by}</p>
                    <p className="text-[10px] text-muted-foreground mt-0.5">Adresse IP: {result.data.ip_address}</p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-border flex items-start gap-3">
                  <Clock className="w-4 h-4 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mb-0.5">Signé le</p>
                    <p className="font-bold text-foreground">{new Date(result.data.signed_at).toLocaleString()}</p>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-border">
                  <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider mb-0.5">Empreinte Digitale (SHA-256)</p>
                  <p className="text-[9px] font-mono break-all text-muted-foreground">{result.data.fingerprint}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="w-20 h-20 bg-red-100 dark:bg-red-950/60 rounded-full flex items-center justify-center mx-auto">
                <XCircle className="w-10 h-10 text-red-600 dark:text-red-400" />
              </div>

              <div>
                <h2 className="text-2xl font-bold text-foreground mb-2">Non Vérifiable</h2>
                <p className="text-muted-foreground text-sm">
                  Ce procès-verbal de délibération n'a pas pu être authentifié. Il n'a pas encore été signé électroniquement ou a été modifié illégalement.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="p-6 bg-muted/50 border-t border-border text-center">
          <Link to="/login" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground font-medium transition-colors">
            <ArrowLeft className="w-4 h-4" /> Retour à la plateforme
          </Link>
        </div>
      </div>
    </div>
  );
}
