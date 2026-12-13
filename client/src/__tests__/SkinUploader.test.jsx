import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import SkinUploader from '../components/SkinUploader';
import { characters } from '../constants/characters';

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

describe('SkinUploader characters', () => {
  // jsdom has no modal dialogs
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
  });

  afterEach(() => {
    delete HTMLDialogElement.prototype.showModal;
    delete HTMLDialogElement.prototype.close;
  });

  const openPicker = async (props) => {
    render(
      <SkinUploader
        index={2}
        skin={null}
        onUpload={vi.fn()}
        onDelete={vi.fn()}
        selectedParts={{}}
        onPartSelection={vi.fn()}
        {...props}
      />
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Choose a Character' })
    );
  };

  test('puts the chosen character in its slot', async () => {
    const onUpload = vi.fn();
    await openPicker({ onUpload });
    await userEvent.click(screen.getByRole('button', { name: 'Pirate' }));

    const { url } = characters.find(({ name }) => name === 'Pirate');
    expect(url).toMatch(/^data:image\/png/);
    expect(onUpload).toHaveBeenCalledExactlyOnceWith(2, url);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('closes without choosing', async () => {
    const onUpload = vi.fn();
    await openPicker({ onUpload });
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onUpload).not.toHaveBeenCalled();
  });
});
