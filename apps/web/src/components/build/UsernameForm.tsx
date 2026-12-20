/** Plain GET form, so it works before (or without) JavaScript. */
export function UsernameForm({ id, defaultValue }: { id: string; defaultValue?: string }) {
  return (
    <form action="/build" className="w-full max-w-xl">
      <label htmlFor={id} className="mb-2 block font-semibold">
        Your GitHub username
      </label>
      <div className="flex flex-col gap-3 sm:flex-row sm:gap-0">
        <input
          id={id}
          name="u"
          required
          defaultValue={defaultValue}
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className="min-w-0 flex-1 border-2 border-content bg-surface px-4 py-3.5 text-lg sm:border-r-0"
        />
        <button className="df-btn df-btn-primary px-6 py-3.5 text-lg">Build my portfolio</button>
      </div>
    </form>
  );
}
