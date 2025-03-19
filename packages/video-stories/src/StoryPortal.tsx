import clsx from 'clsx';
import React from 'react';
import { createPortal } from 'react-dom';
import styles from './portal.module.css';

type PortalProps = {
  children: React.ReactNode;
  isFullScreen: boolean;
};

const Component = ({ children, isFullScreen }: PortalProps) => (
  <div id="story-list" className={clsx(isFullScreen && styles.fullscreenModal)}>
    {children}
  </div>
);

export function StoryPortal({ children, isFullScreen }: PortalProps) {
  if (!isFullScreen || typeof document === 'undefined') {
    return <Component isFullScreen={isFullScreen}>{children}</Component>;
  }

  return createPortal(
    <Component isFullScreen={isFullScreen}>{children}</Component>,
    document?.body,
  );
}
