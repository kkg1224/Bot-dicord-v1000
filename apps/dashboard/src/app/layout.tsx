import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'لوحة تحكم نكسس | إدارة خوادم ديسكورد',
  description: 'لوحة تحكم عربية لإدارة الترحيب والرتب التلقائية والحماية والإشراف.',
};

/** الهيكل العام للصفحات بواجهة عربية من اليمين إلى اليسار. */
export default function RootLayout({ children }: { readonly children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
