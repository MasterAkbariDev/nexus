'use client';

export default function WorkspaceError({ reset }: { reset: () => void }) {
  return (
    <section className="panel stack">
      <h1>
        <span data-error-lang="en">Workspace unavailable</span>
        <span data-error-lang="fa">فضای کاری در دسترس نیست</span>
      </h1>
      <p>
        <span data-error-lang="en">The data could not be loaded.</span>
        <span data-error-lang="fa">بارگیری داده‌ها انجام نشد.</span>
      </p>
      <button className="primary fit" onClick={reset}>
        <span data-error-lang="en">Try again</span>
        <span data-error-lang="fa">تلاش دوباره</span>
      </button>
    </section>
  );
}
