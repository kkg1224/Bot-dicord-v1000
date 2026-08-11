/**
 * أنواع حالة إجراءات الخادم.
 * ملف مستقل بلا اعتماديات خادمية كي تستورده مكوّنات العميل بأمان.
 */
export type ActionState =
  | { readonly status: 'idle' }
  | { readonly status: 'success'; readonly message: string }
  | { readonly status: 'error'; readonly message: string };

export const IDLE_ACTION_STATE: ActionState = { status: 'idle' };
