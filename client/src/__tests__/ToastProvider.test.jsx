import { act, fireEvent, render, screen } from '@testing-library/react';
import MergedSkinViewer from '../components/MergedSkinViewer';
import ToastProvider, { TOAST_DURATION_MS } from '../components/ToastProvider';
import { useToast } from '../hooks/useToast';

const Trigger = () => {
  const showToast = useToast();
  return (
    <button onClick={(e) => showToast({ title: `Toast ${e.detail}` })}>
      Show
    </button>
  );
};

describe('ToastProvider', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('announces a toast, then removes it', () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>
    );
    fireEvent.click(screen.getByText('Show'), { detail: 1 });
    expect(screen.getByRole('status')).toHaveTextContent('Toast 1');

    act(() => vi.advanceTimersByTime(TOAST_DURATION_MS));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('keeps only the three newest toasts', () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>
    );
    [1, 2, 3, 4].forEach((detail) =>
      fireEvent.click(screen.getByText('Show'), { detail })
    );
    expect(screen.queryByText('Toast 1')).not.toBeInTheDocument();
    expect(screen.getByText('Toast 4')).toBeInTheDocument();
  });

  it('confirms a download', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => {}))
    );
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(
      <ToastProvider>
        <MergedSkinViewer skinUrl="data:image/png;base64,skin" />
      </ToastProvider>
    );
    fireEvent.click(screen.getByText('Download'));
    expect(screen.getByRole('status')).toHaveTextContent('Skin Forged!');
    vi.unstubAllGlobals();
  });
});
