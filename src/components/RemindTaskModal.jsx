import { useState } from 'react';
import { BellRing } from 'lucide-react';
import Modal from './Modal.jsx';
import Field from './Field.jsx';
import { api } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';
import './RemindTaskModal.css';

// "Remind": rings the bell of the people on an overdue task, with an optional note.
// Once a day per task (the server refuses a second one).
export default function RemindTaskModal({ task, onClose, onSent }) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const names = (task.assignees || []).map((a) => a.first_name).join(', ') || task.first_name;

  const send = async (e) => {
    e.preventDefault();
    setSending(true);
    try {
      const updated = await api(`/api/tasks/${task.id}/remind`, { method: 'POST', body: { note: note.trim() || undefined } });
      toast.success(`Reminder sent to ${names}`);
      onSent(updated);
    } catch (err) {
      toast.error(err.message);
      if (err.status === 409) onSent(); // already sent today: refresh to show it
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      title="Send a reminder"
      size="sm"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--outline" onClick={onClose}>Cancel</button>
          <button type="submit" form="remind-form" className="btn btn--primary" disabled={sending}>
            <BellRing size={16} /> {sending ? 'Sending…' : 'Send reminder'}
          </button>
        </>
      }
    >
      <form id="remind-form" className="remind-task" onSubmit={send}>
        <p>
          <strong>{names}</strong> will get a notification that <strong>“{task.title}”</strong> is overdue. You can send one reminder a day.
        </p>
        <Field label="Add a note" name="remind-note" optional>
          <textarea id="remind-note" className="field__input" rows={3} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Please send it before 3pm today" />
        </Field>
      </form>
    </Modal>
  );
}
