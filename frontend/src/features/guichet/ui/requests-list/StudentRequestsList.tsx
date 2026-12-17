import React from 'react';
import { useStudentRequests } from '../../api/guichetApi';
import { DocumentRequestStatus } from '../../model/types';
import EmptyState from '@shared/components/ui/EmptyState';

const StatusBadge: React.FC<{ status: DocumentRequestStatus }> = ({ status }) => {
  const colors: Record<string, string> = {
    pending: 'bg-yellow-100 text-yellow-800',
    processing: 'bg-blue-100 text-blue-800',
    ready: 'bg-green-100 text-green-800',
    rejected: 'bg-red-100 text-red-800',
    collected: 'bg-indigo-100 text-indigo-800',
  };

  const labels: Record<string, string> = {
    pending: 'En attente',
    processing: 'En attente',
    ready: 'Prêt',
    rejected: 'Refusé',
    collected: 'À retirer',
  };

  return (
    <span className={`px-2 py-1 text-xs font-semibold rounded-full ${colors[status]}`}>
      {labels[status]}
    </span>
  );
};

export const StudentRequestsList: React.FC = () => {
  const { data: requests, isLoading, isError } = useStudentRequests();

  if (isLoading) return <div className="p-4">Chargement de vos demandes...</div>;
  if (isError) return <div className="p-4 text-red-600">Erreur lors du chargement des demandes.</div>;

  return (
    <div className="bg-card rounded-lg shadow-sm border border-border overflow-hidden">
      <div className="p-4 sm:p-6 border-b border-border">
        <h2 className="text-lg sm:text-xl font-semibold text-foreground">Mes Demandes</h2>
      </div>

      {(!requests || requests.length === 0) ? (
        <EmptyState
          title="Vous n'avez aucune demande en cours."
          description="Utilisez le formulaire pour demander une attestation ou un relevé."
        />
      ) : (
        <>
          {/* Mobile Requests Cards (< md) */}
          <div className="md:hidden p-3.5 space-y-3">
            {requests.map((req) => (
              <div key={req.id} className="rounded-xl border border-border bg-muted/20 p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-foreground leading-snug">{req.document_type?.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {new Date(req.requested_at).toLocaleDateString('fr-FR')}
                    </p>
                  </div>
                  <StatusBadge status={req.status} />
                </div>
                {req.status === 'rejected' && req.admin_notes?.reason && (
                  <p className="text-xs text-red-600">Motif: {req.admin_notes.reason}</p>
                )}
                {req.status === 'ready' && req.media && req.media.length > 0 && (
                  <a
                    href={req.media[0].original_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex w-full items-center justify-center py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold"
                  >
                    Télécharger le document
                  </a>
                )}
              </div>
            ))}
          </div>

          {/* Desktop Table (md+) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-muted/50 text-muted-foreground text-sm border-b">
                  <th className="p-4 font-medium">Document</th>
                  <th className="p-4 font-medium">Date de demande</th>
                  <th className="p-4 font-medium">Statut</th>
                  <th className="p-4 font-medium">Fichier</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {requests.map((req) => (
                  <tr key={req.id} className="hover:bg-muted/50 transition-colors">
                    <td className="p-4 font-medium text-foreground">
                      {req.document_type?.name}
                    </td>
                    <td className="p-4 text-sm text-muted-foreground">
                      {new Date(req.requested_at).toLocaleDateString('fr-FR')}
                    </td>
                    <td className="p-4">
                      <StatusBadge status={req.status} />
                      {req.status === 'rejected' && req.admin_notes?.reason && (
                        <p className="text-xs text-red-600 mt-1">Motif: {req.admin_notes.reason}</p>
                      )}
                    </td>
                    <td className="p-4">
                      {req.status === 'ready' && req.media && req.media.length > 0 ? (
                        <a
                          href={req.media[0].original_url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-primary hover:underline text-sm font-medium"
                        >
                          Télécharger
                        </a>
                      ) : (
                        <span className="text-gray-400 text-sm">-</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
