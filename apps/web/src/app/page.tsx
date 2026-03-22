import { redirect } from 'next/navigation';

export default function HomePage() {
  // Root route redirects to dashboard list.
  // In production add auth check before redirect.
  redirect('/dashboard');
}
