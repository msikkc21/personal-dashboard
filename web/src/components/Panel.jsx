export default function Panel({ title, error, children }) {
  return (
    <section className="card flex flex-col gap-3 p-4">
      <h2 className="label">{title}</h2>
      {error && <p role="alert" className="text-sm text-amber-400">{error}</p>}
      {children}
    </section>
  );
}
