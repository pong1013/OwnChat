import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from './App';
import KnowledgeSettings from './KnowledgeSettings';

jest.mock('@react-oauth/google', () => ({
  GoogleOAuthProvider: ({ children }) => children,
  GoogleLogin: ({ onError }) => <button onClick={onError}>Sign in with Google</button>,
}));

beforeEach(() => {
  window.history.replaceState({}, '', '/');
  global.fetch = jest.fn();
  localStorage.clear();
});

afterEach(() => {
  jest.restoreAllMocks();
});

const response = (body) => Promise.resolve({ ok: true, json: async () => body });

test('shows setup to the first administrator on the home page', async () => {
  fetch.mockImplementation(() => response({ initialized: false, authenticated: false, role: null }));
  render(<App />);
  expect(await screen.findByRole('heading', { name: /create your administrator/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Setup progress.*0\/4/ })).toBeVisible();
  expect(screen.getByLabelText(/setup code/i)).toBeInTheDocument();
  expect(screen.getByText('docker exec ownchat cat /app/data/setup-code')).toBeInTheDocument();
  const writeText = jest.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  fireEvent.click(screen.getByRole('button', { name: 'Docker Compose' }));
  fireEvent.click(screen.getByRole('button', { name: 'Copy command' }));
  expect(await screen.findByText('Copied')).toBeInTheDocument();
  expect(writeText).toHaveBeenCalledWith('docker compose exec -T ownchat cat /app/data/setup-code');
  delete navigator.clipboard;
  expect(screen.getByText('OWNCHAT_SETUP_CODE')).toBeInTheDocument();
});

test('requires server-authenticated administrator for the admin page', async () => {
  window.history.replaceState({}, '', '/admin');
  localStorage.setItem('token', 'untrusted');
  fetch.mockImplementation(() => response({ initialized: true, authenticated: false, role: null }));
  render(<App />);
  expect(await screen.findByRole('heading', { name: /administrator sign in/i })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: /ownchat administration/i })).not.toBeInTheDocument();
  expect(screen.queryByText('docker exec ownchat cat /app/data/setup-code')).not.toBeInTheDocument();
});

test('shows the admin workspace only with a server-authenticated administrator', async () => {
  window.history.replaceState({}, '', '/admin');
  fetch.mockImplementation(() => response({ initialized: true, authenticated: true, role: 'admin' }));
  render(<App />);
  expect(await screen.findByRole('heading', { name: /ownchat administration/i })).toBeInTheDocument();
});

test('administrator sees explained registration choices', async () => {
  fetch.mockImplementation(path => response(path === '/api/admin/registration'
    ? { mode: 'closed', emails: [], domains: [] }
    : { initialized: true, authenticated: true, role: 'admin' }));
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: /Access & registration/ }));
  expect(await screen.findByRole('radio', { name: /public registration/i })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: /restricted registration/i })).toBeInTheDocument();
  expect(screen.getByRole('radio', { name: /closed registration/i })).toBeChecked();
});


test('restricted registration offers Google only and explains existing password login', async () => {
  window.history.replaceState({}, '', '/register');
  fetch.mockImplementation(() => response({ initialized: true, authenticated: false, signup_mode: 'restricted', google_client_id: 'test-client' }));
  render(<App />);
  const google = await screen.findByRole('button', { name: /sign in with google/i });
  expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
  expect(screen.getByText(/existing accounts can still sign in with their password/i)).toBeInTheDocument();
  fireEvent.click(google);
  expect(screen.getByRole('alert')).toHaveTextContent(/google sign-in failed/i);
});

test('administrator configures chat and embedding independently with recommended templates', async () => {
  const models = {
    chat: null, embedding: null,
    providers: {
      chat: [{ id: 'google', label: 'Google Gemini', key_required: true, parameters: ['temperature'] }],
      embedding: [{ id: 'google', label: 'Google Gemini', key_required: true, parameters: ['dimensions'] }],
    },
    templates: [{ id: 'gemini-free', label: 'Gemini free starter', description: 'Free-tier starter',
      chat: { provider: 'google', model: 'gemini-3.5-flash-lite' },
      embedding: { provider: 'google', model: 'gemini-embedding-001' } }],
  };
  fetch.mockImplementation((path, options) => {
    if (path === '/api/admin/models' && options?.method === 'POST') {
      return response({ ...models, chat: { provider: 'google', model: 'gemini-3.5-flash-lite', api_key_set: true, parameters: {} } });
    }
    if (path === '/api/admin/models/test') return response({ ok: true });
    if (path === '/api/admin/models') return response(models);
    if (path === '/api/admin/registration') return response({ mode: 'closed', emails: [], domains: [] });
    return response({ initialized: true, authenticated: true, role: 'admin' });
  });
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: /gemini free starter/i }));
  expect(screen.getByLabelText('Chat model ID')).toHaveValue('gemini-3.5-flash-lite');
  expect(screen.getByLabelText('Embedding model ID')).toHaveValue('gemini-embedding-001');
  fireEvent.change(screen.getByLabelText('Chat model API key'), { target: { value: 'dummy-key' } });
  fireEvent.click(screen.getByRole('button', { name: 'Test chat model' }));
  expect(await screen.findByText('Chat model connection successful.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Save chat model' }));
  expect(await screen.findByText('Chat model saved.')).toBeInTheDocument();
  expect(screen.getByLabelText('Chat model API key')).toHaveValue('');
  expect(screen.getByLabelText('Embedding model ID')).toHaveValue('gemini-embedding-001');
});


test('out-of-order model saves preserve both credentials and disable templates until requests finish', async () => {
  const models = {
    chat: null, embedding: null,
    providers: {
      chat: [{ id: 'google', label: 'Google Gemini', key_required: true, parameters: ['temperature'] }],
      embedding: [{ id: 'google', label: 'Google Gemini', key_required: true, parameters: ['dimensions'] }],
    },
    templates: [{ id: 'gemini-free', label: 'Gemini free starter', description: 'Free-tier starter',
      chat: { provider: 'google', model: 'gemini-3.5-flash-lite' },
      embedding: { provider: 'google', model: 'gemini-embedding-001' } }],
  };
  const pending = {};
  fetch.mockImplementation((path, options) => {
    if (path === '/api/admin/models' && options?.method === 'POST') {
      return new Promise(resolve => { pending[JSON.parse(options.body).kind] = resolve; });
    }
    if (path === '/api/admin/models/test') return new Promise(resolve => { pending.test = resolve; });
    if (path === '/api/admin/models') return response(models);
    if (path === '/api/admin/registration') return response({ mode: 'closed', emails: [], domains: [] });
    return response({ initialized: true, authenticated: true, role: 'admin' });
  });
  render(<App />);
  const template = await screen.findByRole('button', { name: /gemini free starter/i });
  fireEvent.click(template);
  fireEvent.change(screen.getByLabelText('Chat model API key'), { target: { value: 'dummy-chat-key' } });
  fireEvent.change(screen.getByLabelText('Embedding model API key'), { target: { value: 'dummy-embedding-key' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save chat model' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save embedding model' }));
  expect(template).toBeDisabled();
  await act(async () => pending.embedding(await response({ ...models, embedding: {
    provider: 'google', model: 'gemini-embedding-001', api_key_set: true, parameters: {},
  } })));
  expect(template).toBeDisabled();
  await act(async () => pending.chat(await response({ ...models, chat: {
    provider: 'google', model: 'gemini-3.5-flash-lite', api_key_set: true, parameters: {},
  } })));
  expect(screen.getByLabelText('Chat model API key')).toHaveAttribute('placeholder', 'Saved — leave blank to keep');
  expect(screen.getByLabelText('Embedding model API key')).toHaveAttribute('placeholder', 'Saved — leave blank to keep');
  expect(template).toBeEnabled();
  expect(screen.getByRole('button', { name: /Setup progress.*2\/4/ })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /Continue to Knowledge Base/ }));
  expect(screen.getByRole('heading', { name: 'Knowledge Base' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /AI models/ }));
  fireEvent.click(template);
  expect(screen.queryByText('Chat model saved.')).not.toBeInTheDocument();
  expect(screen.queryByText('Embedding model saved.')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Test chat model' }));
  expect(template).toBeDisabled();
  await act(async () => pending.test(await response({ ok: true })));
  expect(template).toBeEnabled();
  expect(await screen.findByText('Chat model connection successful.')).toBeInTheDocument();
  fireEvent.click(template);
  expect(screen.queryByText('Chat model connection successful.')).not.toBeInTheDocument();
});

test('administrator adds a knowledge source and retries failed setup', async () => {
  const source = { id: 1, name: 'notes.txt', kind: 'file', size: 5 };
  const failed = { status: 'failed', stage: 'embedding', progress: 40, error: 'Setup failed during embedding.', active_version: 1 };
  let sources = [];
  let setup = failed;
  fetch.mockImplementation((path, options) => {
    if (path === '/api/admin/knowledge/files') {
      sources = [source];
      return response(source);
    }
    if (path === '/api/admin/knowledge/setup' && options?.method === 'POST') {
      setup = { status: 'ready', stage: 'ready', progress: 100, error: null, active_version: 2 };
      return response(setup);
    }
    if (path === '/api/admin/knowledge') return response({ sources, setup });
    if (path === '/api/admin/registration') return response({ mode: 'closed', emails: [], domains: [] });
    return response({ initialized: true, authenticated: true, role: 'admin' });
  });
  render(<App />);
  expect(await screen.findByText(/setup failed during embedding/i)).toBeInTheDocument();
  expect(screen.getByText(/active version 1/i)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Knowledge Base/ }));
  fireEvent.change(screen.getByLabelText('Knowledge file'), { target: { files: [new File(['notes'], 'notes.txt')] } });
  fireEvent.click(screen.getByRole('button', { name: 'Add file' }));
  expect(await screen.findByText('notes.txt')).toBeInTheDocument();
  fireEvent.click(await screen.findByRole('button', { name: /Continue to activation/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Retry setup' }));
  expect(await screen.findByText(/active version 2/i)).toBeInTheDocument();
  expect(screen.getByRole('progressbar')).toHaveValue(100);
});


test('a failed Knowledge Base preview does not display the previous answer', async () => {
  const setup = { status: 'ready', stage: 'ready', progress: 100, error: null, active_version: 1 };
  fetch.mockImplementation((path, options) => {
    if (path === '/api/admin/knowledge/test') {
      if (JSON.parse(options.body).question === 'First question') {
        return response({ answer: 'First answer', active_version: 1, sources: ['notes.txt'] });
      }
      return Promise.resolve({ ok: false, json: async () => ({ detail: 'Preview failed.' }) });
    }
    return response({ sources: [], setup });
  });
  render(<KnowledgeSettings />);
  const question = await screen.findByLabelText('Test question');
  fireEvent.change(question, { target: { value: 'First question' } });
  fireEvent.click(screen.getByRole('button', { name: 'Test active Knowledge Base' }));
  expect(await screen.findByText('First answer')).toBeInTheDocument();
  fireEvent.change(question, { target: { value: 'Second question' } });
  fireEvent.click(screen.getByRole('button', { name: 'Test active Knowledge Base' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Preview failed.');
  expect(screen.queryByText('First answer')).not.toBeInTheDocument();
});


test('successful setup polling preserves a preview error', async () => {
  jest.useFakeTimers();
  try {
    const running = { status: 'running', stage: 'embedding', progress: 40, error: null, active_version: 1 };
    fetch.mockImplementation(path => {
      if (path === '/api/admin/knowledge/setup') return response({ ...running, progress: 65 });
      if (path === '/api/admin/knowledge/test') {
        return Promise.resolve({ ok: false, json: async () => ({ detail: 'Preview unavailable.' }) });
      }
      return response({ sources: [], setup: running });
    });
    render(<KnowledgeSettings />);
    fireEvent.change(await screen.findByLabelText('Test question'), { target: { value: 'Question' } });
    fireEvent.click(screen.getByRole('button', { name: 'Test active Knowledge Base' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Preview unavailable.');
    await act(async () => jest.advanceTimersByTime(750));
    expect(screen.getByRole('progressbar')).toHaveValue(65);
    expect(screen.getByRole('alert')).toHaveTextContent('Preview unavailable.');
  } finally {
    jest.useRealTimers();
  }
});

test('visitors see the configured chat and remaining daily questions', async () => {
  window.history.replaceState({}, '', '/chat');
  const status = { name: 'Career AI', avatar: '', description: 'Ask about my work',
    welcome: 'Welcome!', access_mode: 'public', ready: true, authenticated: false,
    can_ask: true, remaining_user: 3, remaining_global: 20, signup_mode: 'public', history: [] };
  fetch.mockImplementation((path, options) => {
    if (path === '/api/chat/ask' && options?.method === 'POST') {
      expect(JSON.parse(options.body)).toEqual({ question: 'What is your role?' });
      return response({ answer: 'Data engineer', sources: ['resume.txt'], remaining_user: 2, remaining_global: 19 });
    }
    return response(status);
  });
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Career AI' })).toBeInTheDocument();
  expect(screen.getByText('Welcome!')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Your question'), { target: { value: 'What is your role?' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
  expect(await screen.findByText('Data engineer')).toBeInTheDocument();
  expect(screen.getByText(/2 personal questions remaining/i)).toBeInTheDocument();
  expect(screen.getByText('resume.txt')).toBeInTheDocument();
});

test('a failed chat question waits for quota refresh before allowing another ask', async () => {
  window.history.replaceState({}, '', '/chat');
  const status = { name: 'Career AI', avatar: '', description: '', welcome: 'Welcome!',
    access_mode: 'public', ready: true, authenticated: false, can_ask: true,
    remaining_user: 2, remaining_global: 5, signup_mode: 'public', history: [] };
  let resolveRefresh;
  let calls = 0;
  fetch.mockImplementation(path => {
    if (path === '/api/chat/ask') return Promise.resolve({ ok: false, json: async () => ({ detail: 'Provider failed.' }) });
    if (++calls === 1) return response(status);
    return new Promise(resolve => { resolveRefresh = resolve; });
  });
  render(<App />);
  fireEvent.change(await screen.findByLabelText('Your question'), { target: { value: 'Question' } });
  fireEvent.click(screen.getByRole('button', { name: 'Ask' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Provider failed.');
  expect(screen.getByRole('button', { name: 'Thinking…' })).toBeDisabled();
  await act(async () => resolveRefresh(await response({ ...status, remaining_user: 1 })));
  expect(await screen.findByRole('button', { name: 'Ask' })).toBeEnabled();
  expect(screen.getByText('1 personal questions remaining')).toBeInTheDocument();
});

test('limited visitors see sign-in guidance instead of an arbitrary question form', async () => {
  window.history.replaceState({}, '', '/chat');
  fetch.mockImplementation(() => response({ name: 'Career AI', ready: true, authenticated: false,
    access_mode: 'limited', can_ask: false, signup_mode: 'public', history: [] }));
  render(<App />);
  expect(await screen.findByText(/sign in to ask your own questions/i)).toBeInTheDocument();
  expect(screen.queryByLabelText('Your question')).not.toBeInTheDocument();
});

test('limited guests can use a preset once without accessing free-text chat', async () => {
  window.history.replaceState({}, '', '/chat');
  fetch.mockImplementation((path, options) => {
    if (path === '/api/chat/presets/1') {
      expect(options.method).toBe('POST');
      return response({ question: 'Opening hours?', answer: 'We open at 9.', sources: [], remaining_user: 0, remaining_global: 0 });
    }
    return response({ name: 'OwnChat', ready: true, authenticated: false, access_mode: 'limited',
      signup_mode: 'closed', can_ask: false, remaining_user: 0, remaining_global: 0,
      presets: [{ id: 1, question: 'Opening hours?', consumed: false }] });
  });
  render(<App />);
  const button = await screen.findByRole('button', { name: 'Opening hours?' });
  expect(screen.queryByLabelText('Your question')).not.toBeInTheDocument();
  fireEvent.click(button);
  expect(await screen.findByText('We open at 9.')).toBeInTheDocument();
  expect(button).toBeDisabled();
  expect(fetch.mock.calls.some(([path]) => path === '/api/chat/ask')).toBe(false);
});

test('a consumed preset answer stays visible when refreshing the published version fails', async () => {
  window.history.replaceState({}, '', '/chat');
  fetch.mockImplementationOnce(() => response({
    name: 'OwnChat', ready: true, authenticated: false, access_mode: 'limited',
    signup_mode: 'closed', can_ask: false, active_version: 1,
    presets: [{ id: 1, question: 'Opening hours?', consumed: false }],
  })).mockImplementationOnce(() => response({
    question: 'Opening hours?', answer: 'We now open at 10.', sources: [], active_version: 2,
  })).mockRejectedValueOnce(new Error('Status refresh failed'));

  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Opening hours?' }));
  expect(await screen.findByText('We now open at 10.')).toBeInTheDocument();
  const used = screen.getByRole('button', { name: 'Opening hours? (used)' });
  expect(used).toBeDisabled();
  fireEvent.click(used);
  expect(fetch.mock.calls.filter(([path]) => path === '/api/chat/presets/1')).toHaveLength(1);
});

test('multiple consumed answers survive stale and failed status refreshes', async () => {
  window.history.replaceState({}, '', '/chat');
  const presets = [
    { id: 1, question: 'Opening hours?', consumed: false },
    { id: 2, question: 'Where are you?', consumed: false },
    { id: 3, question: 'Do you deliver?', consumed: false },
    { id: 4, question: 'Can I book?', consumed: false },
  ];
  const status = { name: 'OwnChat', ready: true, authenticated: false, access_mode: 'limited',
    signup_mode: 'closed', can_ask: false, active_version: 1, presets };
  fetch.mockImplementationOnce(() => response(status))
    .mockImplementationOnce(() => response({ question: presets[0].question, answer: 'We open at 10.', active_version: 2 }))
    .mockRejectedValueOnce(new Error('First refresh failed'))
    .mockImplementationOnce(() => response({ question: presets[1].question, answer: 'Find us downtown.', active_version: 2 }))
    .mockRejectedValueOnce(new Error('Second refresh failed'))
    .mockImplementationOnce(() => Promise.resolve({ ok: false, json: async () => ({ detail: 'Already used.' }) }))
    .mockImplementationOnce(() => response(status))
    .mockImplementationOnce(() => Promise.resolve({ ok: false, json: async () => ({ detail: 'No longer available.' }) }))
    .mockImplementationOnce(() => response({ ...status, active_version: 2 }));

  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Opening hours?' }));
  expect(await screen.findByText('We open at 10.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Where are you?' }));
  expect(await screen.findByText('Find us downtown.')).toBeInTheDocument();
  expect(screen.getByText('We open at 10.')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Opening hours? (used)' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Where are you? (used)' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Do you deliver?' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Already used.');
  expect(screen.getByText('We open at 10.')).toBeInTheDocument();
  expect(screen.getByText('Find us downtown.')).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole('button', { name: 'Can I book?' })).toBeEnabled());
  expect(screen.getByRole('button', { name: 'Opening hours? (used)' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Where are you? (used)' })).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Can I book?' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('No longer available.');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Can I book?' })).toBeEnabled());
  expect(screen.getByText('We open at 10.')).toBeInTheDocument();
  expect(screen.getByText('Find us downtown.')).toBeInTheDocument();
});

test('administrator edits a draft question and a published answer separately', async () => {
  window.history.replaceState({}, '', '/admin');
  const published = [{ id: 1, question: 'Original question?', answer: 'Original answer', sources: ['notes.txt'] }];
  const initial = { draft: [{ id: 1, question: 'Original question?' }], published, active_version: 2 };
  fetch.mockImplementation((path, options) => {
    if (path === '/api/admin/presets' && options?.method === 'POST') {
      expect(JSON.parse(options.body)).toEqual({ questions: [{ id: 1, question: 'Revised question?' }] });
      return response({ ...initial, draft: [{ id: 4, question: 'Revised question?' }] });
    }
    if (path === '/api/admin/presets/1/answer') {
      expect(JSON.parse(options.body)).toEqual({ answer: 'Manual answer', active_version: 2 });
      return response({ ...initial, draft: [{ id: 4, question: 'Revised question?' }],
        published: [{ ...published[0], answer: 'Manual answer', sources: [] }] });
    }
    if (path === '/api/admin/presets') return response(initial);
    if (path === '/api/admin/knowledge') return response({
      sources: [], setup: { status: 'ready', active_version: 2, progress: 100, stage: 'ready' },
    });
    if (path === '/api/admin/registration') return response({ mode: 'closed', emails: [], domains: [] });
    return response({ initialized: true, authenticated: true, role: 'admin' });
  });
  render(<App />);
  const toggle = await screen.findByRole('button', { name: /Setup progress.*2\/4/ });
  await waitFor(() => expect(toggle).toHaveAttribute('aria-expanded', 'false'));
  fireEvent.click(toggle);
  fireEvent.click(screen.getByRole('button', { name: /Preset questions/ }));
  fireEvent.change(await screen.findByLabelText('Preset question 1'), { target: { value: 'Revised question?' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save preset questions' }));
  expect(await screen.findByText('Preset questions saved. Run setup to publish the draft.')).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Answer for Original question?'), { target: { value: 'Manual answer' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save answer for Original question?' }));
  expect(await screen.findByText('Published answer updated.')).toBeInTheDocument();
});

test('language and appearance preferences survive reopening the page', async () => {
  fetch.mockImplementation(() => response({ initialized: false, authenticated: false }));
  const first = render(<App />);
  fireEvent.change(await screen.findByLabelText('Appearance'), { target: { value: 'dark' } });
  fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'zh-TW' } });
  expect(await screen.findByLabelText('設定碼')).toBeInTheDocument();
  first.unmount();
  render(<App />);
  expect(await screen.findByLabelText('設定碼')).toBeInTheDocument();
  expect(document.documentElement.lang).toBe('zh-TW');
  expect(screen.getByLabelText('外觀')).toHaveValue('dark');
  fireEvent.change(screen.getByLabelText('外觀'), { target: { value: 'system' } });
  expect(screen.getByLabelText('外觀')).toHaveValue('system');
});

test('uses browser language when no preference exists', async () => {
  jest.spyOn(navigator, 'language', 'get').mockReturnValue('zh-TW');
  fetch.mockImplementation(() => response({ initialized: true, authenticated: false, signup_mode: 'closed' }));
  render(<App />);
  expect(await screen.findByRole('heading', { name: '管理員登入' })).toBeInTheDocument();
});

test('offers manual copying when automatic copy fails', async () => {
  fetch.mockImplementation(() => response({ initialized: false, authenticated: false }));
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Copy command' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(/manually/i);
});

test('system appearance updates live unless an explicit theme is selected', async () => {
  const media = { matches: true, addEventListener: jest.fn(), removeEventListener: jest.fn() };
  const original = window.matchMedia;
  window.matchMedia = () => media;
  try {
    fetch.mockImplementation(() => response({ initialized: true, authenticated: false }));
    const { container } = render(<App />);
    const control = await screen.findByLabelText('Appearance');
    const shell = container.querySelector('.ownchat-shell');
    expect(shell).toHaveAttribute('data-appearance', 'dark');
    const update = media.addEventListener.mock.calls[0][1];
    media.matches = false;
    act(update);
    expect(shell).toHaveAttribute('data-appearance', 'light');
    fireEvent.change(control, { target: { value: 'dark' } });
    act(update);
    expect(shell).toHaveAttribute('data-appearance', 'dark');
  } finally {
    window.matchMedia = original;
  }
});

test('an unclaimed site at the registration URL still offers first administrator setup', async () => {
  window.history.replaceState({}, '', '/register');
  fetch.mockImplementation(() => response({ initialized: false, signup_mode: 'closed', google_client_id: 'demo' }));
  render(<App />);
  fireEvent.change(await screen.findByLabelText('Setup code'), { target: { value: 'test-code' } });
  expect(screen.queryByText(/registration is closed/i)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument();
});

test('guides an administrator to the first unfinished step from saved data', async () => {
  fetch.mockImplementation(path => {
    if (path === '/api/admin/models') return response({
      chat: { provider: 'ollama', model: 'chat', parameters: {} },
      embedding: { provider: 'ollama', model: 'embed', parameters: {} },
      providers: { chat: [], embedding: [] }, templates: [],
    });
    if (path === '/api/admin/knowledge') return response({ sources: [], setup: { status: 'idle', progress: 0 } });
    return response({ initialized: true, authenticated: true, role: 'admin' });
  });
  render(<App />);
  expect(await screen.findByRole('button', { name: /Setup progress.*2\/4/ })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Knowledge Base/ })).toHaveAttribute('aria-current', 'step');
  expect(screen.getByRole('heading', { name: 'Knowledge Base' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'AI model configuration' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /AI models/ }));
  expect(screen.getByRole('heading', { name: 'AI model configuration' })).toBeVisible();
});

test('shows setup failures, recovery and the published chat in Traditional Chinese', async () => {
  localStorage.setItem('ownchat.language', 'zh-TW');
  fetch.mockImplementation(path => {
    if (path === '/api/admin/knowledge') return response({
      sources: [{ id: 1, kind: 'url', name: 'https://example.org' }],
      setup: { status: 'failed', stage: 'embedding', progress: 40, error: 'Setup failed during embedding.' },
    });
    if (path === '/api/admin/knowledge/setup') return response({
      status: 'ready', stage: 'ready', progress: 100, active_version: 1,
    });
    return response({ initialized: true, authenticated: true, role: 'admin' });
  });
  render(<App />);
  await waitFor(() => expect(screen.getByText(/建立向量.*40%/)).toBeVisible());
  fireEvent.click(screen.getByRole('button', { name: '重試設定' }));
  expect(await screen.findByRole('link', { name: '前往聊天' })).toHaveAttribute('href', '/chat');
  expect(screen.getByRole('progressbar')).toHaveValue(100);
});

test('unsaved optional questions do not block activation but a pending save finishes first', async () => {
  let finish;
  const presets = { draft: [{ id: 1, question: 'Who?' }], published: [] };
  fetch.mockImplementation((path, options) => {
    if (path === '/api/admin/presets') {
      if (options?.method === 'POST') return new Promise(resolve => { finish = resolve; });
      return response(presets);
    }
    return response({ sources: [{ id: 1, name: 'example.txt' }], setup: { status: 'idle', progress: 0 } });
  });
  render(<KnowledgeSettings />);
  fireEvent.change(await screen.findByLabelText('Preset question 1'), { target: { value: 'What?' } });
  const start = screen.getByRole('button', { name: 'Start setup' });
  expect(start).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Save preset questions' }));
  expect(start).toBeDisabled();
  await act(async () => finish(await response(presets)));
  expect(start).toBeEnabled();
});

test('site language takes priority over the browser but respects a saved visitor preference', async () => {
  fetch.mockImplementation(() => response({ initialized: true, authenticated: false, site_language: 'zh-TW' }));
  const view = render(<App />);
  expect(await screen.findByRole('heading', { name: '管理員登入' })).toBeVisible();
  fireEvent.change(screen.getByLabelText('語言'), { target: { value: 'en' } });
  view.unmount();
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Administrator sign in' })).toBeVisible();
});

test('save access limits separately from a pending personalization draft and site language', async () => {
  let saved = { name: 'Original', daily_user_limit: 3, language: 'Spanish' };
  fetch.mockImplementation((path, options) => {
    if (path === '/api/admin/chat-settings') {
      if (options.body) saved = JSON.parse(options.body);
      return response(saved);
    }
    return response({ initialized: true, authenticated: true, role: 'admin' });
  });
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: /Personalization/ }));
  fireEvent.change(await screen.findByLabelText('AI name'), { target: { value: 'Updated' } });
  fireEvent.change(screen.getByLabelText('Site language'), { target: { value: 'zh-TW' } });
  fireEvent.click(screen.getByRole('button', { name: /Access & registration/ }));
  fireEvent.change(screen.getByLabelText('Daily questions per visitor'), { target: { value: '6' } });
  fireEvent.click(screen.getByText('Save access settings'));
  await screen.findByText('Access settings saved.');
  expect(saved).toMatchObject({ daily_user_limit: 6, name: 'Original', site_language: null });
  fireEvent.click(screen.getByRole('button', { name: /Personalization/ }));
  fireEvent.click(screen.getByText('Save AI settings'));
  await screen.findByText('AI 設定已儲存。');
  expect(saved).toMatchObject({ daily_user_limit: 6, name: 'Updated', site_language: 'zh-TW', language: 'Spanish' });
});

test('optional forms explain registration and preset answer publication in Traditional Chinese', async () => {
  localStorage.setItem('ownchat.language', 'zh-TW');
  fetch.mockImplementation(path => {
    if (path === '/api/admin/registration') return response({ mode: 'closed' });
    if (path === '/api/admin/presets') return response({ draft: [], published: [] });
    return response({ initialized: true, authenticated: true, role: 'admin' });
  });
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: /訪客及註冊權限/ }));
  fireEvent.click(await screen.findByRole('radio', { name: /限制註冊/ }));
  expect(screen.getByLabelText(/允許的電子郵件/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: /預設問答/ }));
  expect(await screen.findByText(/不會使用即時提問額度/)).toBeVisible();
  fireEvent.click(await screen.findByRole('button', { name: '新增問題' }));
  expect(screen.getByLabelText('預設問題 1')).toBeVisible();
});

test('chat follows the site language until a visitor chooses another, preserving supplied content', async () => {
  window.history.replaceState({}, '', '/chat');
  fetch.mockImplementation(() => response({
    name: 'Career AI', site_language: 'zh-TW', description: 'My work', welcome: 'Welcome!',
    access_mode: 'limited', authenticated: false, ready: true, signup_mode: 'closed',
    presets: [{ id: 42, question: 'Where?' }],
  }));
  render(<App />);
  expect(await screen.findByRole('link', { name: '登入' })).toHaveAttribute('href', '/login');
  expect(screen.getByText('My work')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Where?' })).toBeEnabled();
  expect(screen.queryByRole('textbox')).toBeNull();
  fireEvent.change(screen.getByLabelText('語言'), { target: { value: 'en' } });
  expect(screen.getByRole('link', { name: 'Sign in' })).toBeVisible();
  expect(screen.getByText('Welcome!')).toBeVisible();
});

test('conversation replaces welcome and keeps live and cached turns in order with current limits', async () => {
  window.history.replaceState({}, '', '/chat');
  fetch.mockImplementationOnce(() => response({
    name: 'Studio', site_language: 'zh-TW', welcome: 'Hello!', ready: true, authenticated: true,
    access_mode: 'limited', can_ask: true, remaining_user: 2, remaining_global: 8,
    presets: [{ id: 2, question: 'Hours?' }],
  })).mockImplementationOnce(() => response({
    answer: 'Today.', sources: ['source.md'], remaining_user: 1, remaining_global: 7,
  })).mockImplementationOnce(() => response({
    question: 'Hours?', answer: '9 am.', remaining_user: 1, remaining_global: 0,
  }));
  render(<App />);
  fireEvent.change(await screen.findByLabelText('你的問題'), { target: { value: 'When?' } });
  fireEvent.click(screen.getByRole('button', { name: '提問' }));
  expect(await screen.findByText('Today.')).toBeVisible();
  expect(screen.queryByText('Hello!')).toBeNull();
  expect(screen.getByText('資料來源')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Hours?' }));
  expect(await screen.findByText('9 am.')).toBeVisible();
  const turns = screen.getAllByRole('article');
  expect(turns[0]).toHaveTextContent('Today.');
  expect(turns[1]).toHaveTextContent('9 am.');
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.getByText(/全站剩餘 0/)).toBeVisible();
  expect(screen.getByText(/今日提問額度已用完/)).toBeVisible();
});

test('chat errors follow the displayed language even when the error occurred before switching', async () => {
  window.history.replaceState({}, '', '/chat');
  fetch.mockRejectedValueOnce(new Error('Failed to fetch'));
  render(<App />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not connect');
  fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'zh-TW' } });
  expect(screen.getByRole('alert')).toHaveTextContent('無法連線');
});

test('chat rechecks live access when a preset reveals renewed daily limits', async () => {
  window.history.replaceState({}, '', '/chat');
  const status = {
    name: 'Studio', ready: true, access_mode: 'public', remaining_user: 1, remaining_global: 0,
    can_ask: false, active_version: 1, presets: [{ id: 1, question: 'Where?' }],
  };
  fetch.mockImplementationOnce(() => response(status))
    .mockImplementationOnce(() => response({
      question: 'Where?', answer: 'Here.', active_version: 1, remaining_user: 2, remaining_global: 5,
    }))
    .mockImplementationOnce(() => response({ ...status, can_ask: true, remaining_user: 2, remaining_global: 5 }));
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: 'Where?' }));
  expect(await screen.findByLabelText('Your question')).toBeVisible();
  expect(screen.getByText('Here.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Where? (used)' })).toBeDisabled();
});
