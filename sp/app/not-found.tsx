export const metadata = { title: "Page not found" };

export default async function NotFound() {
  return (
    <div className="not-found">
      <h1 className="page-title">Page not found</h1>
      <p>The page does not exist, or you do not have access to it.</p>
      <p>
        <a href="/home/">Go to your documents</a>
      </p>
    </div>
  );
}
