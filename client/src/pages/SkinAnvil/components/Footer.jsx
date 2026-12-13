import React from 'react';

const linkClass = 'underline underline-offset-2 hover:text-text-white-hover';

const Footer = () => (
  <footer className="mt-4 sm:mt-8 text-center">
    <p className="font-minecraft text-text-white bg-black/50 inline-block px-2 py-1 text-xs sm:text-sm">
      &copy; 2026 Skin Anvil. Created by{' '}
      <a
        href="https://spencerfrost.ca"
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
      >
        Spencer Frost
      </a>
      .{' '}
      <a
        href="https://github.com/spencerfrost/skin-anvil"
        target="_blank"
        rel="noopener noreferrer"
        className={linkClass}
      >
        View the code on GitHub
      </a>
    </p>
  </footer>
);

export default React.memo(Footer);
