import { AuthError } from 'next-auth';
import { redirect } from 'next/navigation';
import { currentUser, signIn } from '../../lib/auth';
import { preferences } from '../../lib/preferences';
import { privateWorkspaceEnabled } from '../../lib/workspace-config';

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    welcome?: string;
    passwordUpdated?: string;
  }>;
}) {
  if (!privateWorkspaceEnabled()) redirect('/');
  if (await currentUser()) redirect('/customers');
  const [{ language }, { error, welcome, passwordUpdated }] = await Promise.all(
    [preferences(), searchParams],
  );
  const fa = language === 'fa';
  async function enter(form: FormData) {
    'use server';
    try {
      await signIn('credentials', {
        email: form.get('email'),
        password: form.get('password'),
        redirectTo: '/customers',
      });
    } catch (error) {
      if (error instanceof AuthError && error.type === 'CredentialsSignin')
        redirect('/login?error=credentials');
      throw error;
    }
  }
  return (
    <main className="auth-page">
      <form className="auth-card" action={enter}>
        <strong className="wordmark">
          <span className="brand-symbol" aria-hidden="true">
            N
          </span>
          Nexus
        </strong>
        <div>
          <h1>{fa ? 'ورود' : 'Sign in'}</h1>
          <p className="subtitle">
            {fa
              ? 'به فضای کاری فروش و مشتریان خود وارد شوید.'
              : 'Access your customer and sales operations workspace.'}
          </p>
        </div>
        {welcome === '1' && (
          <p role="status">
            {fa
              ? 'حساب فعال شد. اکنون وارد شوید.'
              : 'Account activated. Sign in to continue.'}
          </p>
        )}
        {passwordUpdated === '1' && (
          <p role="status">
            {fa
              ? 'رمز عبور به‌روزرسانی شد. دوباره وارد شوید.'
              : 'Password updated. Sign in again.'}
          </p>
        )}
        <label>
          {fa ? 'ایمیل' : 'Email'}
          <input name="email" type="email" autoComplete="username" required />
        </label>
        <label>
          {fa ? 'رمز عبور' : 'Password'}
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </label>
        {error && (
          <p role="alert">
            {fa
              ? 'ایمیل یا رمز عبور صحیح نیست.'
              : 'The email or password is incorrect.'}
          </p>
        )}
        <button className="primary">{fa ? 'ورود' : 'Sign in'}</button>
      </form>
    </main>
  );
}
