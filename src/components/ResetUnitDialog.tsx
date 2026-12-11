import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from './Modal';
import { useUser } from '../state/user';
import { useT } from '../lib/text';
import { unitPath } from '../lib/paths';

interface Props {
  unit: { tag: string; name: string; slug: string } | null;
  onClose: () => void;
}

/** "Start this topic again?" Clears one topic's progress, then opens its rules (never the browser's own alert box). */
export function ResetUnitDialog({ unit, onClose }: Props) {
  const t = useT();
  const { resetUnit } = useUser();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const confirm = async () => {
    if (!unit) return;
    setBusy(true);
    await resetUnit(unit.tag);
    setBusy(false);
    onClose();
    navigate(unitPath(unit.slug, 'rules'));
  };

  return (
    <Modal open={Boolean(unit)} onClose={onClose} labelledBy="reset-title" className="modal--small">
      {unit && (
        <div className="reset">
          <h2 id="reset-title" className="reset__title">
            {t('reset.title', { unit: unit.name })}
          </h2>
          <p className="reset__body">{t('reset.body')}</p>
          <div className="confirm__actions">
            <button type="button" className="btn btn--outline" onClick={onClose} data-autofocus>
              {t('reset.cancel')}
            </button>
            <button type="button" className="btn btn--danger" onClick={() => void confirm()} disabled={busy}>
              {t('reset.confirm')}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
