export default function OffersLoading() {
  return (
    <>
      <div className="border-b border-line bg-paper-soft">
        <div className="wrap py-14 md:py-20">
          <div className="skeleton h-3 w-24 rounded-full" aria-hidden />
          <div className="skeleton mt-5 h-12 w-3/4 max-w-2xl rounded-xl" aria-hidden />
          <div className="skeleton mt-5 h-5 w-full max-w-xl rounded" aria-hidden />
          <div className="skeleton mt-2 h-5 w-2/3 max-w-lg rounded" aria-hidden />
        </div>
      </div>
      <section className="wrap py-14 md:py-20" role="status" aria-live="polite">
        <p className="sr-only">Loading the offer board. Please wait.</p>
        <div className="rounded-2xl border border-dashed border-line-strong bg-paper-soft p-5" aria-hidden>
          <div className="skeleton h-4 w-full max-w-3xl rounded" />
        </div>
        <div className="mt-8 flex flex-wrap gap-2" aria-hidden>
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="skeleton h-11 w-24 rounded-full" />
          ))}
        </div>
        <div className="mt-8 grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-hidden>
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="rounded-2xl border border-line bg-paper-soft p-6">
              <div className="skeleton h-3 w-20 rounded-full" />
              <div className="skeleton mt-6 h-7 w-4/5 rounded-lg" />
              <div className="skeleton mt-3 h-4 w-full rounded" />
              <div className="skeleton mt-2 h-4 w-2/3 rounded" />
              <div className="skeleton mt-8 h-11 w-full rounded-xl" />
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
