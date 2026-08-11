import type { ActionState } from '@/lib/action-state-types';

/** عرض نتيجة إجراء الخادم (نجاح أو خطأ) بالعربية. */
export function FormFeedback({ state }: { readonly state: ActionState }) {
  if (state.status === 'idle') {
    return null;
  }
  const isSuccess = state.status === 'success';
  return (
    <p
      className={`mt-3 rounded-lg px-3 py-2 text-sm ${
        isSuccess ? 'bg-emerald-500/15 text-emerald-300' : 'bg-red-500/15 text-red-300'
      }`}
      role="status"
    >
      {state.message}
    </p>
  );
}
