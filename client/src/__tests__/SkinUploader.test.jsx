import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import SkinUploader from '../components/SkinUploader';

describe('SkinUploader search', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  test.each([
    [400, 'Enter a valid username or UUID.'],
    [404, 'No player found with that name or UUID.'],
    [504, 'The skin service is taking too long. Please try again.'],
    [502, 'Error searching for skin. Please try again.'],
  ])('explains a %i response', async (status, message) => {
    const onUpload = vi.fn();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status }))
    );
    render(
      <SkinUploader
        index={0}
        skin={null}
        onUpload={onUpload}
        onDelete={vi.fn()}
        selectedParts={{}}
        onPartSelection={vi.fn()}
      />
    );

    await userEvent.type(screen.getByRole('textbox'), 'someone');
    await userEvent.click(screen.getByRole('button', { name: 'Search skin' }));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(onUpload).not.toHaveBeenCalled();
  });
});
