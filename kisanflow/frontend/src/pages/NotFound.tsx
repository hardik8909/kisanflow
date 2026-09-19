import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { Wordmark } from '../components/brand';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-paper px-6 text-center">
      <Wordmark size={36} />
      <div className="mt-10 flex h-16 w-16 items-center justify-center rounded-full bg-forest-50 text-forest-500">
        <Compass className="h-8 w-8" />
      </div>
      <h1 className="mt-6 font-mono text-4xl font-semibold text-forest-800">404</h1>
      <p className="mt-2 max-w-sm text-ink-muted">
        We couldn't find that page. It may have moved, or the link was mistyped.
      </p>
      <div className="mt-6 flex gap-3">
        <Link to="/" className="kf-btn-primary">
          Go home
        </Link>
        <Link to="/app" className="kf-btn-secondary">
          Open the app
        </Link>
      </div>
    </div>
  );
}
