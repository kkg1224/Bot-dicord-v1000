'use client';

import { useFormStatus } from 'react-dom';

/** زر حفظ يعرض حالة الإرسال ويمنع الضغط المتكرر. */
export function SubmitButton({ label = 'حفظ التغييرات' }: { readonly label?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="primary-button" disabled={pending} type="submit">
      {pending ? 'جارٍ الحفظ…' : label}
    </button>
  );
}
