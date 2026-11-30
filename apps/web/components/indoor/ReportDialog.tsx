'use client';

import { useId, useRef, useState } from 'react';
import { useI18n, type StringKey } from '@/lib/i18n';
import { Icon } from '@/lib/icons';
import { Dialog } from './Dialog';
import { downscalePhoto } from './photo';

/**
 * A problem report as it is kept on the device. In the prototype nothing is
 * sent anywhere: there is no server to send it to yet. The review queue comes
 * with the admin app (Phase 1), and the screen says so.
 */
export interface Report {
  id?: string;
  placeId: string | null;
  /** What the report is about, as shown to the visitor: a place, or the mall and a floor. */
  placeName: string;
  level?: number | null;
  /** '' when the visitor wrote a description without choosing a type. */
  type: string;
  note: string;
  hasPhoto: boolean;
  /** A reduced copy of the photo (JPEG data URL), when the device could keep one. */
  photo?: string | null;
  createdAt: string;
  status: 'queued';
}

const TYPE_LABEL: Record<string, StringKey> = {
  moved: 'reportMoved',
  closed: 'reportClosed',
  wrong_facility: 'reportWrongFacility',
  other: 'reportOther',
};

export interface ReportSubject {
  placeId: string | null;
  name: string;
  level: number | null;
}

/** What happened to the report that was just written. */
type Outcome = { photo: 'none' | 'kept' | 'not_kept'; stored: boolean };

export function ReportDialog(props: {
  subject: ReportSubject;
  sample: boolean;
  reports: Report[];
  /** Stores the list; answers whether the device kept it. */
  store: (next: Report[]) => boolean;
  startWithList?: boolean;
  onClose: () => void;
}) {
  const { subject, sample, reports, store, startWithList = false, onClose } = props;
  const { t, lang } = useI18n();
  const [view, setView] = useState<'form' | 'sent' | 'list'>(startWithList ? 'list' : 'form');
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const send = async (type: string, note: string, file: File | null) => {
    const photo = file ? await downscalePhoto(file) : null;
    const base: Report = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      placeId: subject.placeId,
      placeName: subject.name,
      level: subject.level,
      type,
      note,
      hasPhoto: Boolean(photo),
      photo,
      createdAt: new Date().toISOString(),
      status: 'queued',
    };
    let stored = store([...reports, base]);
    let photoState: Outcome['photo'] = file ? (photo ? 'kept' : 'not_kept') : 'none';
    if (!stored && photo) {
      // The photo is the likely reason (storage quota): keep the report without it and say so.
      stored = store([...reports, { ...base, hasPhoto: false, photo: null }]);
      photoState = 'not_kept';
    }
    setOutcome({ photo: photoState, stored });
    setView('sent');
  };

  const remove = (report: Report) => store(reports.filter((r) => r !== report));

  return (
    <Dialog title={view === 'list' ? t('myReports') : t('reportTitle')} sample={sample} onClose={onClose}>
      {view === 'form' && <ReportForm subject={subject.name} onSend={send} />}

      {view === 'sent' && outcome && (
        <div data-testid="report-sent">
          <p role="status" data-testid="report-thanks">{t('reportThanks')}</p>
          {outcome.photo === 'not_kept' && <p className="notice" role="alert" data-testid="report-photo-not-kept">{t('reportPhotoNotKept')}</p>}
          {!outcome.stored && <p className="notice" role="alert" data-testid="report-not-stored">{t('reportNotStored')}</p>}
        </div>
      )}

      {view === 'list' && (
        <div data-testid="my-reports">
          {reports.length === 0 && <p className="muted">{t('myReportsEmpty')}</p>}
          <ul className="reports">
            {[...reports].reverse().map((report, index) => (
              <li key={report.id ?? `${report.createdAt}-${index}`} className="report">
                <div className="report-text">
                  <strong>{report.placeName || '—'}</strong>
                  <span>{report.type && TYPE_LABEL[report.type] ? t(TYPE_LABEL[report.type]!) : t('reportOther')}</span>
                  <span className="report-note">{report.note || t('reportNoNote')}</span>
                  <time className="muted small" dateTime={report.createdAt}>
                    {new Date(report.createdAt).toLocaleString(lang === 'tr' ? 'tr-TR' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
                  </time>
                </div>
                {report.photo && <img className="report-photo" src={report.photo} alt={t('reportPhotoKept')} />}
                <button type="button" className="icon-button" aria-label={`${t('reportDelete')}: ${report.placeName}`} title={t('reportDelete')} onClick={() => remove(report)}>
                  <Icon name="trash" size={18} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="actions">
        {view !== 'list' && (
          <button type="button" className="button" onClick={() => setView('list')} data-testid="my-reports-open">
            {t('myReports')} ({reports.length})
          </button>
        )}
        {view !== 'form' && (
          <button type="button" className="button" onClick={() => { setOutcome(null); setView('form'); }}>
            {t('reportNew')}
          </button>
        )}
      </div>
      <p className="muted small" data-testid="report-prototype-note">{t('reportPrototype')} {t('reportQueueLater')}</p>
    </Dialog>
  );
}

function ReportForm({ subject, onSend }: { subject: string; onSend: (type: string, note: string, file: File | null) => void | Promise<void> }) {
  const { t } = useI18n();
  const [type, setType] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<StringKey | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement | null>(null);
  const errorId = useId();
  const hintId = useId();

  return (
    <form
      className="form"
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const text = note.trim();
        // A report has to say something: a type that speaks for itself, or a description.
        const problem: StringKey | null = !type && !text ? 'reportNeedsContent' : type === 'other' && !text ? 'reportOtherNeedsNote' : null;
        setError(problem);
        if (problem) return;
        setBusy(true);
        await onSend(type, text, file.current?.files?.[0] ?? null);
        setBusy(false);
      }}
    >
      <p><span className="muted">{t('reportAbout')}:</span> <strong data-testid="report-subject">{subject}</strong></p>
      <label htmlFor="report-type">{t('reportType')}</label>
      <select
        id="report-type"
        value={type}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => { setType(e.target.value); setError(null); }}
      >
        <option value="">{t('reportChooseType')}</option>
        <option value="moved">{t('reportMoved')}</option>
        <option value="closed">{t('reportClosed')}</option>
        <option value="wrong_facility">{t('reportWrongFacility')}</option>
        <option value="other">{t('reportOther')}</option>
      </select>
      <label htmlFor="report-note">{t('reportNote')}</label>
      <textarea
        id="report-note"
        rows={3}
        value={note}
        maxLength={500}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        onChange={(e) => { setNote(e.target.value); setError(null); }}
      />
      {error && <p className="notice error form-error" role="alert" id={errorId} data-testid="report-error">{t(error)}</p>}
      <label htmlFor="report-photo">{t('reportPhoto')}</label>
      {/* No `capture`: the visitor chooses between the camera and a picture already taken. */}
      <input id="report-photo" ref={file} type="file" accept="image/*" aria-describedby={hintId} />
      <p className="muted small" id={hintId}>{t('reportPhotoHint')}</p>
      <button type="submit" className="button primary" data-testid="report-send" disabled={busy}>{t('reportSend')}</button>
    </form>
  );
}
