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
              {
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
              }
            </div>
          </div>
        </div>
      </StoryPortal>
    </StoryPlaybackProvider>
  );
}
