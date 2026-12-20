import { Suspense } from 'react';
import { googleSignInEnabled } from '@/lib/api-server';
import { LoginForm } from './LoginForm';

export default async function LoginPage() {
  const google = await googleSignInEnabled();
  return (
    <Suspense>
      <LoginForm google={google} />
    </Suspense>
  );
}
