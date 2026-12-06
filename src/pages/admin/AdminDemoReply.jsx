import { useState } from 'react';
import { Eye, Mail, PlayCircle } from 'lucide-react';
import Modal from '../../components/Modal.jsx';
import Field from '../../components/Field.jsx';
import { api } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDateTime } from '../../utils/format.js';

// Ready-made replies; {name} becomes the person's first name. Everything can be edited before sending.
const TEMPLATES = {
  video: {
    label: 'Send the demo video',
    subject: 'Your Workard demo, {name}',
    body: 'Hi {name},\n\nThanks for your interest in Workard. Here’s a short video tour so you can see how it works: staff and attendance, payroll, invoices, customers and more, all in one place.\n\nIf it looks like a fit, reply to this email and we’ll set up a call to answer your questions and get your company started.',
    video: true,
  },
  call: {
    label: 'Book a call',
    subject: 'Let’s book your Workard demo, {name}',
    body: 'Hi {name},\n\nThanks for asking for a Workard demo. When would be a good time for a 30-minute call this week? Reply with a day and time that suits you, and a phone number if you’d prefer us to call.',
    video: false,
  },
  trial: {
    label: 'Your trial is ready',
    subject: 'Start your Workard trial, {name}',
    body: 'Hi {name},\n\nYou can start using Workard today. Sign up at workard.com with your work email, and your company is ready in a few minutes.\n\nReply to this email if you’d like help setting up your staff, branches or payroll.',
    video: false,
  },
  blank: { label: 'Blank email', subject: '', body: 'Hi {name},\n\n', video: false },
};

export function ReplyModal({ demo, hasVideo, onClose, onSent }) {
  const toast = useToast();
  const [template, setTemplate] = useState(hasVideo ? 'video' : 'call');
  const [values, setValues] = useState(() => ({ subject: TEMPLATES[template].subject, body: TEMPLATES[template].body, includeVideo: hasVideo && TEMPLATES[template].video }));
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const pick = (key) => {
    setTemplate(key);
    setValues({ subject: TEMPLATES[key].subject, body: TEMPLATES[key].body, includeVideo: hasVideo && TEMPLATES[key].video });
  };
  const send = async (e) => {
    e.preventDefault();
    setSending(true);
    setErrors({});
    try {
      const updated = await api(`/api/admin/demos/${demo.id}/email`, { method: 'POST', body: values });
      toast.success(`Email sent to ${demo.full_name}`);
      onSent(updated);
    } catch (err) {
      setErrors(err.errors || {});
      toast.error(err.message);
    } finally {
      setSending(false);
    }
  };
  const first = demo.full_name.split(/\s+/)[0];

  return (
    <Modal
      title={`Email ${demo.full_name}`}
      size="lg"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn--outline" onClick={onClose}>Cancel</button>
          <button type="submit" form="demo-reply" className="btn btn--primary" disabled={sending}><Mail size={16} /> {sending ? 'Sending…' : 'Send'}</button>
        </>
      }
    >
      <form id="demo-reply" className="adm-reply" onSubmit={send}>
        <div className="adm-chips">
          {Object.entries(TEMPLATES).map(([key, t]) => (
            <button key={key} type="button" className={template === key ? 'is-on' : ''} onClick={() => pick(key)}>{t.label}</button>
          ))}
        </div>
        <p className="adm-sub">To {demo.email}. Their reply comes to your own email. <code>{'{name}'}</code> becomes “{first}”.</p>
        <Field label="Subject" name="subject" error={errors.subject}>
          <input id="subject" className="field__input" value={values.subject} onChange={(e) => setValues({ ...values, subject: e.target.value })} />
        </Field>
        <Field label="Message" name="body" error={errors.body}>
          <textarea id="body" className="field__input" rows={9} value={values.body} onChange={(e) => setValues({ ...values, body: e.target.value })} />
        </Field>
        <label className="adm-reply__check">
          <input type="checkbox" checked={values.includeVideo} disabled={!hasVideo} onChange={(e) => setValues({ ...values, includeVideo: e.target.checked })} />
          <PlayCircle size={16} /> Add a private link to the demo video (works for 14 days; you’ll see when it’s watched)
        </label>
        {!hasVideo && <p className="adm-sub">Set the demo video at the top of this page to send it.</p>}
      </form>
    </Modal>
  );
}

// What was sent to this person, and whether the video was opened
export function DemoHistory({ demoId, reloadKey }) {
  const { data } = useApi(`/api/admin/demos/${demoId}?r=${reloadKey || 0}`);
  if (!data) return <p className="adm-sub">Loading…</p>;
  if (!data.messages.length) return <p className="adm-sub">No emails sent from Workard yet.</p>;
  return (
    <ul className="adm-history">
      {data.messages.map((m) => (
        <li key={m.id}>
          <div className="adm-history__head">
            <strong>{m.subject}</strong>
            <span className="adm-sub">{formatDateTime(m.created_at)} · {m.sent_by_name || 'an admin'}</span>
          </div>
          <p>{m.body}</p>
          {m.video_link_id && (
            <span className={`adm-history__video ${m.views ? 'is-watched' : ''}`}>
              <Eye size={14} />
              {m.views ? `Video watched ${m.views === 1 ? 'once' : `${m.views} times`}, last ${formatDateTime(m.last_viewed_at)}` : new Date(m.expires_at) < new Date() ? 'Video link expired unwatched' : 'Video not watched yet'}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

// The one demo video every "send the video" email links to
export function DemoVideoSetting() {
  const toast = useToast();
  const { data, setData } = useApi('/api/admin/demo-video');
  const [form, setForm] = useState(null);
  if (!data) return null;
  const values = form || data;
  const save = async (e) => {
    e.preventDefault();
    try {
      setData(await api('/api/admin/demo-video', { method: 'PUT', body: values }));
      setForm(null);
      toast.success('Demo video saved');
    } catch (err) {
      toast.error(err.message);
    }
  };
  return (
    <form className="card card__body adm-video" onSubmit={save}>
      <div className="adm-video__fields">
        <Field label="Demo video address" name="videoUrl" hint="An unlisted YouTube video works best (free, not searchable, plays well on mobile data). Vimeo or an .mp4 link also work.">
          <input id="videoUrl" className="field__input" value={values.url} onChange={(e) => setForm({ ...values, url: e.target.value })} placeholder="https://www.youtube.com/watch?v=…" />
        </Field>
        <Field label="Called" name="videoTitle">
          <input id="videoTitle" className="field__input" value={values.title} onChange={(e) => setForm({ ...values, title: e.target.value })} placeholder="the 5-minute Workard tour" />
        </Field>
      </div>
      <button type="submit" className="btn btn--outline btn--sm" disabled={!form}>Save video</button>
    </form>
  );
}
