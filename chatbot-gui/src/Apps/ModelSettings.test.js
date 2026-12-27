import { fireEvent, render, screen } from '@testing-library/react';
import ModelSettings from './ModelSettings';

function setup() {
  const providers = {
    chat: ['google', 'groq'].map(id => ({
      id, label: id, parameters: ['temperature', 'max_tokens', 'timeout'], key_required: true,
    })),
    embedding: ['google', 'ollama'].map(id => ({ id, label: id, parameters: ['dimensions'], key_required: id === 'google' })),
  };
  const templates = [
    { id: 'gemini-free', label: 'Gemini starter', chat: { provider: 'google', model: 'flash' },
      embedding: { provider: 'google', model: 'embed' } },
    { id: 'groq-fast', label: 'Groq', chat: { provider: 'groq', model: 'fast' } },
  ];
  const request = jest.fn().mockResolvedValueOnce({ providers, templates });
  render(<ModelSettings request={request} />);
  return request;
}

test('changing only chat keeps the separate embedding guide and clears the previous chat key', async () => {
  setup();
  fireEvent.click(await screen.findByRole('button', { name: /Gemini starter/ }));
  expect(screen.getByRole('link', { name: /Google AI Studio/ })).toHaveAttribute('href', 'https://aistudio.google.com/apikey');
  fireEvent.change(screen.getByLabelText('Chat model API key'), { target: { value: 'dummy-key' } });
  fireEvent.click(screen.getByRole('button', { name: /Groq/ }));
  expect(screen.getByRole('link', { name: /Groq Console/ })).toHaveAttribute('href', 'https://console.groq.com/keys');
  expect(screen.getByRole('link', { name: /Google AI Studio/ })).toBeInTheDocument();
  expect(screen.getByLabelText('Chat model API key')).toHaveValue('');
  expect(screen.getByLabelText('Embedding model ID')).toHaveValue('embed');
});

test('advanced sliders share precise inputs and reset to provider defaults on the wire', async () => {
  const request = setup().mockResolvedValue({ ok: true });
  fireEvent.click(await screen.findByRole('button', { name: /Groq/ }));
  fireEvent.change(screen.getByLabelText('Chat model API key'), { target: { value: 'dummy-key' } });
  fireEvent.click(screen.getByText(/Advanced chat settings/));
  const slider = screen.getByRole('slider', { name: /Temperature/ });
  const number = screen.getByRole('spinbutton', { name: /Temperature/ });
  expect(slider).toHaveAttribute('max', '1');
  fireEvent.change(slider, { target: { value: '0.7' } });
  expect(number).toHaveValue(0.7);
  fireEvent.change(number, { target: { value: '0.25' } });
  expect(slider).toHaveValue('0.25');
  fireEvent.click(screen.getByRole('button', { name: /Restore chat defaults/ }));
  expect(number).toHaveValue(null);
  fireEvent.click(screen.getByRole('button', { name: 'Test chat model' }));
  await screen.findByText('Chat model connection successful.');
  expect(request).toHaveBeenLastCalledWith('/api/admin/models/test', expect.objectContaining({ parameters: {} }));
});

test('connection failures offer guidance without echoing untrusted provider errors', async () => {
  setup().mockRejectedValueOnce(new Error('unexpected provider detail'));
  fireEvent.click(await screen.findByRole('button', { name: /Groq/ }));
  fireEvent.change(screen.getByLabelText('Chat model API key'), { target: { value: 'dummy-key' } });
  fireEvent.click(screen.getByRole('button', { name: 'Test chat model' }));
  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent(/quota/);
  expect(alert).not.toHaveTextContent('unexpected provider detail');
});

test('the selected card is marked and dragging yields readable decimals', async () => {
  setup();
  const card = await screen.findByRole('button', { name: /Groq/ });
  fireEvent.click(card);
  expect(card).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByText(/Advanced chat settings/));
  fireEvent.change(screen.getByRole('slider', { name: /Temperature/ }), { target: { value: '0.34213' } });
  expect(screen.getByRole('spinbutton', { name: /Temperature/ })).toHaveValue(0.34);
});

test('switching model IDs preserves a token setting but blocks requests above the new model limit', async () => {
  const request = setup();
  fireEvent.click(await screen.findByRole('button', { name: /Groq/ }));
  fireEvent.change(screen.getByLabelText('Chat model API key'), { target: { value: 'dummy-key' } });
  fireEvent.click(screen.getByText(/Advanced chat settings/));
  const tokens = screen.getByRole('spinbutton', { name: 'Maximum output tokens' });
  fireEvent.change(tokens, { target: { value: '20000' } });
  expect(tokens).toBeValid();
  fireEvent.change(screen.getByLabelText('Chat model ID'), { target: { value: 'qwen/qwen3.8-27b' } });
  expect(screen.getByRole('slider', { name: /Maximum output/ })).toHaveAttribute('max', '16384');
  expect(tokens).toHaveValue(20000);
  expect(tokens).toBeInvalid();
  fireEvent.click(screen.getByRole('button', { name: 'Test chat model' }));
  fireEvent.click(screen.getByRole('button', { name: 'Save chat model' }));
  expect(request).toHaveBeenCalledTimes(1);
});

test.each([
  ['google', 'gemini-embedding-001', 128, 3072],
  ['ollama', 'nomic-embed-text', 1, 768],
])('restricts both dimension controls for %s and restores the fallback for other models', async (provider, model, min, max) => {
  setup();
  fireEvent.change(await screen.findByLabelText('Embedding model provider'), { target: { value: provider } });
  const id = screen.getByLabelText('Embedding model ID');
  fireEvent.change(id, { target: { value: model } });
  fireEvent.click(screen.getByText(/Advanced embedding settings/));
  const input = screen.getByRole('spinbutton', { name: 'Embedding dimensions' });
  const slider = screen.getByRole('slider', { name: /Embedding dimensions/ });
  for (const control of [input, slider]) {
    expect(control).toHaveAttribute('min', String(min));
    expect(control).toHaveAttribute('max', String(max));
  }
  fireEvent.change(input, { target: { value: String(max + 1) } });
  expect(input).toBeInvalid();
  fireEvent.change(id, { target: { value: 'unknown' } });
  expect(input).toBeValid();
  expect(slider).toHaveValue(String(max + 1));
});
