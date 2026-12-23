import { notFound } from 'next/navigation';
import TestForm from '@/components/TestForm';

export default function TestPage() {
  // The API behind this page only runs in development.
  if (process.env.NODE_ENV === 'production') notFound();

  return (
    <main className="min-h-screen p-8">
      <TestForm />
    </main>
  );
}
