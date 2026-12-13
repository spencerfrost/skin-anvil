import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Tooltip } from '../components/ui/tooltip';

const renderTooltip = (props) => {
  render(
    <Tooltip label="Brush" shortcut="B">
      <button aria-label="Brush" {...props} />
    </Tooltip>
  );
  return screen.getByRole('button');
};

describe('Tooltip', () => {
  it('shows on hover and describes the button', async () => {
    const user = userEvent.setup();
    const button = renderTooltip();
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    await user.hover(button);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Brush');
    expect(button).toHaveAccessibleDescription('Shortcut: B');

    await user.unhover(button);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('shows on keyboard focus and hides on blur', async () => {
    const user = userEvent.setup();
    renderTooltip();
    await user.tab();
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    await user.tab();
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('shows for disabled buttons', () => {
    const button = renderTooltip({ disabled: true });
    fireEvent.pointerEnter(button.parentElement);
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
  });
});
