import { useState, useEffect } from 'react'
import { X, Loader2, Save, Crop } from 'lucide-react'
import { toast } from 'sonner'
import { studentsApi } from '@shared/api/students'
import { academicApi } from '@shared/api/academic'
import ArabicKeyboardPopover from '@shared/components/ui/ArabicKeyboardPopover'
import PhotoCropperModal from '@shared/components/ui/PhotoCropperModal'
import { Student } from '@/types/models'

export default function EditStudentModal({
  student,
  onClose,
  onRefresh,
}: {
  student: Student
  onClose: () => void
  onRefresh: () => void
}) {
  const [formData, setFormData] = useState({
    ...student,
    first_name_ar: (student as any).first_name_ar || '',
    last_name_ar: (student as any).last_name_ar || '',
    academic_email: (student as any).academic_email || '',
    current_filiere:
      student.current_filiere ||
      student.latest_pathway?.filiere?.code ||
      student.pathways?.[0]?.filiere?.code ||
      '',
    current_semester:
      student.current_semester ||
      student.latest_pathway?.current_semester ||
      student.pathways?.[0]?.current_semester ||
      1,
  })
  const [saving, setSaving] = useState(false)
  const [filieres, setFilieres] = useState<any[]>([])
  const [rawPhotoToCrop, setRawPhotoToCrop] = useState<File | null>(null)
  const [croppedPhotoPreview, setCroppedPhotoPreview] = useState<string | null>(null)

  useEffect(() => {
    academicApi.getFilieres().then(setFilieres).catch(console.error)
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setSaving(true)
      const updateData = {
        first_name: formData.first_name,
        last_name: formData.last_name,
        first_name_ar: formData.first_name_ar || undefined,
        last_name_ar: formData.last_name_ar || undefined,
        email: formData.email,
        academic_email: formData.academic_email || undefined,
        current_filiere: formData.current_filiere,
        current_semester: formData.current_semester,
      }
      await studentsApi.updateStudent(student.id, updateData as any)
      toast.success('Profil étudiant mis à jour.')
      onRefresh()
      onClose()
    } catch (error) {
      console.error('Failed to update student', error)
      toast.error('Erreur lors de la mise à jour (vérifiez les champs).')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/55 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-card rounded-2xl border border-border w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-lg">
        <div className="px-6 py-4 border-b border-border flex items-center justify-between">
          <h3 className="font-bold text-foreground">Modifier le dossier étudiant (FR / AR)</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-muted-foreground mb-1">Prénom (FR)</label>
              <input
                value={formData.first_name || ''}
                onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                className="w-full px-3 py-2 border border-border bg-background text-sm rounded-[var(--control-radius)]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted-foreground mb-1">Nom (FR)</label>
              <input
                value={formData.last_name || ''}
                onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                className="w-full px-3 py-2 border border-border bg-background text-sm rounded-[var(--control-radius)]"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-muted-foreground mb-1">
                Prénom en Arabe (الاسم الشخصي)
              </label>
              <input
                lang="ar"
                dir="rtl"
                value={formData.first_name_ar}
                onChange={(e) => setFormData({ ...formData, first_name_ar: e.target.value })}
                placeholder="الاسم الشخصي"
                className="w-full px-3 py-2 border border-border bg-background text-sm rounded-[var(--control-radius)]"
              />
              <ArabicKeyboardPopover
                value={formData.first_name_ar}
                onChange={(next) => setFormData({ ...formData, first_name_ar: next })}
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted-foreground mb-1">
                Nom en Arabe (الاسم العائلي)
              </label>
              <input
                lang="ar"
                dir="rtl"
                value={formData.last_name_ar}
                onChange={(e) => setFormData({ ...formData, last_name_ar: e.target.value })}
                placeholder="الاسم العائلي"
                className="w-full px-3 py-2 border border-border bg-background text-sm rounded-[var(--control-radius)]"
              />
              <ArabicKeyboardPopover
                value={formData.last_name_ar}
                onChange={(next) => setFormData({ ...formData, last_name_ar: next })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-muted-foreground mb-1">Email personnel</label>
              <input
                type="email"
                value={formData.email || ''}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 border border-border bg-background text-sm rounded-[var(--control-radius)]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-muted-foreground mb-1">
                Email académique (@usmba.ac.ma)
              </label>
              <input
                type="email"
                value={formData.academic_email}
                onChange={(e) => setFormData({ ...formData, academic_email: e.target.value })}
                placeholder="prenom.nom@usmba.ac.ma"
                className="w-full px-3 py-2 border border-border bg-background text-sm rounded-[var(--control-radius)]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-muted-foreground mb-1">Filière</label>
              <select
                value={formData.current_filiere || ''}
                onChange={(e) => setFormData({ ...formData, current_filiere: e.target.value })}
                className="w-full px-3 py-2 border border-border bg-background text-sm rounded-[var(--control-radius)]"
              >
                <option value="">Sélectionner une filière</option>
                {filieres.map((f) => (
                  <option key={f.id} value={f.code}>
                    {f.name} ({f.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-muted-foreground mb-1">Semestre</label>
              <input
                type="number"
                min={1}
                max={10}
                value={formData.current_semester || 1}
                onChange={(e) => setFormData({ ...formData, current_semester: parseInt(e.target.value) || 1 })}
                className="w-full px-3 py-2 border border-border bg-background text-sm rounded-[var(--control-radius)]"
              />
            </div>
          </div>

          {/* 35 x 45 mm Identity Photo Cropper Helper */}
          <div className="rounded-xl border border-border bg-muted/30 p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {croppedPhotoPreview && (
                <img
                  src={croppedPhotoPreview}
                  alt="Photo 35x45"
                  className="h-14 w-11 rounded border border-border object-cover shrink-0"
                />
              )}
              <div>
                <div className="text-xs font-bold text-foreground">Photo d’identité (35 × 45 mm · ratio 7:9)</div>
                <p className="text-[11px] text-muted-foreground">
                  Recadrez la photo au format carte étudiant PVC avant enregistrement.
                </p>
              </div>
            </div>
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card hover:bg-muted px-3 py-1.5 text-xs font-semibold cursor-pointer shrink-0">
              <Crop className="h-3.5 w-3.5 text-primary" />
              <span>Ajuster 35×45</span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) setRawPhotoToCrop(f)
                  e.target.value = ''
                }}
              />
            </label>
          </div>

          <div className="pt-4 flex items-center justify-end gap-3 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-muted/50 rounded-lg transition-colors cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-[#133A72] text-white text-sm font-semibold rounded-lg hover:bg-[#0B1F3F] transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Enregistrer
            </button>
          </div>
        </form>
      </div>

      {rawPhotoToCrop && (
        <PhotoCropperModal
          file={rawPhotoToCrop}
          onCancel={() => setRawPhotoToCrop(null)}
          onApply={(cropped) => {
            setCroppedPhotoPreview(URL.createObjectURL(cropped))
            setRawPhotoToCrop(null)
            toast.success('Photo recadrée au format officiel 35 × 45 mm (ratio 7:9).')
          }}
        />
      )}
    </div>
  )
}
