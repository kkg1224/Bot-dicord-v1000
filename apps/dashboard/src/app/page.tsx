import Link from 'next/link';
import { redirect } from 'next/navigation';
import { readSession } from '@/lib/session';

/** الصفحة الرئيسية: تعريف بالمنصّة ورابط تسجيل الدخول عبر ديسكورد. */
export default async function HomePage() {
  const session = await readSession();
  if (session !== null) {
    redirect('/dashboard');
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col items-center justify-center gap-8 px-6 text-center">
      <h1 className="text-4xl font-bold">لوحة تحكم نكسس</h1>
      <p className="text-lg text-slate-300">
        أدِر رسائل الترحيب، والرتب التلقائية، ونظام الحماية من الغارات، وسجلّات الإشراف من مكان
        واحد.
      </p>
      <Link className="primary-button px-6 py-3 text-base" href="/api/auth/login">
        تسجيل الدخول عبر ديسكورد
      </Link>
    </main>
  );
}
