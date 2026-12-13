import PropTypes from 'prop-types';
import { cloneElement, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const GAP = 8;

// The game's item tooltip, for icon-only buttons: a name, then optional gray
// lines. Wraps a single button, which keeps its own aria-label. The wrapper
// takes the hover, so disabled buttons get a tooltip too.
const Tooltip = ({ label, detail, shortcut, children }) => {
  const id = useId();
  const triggerRef = useRef(null);
  const tooltipRef = useRef(null);
  const [isOpen, setIsOpen] = useState(false);
  const hasDescription = Boolean(detail || shortcut);

  // Place it under the button, but inside the window
  useLayoutEffect(() => {
    if (!isOpen) return;
    const trigger = triggerRef.current.getBoundingClientRect();
    const tooltip = tooltipRef.current;
    const { width, height } = tooltip.getBoundingClientRect();
    const maxLeft = window.innerWidth - width - GAP;
    const fitsBelow = trigger.bottom + GAP + height + GAP <= window.innerHeight;
    tooltip.style.left = `${Math.max(GAP, Math.min(trigger.left, maxLeft))}px`;
    tooltip.style.top = `${fitsBelow ? trigger.bottom + GAP : trigger.top - GAP - height}px`;
  }, [isOpen, label, detail, shortcut]);

  return (
    <span
      ref={triggerRef}
      className="inline-flex justify-self-start"
      // Touch has no hover, and a tap would leave the tooltip stuck open
      onPointerEnter={(e) => e.pointerType !== 'touch' && setIsOpen(true)}
      onPointerLeave={() => setIsOpen(false)}
      onFocus={(e) => e.target.matches(':focus-visible') && setIsOpen(true)}
      onBlur={() => setIsOpen(false)}
    >
      {cloneElement(children, {
        'aria-describedby': isOpen && hasDescription ? id : undefined,
      })}
      {isOpen &&
        // At page level, since the editor's scrolling panels would clip it
        createPortal(
          <div
            ref={tooltipRef}
            role="tooltip"
            className="mc-tooltip pointer-events-none fixed left-0 top-0 z-[60] max-w-64 px-2 py-1 font-minecraft text-white"
          >
            <p className="text-shadow-minecraft">{label}</p>
            {hasDescription && (
              <div id={id} className="text-sm text-neutral-400">
                {detail && <p>{detail}</p>}
                {shortcut && <p>Shortcut: {shortcut}</p>}
              </div>
            )}
          </div>,
          document.body
        )}
    </span>
  );
};

Tooltip.propTypes = {
  label: PropTypes.string.isRequired,
  detail: PropTypes.string,
  shortcut: PropTypes.string,
  children: PropTypes.element.isRequired,
};

export { Tooltip };
