import { useEffect, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, KeyRound, X } from 'lucide-react';
import { useDgi } from '../context/DgiContext';
import type { Language } from '../lib/i18n';

const MODAL_COPY: Record<
  Language,
  {
    title: string;
    subtitleHasPassword: string;
    subtitleNoPassword: string;
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
    minCharsHint: string;
    mismatchError: string;
    lengthError: string;
    sameError: string;
    successMessage: string;
    submit: string;
    saving: string;
    close: string;
    cancel: string;
    showPassword: string;
    hidePassword: string;
  }
> = {
  fr: {
    title: 'Changer mon mot de passe',
    subtitleHasPassword: 'Mettez à jour votre code d’accès personnel de façon sécurisée.',
    subtitleNoPassword:
      'Votre compte ne dispose pas encore de mot de passe local. Définissez-en un ci-dessous.',
    currentPassword: 'Mot de passe actuel',
    newPassword: 'Nouveau mot de passe',
    confirmPassword: 'Confirmer le nouveau mot de passe',
    minCharsHint: 'Minimum 6 caractères',
    mismatchError: 'La confirmation ne correspond pas au nouveau mot de passe.',
    lengthError: 'Le nouveau mot de passe doit contenir au moins 6 caractères.',
    sameError: 'Le nouveau mot de passe doit être différent de l’actuel.',
    successMessage: 'Votre mot de passe a été mis à jour avec succès.',
    submit: 'Mettre à jour',
    saving: 'Mise à jour...',
    close: 'Fermer',
    cancel: 'Annuler',
    showPassword: 'Afficher',
    hidePassword: 'Masquer',
  },
  ar: {
    title: 'تغيير كلمة المرور',
    subtitleHasPassword: 'قم بتحديث رمز الدخول الشخصي الخاص بك بشكل آمن.',
    subtitleNoPassword: 'لا يملك حسابك كلمة مرور محلية بعد. يمكنك تعيينها أدناه.',
    currentPassword: 'كلمة المرور الحالية',
    newPassword: 'كلمة المرور الجديدة',
    confirmPassword: 'تأكيد كلمة المرور الجديدة',
    minCharsHint: '6 أحرف على الأقل',
    mismatchError: 'تأكيد كلمة المرور غير مطابق لكلمة المرور الجديدة.',
    lengthError: 'يجب أن تحتوي كلمة المرور الجديدة على 6 أحرف على الأقل.',
    sameError: 'يجب أن تكون كلمة المرور الجديدة مختلفة عن الحالية.',
    successMessage: 'تم تحديث كلمة المرور الخاصة بك بنجاح.',
    submit: 'تحديث',
    saving: 'جاري التحديث...',
    close: 'إغلاق',
    cancel: 'إلغاء',
    showPassword: 'إظهار',
    hidePassword: 'إخفاء',
  },
  en: {
    title: 'Change my password',
    subtitleHasPassword: 'Securely update your personal portal access code.',
    subtitleNoPassword:
      'Your account does not have a local password yet. Set one below.',
    currentPassword: 'Current password',
    newPassword: 'New password',
    confirmPassword: 'Confirm new password',
    minCharsHint: 'Minimum 6 characters',
    mismatchError: 'Confirmation does not match the new password.',
    lengthError: 'The new password must be at least 6 characters long.',
    sameError: 'The new password must differ from your current password.',
    successMessage: 'Your password has been updated successfully.',
    submit: 'Update password',
    saving: 'Updating...',
    close: 'Close',
    cancel: 'Cancel',
    showPassword: 'Show',
    hidePassword: 'Hide',
  },
};

export function ChangePasswordModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { profile, language, changePassword } = useDgi();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCurrent(false);
    setShowNew(false);
    setShowConfirm(false);
    setError(null);
    setSuccess(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [open, busy, onClose]);

  if (!open || !profile) return null;

  const copy = MODAL_COPY[language];
  const requiresCurrent = profile.hasPassword !== false;
  const isRtl = language === 'ar';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 6) {
      setError(copy.lengthError);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(copy.mismatchError);
      return;
    }
    if (requiresCurrent && currentPassword === newPassword) {
      setError(copy.sameError);
      return;
    }

    setBusy(true);
    try {
      await changePassword(currentPassword, newPassword);
      setSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la mise à jour.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 no-print ${isRtl ? 'rtl' : 'ltr'}`}
      dir={isRtl ? 'rtl' : 'ltr'}
      role="dialog"
      aria-modal="true"
      aria-labelledby="change-password-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
        onClick={() => {
          if (!busy) onClose();
        }}
        aria-hidden="true"
      />

      <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0">
              <KeyRound className="w-4 h-4 text-emerald-700" />
            </div>
            <div className="min-w-0">
              <h2 id="change-password-title" className="text-sm font-semibold text-slate-900 truncate">
                {copy.title}
              </h2>
              <p className="text-xs font-mono text-slate-500 truncate" dir="ltr">
                {profile.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
            aria-label={copy.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          <p className="text-xs text-slate-600 mb-4 leading-relaxed">
            {requiresCurrent ? copy.subtitleHasPassword : copy.subtitleNoPassword}
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
              {error}
            </div>
          )}

          {success ? (
            <div className="space-y-4">
              <div className="p-3.5 rounded-lg border border-emerald-200 bg-emerald-50 flex items-center gap-2.5 text-xs text-emerald-800">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{copy.successMessage}</span>
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors cursor-pointer"
                >
                  {copy.close}
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {requiresCurrent && (
                <div>
                  <label htmlFor="pw-current" className="block text-xs font-medium text-slate-700 mb-1">
                    {copy.currentPassword}
                  </label>
                  <div className="relative">
                    <input
                      id="pw-current"
                      type={showCurrent ? 'text' : 'password'}
                      required
                      dir="ltr"
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-10 ps-3 pe-10 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrent((v) => !v)}
                      aria-label={showCurrent ? copy.hidePassword : copy.showPassword}
                      className="absolute inset-y-0 end-0 px-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                    >
                      {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="pw-new" className="block text-xs font-medium text-slate-700">
                    {copy.newPassword}
                  </label>
                  <span className="text-[11px] text-slate-400">{copy.minCharsHint}</span>
                </div>
                <div className="relative">
                  <input
                    id="pw-new"
                    type={showNew ? 'text' : 'password'}
                    required
                    minLength={6}
                    maxLength={128}
                    dir="ltr"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 ps-3 pe-10 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew((v) => !v)}
                    aria-label={showNew ? copy.hidePassword : copy.showPassword}
                    className="absolute inset-y-0 end-0 px-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="pw-confirm" className="block text-xs font-medium text-slate-700 mb-1">
                  {copy.confirmPassword}
                </label>
                <div className="relative">
                  <input
                    id="pw-confirm"
                    type={showConfirm ? 'text' : 'password'}
                    required
                    minLength={6}
                    maxLength={128}
                    dir="ltr"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 ps-3 pe-10 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((v) => !v)}
                    aria-label={showConfirm ? copy.hidePassword : copy.showPassword}
                    className="absolute inset-y-0 end-0 px-3 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={busy}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                >
                  {copy.cancel}
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
                >
                  {busy ? copy.saving : copy.submit}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
