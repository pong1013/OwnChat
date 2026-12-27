import { useEffect, useState } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate, useLocation } from 'react-router-dom';
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';
import './App.css';
import './Site.css';
import SiteFrame, { usePreferences } from './Preferences';
import { authMessage } from './AuthMessages';
import SetupNavigation from './SetupNavigation';
import SetupGuide from './SetupGuide';
import ModelSettings from './ModelSettings';
import KnowledgeSettings from './KnowledgeSettings';
import ChatSettings from './ChatSettings';
import ChatPage from './ChatPage';

async function request(path, payload) {
  const options = payload === undefined
    ? { cache: 'no-store' }
    : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) };
  const result = await fetch(path, options);
  const data = await result.json();
  if (!result.ok) {
    throw new Error(typeof data.detail === 'string' ? data.detail : 'Please check your details and try again.');
  }
  return data;
}

const registrationChoices = [
  ['public', 'Public registration', 'Anyone can create an account using a password or Google.'],
  ['restricted', 'Restricted registration', 'New accounts require an allowed, verified Google email or domain. Existing password accounts can still sign in.'],
  ['closed', 'Closed registration', 'New accounts cannot register. Existing users can still sign in.'],
];

function RegistrationSettings() {
  const [settings, setSettings] = useState(null);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    request('/api/admin/registration').then(setSettings).catch(failure => setMessage(failure.message));
  }, []);
  function update(key, value) {
    setSettings(previous => ({ ...previous, [key]: value }));
    setMessage('');
  }
  async function save(event) {
    event.preventDefault();
    setSaving(true);
    try {
      await request('/api/admin/registration', settings);
      setMessage('Registration settings saved.');
    } catch (failure) {
      setMessage(failure.message);
    } finally {
      setSaving(false);
    }
  }
  if (!settings) return <p role="status">{message || 'Loading registration settings…'}</p>;
  return <form onSubmit={save}>
    <fieldset className="registration-options">
      <legend>Who can register?</legend>
      {registrationChoices.map(([mode, title, detail]) =>
        <label className="registration-option" key={mode}>
          <input type="radio" name="registration-mode" value={mode}
            checked={settings.mode === mode} onChange={() => update('mode', mode)} />
          <span><strong>{title}</strong><small>{detail}</small></span>
        </label>)}
    </fieldset>
    {settings.mode === 'restricted' && <>
      <label>Allowed email addresses
        <textarea value={(settings.emails || []).join('\n')} placeholder="person@example.com"
          onChange={event => update('emails', event.target.value.split('\n'))} />
      </label>
      <label>Allowed Google Workspace domains
        <textarea value={(settings.domains || []).join('\n')} placeholder="example.com"
          onChange={event => update('domains', event.target.value.split('\n'))} />
      </label>
    </>}
    {message && <p role="status">{message}</p>}
    <button type="submit" disabled={saving}>Save registration settings</button>
  </form>;
}

function Workspace({ children }) {
  const { t } = usePreferences();
  const [models, setModels] = useState(null);
  const [progress, setProgress] = useState(null);
  const [selected, select] = useState(null);
  const setup = progress?.setup;
  const activated = setup?.status === 'ready' && setup.active_version != null;
  const next = ['ready', 'running', 'failed'].includes(setup?.status) ? 'activate'
    : !models ? 'models' : !progress?.sources ? 'knowledge' : 'activate';
  const step = selected || next;
  useEffect(() => {
    if (!selected && models !== null && progress) select(next);
  }, [models, progress, selected, next]);

  function choose(id) {
    select(id);
    if (window.scrollY) window.scrollTo(0, 0);
  }
  return <div className="guided-workspace">
    <SetupNavigation step={step} onSelect={choose} models={models} sources={progress?.sources} activated={activated} />
    <section className="ownchat-panel ownchat-admin-panel">
      {children}
      <div hidden={step !== 'admin'}>
        <h2>{t('Administrator', '管理員')}</h2>
        <p>{t('You are signed in as the administrator.', '你已使用管理員帳號登入。')}</p>
      </div>
      <div hidden={step !== 'models'}>
        <ModelSettings request={request} onReady={setModels} />
        {models && <button className="step-next" onClick={() => choose('knowledge')}>
          {t('Continue to Knowledge Base', '繼續建立知識庫')} →
        </button>}
      </div>
      <div hidden={!['knowledge', 'presets', 'activate'].includes(step)}>
        <KnowledgeSettings step={step} onProgress={setProgress} />
        {step === 'knowledge' && progress?.sources && <button className="step-next" onClick={() => choose('activate')}>
          {t('Continue to activation', '繼續啟用 AI')} →
        </button>}
      </div>
      <div hidden={step !== 'personalize'}>
        <ChatSettings request={request} />
      </div>
      <div hidden={step !== 'access'}>
        <RegistrationSettings />
      </div>
    </section>
  </div>;
}

function Administrator() {
  const { t, language } = usePreferences();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const registering = pathname === "/register";
  const [status, setStatus] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [setupCode, setSetupCode] = useState('');

  useEffect(() => {
    let active = true;
    request('/api/auth/status').then(data => {
      if (active) setStatus(data);
    }).catch(() => {
      if (active) setError('OwnChat could not connect to the server. Reload this page to try again.');
    });
    return () => { active = false; };
  }, []);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const payload = { email, password };
      if (!status.initialized) payload.setup_code = setupCode;
      const action = status.initialized ? (registering ? 'register' : 'login') : 'setup';
      const session = await request('/api/auth/' + action, payload);
      setStatus(await request('/api/auth/status'));
      setEmail('');
      setPassword('');
      setSetupCode('');
      navigate(session.role === 'admin' ? '/admin' : '/chat');
    } catch (failure) {
      setError(failure.message || 'Unable to complete authentication.');
      // A different installer may have claimed ownership while this page was open.
      if (!status.initialized) {
        request('/api/auth/status').then(setStatus).catch(() => {});
      }
    } finally {
      setBusy(false);
    }
  }

  async function googleSignIn(response) {
    setBusy(true);
    setError('');
    try {
      const payload = { credential: response.credential };
      if (!status.initialized) payload.setup_code = setupCode;
      const session = await request('/api/auth/google', payload);
      setStatus(await request('/api/auth/status'));
      setSetupCode('');
      navigate(session.role === 'admin' ? '/admin' : '/chat');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    setError('');
    try {
      await request('/api/auth/logout', {});
      setStatus(await request('/api/auth/status'));
      navigate('/login');
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  if (!status) return <section className="ownchat-panel">{error
    ? <p role="alert">{authMessage(error, t)}</p>
    : <p role="status">{t('Connecting to OwnChat…', '正在連線至 OwnChat…')}</p>}</section>;

  if (status.authenticated && status.role === 'admin') {
    return (
      <Workspace>
        <div className="workspace-header">
          <h1>{t('OwnChat administration', 'OwnChat 管理中心')}</h1>
          {error && <p role="alert">{authMessage(error, t)}</p>}
          <button className="ownchat-secondary" onClick={logout} disabled={busy}>{t('Sign out', '登出')}</button>
        </div>
      </Workspace>
    );
  }

  if (status.authenticated) return <section className="ownchat-panel">
    <h1>{t('Signed in', '已登入')}</h1>
    <p>{t('Continue to your chat, or sign out to switch accounts.', '繼續聊天，或登出以切換帳號。')}</p>
    <Link to="/chat">{t('Go to chat', '前往聊天')}</Link>
    <button className="ownchat-secondary" onClick={logout} disabled={busy}>{t('Sign out', '登出')}</button>
  </section>;

  const firstRun = !status.initialized;
  const title = registering ? t('Create an account', '建立帳號')
    : pathname === '/admin' ? t('Administrator sign in', '管理員登入') : t('Sign in', '登入');
  return (
    <div className={firstRun ? 'guided-workspace' : undefined}>
    {firstRun && <SetupNavigation />}
    <section className={firstRun ? 'ownchat-panel first-run' : 'ownchat-panel auth-panel'}>
      {firstRun && <div aria-hidden="true" className="setup-symbol">
        <svg width="68" height="68" viewBox="0 0 68 68">
          <defs>
            <linearGradient id="bubble" x1="0" y1="0" x2="0.9" y2="1">
              <stop stopColor="#61e5ff" /><stop offset=".52" stopColor="#247aff"/><stop offset="1" stopColor="#6540df"/>
            </linearGradient>
          </defs>
          <path fill="url(#bubble)" d="M34 3C16 3 2 15 2 32c0 10 5 17 12 22l-3 11 16-6 7 1c18 0 32-12 32-28S52 3 34 3Z" />
          <path fill="white" d="M33 11c3 15 6 18 21 21-15 3-18 6-21 21-3-15-6-18-21-21 15-3 18-6 21-21Z"/>
        </svg>
      </div>}
      <h1>{firstRun ? t('Create your administrator', '建立管理員帳號') : title}</h1>
      {firstRun && <SetupGuide t={t} />}
      <div className="auth-fields">
        {firstRun && <h2>{t('Set up your account', '設定你的帳號')}</h2>}
        <form onSubmit={submit}>
          {!status.initialized && (
            <label>{t('Setup code', '設定碼')}
              <input type="password" required value={setupCode} autoComplete="off" onChange={event => setSetupCode(event.target.value)} />
            </label>
          )}
          {(!registering || status.signup_mode === 'public' || !status.initialized) && <>
          <label>{t('Email', '電子郵件')}
            <input type="email" required value={email} autoComplete="username" onChange={event => setEmail(event.target.value)} />
          </label>
          <label>{t('Password', '密碼')}
            <input type="password" required minLength={status.initialized && !registering ? 1 : 8} value={password}
              placeholder={firstRun || registering ? t('At least 8 characters', '至少 8 個字元') : undefined}
              autoComplete={!firstRun && !registering ? 'current-password' : 'new-password'} onChange={event => setPassword(event.target.value)} />
          </label>
          <button type="submit" disabled={busy}>{busy ? t('Please wait…', '請稍候…') : firstRun ? t('Create administrator', '建立管理員') : registering ? t('Create account', '建立帳號') : t('Sign in', '登入')}</button>
          </>}
        </form>
        {error && <p role="alert">{authMessage(error, t)}</p>}
        {status.google_client_id && (firstRun || !registering || status.signup_mode !== 'closed') &&
          <div className="google-signin">
            {!status.initialized && !setupCode ? <p>{t('Enter your setup code above to enable Google sign-in.', '請先輸入設定碼，即可使用 Google 登入。')}</p>
              : <GoogleOAuthProvider clientId={status.google_client_id}>
                <GoogleLogin key={language} locale={language} onSuccess={googleSignIn} onError={() => setError('Google sign-in failed. Try again.')} />
              </GoogleOAuthProvider>}
          </div>}
        {status.initialized && registering && <Link to="/login">{t('Already have an account? Sign in', '已有帳號？登入')}</Link>}
        {status.initialized && !registering && status.signup_mode !== 'closed' && <Link to="/register">{t('Create an account', '建立帳號')}</Link>}
        {!firstRun && registering && status.signup_mode === 'closed' && <p>{t('New registration is closed.', '目前未開放註冊。')}</p>}
        {!firstRun && registering && status.signup_mode === 'restricted' && <p>{t('Register using your allowed Google account. Existing accounts can still sign in with their password.', '請使用獲准的 Google 帳號註冊。現有使用者仍可使用密碼登入。')}</p>}
      </div>
    </section>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <SiteFrame>
        <Routes>
          <Route path="/" element={<Navigate to="/admin" replace />} />
          <Route path="/admin" element={<Administrator />} />
          <Route path="/login" element={<Administrator />} />
          <Route path="/register" element={<Administrator />} />
          <Route path="/chat" element={<ChatPage request={request} />} />
          <Route path="/chatbot" element={<Navigate to="/chat" replace />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </SiteFrame>
    </BrowserRouter>
  );
}
