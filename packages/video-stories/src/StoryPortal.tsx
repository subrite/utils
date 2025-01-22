import clsx from 'clsx';
import React from 'react';
import ReactDOM from 'react-dom';

type PortalProps = {
  children: React.ReactNode;
  isFullScreen: boolean;
};

const Component = ({ children, isFullScreen }) => (
  <div
    id="story-list"
    className={clsx({
      'fixed left-0 top-0 z-20 float-end flex h-full w-full items-center justify-center overflow-hidden bg-black bg-opacity-95 backdrop-blur-md':
        isFullScreen,
    })}
  >
    {children}
  </div>
);

export function StoryPortal({ children, isFullScreen }: PortalProps) {
  if (!isFullScreen) return <Component isFullScreen={isFullScreen}>{children}</Component>;

  const modalRoot = document.getElementsByTagName('body')?.item(0);

  if (!modalRoot) return null;

  return ReactDOM.createPortal(
    <Component isFullScreen={isFullScreen}>{children}</Component>,
    modalRoot,
  );
}
