import { useState } from 'react';
import Modal from '../../../components/Modal.jsx';
import Field from '../../../components/Field.jsx';
import { api } from '../../../api/client.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { formatMoney } from '../../../utils/format.js';
import { showNumber } from './phoneFormat.js';
import './LineModal.css';

// Give someone a phone line, or change theirs
export default function LineModal({ line, available, recordingMode, extraLine, onClose, onSaved }) {
  const toast = useToast();
  const [values, setValues] = useState({
    employeeId: line?.employeeId || '',
    extension: line?.extension || '',
    callMode: line?.callMode || 'browser',
    mobile: line?.mobile ? showNumber(line.mobile) : '',
    canCallOut: line ? line.canCallOut : true,
    recordCalls: line ? line.recordCalls : false,
    isActive: line ? line.isActive : true,
  });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setValues((x) => ({ ...x, [k]: v }));

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    try {
      const body = { ...values, employeeId: Number(values.employeeId) || undefined, extension: values.extension || undefined, mobile: values.mobile || undefined };
      if (line) {
        delete body.employeeId;
        await api(`/api/phone/lines/${line.id}`, { method: 'PUT', body });
      } else {
        delete body.isActive;
        await api('/api/phone/lines', { method: 'POST', body });
      }
      toast.success(line ? 'Line saved' : 'Line added');
      onSaved();
    } catch (err) {
      setErrors(err.errors || {});
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      title={line ? `${line.name}’s line` : 'Give someone a phone line'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--outline" onClick={onClose}>Cancel</button>
          <button type="submit" form="line-form" className="btn btn--primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </>
      }
    >
      <form id="line-form" className="line-modal" onSubmit={save}>
        {!line && (
          <Field label="Staff member" name="employeeId" error={errors.employeeId}>
            <select id="employeeId" className="field__input" value={values.employeeId} onChange={(e) => set('employeeId', e.target.value)}>
              <option value="">Choose…</option>
              {available.map((p) => <option key={p.id} value={p.id}>{p.name}{p.department ? ` (${p.department})` : ''}</option>)}
            </select>
          </Field>
        )}
        {!line && extraLine && <p className="line-modal__note">This is more than the lines included, so it adds {formatMoney(extraLine, { decimals: false })} to each month from the next renewal.</p>}
        <div className="form__row">
          <Field label="Extension" name="extension" optional={!line} hint={line ? undefined : 'Left empty: the next free number'} error={errors.extension}>
            <input id="extension" className="field__input" inputMode="numeric" value={values.extension} onChange={(e) => set('extension', e.target.value)} placeholder="101" />
          </Field>
          <Field label="Calls ring" name="callMode">
            <select id="callMode" className="field__input" value={values.callMode} onChange={(e) => set('callMode', e.target.value)}>
              <option value="browser">In Workard (browser)</option>
              <option value="phone">Their own mobile</option>
            </select>
          </Field>
        </div>
        {values.callMode === 'phone' && (
          <Field label="Their mobile number" name="mobile" hint="Outgoing calls ring this phone first (uses 2 minutes of credit per minute)" error={errors.mobile}>
            <input id="mobile" className="field__input" inputMode="tel" value={values.mobile} onChange={(e) => set('mobile', e.target.value)} placeholder="0803 123 4567" />
          </Field>
        )}
        <label className="line-modal__check"><input type="checkbox" checked={values.canCallOut} onChange={(e) => set('canCallOut', e.target.checked)} /> Can make calls (untick for incoming only)</label>
        {recordingMode === 'selected' && (
          <label className="line-modal__check"><input type="checkbox" checked={values.recordCalls} onChange={(e) => set('recordCalls', e.target.checked)} /> Record this person’s outgoing calls</label>
        )}
        {line && <label className="line-modal__check"><input type="checkbox" checked={values.isActive} onChange={(e) => set('isActive', e.target.checked)} /> Line switched on</label>}
      </form>
    </Modal>
  );
}
