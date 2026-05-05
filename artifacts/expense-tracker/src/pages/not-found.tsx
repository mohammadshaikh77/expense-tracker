import { Link } from "wouter";

export default function NotFound() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 text-muted-foreground">
      <p className="text-4xl font-bold text-foreground">404</p>
      <p className="text-sm">Page not found</p>
      <Link href="/" className="text-primary text-sm hover:underline">Back to Dashboard</Link>
    </div>
  );
}
