'use client';

import './styles.css';
import clsx from 'clsx';
import { IoMdClose } from 'react-icons/io';
import { GrDown, GrNext, GrPrevious, GrUp } from 'react-icons/gr';

import useStory from './hooks/useStory';
import { StoryPortal } from './StoryPortal';
import { StoryItem } from './StoryItem';
import { StoryPlaybackProvider } from './contexts/StoryPlayback';

type Props = {
  defaultPathname: string;
  videoStories?: any[];
};

function Stories({ defaultPathname = '/stories', videoStories }: Props) {
  const {
    emblaRef,
    isFullScreen,
    currentSlug,
    onCloseFullScreen,
    onNextButtonClick,
    onPrevButtonClick,
    nextBtnDisabled,
    prevBtnDisabled,
    setOpeningPathname,
    scrollToSlug,
  } = useStory({
    defaultPathname,
    videoStories,
  });

  return (
    <StoryPortal isFullScreen={isFullScreen}>
      {isFullScreen && (
        <div>
          <button
            type="button"
            className="absolute right-1 top-0 z-40 rounded-md p-1 text-white hover:bg-gray-800 lg:right-6 lg:top-6 lg:bg-gray-700"
            onClick={onCloseFullScreen}
          >
            <IoMdClose size={30} />
          </button>
        </div>
      )}
      <div
        className={clsx('relative flex w-full flex-col', {
          'w-full': !isFullScreen,
        })}
      >
        <div ref={emblaRef} className="w-full overflow-hidden md:mx-0 md:w-full md:max-w-full">
          <div
            className={clsx('flex', {
              'h-screen w-screen flex-col items-start': isFullScreen,
            })}
          >
            {videoStories?.map((videoStory) => {
              const previewPlaybackId = (videoStory.previewVideo?.asset as any)?.playbackId;
              const playbackId = (videoStory.video?.asset as any)?.playbackId;

              if (!playbackId) return null;

              return (
                <div
                  key={videoStory._id}
                  className={clsx('flex-col items-center justify-center', {
                    'flex w-screen flex-col items-center justify-center gap-4 p-2': isFullScreen,
                  })}
                >
                  <StoryItem
                    title={videoStory.title}
                    defaultPathname={defaultPathname}
                    slug={videoStory.slug as string}
                    playbackId={playbackId}
                    previewPlaybackId={previewPlaybackId}
                    scrollToSlug={scrollToSlug}
                    setOpeningPathname={setOpeningPathname}
                    currentSlug={currentSlug}
                    isFullScreen={isFullScreen}
                  />
                </div>
              );
            })}
          </div>
        </div>
        <div
          className={clsx('absolute w-full', {
            'invisible bottom-[50%] left-20 lg:visible': isFullScreen,
            'left-0 top-[40%] w-[98%]': !isFullScreen,
          })}
        >
          <div
            className={clsx('mt-4 flex', {
              'mx-1 justify-between': !isFullScreen,
              'h-20 w-9 flex-col items-center justify-center gap-3': isFullScreen,
            })}
          >
            <button
              type="button"
              className={clsx({
                'text-primary bg-white p-1 opacity-50 transition-opacity ease-in-out hover:opacity-100':
                  !isFullScreen,
                'rounded-md bg-gray-700 p-1 text-white hover:bg-gray-700 disabled:bg-gray-800':
                  isFullScreen,
              })}
              onClick={onPrevButtonClick}
              disabled={prevBtnDisabled}
            >
              {isFullScreen ? <GrUp size={30} /> : <GrPrevious size={30} />}
            </button>
            <button
              type="button"
              className={clsx({
                'text-primary bg-white p-1 opacity-50 transition-opacity ease-in-out hover:opacity-100':
                  !isFullScreen,
                'rounded-md bg-gray-700 p-1 text-white hover:bg-gray-700 disabled:bg-gray-800':
                  isFullScreen,
              })}
              onClick={onNextButtonClick}
              disabled={nextBtnDisabled}
            >
              {isFullScreen ? <GrDown size={30} /> : <GrNext size={30} />}
            </button>
          </div>
        </div>
      </div>
    </StoryPortal>
  );
}

export default function StoriesProvider(props: Props) {
  return (
    <StoryPlaybackProvider>
      <Stories {...props} />
    </StoryPlaybackProvider>
  );
}
