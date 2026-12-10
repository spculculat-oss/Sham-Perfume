import { useState } from 'react';
import { cx } from './api';
import { Btn, Sheet, errorText, inputClass, tx, type Lang } from './ui';

export default function ReportDialog({ lang, kind, targetId, onClose, toast }: {
  lang: Lang; kind: string; targetId: string; onClose: () => void; toast: (message: string) => void;
}) {
  const t = tx(lang);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!reason.trim() || busy) return;
    setBusy(true);
    try {
      await cx('/community/reports', { body: { kind, id: targetId, reason: reason.trim() } });
      toast(t('وصل البلاغ للإدارة، شكراً لك', 'Thanks — your report was sent to the administration'));
      onClose();
    } catch (error) { toast(errorText(error, lang)); }
    finally { setBusy(false); }
  };
  return (
    <Sheet title={t('إبلاغ الإدارة', 'Report to the administration')} onClose={onClose}>
      <div className="space-y-3">
        <p className="text-sm text-stone-600">{t('اكتب سبب البلاغ عشان الإدارة تقدر تراجعه.', 'Explain why you are reporting this so the administration can review it.')}</p>
        <textarea autoFocus className={`${inputClass} resize-none`} rows={4} maxLength={1000} value={reason}
          onChange={(event) => setReason(event.target.value)} placeholder={t('سبب الإبلاغ…', 'Reason for reporting…')} />
        <Btn className="w-full" busy={busy} disabled={!reason.trim()} onClick={() => void submit()}>{t('إرسال البلاغ', 'Send report')}</Btn>
      </div>
    </Sheet>
  );
}
