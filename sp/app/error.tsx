// The error page (docs/SPEC.md 8 Phase 8): a server failure shows this and nothing about the failure itself.
export const metadata = { title: "Something went wrong" };

export default async function ErrorPage() {
  return (
    <div className="not-found">
      <h1 className="page-title">Something went wrong</h1>
      <p>Your documents are safe. Try again in a moment.</p>
      <p>
        <a href="/home/">Go to your documents</a>
      </p>
    </div>
  );
}
