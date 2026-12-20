import { googleSignInEnabled } from '@/lib/api-server';
import { RegisterForm } from './RegisterForm';

export default async function RegisterPage() {
  return <RegisterForm google={await googleSignInEnabled()} />;
}
