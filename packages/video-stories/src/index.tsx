'use client';

import clsx from 'clsx';
import { IoMdClose } from 'react-icons/io';
import { GrDown, GrNext, GrPrevious, GrUp } from 'react-icons/gr';

import useStory from './hooks/useStory';
import { StoryPortal } from './StoryPortal';
import { StoryItem } from './StoryItem';
import { StoryPlaybackProvider } from './contexts/StoryPlayback';

import styles from './stories.module.css';
import { ThemeType } from './types';

type Props = {
  defaultPathname: string;
  videoStories?: any[];
  theme?: Partial<ThemeType>;
};

function Stories({ defaultPathname = '/stories', videoStories, theme }: Props) {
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

  const storyTheme = {
    primaryColor: '#44816f',
    secondaryColor: '#ffffff',
    ...theme,
  };

  return (
    <StoryPortal isFullScreen={isFullScreen}>
      <style>
        {`

         :root {
          --sl-primary-color: ${storyTheme.primaryColor};
          --sl-secondary-color: ${storyTheme.secondaryColor};
         }
        `}
      </style>
      {isFullScreen && (
        <div>
          <button type="button" className={styles.closeButton} onClick={onCloseFullScreen}>
            <IoMdClose size={30} />
          </button>
        </div>
      )}
      <div className={clsx(styles.container)}>
        <div
          ref={emblaRef}
          className={clsx(styles.sliderContainer, {
            [styles.center]: isFullScreen,
          })}
        >
          <div
            className={clsx(styles.slideWrapper, {
              [styles.slideWrapperFullscreen]: isFullScreen,
            })}
          >
            {videoStories?.map((videoStory) => {
              const previewPlaybackId = (videoStory.previewVideo?.asset as any)?.playbackId;
              const playbackId = (videoStory.video?.asset as any)?.playbackId;

              if (!playbackId) return null;

              return (
                <div
                  key={videoStory._id}
                  className={clsx(styles.centerCol, {
                    [styles.fsSlideItemWrapper]: isFullScreen,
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
                    theme={storyTheme}
                  />
                </div>
              );
            })}
          </div>
        </div>

        <div
          className={clsx(styles.navigationSectionFull, {
            [styles.navigationSection]: isFullScreen,
            [styles.navigationSectionTopFull]: !isFullScreen,
          })}
        >
          <div
            className={clsx(styles.navigationButtonContainer, {
              [styles.navigationButtonContainerNs]: !isFullScreen,
              [styles.navigationButtonContainerFs]: isFullScreen,
            })}
          >
            <button
              type="button"
              className={clsx({
                [styles.navigationButton]: !isFullScreen,
                [styles.navigationButtonFs]: isFullScreen,
              })}
              onClick={onPrevButtonClick}
              disabled={prevBtnDisabled}
            >
              {isFullScreen ? <GrUp size={30} /> : <GrPrevious size={30} />}
            </button>
            <button
              type="button"
              className={clsx({
                [styles.navigationButton]: !isFullScreen,
                [styles.navigationButtonFs]: isFullScreen,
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
