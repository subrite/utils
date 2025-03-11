import clsx from 'clsx';
import React from 'react';
import ReactDOM from 'react-dom';
import styles from './storyPortal.module.css';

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
  if (!isFullScreen || typeof document === 'undefined')
    return <Component isFullScreen={isFullScreen}>{children}</Component>;

  const modalRoot = document?.getElementsByTagName('body')?.item(0);

  if (!modalRoot) return null;

  return ReactDOM.createPortal(
    <Component isFullScreen={isFullScreen}>{children}</Component>,
    modalRoot,
  );
}
