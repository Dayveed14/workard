// The kinds of question a report form can have
export const FIELD_TYPES = {
  short: 'Short answer',
  long: 'Paragraph',
  number: 'Number',
  yesno: 'Yes / No',
  choice: 'Pick one',
  file: 'File or photo',
  tasks: 'Tasks from Workard',
};

export const TASK_STATUS = { todo: 'To do', in_progress: 'In progress', done: 'Done', cancelled: 'Cancelled' };

// How an answer reads on screen
export function answerText(field, value) {
  if (value === undefined || value === null || value === '') return '';
  if (field.type === 'yesno') return value ? 'Yes' : 'No';
  if (field.type === 'file') return value.name;
  if (field.type === 'tasks') return value.map((t) => t.title).join(', ');
  return String(value);
}

export const frequencyLabel = (form, weekdays) =>
  form.frequency === 'weekly' ? `Every ${weekdays[form.weekday]}` : 'Each working day';
