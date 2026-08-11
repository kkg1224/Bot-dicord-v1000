/** ترويسة موحّدة لصفحات لوحة التحكم. */
export function PageHeader({
  title,
  description,
}: {
  readonly title: string;
  readonly description: string;
}) {
  return (
    <header className="mb-6">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-1 text-sm text-slate-400">{description}</p>
    </header>
  );
}
