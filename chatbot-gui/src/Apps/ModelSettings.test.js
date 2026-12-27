import { fireEvent, render, screen } from '@testing-library/react';
import ModelSettings from './ModelSettings';

function setup() {
  const providers = {
    chat: ['google', 'groq'].map(id => ({
      id, label: id, parameters: ['temperature', 'max_tokens', 'timeout'], key_required: true,
    })),
    embedding: [{ id: 'google', label: 'google', parameters: ['dimensions'], key_required: true }],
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
