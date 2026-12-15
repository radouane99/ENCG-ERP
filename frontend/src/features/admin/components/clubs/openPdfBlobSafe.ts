import api from '@shared/lib/api';
import { toast } from 'sonner';

/**
 * Popup-blocker-proof authenticated PDF fetcher (works in Brave, Chrome, Safari & mobile).
 * Opens a tab synchronously during the user click event, then assigns the PDF blob URL
 * (or falls back to an automatic file download if the browser still blocks popups).
 */
export async function openPdfBlobSafe(endpoint: string, label: string): Promise<boolean> {
  const popup = window.open('', '_blank');
  const toastId = toast.loading(`Génération du PDF (${label}) en cours...`);
  try {
    const res = await api.get(endpoint, { responseType: 'blob', timeout: 120_000 });
    const blob = new Blob([res.data], { type: 'application/pdf' });
    const url = window.URL.createObjectURL(blob);

    if (popup && !popup.closed) {
      popup.location.href = url;
    } else {
      const a = document.createElement('a');
      a.href = url;
      a.download = `${label.replace(/[^a-zA-Z0-9_-]+/g, '_')}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    toast.dismiss(toastId);
    return true;
  } catch {
    if (popup && !popup.closed) popup.close();
    toast.dismiss(toastId);
    toast.error(`Impossible de générer le PDF (${label}).`);
    return false;
  }
}
