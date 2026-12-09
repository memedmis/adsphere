'use client';

import { useEffect } from 'react';

function isBlockedShortcut(event: KeyboardEvent) {
  const key = event.key.toLowerCase();
  const withCtrl = event.ctrlKey || event.metaKey;
  const withShift = event.shiftKey;
  const withAlt = event.altKey;

  if (event.key === 'F12' || event.keyCode === 123) return true;

  if (withCtrl && withShift && ['i', 'j', 'c', 'k', 'u'].includes(key)) return true;

  if (withCtrl && !withShift && ['u', 's'].includes(key)) return true;

  if (withCtrl && key === 'p') return true;

  if (event.metaKey && withAlt && ['i', 'j', 'u', 'c'].includes(key)) return true;

  if (withCtrl && withAlt && ['i', 'j', 'u', 'c'].includes(key)) return true;

  return false;
}

export function useLoginPageGuard() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isBlockedShortcut(event)) return;
      event.preventDefault();
      event.stopPropagation();
    };

    const onContextMenu = (event: MouseEvent) => {
      event.preventDefault();
    };

    const onDragStart = (event: DragEvent) => {
      event.preventDefault();
    };

    document.body.classList.add('login-page-guard');
    document.addEventListener('keydown', onKeyDown, true);
    document.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('dragstart', onDragStart);

    return () => {
      document.body.classList.remove('login-page-guard');
      document.removeEventListener('keydown', onKeyDown, true);
      document.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('dragstart', onDragStart);
    };
  }, []);
}
