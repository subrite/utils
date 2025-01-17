import ReactDOM from 'react-dom';

type PortalProps = {
  children: React.ReactNode;
  isFullScreen: boolean;
};

export function StoryPortal({ children, isFullScreen }: PortalProps) {
  if (!isFullScreen) return <div id="story-list">{children}</div>;

  const modalRoot = document.getElementsByTagName('body')?.item(0);

  if (!modalRoot) return null;

  return ReactDOM.createPortal(
    <div
      id="story-list"
      className={`fixed left-0 top-0 z-20 float-end flex h-screen w-screen items-center justify-center overflow-hidden bg-gray-800 bg-opacity-95 backdrop-blur-md`}
    >
      {children}
    </div>,
    modalRoot,
  );
}
