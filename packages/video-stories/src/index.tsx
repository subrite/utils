'use client';

import clsx from 'clsx';
import { IoMdClose } from '@react-icons/all-files/io/IoMdClose';
import { GrDown } from '@react-icons/all-files/gr/GrDown';
import { GrNext } from '@react-icons/all-files/gr/GrNext';
import { GrPrevious } from '@react-icons/all-files/gr/GrPrevious';
import { GrUp } from '@react-icons/all-files/gr/GrUp';

import useStory from './hooks/useStory';
import { StoryPortal } from './StoryPortal';
import { StoryItem } from './StoryItem';
import { StoryPlaybackProvider } from './contexts/StoryPlayback';
import type { StoryProps } from './types';

import styles from './storyMain.module.css';
import Theme from './Theme';

export default function Stories(props: StoryProps) {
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
    currentStories,
    storyTheme,
    defaultPathname,
    isHlsSupported,
  } = useStory(props);

  return (
    <StoryPlaybackProvider>
      <StoryPortal isFullScreen={isFullScreen}>
        <Theme storyTheme={storyTheme} />
        {isFullScreen && (
          <div>
            <button type="button" className={styles.closeButton} onClick={onCloseFullScreen}>
              <IoMdClose size={30} />
            </button>
          </div>
        )}
        <div className={clsx(styles.container)}>
          {!isFullScreen && (
            <button
              type="button"
              className={clsx(styles.navigationButtonPrev, styles.navigationButton)}
              onClick={onPrevButtonClick}
              disabled={prevBtnDisabled}
            >
              <GrPrevious size={30} />
            </button>
          )}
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
              {currentStories?.map((videoStory) => {
                const previewPlaybackId = (videoStory.previewVideo?.asset as any)?.playbackId;
                const playbackId = (videoStory.video?.asset as any)?.playbackId;

                if (!playbackId) return null;

                return (
                  <div
                    key={videoStory._id}
                    className={clsx(styles.slideItem, {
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
                      isHlsSupported={isHlsSupported}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {!isFullScreen && (
            <button
              type="button"
              className={clsx(styles.navigationButtonNext, styles.navigationButton)}
              onClick={onNextButtonClick}
              disabled={nextBtnDisabled}
            >
              <GrNext size={30} />
            </button>
          )}

          {isFullScreen && (
            <div className={clsx(styles.navigationSection)}>
              <div className={clsx(styles.navigationButtonContainer)}>
                <button
                  type="button"
                  className={clsx(styles.navigationButtonFs)}
                  onClick={onPrevButtonClick}
                  disabled={prevBtnDisabled}
                >
                  <GrUp size={30} />
                </button>
                {
                  <button
                    type="button"
                    className={clsx(styles.navigationButtonFs)}
                    onClick={onNextButtonClick}
                    disabled={nextBtnDisabled}
                  >
                    <GrDown size={30} />
                  </button>
                }
              </div>
            </div>
          )}
        </div>
      </StoryPortal>
    </StoryPlaybackProvider>
  );
}
