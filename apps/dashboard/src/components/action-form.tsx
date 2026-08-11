'use client';

import { useActionState, type ReactNode } from 'react';
import { IDLE_ACTION_STATE, type ActionState } from '@/lib/action-state-types';
import { FormFeedback } from './form-feedback';
import { SubmitButton } from './submit-button';

export type FormAction = (state: ActionState, formData: FormData) => Promise<ActionState>;

/** نموذج موحّد يربط الحقول بإجراء خادم ويعرض نتيجته. */
export function ActionForm({
  action,
  submitLabel,
  children,
}: {
  readonly action: FormAction;
  readonly submitLabel?: string;
  readonly children: ReactNode;
}) {
  const [state, formAction] = useActionState(action, IDLE_ACTION_STATE);
  return (
    <form action={formAction} className="space-y-4">
      {children}
      <SubmitButton {...(submitLabel === undefined ? {} : { label: submitLabel })} />
      <FormFeedback state={state} />
    </form>
  );
}
