import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import ColorPicker from '../components/SkinEditor/ColorPicker';
import { hsvToRgb, rgbToHsv } from '../lib/colorShades';
import { parseHex } from '../lib/paintTools';

const renderPicker = (initial = '#3b82f6') => {
  const onChange = vi.fn();
  const Wrapper = () => {
    const [color, setColor] = useState(initial);
    return (
      <ColorPicker
        colorHex={color}
        onChange={(hex) => {
          onChange(hex);
          setColor(hex);
        }}
      />
    );
  };
  render(
    <>
      <Wrapper />
      <p>Outside</p>
    </>
  );
  fireEvent.click(screen.getByLabelText('Mix a custom color'));
  return onChange;
};
// jsdom has no PointerEvent, so send MouseEvents under the pointer names
const pointer = (element, type, init) =>
  fireEvent(element, new MouseEvent(type, { bubbles: true, ...init }));
const hexField = () => screen.getByLabelText('Hex color');

describe('color helpers', () => {
  it('round-trips RGB through HSV', () => {
    [
      [59, 130, 246],
      [0, 0, 0],
      [255, 255, 255],
      [128, 128, 128],
      [255, 0, 1],
      [12, 200, 34],
    ].forEach((rgb) => expect(hsvToRgb(rgbToHsv(rgb))).toEqual(rgb));
  });

  it('parses hex colors, shorthand only on request', () => {
    expect(parseHex('#AbCdEf')).toBe('#abcdef');
    expect(parseHex(' abcdef ')).toBe('#abcdef');
    expect(parseHex('#abc')).toBeNull();
    expect(parseHex('#abc', { allowShort: true })).toBe('#aabbcc');
    expect(parseHex('#ggg', { allowShort: true })).toBeNull();
  });
});

describe('ColorPicker', () => {
  it('picks a shade where the grid is pressed', () => {
    const onChange = renderPicker('#ff0000');
    const grid = screen.getByLabelText('Saturation and brightness');
    grid.firstChild.getBoundingClientRect = () => ({
      left: 0,
      top: 0,
      width: 240,
      height: 120,
    });
    pointer(grid, 'pointerdown', { button: 0, clientX: 1, clientY: 1 });
    expect(onChange).toHaveBeenLastCalledWith('#ffffff');
    // Dragging past the corner clamps to it
    pointer(grid, 'pointermove', { buttons: 1, clientX: 999, clientY: -50 });
    expect(onChange).toHaveBeenLastCalledWith('#ff0000');
  });

  it('keeps the hue while passing through black', () => {
    const onChange = renderPicker('#00ff00');
    const grid = screen.getByLabelText('Saturation and brightness');
    for (let i = 0; i < 12; i++) fireEvent.keyDown(grid, { key: 'ArrowDown' });
    expect(onChange).toHaveBeenLastCalledWith('#000000');
    for (let i = 0; i < 12; i++) fireEvent.keyDown(grid, { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith('#00ff00');
  });

  it('changes the hue', () => {
    const onChange = renderPicker('#ff0000');
    fireEvent.change(screen.getByLabelText('Hue'), { target: { value: 240 } });
    expect(onChange).toHaveBeenLastCalledWith('#0000ff');
  });

  it('applies typed hex, ignores invalid text, expands shorthand on blur', () => {
    const onChange = renderPicker();
    fireEvent.change(hexField(), { target: { value: '#12ab' } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(hexField(), { target: { value: '#12abef' } });
    expect(onChange).toHaveBeenLastCalledWith('#12abef');

    fireEvent.change(hexField(), { target: { value: 'f00' } });
    fireEvent.blur(hexField());
    expect(hexField()).toHaveValue('#ff0000');

    fireEvent.change(hexField(), { target: { value: 'nope' } });
    fireEvent.blur(hexField());
    expect(hexField()).toHaveValue('#ff0000');
  });

  it('closes on a press outside, but not on its own controls', () => {
    renderPicker();
    pointer(hexField(), 'pointerdown');
    expect(screen.getByTestId('color-popout')).toBeInTheDocument();
    pointer(screen.getByText('Outside'), 'pointerdown');
    expect(screen.queryByTestId('color-popout')).not.toBeInTheDocument();
  });

  it('closes on Escape without passing it to the editor', () => {
    renderPicker();
    const onKeyDown = vi.fn();
    window.addEventListener('keydown', onKeyDown);
    screen.getByLabelText('Hue').focus();
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(screen.queryByTestId('color-popout')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Mix a custom color')).toHaveFocus();
    expect(onKeyDown).not.toHaveBeenCalled();

    // With the pop-out gone, the next Escape is the editor's
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    window.removeEventListener('keydown', onKeyDown);
  });

  it('keeps typing away from the editor shortcuts', () => {
    renderPicker();
    const onKeyDown = vi.fn();
    window.addEventListener('keydown', onKeyDown);
    fireEvent.keyDown(hexField(), { key: 'b' });
    fireEvent.keyDown(hexField(), { key: 'Escape' });
    expect(onKeyDown).not.toHaveBeenCalled();
    window.removeEventListener('keydown', onKeyDown);
  });
});
